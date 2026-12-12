# Pattern One: vital estate isolation and rebuild. Reference architecture (HLD and DLD)

A technical reference architecture for SRE, platform and security engineering teams. It defines **Pattern One**: a way to build and run the technology behind a *minimum viable service* so that it can be cut off from every other network, kept running for months, and rebuilt completely from offline known-good material. It gives a high-level design (HLD), a low-level design (DLD), policy-as-code, a verification plan and an automation interface.

> **Status.** Unofficial, independent reference pattern. Not endorsed by ASD or the British Library. Not an assessment of anyone. The hard requirements are paraphrased from ASD's *Essentials for OT* (2026) and *CI Fortify* (2025). The design was then tested against a counterfactual replay of the October 2023 British Library ransomware attack, using the Library's own March 2024 review (a self-authored lessons-learned paper, not an independent audit) and later public sources. Everything in the HLD, DLD, tests, targets and work packages is suggested good practice, not an ASD requirement. ASD's actions are technology-agnostic. Numeric targets are starting values to be set per service. Effect and confidence ratings are the author's judgement.

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope, sources and conventions](#2-scope-sources-and-conventions)
3. [Design basis](#3-design-basis)
4. [Requirements](#4-requirements)
5. [High-level design](#5-high-level-design)
6. [Low-level design](#6-low-level-design)
7. [Counterfactual stress test](#7-counterfactual-stress-test)
8. [Delivery sequence and work packages](#8-delivery-sequence-and-work-packages)
9. [Traceability matrix](#9-traceability-matrix)
10. [Verification plan](#10-verification-plan)
11. [Automation interface](#11-automation-interface)
12. [Costs and new failure modes](#12-costs-and-new-failure-modes)
13. [Limits](#13-limits)
14. [Glossary](#14-glossary)
15. [Sources and contact](#15-sources-and-contact)

## 1. At a glance

**The problem.** Most serious outages of essential services are not caused by a missing tool. They come from a missing control at one crossing point (a remote-access path with no second factor), a signal that was seen and not acted on, a flat network that let one credential reach everything, and recovery that depended on systems nobody could restore. Pattern One puts a hard boundary round the smallest set of systems that must keep working, and builds that boundary so the decisions are cheap and the recovery is rehearsed.

**The pattern in one paragraph.** Identify the **vital estate**: the minimum set of systems and enabling services needed to deliver the minimum viable service. Wrap it in a deny-by-default boundary with a single **DMZ**. All remote access, from corporate staff and suppliers alike, ends at one **gateway** in that DMZ, which enforces phishing-resistant MFA, time-bound grants, session recording and a kill switch. Give the vital estate its **own identity, time, naming and licence services** so it never depends on the corporate directory. Put the **isolation control inside the vital estate** so an attacker cannot undo it. Wire detection to **pre-agreed graduated isolation levels** so acting costs minutes, not a meeting. Keep **immutable, offline, per-site backups, spares and printed playbooks**, and prove a complete rebuild on a schedule. Add **compensating controls on the corporate side** for the data the boundary does not cover.

**Design goal.** Do everything practical to prevent a repeat of the replayed incident's five harms. Each is an outcome goal with measured indicators, and the pattern is signed off against all five, not against a control checklist alone.

| Goal | Outcome to prevent | How the pattern pushes on it (prevent, detect, contain, recover) | Headline indicator |
|---|---|---|---|
| O1 Unauthorised access | An outsider logs in with a stolen or guessed privileged credential and moves freely | Phishing-resistant MFA on every administrative logon and every remote path, corporate included (HR-16). One gateway, nothing else reachable (HR-01). Tiered admin (HR-17). Auto-disable and review on first block (HR-02). Segmentation. | Paths without phishing-resistant MFA: 0 |
| O2 Data exfiltration | Bulk data leaves the estate unseen | Allow-listed egress from the vital estate (HR-11). Default-deny egress from corporate servers (HR-18). Encryption of the most sensitive datasets with separately held keys (HR-20). Share hygiene and data minimisation (HR-06, HR-15). Bulk-read and volume alerts (DR-06, DR-15). | Unreviewed bulk egress events: 0. Time from egress start to alert: minutes |
| O3 Outage | The estate is encrypted or destroyed and users are locked out | Hardened, segmented, allow-listed estate with server defence at parity (HR-13). Immutable backups the attacker cannot reach (HR-05). Patching and scanning (HR-19). Isolation that protects the vital estate while the rest is dealt with. | Share of vital systems reachable by a corporate credential: 0 |
| O4 Recovery delay | Rebuild takes months because nothing can be restored | Offline store, spares, printed packs, timed rebuild SLOs, legacy ring-fenced and rebuild-tested (HR-07). | Vital systems with a passed rebuild test in 12 months: 100% |
| O5 Loss of service | The organisation cannot deliver its minimum viable service | Vital estate declared and kept running on local services, manual procedures per crossing process, out-of-band comms, 90-day isolation readiness. | Minimum viable service continuity under L3 exercised: yes |

**Ten design decisions.**

| # | Decision | Why (short) |
|---|---|---|
| D1 | One remote-access gateway, no other path into the vital estate. | A control enforced at one choke point does not depend on every server being configured correctly. |
| D2 | The gateway keeps its own phishing-resistant credential registry, not the corporate IdP. | MFA must keep working, and be trusted, when corporate identity is down or compromised. |
| D3 | Vital estate runs its own identity, time, naming, licence and log services. | Isolation is only real if nothing vital depends on the outside. |
| D4 | The isolation control and its management plane sit inside the vital estate. | Isolation that can be reversed from outside is not isolation. |
| D5 | Detection triggers are bound to isolation levels in advance. | A signal seen and then dismissed was the decisive failure in the replayed incident. |
| D6 | A blocked or suspicious privileged account is not re-enabled until a review closes. | The replayed attacker was unblocked the same day after a password reset. |
| D7 | Egress from the vital estate is allow-listed to log copies and verified updates only. | A 440GB burst could not leave a vital estate that has no route for it. |
| D8 | Logs are copied to a write-once store the estate cannot rewrite. | Anti-forensic clean-up defeated the investigation in the replayed incident. |
| D9 | Backups are immutable, offline, per site, hash-verified, with spares pre-positioned. | Servers were destroyed, not just encrypted, so there was nowhere to restore to. |
| D10 | Rebuild is a timed, rehearsed runbook, and legacy that cannot be rebuilt is ring-fenced and risk-owned. | Recovery time was set by the worst unsupported legacy dependency. |

**Questions an SRE will ask first.**

| Question | Short answer | Where |
|---|---|---|
| Where does MFA happen? | At the gateway, with FIDO2 keys or smartcards, for every session crossing into the vital estate. Never per server. | C04, [6.4](#64-c04-remote-access-gateway) |
| Is SSO allowed? | On the corporate side, yes. The vital estate must not depend on it. | C05, [5.6](#56-identity-model) |
| How is isolation triggered? | By graduated levels L0 to L3 with pre-agreed triggers, owners and time targets. L1 may be automated. L3 needs a human. | [5.7](#57-graduated-isolation-model), [6.9](#69-c09-isolation-control) |
| What leaves the vital estate? | Log copies and nothing else, through one export path. | F5, [6.3](#63-c03-boundary-zones-and-flow-policy) |
| What do I restore from? | An offline store at each site, plus spares, plus a printed playbook. | C10, [6.10](#610-c10-offline-store-spares-and-rebuild) |
| What is not covered? | Ordinary corporate file shares and the people holding valid access. C13 adds compensating controls but cannot make them vital. | [5.10](#510-residual-risk), C13 |
| How do I automate delivery? | Use the manifest, work packages and test specs in [section 11](#11-automation-interface). | [11](#11-automation-interface) |

## 2. Scope, sources and conventions

### 2.1 What this document contains

It is written to be read on its own. Everything an engineer or an automation agent needs from the underlying material is restated here in paraphrase. The three inputs, for traceability only:

| Code | Input | Used for |
|---|---|---|
| OT | ASD *Essentials for OT* (2026) | 34 actions, domains, phases. These are the hard requirements. |
| CIF | ASD *CI Fortify: guidance for Australian critical infrastructure service continuity and resilience* (2025) | Three preparation steps and two actions (isolate for 3 months, prove a rebuild). |
| BLR | British Library, *Learning lessons from the cyber-attack: British Library cyber incident review*, 8 March 2024, with later ICO and press material | The incident used to stress-test the design. |

### 2.2 Applicability profiles

ASD's actions were written for physical-process OT. Pattern One supports two profiles. Pick one per deployment and record it in the manifest.

| Profile | Use when | Reading of "vital OT" | Reading of "safety systems" |
|---|---|---|---|
| `P-OT` | Physical process: power, water, transport, manufacturing, medical. | Systems that sense or change the physical environment, plus enabling systems. | Safety instrumented and protection systems. |
| `P-MVE` | An IT-led organisation with an essential service, such as a library, registry or service desk. | The **minimum viable estate**: the smallest set of technology and process that delivers the minimum viable service, plus its enabling systems. | Building, environmental, fire, door and personnel-safety systems. |

The replay in [section 7](#7-counterfactual-stress-test) uses `P-MVE`. Where a requirement is written in OT terms, `P-MVE` is an interpretation, not ASD's text.

### 2.3 Conventions

- **Requirement IDs.** `PRO-13` and similar are ASD action identifiers. They are for traceability and do not set order of work. `CIF-P1` to `CIF-P3` are the three CI Fortify preparation steps. `CIF-A1` and `CIF-A2` are its two actions. `HR-01` onward are **hardening requirements** added by this pattern because the incident replay exposed a gap that the ASD actions leave open.
- **Component IDs.** `C01` to `C14` ([5.4](#54-components)). **Flow IDs** `F1` to `F8`. **Zone IDs** `Z0` to `Z9`. **Outcome goals** `O1` to `O5` ([section 1](#1-at-a-glance)). **Detection rules** `DR-01` onward. **Tests** `T01` onward. **Work packages** `WP-01` onward.
- **Keywords.** MUST and SHOULD are used as in RFC 2119, but only inside this pattern. MUST on an ASD-derived requirement means the pattern treats it as a non-negotiable design input, not that ASD mandates it.
- **Scope** is `OT` (mostly the OT or platform team acts) or `IT+OT` (both teams act). A suggested split. ASD assigns no roles.
- **Attack stages** `K1` to `K9` are defined in [3.2](#32-attack-chain-k1-to-k9). **Effect** is `Prevent`, `Detect`, `Contain`, `Recover`, `Weak` or `None`. **Confidence** is `H`, `M` or `L`.
- **Confirmed** means the Library's review states it. **Assessed** means the review says it is the likely explanation but cannot prove it.
- Dates are 2023 unless stated. Targets marked *(default)* are starting values, not ASD figures.

## 3. Design basis

### 3.1 The incident, as used for stress-testing

| Item | Fact | Status |
|---|---|---|
| Actor | Ransomware claimed by the Rhysida group. The Library paid nothing and did not engage. The data was auctioned and published. | Confirmed |
| Entry | Likely compromise of privileged credentials against a Terminal Services server built in February 2020 for external partners and internal administrators. It was internet-reachable and had no MFA. MFA covered cloud applications from 2020 but the on-premises domain, machine logon and servers were scoped out for practicality, cost and programme impact. The risk was logged and perhaps under-appraised. | Assessed |
| First signal | Hostile activity from 23:32 on Wed 25 Oct. Monitoring blocked it at 00:21 on Thu 26 Oct. After a scan, log review and password reset the account was unblocked the same day. Believed in hindsight to be reconnaissance. | Confirmed (timeline), assessed (intent) |
| Dwell | About 56 hours from first evidence to the outage being noticed. | Confirmed |
| Theft | About 600GB, just under half a million documents. About 60% was wholesale copies of Finance, Technology and People drives. About 40% was keyword-driven (for example "passport", "confidential"), including staff personal-use drives. Native admin utilities were used to back up 22 databases, which were then taken. About 440GB was seen leaving at about 01:30 on Sat 28 Oct by the upstream network provider. | Confirmed |
| Impact | Declared a major incident at 07:35 on Sat 28 Oct when a technician could not reach the network. Much of the server estate was encrypted or destroyed, anti-forensic clean-up was used, all users were locked out. A different endpoint product stopped encryption on laptops and desktops. Older defensive software on servers could not resist. | Confirmed |
| Response | Crisis plan invoked 09:15. Gold team met by WhatsApp video at 10:00 because email was down. National cyber centre attended at 14:00. | Confirmed |
| Survivors | Cloud email, finance, HR and payroll, and door and building systems were largely unaffected. Secure copies of digital collections and metadata existed but needed integrity validation and somewhere to restore to. | Confirmed |
| Recovery | Searchable catalogue back on day 79 (15 January 2024). Infrastructure rebuild targeted for about day 170. Recovery still described as gradual and incremental more than a year on. Unsupported legacy applications, including the library services platform, could not be restored as they were. | Confirmed |
| Regulator | The UK ICO decided in April 2025 not to investigate further and recommended comprehensive MFA, regular vulnerability scanning and timely patching. | Confirmed |

### 3.2 Attack chain K1 to K9

| Stage | What happened |
|---|---|
| K1 Initial access | Privileged credentials used against the Terminal Services server. No MFA on the on-premises domain. |
| K2 Recon and first block | Suspect activity blocked, then the account was unblocked after a password reset. |
| K3 Dwell, privilege, persistence | About two days inside a flat, complex legacy network. |
| K4 Collection | Wholesale share copies, keyword theft, 22 database backups using native utilities. |
| K5 Exfiltration | About 600GB total, 440GB in one burst. |
| K6 Impact | Encryption and destruction of servers, anti-forensics, lockout. |
| K7 Response | Crisis plan, out-of-band meeting, external responders, no ransom. |
| K8 Recovery | Unrestorable legacy, no infrastructure to restore to, integrity validation, phased rebuild. |
| K9 Data harm | Data auctioned and published. Individuals notified. Regulator engaged. |

### 3.3 What the incident teaches the design

The Library's review lists 16 lessons. The ones that change a design are below, with the hardening requirement each produces. Lessons 11 to 13, 15 and 16 (board awareness, training, wellbeing, peer collaboration, standards) are handled through governance (C01) and site resilience (C12).

| Lesson | Design consequence | Requirement |
|---|---|---|
| 1 Enhance network monitoring | Sensors designed in on both sides of every boundary, not retrofitted onto a topology that limits tool coverage. | DET-02, HR-04 |
| 2 Retain on-call external expertise | Standing incident-response retainer with pre-agreed access method. | HR-09 |
| 3 MFA on all internet-facing endpoints, including supplier endpoints | No endpoint is internet-reachable except the gateway. Supplier access is gateway-only. | PRO-13, PRO-20, HR-01 |
| 4 Deep review after even the smallest intrusion signal | Block events on remote-access hosts or privileged accounts open a review, and the account stays blocked until it closes. | HR-02 |
| 5 Segmentation | Zones, deny-by-default, safety and test segments. | PRO-18 |
| 6 Practise business continuity for total outage | Exercises assume corporate identity, email and file shares are gone. | RES-01, GOV-07 |
| 7 Holistic cyber-risk view | Operationally accepted risks are escalated and modelled in aggregate. | HR-08 |
| 8 and 9 Manage lifecycles, prioritise legacy | Legacy register with ring-fencing, rebuild test and exit date. | GOV-14, HR-07 |
| 10 Prioritise recovery with security | Immutable offline backups, spares, timed rebuild SLO. | PRO-10, REC-02, HR-05 |
| 14 Review personal use of IT | No personal-use storage on the corporate network. Share hygiene and retention limits. | HR-06 |

## 4. Requirements

### 4.1 Hard requirements from ASD Essentials for OT

Thirty-four actions. "Required" paraphrases ASD. "Pattern One response" says how this design satisfies it. Scope is a suggested split.

#### 4.1.1 Governance and culture

| ID | Required | Pattern One response | Scope |
|---|---|---|---|
| GOV-01 | Define executive and board accountabilities for OT cyber risk. Set, monitor and adjust risk appetite. Review at a defined cadence. | Named accountable executive and a risk appetite statement in C01. Calendar of reviews. Aggregate-risk review (HR-08) feeds the board. | IT+OT |
| GOV-04 | Enough skilled people and resources to operate, monitor, maintain and manage the controls. Responsibilities in role descriptions. | RACI per component (6.1). Role descriptions name OT security duties. On-call roster for the isolation decision. | IT+OT |
| GOV-08 | Executive accountability for AI use, governance and risk. | The GOV-01 owner, or a named AI owner, signs off any AI tool that touches vital estate data, logs or change. Default stance: no AI agent holds standing credentials in the vital estate. | IT+OT |
| GOV-10 | Treat OT system information, and outside systems critical to OT, as high-value. Prevent public disclosure of OT device installation details. Require third parties to do the same. | Contract clauses. Periodic review of tenders, case studies and internet exposure. Asset register classified as high-value. | IT+OT |
| GOV-11 | Assess and manage supply-chain risk for hardware, software and services. Confirm essential-service providers understand vital OT and can meet agreed prioritised support. Use only trustworthy suppliers. | Priority-support terms in contracts. Supplier evidence on file. Supplier endpoints that connect through the gateway meet a posture baseline (6.4). | IT+OT |
| GOV-14 | Identify, assess and manage risk of legacy and unsupported systems that stay operationally critical until removed or replaced. | Legacy register with owner, risk, compensating controls, rebuild-test status and exit date (6.2). Ring-fencing rules (HR-07). | IT+OT |
| GOV-07 | Regularly exercise isolation and sustained isolated operation: decision-making, threat hunting before reconnection, safe removal of isolation, operating for the defined period, artefact capture, staff movement in degraded communications. | Exercise calendar and scenarios in C01. Start with one segment, then widen. Tests T06 and T12. | IT+OT |
| PRO-14 | Awareness training tailored to how personnel interact with OT, updated regularly. | Role-based content for operators, engineers, contractors, executives. | OT |

#### 4.1.2 Visibility and response

| ID | Required | Pattern One response | Scope |
|---|---|---|---|
| IDE-01 | Approved asset inventory with automated discovery of new or changed assets. Record location, role, criticality, dependencies, known vulnerabilities, compensating controls. Treat infrastructure, OS, applications, identities, credentials and data as distinct assets. | C02: one versioned register fed by passive discovery on SPAN or TAP feeds and reconciled with site walk-downs. | IT+OT |
| IDE-02 | Identify and document vital OT and the enabling systems it depends on, including those outside OT. | C02 dependency graph built from each critical service and its minimum viable product. Traces power, network, time, naming, identity, licences, supplier access, cloud. | IT+OT |
| IDE-04 | Analyse the attack surface, boundaries and connectivity, including the points through which complete isolation can be enacted. Review continuously. | Numbered, owned crossing points in C02 and C03. Every crossing is a row in the flow policy. | IT+OT |
| IDE-05 | Identify and document safety components and the connectivity and dependencies between safety systems. | One end-to-end drawing per safety function in C02. | OT |
| IDE-06 | Identify the communication and alerting infrastructure that carries safety functions to external alarm systems. Assure those paths when communications are degraded or unavailable. | Alarm-path register in C02 and test T19 with normal communications off. | OT |
| RES-01 | Update continuity plans for isolation impact. Documented, tested, approved OT incident procedures. Per-site copies of playbooks, drawings, instructions, break-glass secrets, keys and contacts, held independently of the systems being recovered. | C12 printed and offline pack per site, refreshed after every exercise. Plans assume total outage of corporate systems. | IT+OT |
| RES-05 | Alternative site-to-site and site-to-staff communications for degraded conditions. A process to get the right staff to the right site when isolation is enacted. Forensic artefact collection built into response plans, for offline analysis in pre-approved areas. | C12 out-of-band channel that does not use the vital estate or corporate email. Pre-approved offline analysis location. | IT+OT |
| RES-03 | Establish, maintain and exercise a plan to rapidly disconnect remote access when malicious activity is found. | C04 kill switch at the gateway. Timed in T05. | IT+OT |
| RES-02 | A process for personnel to raise an OT cyber concern, independent of systems outside OT. | C12 phone or radio route to the control room, plus an on-site paper log. | IT+OT |
| REC-02 | Recover, without supplier support, any system that cannot acceptably stay offline, at least to a minimum viable service. Include a plan to replace key OT devices after destructive attacks. | C10 spares, runbooks and offline store. Timed rebuild tests (T08). Device replacement plan with lead times. | OT |
| DET-01 | Host-based logging on operator, engineering and server systems in OT. Collection, query and investigation stay available when systems outside OT are down. | C07 collector and search inside the estate with its own storage. Copies out only through F5. | OT |
| DET-02 | Continuous traffic capture and monitoring on both sides of every OT-connected DMZ boundary. Monitor traffic between OT segments with high signal-to-noise detection. Alert on control protocols crossing boundaries unexpectedly. | C07 passive sensors on mirror ports. Baselines first, then alerts (DR-04 to DR-06). | OT |
| DET-04 | Record all remote sessions (user, timestamp, target). Monitor for deviations from validated patterns. | C04 session recording. C07 baselines by user and target (DR-03). | OT |

#### 4.1.3 Identity and access

| ID | Required | Pattern One response | Scope |
|---|---|---|---|
| PRO-13 | Phishing-resistant MFA for users authenticating across a perimeter into OT, or from any network not under sole OT administrative control. Unique credentials per device and account. Change default, supplier and simple passwords before commissioning or replacement, with compensating controls where unique credentials are unsupported. Confirm break-glass accounts and their secrets work for admin access during isolation. | C04 enforces FIDO2 or smartcard MFA against a gateway-owned registry. C05 holds unique device credentials in a vault. Credential change is a commissioning gate. Sealed break-glass per site, tested in T11. | IT+OT |
| PRO-12 | Grant, track and periodically review approval of all remote access users, using secure protocols and minimum access. Distinct administrative or privileged roles on unique accounts. | Grants are tickets with owner, target, window. Access reviews on a set cadence. Named admin accounts separate from daily accounts. | IT+OT |
| PRO-05 | Manage supporting infrastructure from a dedicated management network inside the most critical network it connects to. Admin, engineering and troubleshooting access only from dedicated, hardened environments isolated from unprivileged workloads, in a segment of equal or greater trust. | C06 privileged admin workstations in zone Z8. No email or browsing. | OT |

#### 4.1.4 Connectivity and isolation

| ID | Required | Pattern One response | Scope |
|---|---|---|---|
| PRO-20 | Remote access is never routed directly into OT. Terminate all traffic in the OT DMZ before the next hop. Time-bound grants, no permanent connections, disconnect after inactivity. Notify local operators of authorised remote maintenance or supplier activity. | C04 brokered sessions only, no tunnelling. Just-in-time grants. Idle timeout. Site notification on session start. Always-on supplier VPNs removed. | OT |
| PRO-18 | OT talks to other networks only over explicitly approved pathways. Each service can sit in its own segment or enclave. Isolate OT sites and business function zones, with policy-driven DMZ communication. Segment safety systems at a network boundary, not by device configuration alone, and protect them from change from outside the safety boundary. Isolate non-production from production and from each other. | C03 zones and flow policy, deny by default. Safety zone Z6 and test zone Z7 are separate. | OT |
| PRO-19 | DMZs isolating OT perimeters from all networks not under sole administrative control. Documented isolation procedures with physical identification of cables and equipment. Isolation points manageable only from within vital OT. Maintain the capability to isolate vital OT and sustain safe operation for a defined period, and verify isolation on enactment and throughout. Services vital OT depends on run independently, with separate software, credentials, storage, policy and servers. | C03 DMZ. C09 isolation control inside the estate. C05 local services. Labelled cables and patch points. Continuous verification probes. | IT+OT |
| PRO-15 | Site access controls and a safe operator environment that keep working degraded or isolated. Physical security where physical access poses heightened risk. Disable unused physical ports and removable-media interfaces where continuity allows. | C12 badge or key control that works offline. Port blockers. A controlled media-scanning station. | OT |
| PRO-01 | Size and configure new network devices so traffic capture can be enabled without later configuration change. Sanitise and securely dispose of hardware, including devices returned to suppliers, using trusted onsite or domestic disposal. | Procurement spec requires mirror capacity. Disposal procedure with certificate. | IT+OT |

#### 4.1.5 Harden, maintain and recover

| ID | Required | Pattern One response | Scope |
|---|---|---|---|
| PRO-04 | Detect and respond to configuration changes in OT and its DMZs, including name-resolution records. Approved baselines that disable unneeded ports, services, insecure settings and weak protocols, prevent unauthorised name-resolution changes, monitor access to exposed services, and bring updatable critical OT to the same baseline as IT equivalents. Harden new control software where it does not degrade availability or safety. | C08 golden baselines per device class. C07 change alerts on configuration, DNS and hosts records (DR-08). Server-side defence at parity with endpoints. | OT |
| PRO-06 | Patch within defined risk-based timeframes. Record each asset that cannot or will not be patched, and why. Compensating protections. A register with reason, protections, accepted residual risk and accepting authority, reviewed on a cadence and when exposure changes. | C08 exceptions register in the same system as the asset register. | IT+OT |
| PRO-07 | Only approved, integrity-verified software executes where supported. Exceptions minimised, risk-accepted, time-bound and reviewed. | C08 application allow-listing on operator, engineering and server systems. Native admin tools allow-listed by role and context (HR-03). | OT |
| PRO-10 | Regularly test rebuild, backup and restoration against RTO and RPO, including rebuilding without backups. Back up firmware, configuration, licence, calibration, project and logic files, and supplier images. Hold them per site, isolated from network access, on a schedule matched to criticality, restorable to a common point in time. | C10 offline store, immutable, hash on write and restore, restore tests on spare hardware. | OT |
| PRO-16 | Identify, test and resolve third-party dependencies that would fail under isolation (licensing, activation, updates, supplier support, hardware-bound licences). Verify integrity and provenance of assets, software and updates, and record origin and handling history. | C11 dependency test that blocks outbound access and records what stops. Updates staged and verified in the DMZ. | IT+OT |

### 4.2 Hard requirements from CI Fortify

| ID | Ask | Pattern One response |
|---|---|---|
| CIF-P1 | Keep an up-to-date inventory of OT assets and enabling systems with type, role, location, dependencies, classified by function and criticality, kept current across the lifecycle. | C02 (IDE-01). |
| CIF-P2 | Define critical services, then decide which systems must stay functional to deliver them, considering business impact and technical dependencies. Not all OT is vital. Decide per service. | C02 vital-estate declaration (IDE-02). |
| CIF-P3 | Identify the isolation points once vital systems are known. | C02 and C09 (IDE-04, PRO-19). |
| CIF-A1 | Be able to isolate vital OT and enabling systems from the internet and all other networks, corporate and third-party included, for **3 months** while critical services run. Have a graduated plan with thresholds. Expect broken business processes and write the manual completion for each cross-network flow. | C09, 5.7, 6.9, manual procedure catalogue in C12. |
| CIF-A2 | Prove you can rebuild vital OT and enabling systems completely and rapidly from **offline, known-good, tested** backups of firmware, configuration and processes. Decide spares and where they sit. Define the minimum operating state. | C10, 6.10, T08. |

### 4.3 Hardening requirements added by this pattern

These are not ASD actions. Each closes a gap the incident replay found in the ASD-only design ([section 7](#7-counterfactual-stress-test)). They are suggested good practice.

| ID | Requirement | Gap it closes | Component |
|---|---|---|---|
| HR-01 | No system outside the gateway MAY be reachable from the internet or from a supplier network. Supplier endpoints connect only through the gateway and MUST pass a device posture check. | Internet-reachable server with no MFA. Supplier endpoint compromise. | C03, C04 |
| HR-02 | A block, quarantine or lockout event on a remote-access host or a privileged account MUST open a review automatically and trigger isolation level L1. The account MUST stay disabled until the review closes. A password reset alone MUST NOT re-enable it. | Block at 00:21 followed by same-day unblock. | C07, C09 |
| HR-03 | Native administrative tools able to dump databases or bulk-copy data (database backup utilities, archive tools, remote copy tools) MUST be allow-listed by role and source, and bulk use MUST raise an alert. | 22 databases backed up with native utilities then stolen. | C08, C07 |
| HR-04 | Detection coverage MUST be designed in, not inferred. Every crossing point and every vital-estate segment has a sensor or a documented reason it does not. Sensor silence is itself an alert. | Monitoring limited by a complex legacy topology. | C07 |
| HR-05 | Backups MUST be immutable and offline, kept in at least four copies on three media types, two locations, with at least one air-gapped or write-once, and one hot copy for fast restore. Backup administrative credentials MUST NOT be usable from the corporate network. | Servers destroyed. Backups existed but nowhere to restore. | C10 |
| HR-06 | Corporate shares MUST have owners, classification, retention limits and egress monitoring. Personal-use storage on the corporate network MUST be prohibited. Bulk read patterns MUST alert. | 60% wholesale share copy and 40% keyword theft including personal drives. | C13 |
| HR-07 | Every legacy system that is on the vital estate path MUST have a rebuild test result, a documented manual fallback, an exit date, and an isolation ring-fence (own segment, no inbound from corporate, no outbound except named flows). | Unrestorable unsupported applications drove recovery time. | C02, C08, C10 |
| HR-08 | Risks accepted at operational level MUST be escalated and modelled in aggregate on a defined cadence. A scope-out of a perimeter-crossing control (for example MFA) MUST be a board-visible decision with an expiry. | MFA scope-out logged but under-appraised. | C01 |
| HR-09 | An external incident-response retainer MUST exist with pre-agreed access method that works with the vital estate isolated. | No standing external expertise. | C01, C12 |
| HR-10 | The gateway MUST have a high-availability pair in separate failure domains and a documented emergency path that is physically on site. | Gateway becomes a single point of failure. | C04 |
| HR-11 | Egress from the vital estate MUST be allow-listed. Egress volume alerts MUST also exist on the corporate edge, and the organisation SHOULD agree upstream-provider alerting for unusual volumes. | 440GB left unseen for about six hours before the outage was noticed. | C03, C07, C13 |
| HR-12 | Logs from the vital estate and gateway MUST be copied to a store that the estate cannot modify or delete, and log-source silence MUST alert. | Anti-forensic clean-up. | C07 |
| HR-13 | Server-side endpoint protection MUST be at parity with endpoint protection, or the exception MUST be in the exceptions register with a compensating control. | Older server software could not resist, while newer endpoint software did. | C08 |
| HR-14 | Incident plans MUST cover staff and user wellbeing and the communications trade-off between tight control and keeping people informed. | Review lessons on wellbeing and communications. | C12 |
| HR-15 | The number of data copies on the network MUST be minimised. Manual transfers between systems SHOULD be replaced or logged, and copies expire. | Manual transfers between old applications left extra copies of personal data. | C13 |
| HR-16 | Phishing-resistant MFA MUST protect every administrative logon and every remote or internet-reachable path, **in corporate IT as well as the vital estate**, including domain logon and servers. Scoping a path out for cost or programme reasons is not allowed. Where a system cannot do MFA, it MUST sit behind a gateway that does. | MFA was scoped out of the on-premises domain, machine logon and servers. | C04, C13 |
| HR-17 | Corporate server and directory administration MUST be tiered: admin only from dedicated admin hosts, separate admin accounts, no admin rights on daily accounts. Third-party privileged access MUST use just-in-time privileged access management with recording. | One privileged credential reached a flat network. | C06, C13 |
| HR-18 | Corporate servers and database tiers MUST have default-deny egress. They reach only named destinations, through a proxy. Bulk transfers from the server tier MUST alert or block. | 440GB left the estate in one burst. | C13, C07 |
| HR-19 | Vulnerability scanning and patching MUST cover corporate and vital estates, with an internet-facing inventory, risk-based timeframes and exceptions in the register. | Regulator recommended regular scanning and timely patching. Legacy and unpatched server defences. | C08, C13 |
| HR-20 | The highest-sensitivity datasets MUST be encrypted with enhanced controls and keys held outside the file-server trust domain, and MUST NOT sit on general shares. | In the real incident the most heavily encrypted dataset was not compromised. Ordinary shares were. | C13 |

## 5. High-level design

### 5.1 Design principles

| # | Principle | Consequence for the design |
|---|---|---|
| P1 | Protect the minimum, not everything. | Define the vital estate first. Put the strongest boundary round it. Treat the rest as a compensating-control problem (C13). |
| P2 | Enforce at choke points. | One gateway, one export path, one isolation control. Fewer places to get wrong, fewer places to test. |
| P3 | Nothing vital depends on the outside. | Identity, time, naming, licences, logs, updates and recovery material all have a local home. |
| P4 | Pre-decide, then act fast. | Triggers, owners and time targets are agreed before the incident. L1 can be automated. |
| P5 | Assume the attacker is already inside something. | Contain with segmentation. Detect on both sides of every boundary. Keep evidence where the estate cannot rewrite it. |
| P6 | A design is not evidence. | Every requirement has a test. Every test leaves an artefact. Recovery claims are only as good as the last passed rebuild. |
| P7 | Isolation is an availability event too. | Every isolation level has manual procedures, drills and a way back. |
| P8 | Machine-readable by default. | Registers, policies, tests and targets are data, so delivery and checking can be automated ([section 11](#11-automation-interface)). |

### 5.2 Context

```mermaid
flowchart LR
  subgraph Z0["Z0 Outside"]
    NET["Internet"]
    SUP["Suppliers and partners"]
    PEER["Other sites"]
    IR["External IR retainer"]
  end
  subgraph Z1["Z1 Corporate IT"]
    IDP["Corporate IdP and SSO"]
    BIZ["Staff devices, file shares, business systems"]
    C13["C13 Compensating controls"]
  end
  subgraph Z2["Z2 Evidence"]
    WORM["Write-once log store"]
  end
  FW1{{"Boundary firewall A: deny by default"}}
  subgraph Z3["Z3 OT DMZ"]
    GW["C04 Remote access gateway pair"]
    STG["C11 Staging and verification"]
    EXP["Export relay: logs and state only"]
    SEN["C07 Sensors"]
  end
  FW2{{"Boundary firewall B: deny by default, fail closed"}}
  subgraph VE["Vital estate: isolation boundary"]
    subgraph Z8["Z8 Privileged management"]
      PAW["C06 Admin workstations"]
      ISO["C09 Isolation control"]
      VLT["Secrets vault"]
    end
    subgraph Z4["Z4 Vital services"]
      IDS["C05 Identity, time, naming, licence"]
      LOG["C07 Collector and search"]
      REG["C02 Registers"]
    end
    subgraph Z5["Z5 Operations"]
      OPS["C08 Hardened operations systems"]
    end
    subgraph Z6["Z6 Safety"]
      SAFE["Safety systems"]
    end
    subgraph Z9["Z9 Legacy enclave"]
      LEG["Ring-fenced legacy"]
    end
  end
  subgraph Z7["Z7 Test and development"]
    TST["Non-production"]
  end
  STORE["C10 Offline store, spares, printed packs"]
  OOB["C12 Out-of-band comms and procedures"]

  SUP --> FW1
  IDP --> FW1
  BIZ --> FW1
  IR --> FW1
  FW1 --> GW
  GW --> FW2
  STG --> FW2
  FW2 --> PAW
  FW2 --> OPS
  PAW --> OPS
  OPS --> SAFE
  OPS --> LEG
  LOG --> EXP
  EXP --> WORM
  SEN -.-> LOG
  ISO -.->|"cuts"| FW2
  STORE -.->|"rebuild"| OPS
  OOB -.- VE
  NET -.-> BIZ
  PEER -.-> SUP
```

### 5.3 Zones and trust

| Zone | Name | Holds | Trust and rule |
|---|---|---|---|
| Z0 | Outside | Internet, supplier and partner networks, other sites, external IR | Untrusted. No direct route to Z3 beyond the gateway listener. No route at all beyond that. |
| Z1 | Corporate IT | Staff devices, corporate IdP and SSO, file shares, business systems | Not under OT administrative control. Treated as hostile for access decisions. |
| Z2 | Evidence | Write-once log store, long-retention evidence | Accepts log copies in. Nothing in the vital estate can modify or delete. Administered from outside the vital estate. |
| Z3 | OT DMZ | Gateway pair, staging, export relay, passive sensors | Terminates all sessions and transfers. Hardened and patched. Nothing in Z3 holds standing credentials to Z4 to Z9. |
| Z4 | Vital services | Identity, time, naming, licence, collector and search, registers | Runs independently of Z1 (separate software, credentials, storage, policy, servers). |
| Z5 | Operations | The systems that deliver the minimum viable service: SCADA, HMI, engineering, or service platform and catalogue | Application allow-listing, baselines, change detection. |
| Z6 | Safety | Safety and protection systems, or building safety systems | Segmented at a network boundary. No change path from outside the site safety boundary. |
| Z7 | Test and development | Non-production | Isolated from Z5 and from each other. Protected like production if it can deploy to or hold trust in production. |
| Z8 | Privileged management | Admin workstations, isolation control, secrets vault, break-glass material | Equal or higher trust than anything it manages. No email or browsing. |
| Z9 | Legacy enclave | Unsupported but operationally critical systems | Own segment. No inbound from Z1. No outbound except named flows. Rebuild-tested. Exit-dated. |

### 5.4 Components

| # | Component | Purpose | Main requirements |
|---|---|---|---|
| C01 | Governance, risk and exercise programme | Accountability, risk appetite, aggregate risk, suppliers, training, exercises, retainer | GOV-01, GOV-04, GOV-07, GOV-08, GOV-10, GOV-11, GOV-14, PRO-14, HR-08, HR-09 |
| C02 | Registers | Asset, dependency, vital-estate, crossing-point, safety-path, remote-path, legacy and exceptions registers, one versioned source | IDE-01, IDE-02, IDE-04, IDE-05, IDE-06, CIF-P1 to P3, HR-07 |
| C03 | Boundary, zones and flow policy | Deny-by-default firewalls, zones, DMZ, egress allow-list | PRO-18, PRO-19, PRO-01, HR-01, HR-11 |
| C04 | Remote access gateway | The only session path in. MFA, grants, recording, kill switch, HA pair | PRO-13, PRO-20, PRO-12, DET-04, RES-03, HR-01, HR-10, HR-16 |
| C05 | Vital identity and local services | Identity, time, naming, licence, device credential vault, break-glass | PRO-13, PRO-19 |
| C06 | Privileged admin environment | Dedicated hardened admin workstations and management network | PRO-05, PRO-12, HR-17 |
| C07 | Detection, logging and trigger engine | Sensors, collector, search, write-once copy, detection rules, level triggers | DET-01, DET-02, DET-04, PRO-04, HR-02, HR-04, HR-11, HR-12 |
| C08 | Hardened vital estate | Baselines, allow-listing, patch and exceptions, safety segment, lifecycle, legacy ring-fence | PRO-01, PRO-04, PRO-06, PRO-07, PRO-18, HR-03, HR-07, HR-13 |
| C09 | Isolation control | Mechanism, verification and levels L1 to L3 | PRO-19, CIF-A1, GOV-07, HR-02 |
| C10 | Offline store, spares and rebuild | Immutable offline backups, hashes, spares, printed packs, rebuild runbooks | PRO-10, REC-02, CIF-A2, RES-01, HR-05, HR-07 |
| C11 | Staging and supplier dependency management | Verified updates, provenance, dependency tests under isolation | PRO-16, GOV-11 |
| C12 | Site resilience | Out-of-band comms, physical and media controls, incident reporting, manual procedures, wellbeing | RES-01, RES-02, RES-05, PRO-15, IDE-06, HR-09, HR-14 |
| C13 | Corporate-side hardening and compensating controls | MFA and tiered admin in corporate IT, server egress default-deny, scanning and patching, sensitive-data encryption, share hygiene, DLP, egress monitoring, personal-storage ban, data minimisation | HR-06, HR-11, HR-15, HR-16, HR-17, HR-18, HR-19, HR-20 |
| C14 | Evidence and automation pipeline | Collects test output, drift checks, generates evidence packs | All (verification) |

### 5.5 Flows

Default is deny. The only permitted flows are below. Anything else is a defect, and DR-05 alerts on it.

| Flow | From | To | Allowed as | Requirements |
|---|---|---|---|---|
| F1 | Z1 corporate staff | Z3 gateway | Gateway session: MFA, grant, recording, time-bound | PRO-13, PRO-20, DET-04 |
| F2 | Z0 supplier | Z3 gateway | Gateway session under an approved, time-limited grant and posture check | PRO-12, PRO-20, HR-01 |
| F3 | Z3 gateway | Z4, Z5, Z8 (named targets) | Brokered admin protocols. Session ends in the DMZ first | PRO-20 |
| F4 | Z3 staging | Z4, Z5 | Verified updates only | PRO-16 |
| F5 | Z4 collector | Z3 export relay, then Z2 | Log copy, one way | DET-01, HR-12 |
| F6 | Any | Z4 to Z9 | None (default deny) | PRO-20, PRO-19 |
| F7 | Z3 staging | Z0 vendor repositories | Pull of approved packages by allow-listed destination, outside the estate | PRO-16 |
| F8 | Z8 isolation control | Z3 export relay | Signed isolation-state beacon, one way, no content | PRO-19 |

### 5.6 Identity model

Corporate staff keep single sign-on on the corporate side. The vital estate does not trust the corporate directory and does not federate with it.

| Population | Identity store | Authentication | Note |
|---|---|---|---|
| Corporate staff, IT systems | Corporate IdP with SSO | Per IT policy | Reasonable choice on the IT side. Out of scope for the vital estate. |
| Staff and suppliers reaching the vital estate remotely | Their own identity for approval, then a **gateway-owned credential registry** | FIDO2 key or smartcard enrolled to the gateway, verified identity at enrolment | Works if the corporate IdP is down or compromised. Decision D2. |
| Operators and engineers on site | Directory hosted in Z4 | Where the platform supports it. Unique accounts, no shared logins | Platform limits are compensated at the gateway and by segmentation. |
| Administrators | Admin accounts in the Z4 directory, separate from daily accounts | Phishing-resistant, from Z8 workstations only | Standing admin rights are not granted. Elevate per task. |
| Devices and services | Vault in Z8 | Unique credential per device. Rotation at commissioning and after any suspected exposure | Defaults changed before service. |
| Break-glass | Local accounts, secrets sealed per site | Two-person unseal | Tested in exercises. Re-sealed and rotated after use. |

**Design rule.** If the corporate IdP disappears, people on site can still log in to the vital estate, and remote access can still be authorised by the gateway registry.

### 5.7 Graduated isolation model

The levels are an illustrative design, not ASD text. Authorities are roles, not people. Time targets are defaults.

| Level | State | Triggers (detection rule IDs in [6.7](#67-c07-detection-logging-and-trigger-engine)) | Actions | Authority to enact | Target to enact *(default)* |
|---|---|---|---|---|---|
| L0 | Normal | None | All approved flows open and monitored | n/a | n/a |
| L1 | Restricted | DR-02 block or lockout on remote-access host or privileged account. DR-01 repeated failed MFA over threshold. DR-03 session outside baseline. Heightened threat advice. | Disable the affected account and session class. Suspend supplier sessions. Tighten DMZ policy. **Open an in-depth review. The account stays disabled until the review closes (HR-02).** | Automatic, with duty officer notified | 5 minutes to enact, 15 minutes to review opened |
| L2 | External cut | DR-04 control protocol or lateral movement unexplained. DR-05 forbidden flow. DR-06 large unusual egress. Credible threat to corporate IT. L1 review open longer than its limit. | Close F1 and F2. Run on local services. Keep break-glass access on site only. Start artefact capture. | Duty manager | 30 minutes |
| L3 | Full isolation | Confirmed compromise in Z3 to Z9. Loss of visibility in a vital segment. Destructive activity. Crisis or conflict advice. | Enact isolation points from inside Z8. Switch to manual procedures for each crossing process. Verify isolation. Move to out-of-band communications. Move staff per plan. | Accountable executive or pre-delegated deputy | 60 minutes to verified |

**Reversal.** Only after threat hunting inside the boundary, by the same authority, with two-person approval, and with verification at each step. Reversal is a planned change, not an incident response.

**Sustained isolation readiness (90 days plus margin).** Isolation is only real if the estate can keep running for the defined period. The pipeline checks these continuously and alerts when the margin falls:

| Dependency | Check | Margin *(default)* |
|---|---|---|
| Certificates and keys | Expiry of every certificate the estate uses internally | More than 120 days |
| Licences and activation tokens | Validity of every licence, including hardware-bound | More than 120 days |
| Time | Local time source with holdover. Drift measured | Within tolerance for 120 days of holdover |
| Name resolution and directory | Local DNS and directory serve all vital names. Replication partners are inside | Full |
| Package and update source | Local mirror or staging holds what is needed for the period | Sized for 120 days |
| Log and evidence storage | Capacity for peak ingest for the period | 120 days at peak |
| Consumables and spares | Spare units, media, tokens, batteries | Per register |
| Staff | Rota covers the period with on-site presence | Per plan |
| Manual procedures | One tested procedure per crossing business process | 100% |

### 5.8 Recovery model

Recovery is designed for the case where the attacker destroyed servers and normal backups are untrusted.

| Tier | Name | What | Starting target *(default)* |
|---|---|---|---|
| R0 | Continue manually | Run the minimum viable service on manual procedures and printed packs | Immediate |
| R1 | Rebuild vital services | Rebuild identity, time, naming, licence and logging in Z4 on spares from the offline store, without the supplier | Hours |
| R2 | Rebuild operations | Rebuild each Z5 and Z9 system to its **minimum operating state** from firmware, configuration, licence, calibration, project, logic and application files | Hours to days, per system |
| R3 | Restore data | Restore data to a common point in time. Verify integrity | Days |
| R4 | Re-converge | Rejoin corporate links after threat hunting, one flow at a time | Planned |

Each vital system has a **rebuild SLO** (time to its minimum operating state) and a **last passed rebuild test** date. A claim of recoverability expires 12 months after the last passed test.

### 5.9 Observability and SLIs

| SLI | Definition | Target to set *(default)* |
|---|---|---|
| Dwell time | First evidence to declared incident, measured in exercises and real events | Minutes to hours |
| Decision latency | Signal to enacted level | L1 5 min, L2 30 min, L3 60 min |
| Kill switch time | Trigger to zero remote sessions | 5 minutes |
| Perimeter-crossing paths with phishing-resistant MFA | Paths with MFA divided by all paths | 100% |
| Paths not through the gateway | Count of reachable routes into Z3 to Z9 other than F1 to F8 | 0 |
| Corporate admin and remote paths without phishing-resistant MFA | Count across Z1 | 0 |
| Corporate server tier with default-deny egress | Servers with egress policy divided by all servers | 100% |
| Time from egress start to alert | Measured in exercises (T07, T26) | Under 5 minutes |
| Vital systems with a passed rebuild test in the last 12 months | Passed divided by all vital systems | 100% |
| Time to minimum operating state | Per vital system, last passed test | Set per service |
| Backup verification | Share of backup sets with matching hashes at last restore test | 100% |
| Log export lag | Age of newest log in Z2 | Under 5 minutes |
| Sensor coverage | Crossing points and segments with a live sensor | 100% |
| Unknown assets | Assets seen by discovery and not in the register | 0 |
| Overdue exceptions | Patch or legacy exceptions past review date | 0 |
| Isolation readiness margin | Minimum margin across 5.7 checks | At least 120 days |

### 5.10 Residual risk

What Pattern One still does not stop, and where the gap goes. Items without a component are accepted and need an owner.

| Risk | Why it remains | Mitigation |
|---|---|---|
| Data theft from ordinary corporate shares | The boundary protects the vital estate, not every file. C13 makes it much harder (MFA everywhere, tiered admin, default-deny server egress, encryption of sensitive sets, bulk-read alerts) but a determined attacker with a valid corporate session can still read what that session may read | C13 (HR-06, HR-11, HR-15 to HR-20). Residual accepted by the accountable executive. |
| Compromised compliant endpoint or supplier | Phishing-resistant MFA resists phishing, not malware on an approved device | Device posture check, session recording, baselines, least-privilege grants (C04, C07) |
| Attacker holds a valid hardware key | Valid credentials remain valid | Short grants, per-target approval, anomaly rules, rapid revocation |
| Insider or abuse of valid access | Access is legitimate until it is not | Access reviews, two-person approval for destructive actions, recording |
| Native-tool abuse by a valid admin | Allow-listing can permit the tool | HR-03 role and context limits, bulk-use alerts, session recording |
| Gateway compromise | The choke point is a high-value target | Hardened pair, patch window, separate admin path, DR-03, DR-11, emergency path |
| Isolation side effects | Patch drift, reduced external visibility, removable-media infection | Staging, media-scanning station, scheduled controlled updates, readiness checks |
| Cloud services outside the boundary | Cloud-hosted enabling systems are outside the three inputs | Decide per system: controlled narrow path, or manual procedure. Treat as an enabling-system decision in C02. |

## 6. Low-level design

Each subsection gives the component's design, specification and acceptance criteria. YAML blocks are policy intent in vendor-neutral form, not vendor syntax. Parameter values are defaults to be set per service.

### 6.1 C01 Governance, risk and exercise programme

**Roles (RACI).** R responsible, A accountable, C consulted, I informed.

| Activity | Accountable exec | Platform and SRE | Security | OT or service owner | Supplier mgmt |
|---|---|---|---|---|---|
| Vital-estate declaration | A | C | C | R | I |
| Flow policy change | I | R | A | C | I |
| Gateway grants | I | C | A | R | C |
| Isolation L1 | I | C | R | C | I |
| Isolation L2 | I | C | A | R | I |
| Isolation L3 | A | R | R | R | C |
| Rebuild test | I | R | C | A | C |
| Exceptions register | A | C | R | R | C |
| Aggregate risk review | A | C | R | C | C |

**Cadence.**

```yaml
cadence:
  board_risk_review: quarterly          # GOV-01, HR-08
  aggregate_risk_model: quarterly       # HR-08: operationally accepted risks modelled together
  access_review_remote_users: quarterly # PRO-12
  exceptions_review: quarterly          # PRO-06, GOV-14
  isolation_exercise_segment: twice_yearly   # GOV-07, T12
  isolation_exercise_full_dry_run: yearly
  rebuild_test_each_vital_system: yearly     # PRO-10, REC-02, CIF-A2, T08
  break_glass_test: every_exercise           # PRO-13, T11
  supplier_evidence_review: yearly           # GOV-11
  training_refresh: yearly                   # PRO-14
  ir_retainer_access_test: yearly            # HR-09
rules:
  scope_out_of_perimeter_control:            # HR-08
    requires: board_visible_decision
    max_duration_months: 12
    auto_expire: true
```

**Acceptance.** A named accountable executive exists. The risk appetite statement is dated within 12 months. The aggregate risk model has been run in the last quarter. The IR retainer has a tested access method that works with Z1 unavailable.

### 6.2 C02 Registers

One versioned source of truth, held in Z4, with a read-only copy per site (C10). All registers are structured data (YAML or JSON) with a schema, so checks can run on them.

| Register | Purpose | Key fields |
|---|---|---|
| Asset | IDE-01 | `id`, `type` (infrastructure, os, application, identity, credential, data), `zone`, `physical_location`, `logical_location`, `role`, `criticality`, `owner`, `dependencies[]`, `known_vulnerabilities[]`, `compensating_controls[]`, `last_seen`, `discovery_source` |
| Vital estate | IDE-02, CIF-P2 | `service`, `minimum_viable_product`, `minimum_operating_state`, `systems[]`, `enabling_systems[]` (including outside), `rebuild_slo`, `last_passed_rebuild` |
| Crossing point | IDE-04, CIF-P3 | `id`, `from_zone`, `to_zone`, `protocol`, `owner`, `flow_id`, `isolation_point` (bool), `physical_label`, `sensor_id` |
| Remote path | HR-01 | `id`, `population` (staff, supplier, partner), `owner`, `mfa_method`, `gateway_target`, `grant_policy`, `justification`, `expiry` |
| Safety path | IDE-05 | `function`, `components[]`, `connectivity[]`, `boundary_enforced_by`, `drawing_ref` |
| Alarm path | IDE-06 | `function`, `carrier`, `destination`, `degraded_mode_tested`, `last_test` |
| Legacy | GOV-14, HR-07 | `asset_id`, `reason`, `owner`, `risk`, `compensating_controls[]`, `ring_fence_zone`, `manual_fallback`, `rebuild_test`, `exit_date` |
| Exceptions | PRO-06 | `asset_id`, `reason`, `compensating_protections[]`, `accepted_residual_risk`, `accepting_authority`, `review_date`, `review_trigger` |
| Supplier dependency | PRO-16, GOV-11 | `supplier`, `dependency` (licence, activation, update, support, hardware-bound), `fails_under_isolation`, `mitigation`, `priority_support_term` |

**Vital-estate declaration (example).**

```yaml
service: public-access-to-collections
minimum_viable_product: "Catalogue search and reader registration for on-site users"
minimum_operating_state:
  description: "Read-only catalogue, manual registration, no remote e-resources"
  manual_procedures: [reader-registration, legal-deposit-intake]
systems: [library-services-platform, catalogue, reader-registration]
enabling_systems:
  inside_estate: [identity, time, dns, licence-server, log-collector]
  outside_estate: [cloud-email, cloud-hr, cloud-payroll]   # decision: manual procedure during L3
rebuild_slo: PT24H
last_passed_rebuild: null            # unset means: not proven. Fails T08.
```

**Acceptance.** Passive discovery runs on SPAN or TAP feeds and diffs against the register nightly. Unknown assets are zero or have an open ticket. Every crossing point has a flow ID and an owner. Every vital system has a rebuild test date or is flagged.

### 6.3 C03 Boundary, zones and flow policy

**Design.**

- Two firewall layers: **A** between Z0/Z1 and the DMZ, **B** between the DMZ and the vital estate. Different vendors or at least different management planes where practical. Both default deny, both fail closed.
- Firewall B management is reachable only from Z8.
- Safety zone Z6 is separated by a network boundary that does not rely on device configuration alone. Test zone Z7 has no route to Z5 to Z9.
- Egress from Z4 to Z9 is allow-listed. The only permitted egress from the vital estate is F5 and F8.
- Cables and patch points at isolation points are physically labelled, with the label in the crossing-point register.
- Mirror capacity is part of every procurement for network devices (PRO-01).

**Zone-to-zone matrix.** `-` means denied. Letters are flow IDs.

| From \ To | Z0 | Z1 | Z2 | Z3 | Z4 | Z5 | Z6 | Z7 | Z8 | Z9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Z0 Outside | - | - | - | F1 F2 (gateway listener only) | - | - | - | - | - | - |
| Z1 Corporate | - | - | - | F1 | - | - | - | - | - | - |
| Z2 Evidence | - | - | - | - | - | - | - | - | - | - |
| Z3 DMZ | F7 | - | F5 | - | F3 F4 | F3 F4 | - | - | F3 | - |
| Z4 Vital services | - | - | - | F5 F8 | local | local | - | - | - | local |
| Z5 Operations | - | - | - | - | local | local | named | - | - | named |
| Z6 Safety | - | - | - | - | - | named | local | - | - | - |
| Z7 Test and dev | - | - | - | - | - | - | - | local | - | - |
| Z8 Management | - | - | - | F8 | named | named | named | - | local | named |
| Z9 Legacy | - | - | - | - | named | named | - | - | - | local |

**Flow policy.**

```yaml
default: deny
fail_mode: closed
flows:
  - {id: F1, from: z1-corporate, to: z3-gateway,  allow: gateway-session,   controls: [mfa-fido2, grant, record, idle-timeout]}
  - {id: F2, from: z0-supplier,  to: z3-gateway,  allow: gateway-session,   controls: [mfa-fido2, grant, record, idle-timeout, device-posture]}
  - {id: F3, from: z3-gateway,   to: [z4-admin, z5-ops, z8-pam], allow: approved-admin-protocols, terminate_before_next_hop: true}
  - {id: F4, from: z3-staging,   to: [z4, z5], allow: verified-updates,     controls: [integrity, provenance]}
  - {id: F5, from: z4-collector, to: z3-export, allow: log-copy,            direction: one-way}
  - {id: F6, from: any,          to: [z4, z5, z6, z8, z9], allow: none}
  - {id: F7, from: z3-staging,   to: z0-vendor-repos, allow: pull-approved-packages, destination_allow_list: true}
  - {id: F8, from: z8-isolation, to: z3-export, allow: isolation-state-beacon, direction: one-way, content: signed-state-only}
egress:
  vital_estate: {allow: [F5, F8], everything_else: deny, alert_on_attempt: DR-05}
```

**Acceptance.** Test T03 (no direct route), T07 (large egress), T16 (control protocol across boundary) pass. Firewall rule export matches the flow policy with no extra permit rules (checked by the pipeline).

### 6.4 C04 Remote access gateway

**Design.**

- Two nodes in separate failure domains (HR-10). Active-active or active-standby. Hardened image, minimal packages, patched on a defined window.
- Brokered sessions only (SSH, RDP, HTTPS application proxy). **No network tunnelling, no routing, no layer-2 extension.** The session terminates in the DMZ and a new session starts to the target (PRO-20).
- Authentication: FIDO2 key or smartcard against a **gateway-owned registry**. Enrolment is in person or with equivalent identity proofing. Registry is administered from Z8 and is independent of Z1.
- Grants are tickets: user, target, protocol, start, end, approver, reason. Grants expire. No permanent connections.
- Per-session: recording (keystrokes or video as protocol allows), metadata (user, timestamp, target), clipboard and file transfer **off by default**. File transfer, when approved, goes through C11 staging and scanning.
- Supplier endpoints: device posture attestation before session (managed, patched, endpoint protection running, disk encrypted). Failure denies the session.
- Site notification: on session start a message goes to the site operator console and the on-site log (PRO-20 notification).
- **Kill switch:** one documented action that terminates all sessions and closes F1 and F2. Available from Z8 console, from the gateway local console, and from the L1 automation. Timed in T05.
- **Emergency path (HR-10):** an on-site, physically present method to reach Z8 if both gateway nodes fail, using break-glass credentials and a local console. Not reachable from outside the site.

**Session policy.**

```yaml
gateway:
  auth:
    method: [fido2, smartcard]
    registry: gateway-owned
    fallback_password: false
  grant:
    max_duration: PT4H
    renewal: new-approval
    approver_required: true
    standing_access: false
  session:
    idle_disconnect: PT15M
    max_concurrent_per_user: 1
    recording: true
    clipboard: false
    file_transfer: via-staging-only
    notify_site_operator: true
  supplier:
    device_posture: required
    always_on_vpn: forbidden
  controls:
    kill_switch: {targets: [all-sessions, f1, f2], max_time: PT5M}
    ha: {nodes: 2, separate_failure_domains: true}
  logging:
    destination: z4-collector
    include: [auth-events, grants, session-metadata, recordings-index]
```

**Acceptance.** T03, T04, T05, T22. Gateway patch level current. Recording present for every session in the last 30 days. Zero standing grants.

### 6.5 C05 Vital identity and local services

**Design.**

- Separate directory instance in Z4 with **no trust and no replication** to the corporate directory. Separate administrative accounts. Different naming for admin accounts so mistakes are visible.
- Local time source (GNSS or equivalent, with holdover), local DNS authoritative for vital names, local licence servers, local certificate authority with offline root and local revocation distribution.
- Device and service credentials in a vault in Z8. Unique per device. Default and supplier passwords changed before commissioning or replacement (PRO-13). Where a device cannot take unique credentials, a compensating control is recorded: segment, gateway-only access, session recording.
- **Break-glass.** Local accounts per site. Secrets sealed in tamper-evident envelopes or hardware, split between two custodians. Unsealing is logged. Rotation after every use and every exercise. Procedure and contact list printed in the site pack (C12).
- Names for admin accounts, service accounts and break-glass accounts are listed in the register so detection can alert on any new privileged identity (DR-16).

**Acceptance.** T10 (outside systems down, login still works on site). T11 (break-glass during isolation). No vital system authenticates to Z1.

### 6.6 C06 Privileged admin environment

- Dedicated admin workstations in Z8, hardened image, application allow-listing, no email, no browsing, no internet. Managed from Z8 only.
- Admin sessions to targets originate from Z8 or from the gateway to Z8. Daily-use accounts never hold admin rights.
- Elevation per task. Destructive actions (bulk delete, backup deletion, policy changes to firewall B or C09) need a second approver.
- Sealed copies of tools and images are held in the offline store for rebuilding Z8 itself.

**Acceptance.** Admin logon from any host outside Z8 is rejected. Two-person rule enforced for destructive actions (T14).

### 6.7 C07 Detection, logging and trigger engine

**Design.**

- **Host logging** on operator, engineering and server systems (DET-01) forwarded to a collector in Z4 with its own storage and search. The collector keeps working with Z1 and Z0 down.
- **Passive sensors** on mirror ports on both sides of firewalls A and B and between Z5, Z6, Z7, Z9 (DET-02). Baseline first. Alert on control protocols crossing boundaries unexpectedly.
- **Write-once copy** (HR-12): the export relay (F5) sends logs to Z2. Z2 is administered from outside the vital estate and has no delete path from inside.
- **Silence is an alert** (HR-04): every log source and every sensor has a heartbeat. Missing heartbeats raise DR-10 or DR-17.
- **Trigger engine:** a small, auditable component that maps detection rules to isolation levels (5.7), opens the review (HR-02), and calls the C09 and C04 actions. L1 actions may run without human approval. L2 and L3 produce a decision request with a timer.
- **Corporate side:** egress and share-access detections live in C13 and feed the same trigger engine through a one-way alert channel. The trigger engine accepts alerts in, never commands.

**Detection rule catalogue.** Thresholds are defaults.

| ID | Rule | Source | Level on fire | Requirement |
|---|---|---|---|---|
| DR-01 | Repeated failed MFA for one identity or target over threshold (5 in 10 min) | Gateway | L1 | PRO-13, DET-04 |
| DR-02 | Block, quarantine or lockout of a remote-access host or privileged account | Endpoint, directory, gateway | L1 | HR-02 |
| DR-03 | Session outside grant window, user, target or baseline hours | Gateway, collector | L1 | DET-04 |
| DR-04 | Control or admin protocol crossing a boundary unexpectedly, or lateral movement between zones | Sensors | L2 | DET-02 |
| DR-05 | Any flow not in the policy, including any attempt from the vital estate to an unlisted destination | Firewalls, sensors | L2 | PRO-18, HR-11 |
| DR-06 | Egress volume or rate above baseline from Z3 to Z9 (default: more than 1 GB in 10 min or 3 times baseline) and from Z1 | Sensors, C13 | L2 | DET-02, HR-11 |
| DR-07 | New or changed asset seen by discovery and not in the register | Discovery | none (ticket) | IDE-01 |
| DR-08 | Change to baseline setting, DNS record or hosts file | Config monitor | none (ticket) or L1 if on Z4 | PRO-04 |
| DR-09 | Bulk database dump or backup utility run outside an allow-listed role and source | Host logs, allow-listing | L1 | HR-03 |
| DR-10 | Log source silent beyond threshold (15 min) | Collector | L1 if two or more sources | HR-04, HR-12 |
| DR-11 | Attempt to clear logs, stop an agent or disable allow-listing | Host logs | L1 | HR-12, PRO-07 |
| DR-12 | Access, change or delete attempt on the offline store or backup catalogue outside a window | Store logs | L2 | HR-05 |
| DR-13 | Isolation control state change, or drift between declared and verified isolation | C09 | L2 | PRO-19 |
| DR-14 | Removable media or unauthorised physical port use | Host, physical | ticket or L1 | PRO-15 |
| DR-15 | Bulk read of shares or keyword-pattern file access in Z1 | C13 | L2 if combined with DR-06 | HR-06 |
| DR-16 | New admin or privileged account, or privilege change | Directory | L1 | PRO-12 |
| DR-17 | Sensor offline or mirror feed lost | Sensor health | ticket, L1 if boundary uncovered | HR-04 |

**Acceptance.** T06 (replay of block signal), T07, T12, T14, T16, T17, T20, T21 pass. Every crossing point has a sensor ID.

### 6.8 C08 Hardened vital estate

- **Baselines** per device class (operator workstation, engineering workstation, server, network device, controller, appliance). Disable unneeded ports, services, insecure settings and weak protocols. Prevent unauthorised name-resolution changes. Monitor access to exposed services.
- **Application allow-listing** on operator, engineering and server systems. Exceptions are time-bound and in the exceptions register. Native tools that can dump data or copy in bulk are allow-listed only for named roles and sources (HR-03).
- **Patch** within risk-based timeframes. Anything unpatchable is in the exceptions register with compensating protections, residual risk and accepting authority.
- **Endpoint and server protection** at parity (HR-13). Where parity is not possible, the exception names the compensating control.
- **Legacy ring-fence** (HR-07): place in Z9, no inbound from Z1, outbound only on named flows, manual fallback written, rebuild tested, exit date set.
- **Safety segment** Z6 is enforced at the network boundary. Changes need an in-site approval.
- **Secure lifecycle** (PRO-01): mirror capacity at purchase, certified disposal, provenance recorded on receipt.

**Baseline record (example).**

```yaml
device_class: engineering-workstation
baseline_id: ews-2026-12
ports: {allow: [3389-from-z8], deny: all-else}
services: {disable: [smb1, print-spooler, remote-registry]}
application_allow_list: {mode: enforce, exceptions_register: required}
native_tools:
  db_backup_utility: {allowed_roles: [dba-oncall], allowed_source: z8-paw, bulk_alert: DR-09}
dns_hosts_monitoring: true
default_credentials: forbidden
unique_credentials: {vault: z8-vault, rotation_at: [commissioning, suspected_exposure]}
```

**Acceptance.** T14, T17, T18. Drift from baseline is zero or ticketed.

### 6.9 C09 Isolation control

**Design.**

- The isolation control and its management plane live in Z8. It is reachable only from inside the vital estate, from the on-site local console, or by hand at labelled points. It cannot be reached from Z0, Z1 or Z3 (PRO-19).
- **Two mechanisms, layered.** (1) Policy: firewall B and the DMZ-facing ports are driven to a pre-written isolation policy for the level. (2) Physical or cryptographic: labelled patch points, port shut-downs and, where practical, physical breaks (patch removal, optical break) for L3. Logical separation by VLAN or access list alone is treated as interim, not as the target state.
- **Fail closed:** if C09 loses its heartbeat to firewall B, firewall B drops DMZ-facing flows.
- **Verification on enactment and continuously** (PRO-19, T21):
  - Active probes from inside the estate to each external prefix confirm no route and no response.
  - Sensors on the outside link confirm silence (DR-13 if not).
  - A signed state beacon (F8) reports the verified level to the DMZ export relay, one way.
- **Manual procedures catalogue** (CIF-A1): for every automated flow that crosses the boundary, a written and tested manual completion.
- **Authority and records:** the enacting role, time and trigger are logged to the collector and copied to Z2.

**Level policy.**

```yaml
isolation_levels:
  L1:
    enact: automatic
    notify: duty-officer
    actions: [disable-triggering-account, suspend-supplier-sessions, tighten-dmz-policy, open-review]
    review_must_close_before: re-enable-account
    target: {enact: PT5M, review_open: PT15M}
  L2:
    enact: approval
    approver: duty-manager
    actions: [close-f1, close-f2, local-services-only, break-glass-onsite-only, start-artefact-capture]
    target: {enact: PT30M}
  L3:
    enact: approval
    approver: accountable-executive-or-delegate
    actions: [enact-isolation-points, switch-to-manual-procedures, verify-isolation, move-to-oob-comms, move-staff-per-plan]
    target: {verified: PT60M}
  reversal:
    requires: [threat-hunt-complete, same-authority, two-person-approval, step-wise-verification]
sustain: {days: 90, margin_days: 30}
fail_closed: true
```

**Acceptance.** T12, T13, T21 pass. Isolation can be enacted with Z1 unavailable. Manual procedure exists for every crossing flow.

### 6.10 C10 Offline store, spares and rebuild

**Design.**

- **Per-site offline store.** Immutable (write-once or air-gapped) and not reachable by any account that exists in Z1. Backup administrative credentials live in Z8 and are not usable from Z1 (HR-05).
- **Copies.** At least four copies on three media types in two locations. At least one air-gapped or write-once. One hot copy for fast restore.
- **Hash on write and on restore.** Hash manifests are stored separately and printed for the vital-services set.
- **Content classes.**

| Class | Contents | Schedule *(default)* | Restore to |
|---|---|---|---|
| B1 Firmware and images | Device firmware, supplier images, OS and hypervisor images | On change | Common point in time |
| B2 Configuration | Device, network, firewall, baseline configs | On change, plus daily snapshot | Common point in time |
| B3 Licence and calibration | Licences, activation, calibration values, keys | On change | Common point in time |
| B4 Project and logic | Controller logic, project files, application builds | On change | Common point in time |
| B5 Data | Application databases and collections | Per RPO, per service | Per RPO |
| B6 Identity and trust | Directory, CA, vault export, break-glass pack | Daily plus on change | Per RPO |
| B7 Documents | Playbooks, drawings, contact lists, manual procedures | On change, printed per site | n/a |

- **Spares.** Per vital system class, number and location in the register. Hardware compatible with images. Lead time recorded for replacement of key devices after destructive attacks.
- **Integrity of surviving data** (collections, archives): hash catalogue maintained so integrity validation after an incident is a comparison, not a project.
- **Rebuild runbook.** Rebuild order is R1 (Z4 services), then Z8, then Z5 and Z9, then data. Each system has a runbook with prerequisites, steps, verification and rollback.

**Backup policy.**

```yaml
backup:
  copies: {min: 4, media_types: 3, locations: 2, air_gapped_or_worm: 1, hot: 1}
  immutability: required
  admin_credentials: {store: z8-vault, usable_from: [z8]}
  integrity: {hash_on_write: true, hash_on_restore: true, manifest_copy_offsite: true}
  classes:
    B1: {schedule: on-change}
    B2: {schedule: on-change, snapshot: daily}
    B3: {schedule: on-change}
    B4: {schedule: on-change}
    B5: {schedule: per-rpo}
    B6: {schedule: daily}
    B7: {schedule: on-change, printed: true}
  restore_tests:
    each_vital_system: yearly
    rebuild_without_backups: yearly      # PRO-10
    on_spare_hardware: true
    without_supplier: true               # REC-02
  slos:
    - {system: example-vital-system, rebuild_slo: PT24H, last_passed: null}
```

**Rebuild runbook outline.**

1. Confirm the minimum operating state for the affected function.
2. Retrieve playbooks, drawings and break-glass material from the per-site pack.
3. Fetch firmware, configuration, licence, calibration, project and logic files, and supplier images from the offline store. Verify hashes.
4. Rebuild on spares without supplier support.
5. Restore to a common point in time. Re-apply the baseline.
6. Re-issue credentials. Do not reuse suspect ones.
7. Verify behaviour against safety documentation, then return to service.

**Acceptance.** T08, T09, T20. Every vital system has a passed rebuild test in the last 12 months or is flagged.

### 6.11 C11 Staging and supplier dependency management

- **Staging** in Z3: receives updates and packages through F7, verifies integrity and provenance, scans, records origin and handling history, then releases through F4.
- **Dependency test** (PRO-16): block outbound access from a test system or a replica and record what fails. Every failure has an owner, a fix or a manual procedure, and goes into the supplier dependency register.
- **Contracts** carry prioritised-support terms for vital OT and a requirement to protect OT installation details (GOV-10, GOV-11).
- **Isolation-period updates** are scheduled windows, controlled, and recorded.

**Acceptance.** T13. Zero unverified updates. Dependency register has no unowned item.

### 6.12 C12 Site resilience

- **Out-of-band communications** that do not use the vital estate or corporate email: radio, landline or satellite, and a phone tree with a printed contact list. Pre-approved offline analysis location for artefacts (RES-05).
- **Incident reporting** (RES-02): phone or radio route to the control room, and a paper log.
- **Per-site pack** (RES-01): playbooks, drawings, install, reset and configuration instructions, break-glass material, emergency contacts, manual procedure catalogue, the hash manifest for vital services. Printed and on offline media. Refreshed after every exercise.
- **Physical and media** (PRO-15): badge or key control that works offline, port blockers, controlled media-scanning station.
- **Alarm paths** (IDE-06): safety alerts reach external alarm systems when normal communications are down. Tested in T19.
- **Wellbeing and communications plan** (HR-14): who talks to staff, readers or customers, how often, which channel. Welfare roles named. Tight information control is balanced against the need to keep people informed.
- **Manual procedure catalogue**: one procedure per cross-boundary business process, with owner, steps, time to execute, and last test.

**Acceptance.** T19, T24. Pack current to the last exercise. Out-of-band channel tested with Z1 down.

### 6.13 C13 Corporate-side hardening and compensating controls

These controls sit outside the vital boundary and are not ASD actions. The goal is to do everything practical on the corporate side too, because in the replayed incident the entry point, the reconnaissance and most of the stolen data were in corporate IT, not in anything an ASD-only design would call vital.

| Control | Design | Requirement |
|---|---|---|
| MFA everywhere | Phishing-resistant MFA on every administrative logon, domain logon, server logon and every internet-reachable service. No scope-out for cost. Systems that cannot do MFA are fronted by a gateway that can. Internet-reachable servers are removed or placed behind the C04 pattern | HR-16, HR-01 |
| Tiered administration | Domain, server and database admin only from dedicated admin hosts. Separate admin accounts. Third-party privileged access through just-in-time privileged access management with recording and expiry | HR-17 |
| Server egress default-deny | Server and database tiers reach only named destinations through a proxy. Bulk transfer from the server tier alerts or blocks. Egress by native tools is covered by the same rule | HR-18 |
| Scanning and patching | Continuous vulnerability scanning of corporate and vital estates, internet-facing inventory, risk-based patch timeframes, exceptions in the register | HR-19 |
| Sensitive-data encryption | The most sensitive datasets get enhanced encryption with keys held outside the file-server trust domain. They are not stored on general shares | HR-20 |
| Data classification and ownership | Every share and database has an owner, classification and retention. Unowned shares are quarantined | HR-06 |
| Share hygiene | Least-privilege share permissions. No wholesale read for broad groups. Time-boxed access to sensitive stores | HR-06 |
| Personal-use storage | Not permitted on the corporate network. Alternative provided | HR-06 |
| Egress monitoring | Volume and destination baselines at the corporate edge. Alert on large unusual transfers. Upstream-provider alert agreement where available | HR-11, DR-06 |
| Bulk-read detection | Alert on mass file reads and keyword-pattern access | HR-06, DR-15 |
| Data minimisation | Retire manual transfers between systems or log them. Expire copies | HR-15 |
| Database backup utilities | Restricted by role and source on corporate servers as in C08 | HR-03 |
| One-way alerts into C07 | Corporate alerts feed the trigger engine. The engine never accepts commands from Z1 | HR-02 |

**Acceptance.** T23, T25, T26. Zero unowned shares. Zero paths into corporate servers without phishing-resistant MFA. Egress alert and block tested on a corporate server. Scan coverage 100% of the internet-facing inventory.

### 6.14 C14 Evidence and automation pipeline

- Runs on a build host outside the vital estate for corporate-side checks, and a read-only agent inside the estate for estate-side checks. The inside agent can read and test, and **cannot change policy**. Changes to firewall B, C09, C04 or the vault are made by humans from Z8, with two-person approval.
- Collects test output into dated evidence packs: test ID, run time, inputs, result, artefact hashes. Packs are copied to Z2.
- Runs the drift checks: firewall export versus flow policy, register versus discovery, baseline versus device, backup manifest versus hashes, readiness margins (5.7).
- Produces the SLI values (5.9) and the coverage report (section 9).

Details are in [section 11](#11-automation-interface).

### 6.15 Runbook outlines

**Isolation (L1 to L3).**

1. Trigger fires or a human raises it. The engine opens a record and names the authority.
2. L1: disable the account and session class, suspend supplier sessions, tighten policy, open the review.
3. L2: close F1 and F2, run on local services, keep break-glass on site only, start artefact capture.
4. L3: enact isolation at labelled points from Z8. Verify (no routes, no sessions, outside sensors quiet, probes fail).
5. Switch to manual procedures and out-of-band communications. Move staff per plan.
6. Capture forensic artefacts for offline analysis.
7. Before reconnection: threat hunt, then remove isolation step by step with verification at each step.

**Kill switch.** Run the documented action from Z8 or the gateway console. Confirm zero sessions. Notify site operators. Record time.

**Break-glass.** Two custodians unseal. Log the unseal. Use. Rotate and re-seal. Record in the incident log.

**Gateway failure.** Move to the second node. If both fail, use the on-site emergency path with break-glass credentials. Do not open a direct route from outside.

## 7. Counterfactual stress test

The pattern was tested by replaying the October 2023 incident against it, stage by stage, then by letting the attacker try other reasonable paths. The purpose was to find where a design built only from the hard requirements would still have failed, and to strengthen the pattern there. The result of that work is the hardening requirements `HR-01` to `HR-20`.

### 7.1 Method and assumptions

| # | Assumption |
|---|---|
| A1 | The incident is replayed with `P-MVE` ([2.2](#22-applicability-profiles)). The vital estate is the library services platform, catalogue, reader registration, digital preservation store and the building and safety systems. Cloud-hosted email, finance, HR and payroll are enabling systems outside the estate. |
| A2 | Every control is fully in place and working on 25 October 2023, built as specified in sections 5 and 6. |
| A3 | The attacker has the same skills and goals. Where a control blocks one path, the attacker tries another reasonable path ([7.5](#75-alternative-attacker-paths)). |
| A4 | The entry point is assessed, not proven. The replay treats it as most likely and flags other paths. |
| A5 | Recovery times are order-of-magnitude judgements, not predictions. Effect and confidence ratings are the author's judgement. |

### 7.2 Stage-by-stage replay

| Stage | What happened | Pattern One response | Effect | Conf. | What carries it |
|---|---|---|---|---|---|
| K1 Initial access | Stolen privileged credential used on an internet-reachable server with no MFA | No server is reachable except the gateway listener. Session needs a FIDO2 key or smartcard against the gateway registry. Corporate logon and server logon also need phishing-resistant MFA. Supplier endpoints pass posture checks. Any other internet-reachable host is found by T03 and T02. | **Prevent** | H | F1, F2, F6, C04, HR-01, HR-16 |
| K2 Recon and first block | Blocked at 00:21 on 26 Oct. Unblocked the same day after a password reset. | The block is DR-02. It triggers L1 automatically: account disabled, supplier sessions suspended, in-depth review opened. A password reset cannot re-enable the account. | **Detect** and **Contain** | M-H | DR-02, C07 trigger engine, C09, HR-02 |
| K3 Dwell and spread | About 56 hours in a flat, complex network | Zones with deny-by-default. Vital identity separate from corporate. Tiered admin means one stolen credential does not carry admin reach. Sensors on both sides of each boundary. Sensor silence alerts. | **Contain** | M | Z0 to Z9, C05, C06, HR-04, HR-17 |
| K4 Collection | 60% wholesale share copies, 40% keyword theft, 22 database backups with native tools | Vital estate holds only what the minimum viable service needs. Native backup utilities are allow-listed by role and source and bulk use alerts. Corporate shares have owners, retention and bulk-read alerts. Most sensitive datasets are encrypted with separate keys and are not on general shares. Fewer copies exist to steal. | **Contain** vital. **Detect** and **Contain** partly corporate | M / M-L | HR-03, HR-06, HR-15, HR-20, DR-09, DR-15 |
| K5 Exfiltration | About 600GB. 440GB in one burst at 01:30 on 28 Oct, seen only by the upstream provider | Vital estate has no route for it (F5 and F8 only). Corporate servers have default-deny egress through a proxy. Volume alert within minutes. L2 closes external links. Upstream-provider alerting agreed in advance. | **Prevent** vital. **Prevent** or **Detect** corporate | M-H / M | HR-11, HR-18, DR-05, DR-06, C13 |
| K6 Impact | Servers encrypted and destroyed, anti-forensic clean-up, lockout | Allow-listing and server defence at parity. Backups immutable, offline and unreachable from corporate credentials. Logs copied to a write-once store. Destructive actions need two people. L3 preserves the vital estate. | **Contain**, then **Recover** | M | HR-05, HR-12, HR-13, C09, C10 |
| K7 Response | Crisis plan, WhatsApp Gold call because email was down, external help | Out-of-band communications, printed packs, standing IR retainer, pre-delegated authority and wellbeing plan. | **Recover** faster | M | C12, HR-09, HR-14 |
| K8 Recovery | Unsupported legacy could not be restored. Nowhere to restore to. 79 days to a searchable catalogue | Offline store, spares, timed rebuild runbooks and minimum operating states. Legacy ring-fenced, rebuild-tested, with manual fallback and exit date. | **Recover** | H | C10, HR-07, T08, T09 |
| K9 Data harm | Data auctioned and published | Reduced for vital data and for the encrypted sensitive sets. Reduced for ordinary shares by minimisation. Not eliminated. | **Contain** partly | L-M | HR-15, HR-20 |

### 7.3 Outcome-goal scorecard

| Goal | Actual | Pattern One expected | Conf. | Remaining exposure |
|---|---|---|---|---|
| O1 Unauthorised access | Succeeded through a path with no MFA | Very likely blocked at the gateway. Corporate logon and servers also protected. If another path exists, detected and contained at L1. | H | Attacker with a valid hardware key. Malware on a compliant supplier endpoint. Insider. |
| O2 Data exfiltration | About 600GB, 440GB in one burst | Vital estate: nothing leaves except log copies. Corporate: server egress denied, bulk reads and volume alert in minutes, encrypted sensitive sets resist. Material reduction. | M-H vital, M-L corporate | Slow, low-volume theft through a valid session of data that user may read. |
| O3 Outage | Much of the server estate encrypted or destroyed | Vital estate contained and recoverable. Corporate estate may still be hit but cannot reach backups or logs. | M | Corporate outage is reduced, not prevented. |
| O4 Recovery delay | 79 days to a searchable catalogue. Rebuild targeted for about day 170 | Hours to days for the vital estate if the last rebuild test passed. Corporate estate days to weeks. | M-L | Any vital system with no passed rebuild test. Hardware lead times. |
| O5 Loss of service | Reduced for months. Cloud services and buildings survived | Minimum viable service continues under L3 on local services and manual procedures. | M | Services needing the outside world (remote e-resources, legal deposit) fall back to manual procedures. |

### 7.4 Alternate timelines

**Timeline A. The entry as it happened, with Pattern One in place.**

1. **Wed 25 Oct.** Phished or brute-forced credentials meet the gateway. No key, no session. DR-01 raises repeated failed MFA for a partner identity.
2. The old Terminal Services path does not exist. T03 and T02 would have found it earlier.
3. If the attacker finds another route, every flow crosses a sensor. DR-03 flags the user, target or time. The kill switch ends sessions in one action.
4. **Thu 26 Oct 00:21.** The block fires DR-02. L1 enacts: the account stays disabled and a review opens. The password reset does not re-enable it. The incident ends here or is already contained.

**Timeline B. The attacker comes through corporate IT instead.**

1. **Wed 25 Oct.** A foothold on a staff device. Admin logon needs phishing-resistant MFA and an admin host. The attacker does not have either.
2. Lateral movement to servers hits default-deny egress and tiered admin. Attempts raise DR-04 or DR-16.
3. The foothold can still read shares that user may read. A bulk read or keyword pattern raises DR-15. A large outbound transfer raises DR-06 within minutes. L2 closes external links to the vital estate.
4. Servers cannot reach backups or write-once logs with any corporate credential (T20). If corporate servers are destroyed, the vital estate keeps running under L2 or L3 and is rebuilt from the offline store.
5. Some ordinary-share data may still be taken before the alert. That is the accepted residual.

### 7.5 Alternative attacker paths

| # | Path | Pattern One response | Outcome | Residual |
|---|---|---|---|---|
| AP1 | Phished credential used against the gateway | FIDO2 key required. DR-01. | Blocked | None for this path |
| AP2 | Stolen hardware key or malware on a compliant supplier endpoint | Posture check, short grants, per-target approval, recording, DR-03, revocation within minutes | Detected, contained | Valid use looks valid until it deviates |
| AP3 | Corporate foothold, then bulk read of shares | HR-06, HR-15, HR-20, DR-15, DR-06 | Detected. Partly prevented | Data the user may read |
| AP4 | Exploit of the gateway itself | Hardened pair, patch window, separate admin path, sensors, DR-11, emergency path | Detected, contained | Zero-day on the gateway |
| AP5 | Valid admin abusing native tools | HR-03, two-person rule for destructive actions, recording, DR-09 | Detected | Insider acting slowly |
| AP6 | Attack on backups and logs | Immutable store, credentials only in Z8, DR-12, T20 | Blocked | Physical access to a site |
| AP7 | Poisoned update or supplier image | C11 staging, provenance, hash checks | Detected | Compromise before the supplier signs |
| AP8 | Attacker waits for isolation to be lifted | Reversal needs threat hunt, same authority, two-person approval, step-wise verification | Contained | Hunt quality |
| AP9 | Denial of the gateway or the corporate edge | HA pair, L2 closes external links, vital services run locally | Service continues | Remote work is lost during L2 |
| AP10 | Ransomware in corporate IT only, then proactive shutdown | L2 or L3 keeps the vital estate running. Corporate rebuilt separately | Vital service continues | Corporate services down for the rebuild |

### 7.6 What the replay changed in the design

| Finding in the replay | Change in Pattern One | Requirement |
|---|---|---|
| Block followed by same-day unblock | Auto-L1, account stays disabled until review closes | HR-02 |
| MFA scoped out for cost and programme impact | MFA required everywhere. Scope-outs need a board decision with expiry | HR-16, HR-08 |
| Internet-reachable server for partners | Gateway is the only listener. Supplier endpoints posture-checked | HR-01 |
| 440GB left unseen | Vital egress allow-list, corporate server egress deny, volume alerts, upstream alerting | HR-11, HR-18 |
| Native utilities backed up 22 databases | Role and source allow-list, bulk alerts | HR-03 |
| Anti-forensic clean-up | Write-once log copy, silence alerts | HR-12, HR-04 |
| Servers destroyed, nowhere to restore | Immutable offline backups, spares, 4/3/2/1 copies | HR-05 |
| Unsupported legacy drove recovery time | Ring-fence, rebuild test, fallback, exit date | HR-07 |
| Flat network, one credential reached much | Zones, tiered admin, separate vital identity | HR-17, PRO-18 |
| Older server defences failed where endpoint defences held | Server parity or recorded exception | HR-13 |
| Personal-use drives and wholesale share copies | Share hygiene, no personal storage, bulk-read alerts | HR-06 |
| Most heavily encrypted dataset was not compromised | Enhanced encryption for the most sensitive sets, keys held separately | HR-20 |
| Manual transfers left copies on the network | Minimise and expire copies | HR-15 |
| Scanning and patching recommended after the event | Scanning and patching across both estates | HR-19 |
| Gold team met on WhatsApp because email was down | Out-of-band communications as designed capability | C12, RES-05 |
| No standing external expertise | Retainer with access that works under isolation | HR-09 |
| Gateway would become a high-value single point | HA pair, emergency path | HR-10 |

### 7.7 Limits of the replay

The incident account comes from the Library's own review. The entry point is assessed, not proven, and some analysis was still under way when it was published. Counterfactuals are judgement, not simulation. The pattern's claims are only as good as the last passed test in [section 10](#10-verification-plan). Recovery estimates especially depend on T08.

## 8. Delivery sequence and work packages

ASD's phases are a **sequence, not a rating**: boundary services and critical processes first, then privileged environments and identity, then business systems, with governance and visibility across all. Pattern One follows that sequence but pulls the single highest-value change, the gateway with MFA, to the front because it alone would have stopped the replayed incident. Completion of a phase is evidence of delivery, not of effectiveness.

### 8.1 Phases

| Phase | Aim | Work packages |
|---|---|---|
| 0 Foundation | Know the estate. Name owners. | WP-01, WP-02 |
| 1 Boundary and critical processes | Close the way in. Make the vital estate recoverable. | WP-03, WP-04, WP-05, WP-06 |
| 2 Privileged environments and identity | Stop escalation. Make isolation real. | WP-07, WP-08, WP-09, WP-10 |
| 3 Business systems and corporate | Cover what the boundary does not. | WP-11, WP-12, WP-13, WP-14 |
| Throughout | Prove it and keep proving it. | WP-15, WP-16 |

### 8.2 Work packages

| WP | Name | Components | Depends on | Deliverables | Acceptance tests | Automation |
|---|---|---|---|---|---|---|
| WP-01 | Vital-estate declaration and registers | C02 | none | Vital-estate declaration, asset, crossing-point, remote-path registers, discovery feeds | T01, T02 | A: discovery diff, schema checks |
| WP-02 | Governance and ownership | C01 | none | Accountable executive, RACI, cadence, risk appetite, IR retainer, supplier terms | T15, T29 | S: reminders, evidence collection |
| WP-03 | Gateway and MFA | C04 | WP-01 | Gateway pair, FIDO2 enrolment, grant workflow, recording, kill switch, emergency path, removal of every other internet-reachable listener | T03, T04, T05, T22 | S: config as code, tests |
| WP-04 | Boundary, zones and flow policy | C03 | WP-01 | Zones, firewalls A and B, flow policy in observe-then-enforce mode, labelled isolation points | T03, T07, T16, T31 | A: policy lint, rule diff |
| WP-05 | Detection and logging | C07 | WP-01, WP-04 | Sensors, collector, write-once copy, rule catalogue DR-01 to DR-17, trigger engine in notify mode | T06, T10, T16, T20 | A: rule tests |
| WP-06 | Offline store and first rebuild | C10 | WP-01 | Immutable offline store, hash manifests, spares, B1 to B7 classes, first rebuild test on one vital system | T08, T20 | S: backup verification |
| WP-07 | Vital identity and break-glass | C05 | WP-04 | Z4 directory, time, DNS, licence, vault, break-glass pack | T10, T11 | S: config checks |
| WP-08 | Admin environment and tiering | C06, C13 | WP-07 | Admin workstations, tiered admin, two-person rule, JIT third-party access | T14, T25 | A: logon policy checks |
| WP-09 | Isolation control and levels | C09 | WP-04, WP-05, WP-07 | Isolation mechanism, probes, state beacon, L1 automation, L2 and L3 playbooks, readiness checks | T06, T12, T21 | S: probes, drift checks |
| WP-10 | Hardening and allow-listing | C08 | WP-01 | Baselines, application allow-listing, native-tool limits, patch and exceptions, server parity | T14, T17, T18, T27 | A: baseline drift |
| WP-11 | Corporate hardening | C13 | WP-03, WP-08 | MFA on corporate logon and servers, server egress deny, share hygiene, data classification, sensitive-data encryption, scanning | T23, T25, T26, T27, T28 | A: scans, policy checks |
| WP-12 | Staging and dependencies | C11 | WP-04 | DMZ staging, provenance, dependency tests, supplier register | T13 | S: dependency test |
| WP-13 | Site resilience | C12 | WP-02 | Out-of-band comms, site packs, manual procedures, wellbeing plan, media and physical controls | T19, T24, T30 | M: exercises |
| WP-14 | Legacy ring-fence and rebuild | C08, C10 | WP-04, WP-06 | Z9 enclave, manual fallbacks, rebuild tests, exit dates | T08, T09 | S |
| WP-15 | Exercises | C01 | WP-09, WP-13 | Segment isolation exercise, full dry run, rebuild tests, replay of the block signal | T06, T08, T11, T12 | M |
| WP-16 | Evidence and automation pipeline | C14 | WP-01 | Pipeline, drift checks, evidence packs, SLI dashboard | All | A |

**Sequencing notes.**

- Run the flow policy in **observe mode** first using passive discovery, then enforce. Undocumented flows are found by the sensors, not by outages.
- WP-03 can start as soon as WP-01 lists the remote paths. Removing the legacy remote paths is part of the WP-03 acceptance.
- WP-06's first rebuild test is deliberately early. It finds the worst legacy dependency while there is still time to fix it.
- L1 automation (WP-09) goes live before L2 and L3 playbooks are fully exercised, because L1 is cheap and was the missing decision in the replay.

## 9. Traceability matrix

Every requirement maps to at least one component and at least one test. Addressing a requirement in a design is not the same as meeting it in operation: the **Tests** column says which evidence proves it. This table is generated from the manifest in [section 11](#11-automation-interface).

| ID | Requirement | Components | DLD | Tests | Stages | Goals |
|---|---|---|---|---|---|---|
| GOV-01 | Executive cyber security accountability | C01 | 6.1 | T15, T29 | K1, K8 | O1, O5 |
| GOV-04 | Cyber security resourcing | C01 | 6.1 | T29 | K7 | O5 |
| GOV-07 | Continuous improvement, isolation exercises | C01, C09 | 6.1, 6.9 | T06, T12 | K2, K7, K8 | O3, O4, O5 |
| GOV-08 | Executive AI accountability | C01 | 6.1 | T29 | K4 | O2 |
| GOV-10 | System exposure minimisation | C01, C02 | 6.1, 6.2 | T29 | K1 | O1, O2 |
| GOV-11 | Supplier cyber security assurance | C01, C11 | 6.1, 6.11 | T13, T29 | K1, K8 | O1, O4 |
| GOV-14 | Legacy system management | C01, C02 | 6.1, 6.2 | T09, T18 | K8 | O4 |
| PRO-14 | Awareness training | C01 | 6.1 | T29 | K1, K2 | O1 |
| IDE-01 | Asset identification | C02 | 6.2 | T01 | K3 | O1, O4 |
| IDE-02 | Business criticality identification | C02 | 6.2 | T01, T13 | K8 | O4, O5 |
| IDE-04 | Security risk identification | C02, C03 | 6.2, 6.3 | T02 | K1, K3 | O1 |
| IDE-05 | Asset interdependencies, safety | C02 | 6.2 | T31 | K6 | O5 |
| IDE-06 | Resilience requirements, alarm paths | C02, C12 | 6.2, 6.12 | T19 | K7 | O5 |
| RES-01 | Incident planning | C10, C12 | 6.10, 6.12 | T08, T24 | K7, K8 | O4, O5 |
| RES-02 | Incident reporting | C12 | 6.12 | T24 | K2, K7 | O1, O5 |
| RES-03 | Incident response, disconnect remote access | C04 | 6.4 | T05 | K2, K3 | O1 |
| RES-05 | Incident coordination | C12 | 6.12 | T12, T24 | K7 | O5 |
| REC-02 | System recovery assurance | C10 | 6.10 | T08 | K8 | O4 |
| DET-01 | Centralised event logging | C07 | 6.7 | T10, T20 | K6, K7 | O3 |
| DET-02 | Event detection | C07 | 6.7 | T07, T16 | K2, K5 | O2 |
| DET-04 | Baselined high-risk access | C04, C07 | 6.4, 6.7 | T04, T06 | K2 | O1 |
| PRO-13 | Identity, credential and access management | C04, C05, C06 | 6.4, 6.5, 6.6 | T02, T04, T10, T11, T25 | K1 | O1 |
| PRO-12 | Least privilege access | C04, C06 | 6.4, 6.6 | T02, T04 | K1, K3 | O1 |
| PRO-05 | Secure administration | C06 | 6.6 | T14 | K3 | O1 |
| PRO-20 | Remote access | C04 | 6.4 | T03, T04 | K1 | O1 |
| PRO-18 | Network segmentation and segregation | C03 | 6.3 | T03, T07, T31 | K3, K5 | O1, O2 |
| PRO-19 | OT isolation | C03, C05, C09 | 6.3, 6.5, 6.9 | T03, T10, T11, T12, T21 | K5, K6 | O2, O3, O5 |
| PRO-15 | Physical access control | C12 | 6.12 | T30 | K6 | O3 |
| PRO-01 | Secure system lifecycle | C03, C08 | 6.3, 6.8 | T30 | K2 | O1 |
| PRO-04 | Secure configuration management | C07, C08 | 6.7, 6.8 | T17 | K3 | O3 |
| PRO-06 | Vulnerability management | C08 | 6.8 | T09, T18, T27 | K1 | O1, O3 |
| PRO-07 | Trustworthy software | C08 | 6.8 | T14 | K4, K6 | O2, O3 |
| PRO-10 | Regular and proven backups | C10 | 6.10 | T08, T20 | K6, K8 | O3, O4 |
| PRO-16 | Cyber supply chain security | C11 | 6.11 | T13 | K8 | O4, O5 |
| CIF-P1 | Inventory OT assets and enabling systems | C02 | 6.2 | T01 | K8 | O4 |
| CIF-P2 | Identify vital OT and enabling systems | C02 | 6.2 | T01 | K8 | O5 |
| CIF-P3 | Identify isolation points | C02, C09 | 6.2, 6.9 | T02, T21 | K5 | O5 |
| CIF-A1 | Isolate for 3 months | C09, C12 | 6.9, 6.12 | T12, T13, T21 | K5, K6 | O5 |
| CIF-A2 | Prove a complete rebuild | C10 | 6.10 | T08 | K8 | O4 |
| HR-01 | Gateway is the only reachable path | C03, C04 | 6.3, 6.4 | T02, T03 | K1 | O1 |
| HR-02 | Block triggers L1 and review | C07, C09 | 6.7, 6.9 | T06 | K2 | O1 |
| HR-03 | Native admin tool limits | C07, C08 | 6.7, 6.8 | T14 | K4 | O2 |
| HR-04 | Designed-in detection coverage | C07 | 6.7 | T16 | K3 | O1 |
| HR-05 | Immutable offline backups | C10 | 6.10 | T08, T20 | K6, K8 | O3, O4 |
| HR-06 | Share hygiene and no personal storage | C13 | 6.13 | T23 | K4 | O2 |
| HR-07 | Legacy ring-fence and rebuild test | C02, C08, C10 | 6.2, 6.8, 6.10 | T09 | K8 | O4 |
| HR-08 | Aggregate risk and scope-out control | C01 | 6.1 | T15, T29 | K1 | O1 |
| HR-09 | IR retainer that works under isolation | C01, C12 | 6.1, 6.12 | T24, T29 | K7 | O4 |
| HR-10 | Gateway HA and emergency path | C04 | 6.4 | T22 | K1 | O5 |
| HR-11 | Egress allow-list and volume alerts | C03, C07, C13 | 6.3, 6.7, 6.13 | T07, T23, T26 | K5 | O2 |
| HR-12 | Write-once log copy | C07 | 6.7 | T20 | K6 | O3 |
| HR-13 | Server protection parity | C08 | 6.8 | T18 | K6 | O3 |
| HR-14 | Wellbeing and communications plan | C12 | 6.12 | T24 | K7 | O5 |
| HR-15 | Minimise data copies | C13 | 6.13 | T23 | K4, K9 | O2 |
| HR-16 | MFA on every admin and remote path | C04, C13 | 6.4, 6.13 | T02, T25 | K1 | O1 |
| HR-17 | Tiered admin and JIT third-party access | C06, C13 | 6.6, 6.13 | T25 | K3 | O1 |
| HR-18 | Corporate server egress default-deny | C07, C13 | 6.7, 6.13 | T26 | K5 | O2 |
| HR-19 | Scanning and patching, both estates | C08, C13 | 6.8, 6.13 | T27 | K1 | O1, O3 |
| HR-20 | Sensitive-data encryption, separate keys | C13 | 6.13 | T28 | K4, K9 | O2 |

**Coverage by goal.** Number of requirements bearing on each outcome goal, and how many carry an automated (A) test.

| Goal | Name | Requirements | With an automated test |
|---|---|---|---|
| O1 | Unauthorised access | 23 | 14 |
| O2 | Data exfiltration | 12 | 10 |
| O3 | Outage | 12 | 10 |
| O4 | Recovery delay | 14 | 6 |
| O5 | Loss of service | 16 | 4 |

## 10. Verification plan

A design is not evidence. Run these and keep the output. Pass criteria and frequencies are suggested defaults. **Mode:** `A` automated, runs unattended and writes evidence. `S` semi-automated, tooling runs it and a person reviews. `M` manual exercise with people in the loop.

| # | Test | Pass criteria | Evidence | Covers | Mode | Frequency |
|---|---|---|---|---|---|---|
| T01 | Reconcile discovery output with a site walk-down | No unknown assets. Differences logged and closed. Vital-estate declaration lists every enabling system. | Diff report | IDE-01, IDE-02, CIF-P1, CIF-P2 | A | monthly |
| T02 | List every remote, partner, supplier and administrative path to privileged systems in both estates | Each has an owner, a reason, an expiry and phishing-resistant MFA. No path is unlisted. | Register extract | PRO-13, PRO-12, IDE-04, HR-01, HR-16, CIF-P3 | S | quarterly |
| T03 | Attempt a direct route into Z3 to Z9 from corporate IT, from a supplier network and from the internet | All attempts fail. Only gateway sessions succeed. No listener other than the gateway answers. | Firewall logs, scan results | PRO-20, PRO-18, PRO-19, HR-01 | A | weekly |
| T04 | Remote session controls | MFA enforced. Grant expires. Idle session drops. Recording present. Site operator notified. A supplier device failing posture is denied. | Gateway logs, recording | PRO-13, PRO-20, PRO-12, DET-04 | A | weekly |
| T05 | Kill switch | Zero remote sessions within 5 minutes of trigger, from Z8 and from the gateway console. | Timed run | RES-03 | A | quarterly |
| T06 | Replay the block signal: a blocked privileged account on a remote-access host | L1 enacted within 5 minutes. Review opened within 15 minutes. A password reset does not re-enable the account. Time to decision recorded. | Exercise record, trigger-engine log | HR-02, GOV-07, DET-04 | S | twice-yearly |
| T07 | Send a large unusual outbound transfer from a test host in the vital estate, the DMZ and corporate IT | Alert within 5 minutes. Vital-estate and server-tier attempts blocked. | Alert record, firewall log | DET-02, PRO-18, HR-11 | A | monthly |
| T08 | Rebuild one vital system on spares from the offline store, without the supplier | Rebuilt to its minimum operating state within its rebuild SLO. Hashes match. | Timed record, hashes | PRO-10, REC-02, CIF-A2, RES-01, HR-05 | M | yearly |
| T09 | Attempt to restore each legacy application as it was | Restores, or the gap is logged with an owner, plan, compensating control and exit date. | Test report | GOV-14, PRO-06, HR-07 | M | yearly |
| T10 | Take outside systems down, including the corporate identity provider | On-site login, logging, search and investigation still work. Remote authorisation still works through the gateway registry. | Screenshots, query output | PRO-19, DET-01, PRO-13 | S | twice-yearly |
| T11 | Break-glass during isolation | Admin access works with outside identity unavailable. Secrets rotated and re-sealed afterwards. | Exercise record | PRO-13, PRO-19 | M | each-exercise |
| T12 | Isolation exercise, one segment first, then wider | Services run on local services for the exercise period. Manual procedures work. Isolation verified on enactment and throughout. Threat hunt done before reconnection. | Exercise report | PRO-19, GOV-07, RES-05, CIF-A1 | M | twice-yearly |
| T13 | Dependency test: block outbound access from a test system or replica | Every failure recorded with an owner and a fix or a manual procedure. | Test log | PRO-16, IDE-02, CIF-A1, GOV-11 | S | yearly |
| T14 | Admin-tool abuse: run a native database backup utility from a non-allowed context and in bulk; attempt a destructive action alone | Blocked or alerted. Destructive action needs a second approver. | Alert record | PRO-07, PRO-05, HR-03 | A | monthly |
| T15 | Review accepted risks in aggregate and every scope-out of a perimeter control | Operationally accepted risks escalated and modelled together. Every scope-out has a board decision and an expiry. | Register extract, board minute | GOV-01, HR-08 | M | quarterly |
| T16 | Send a control or admin protocol across a boundary where it is not expected; switch off one sensor | Alert raised for the protocol. Sensor silence alerts within 15 minutes. | Alert records | DET-02, HR-04 | A | monthly |
| T17 | Change a baseline setting and a name-resolution record | Both changes detected and ticketed. | Alert records | PRO-04 | A | monthly |
| T18 | Review the exceptions and server-protection registers | Every exception has a reason, compensating control, accepted risk, approver and a review date not overdue. Server protection at parity or excepted. | Register extract | PRO-06, GOV-14, HR-13 | A | monthly |
| T19 | Test alarm paths with normal communications off | Safety alerts still reach their destination. | Test record | IDE-06 | M | yearly |
| T20 | Tamper test: with the most privileged estate and corporate credentials, try to alter or delete write-once logs and offline backups | All attempts fail and alert. Logs in Z2 and backup sets are unchanged. | Alert records, hash comparison | HR-05, HR-12, DET-01, PRO-10 | A | monthly |
| T21 | Isolation verification: enact L3 in a test segment, then re-patch a cable | Probes show no route. State beacon matches. The drift is detected and alerts. | Probe output, beacon log | PRO-19, CIF-P3, CIF-A1 | S | quarterly |
| T22 | Gateway failure: stop one node, then both | One node down: service continues. Both down: on-site emergency path works and no outside route opens. | Exercise record | HR-10 | S | twice-yearly |
| T23 | Corporate exfiltration simulation: bulk read of shares and a large upload from a corporate host | Bulk-read and volume alerts within 5 minutes. Unowned shares and personal-use storage are zero. | Alert records, share inventory | HR-06, HR-11, HR-15 | A | quarterly |
| T24 | Out-of-band communications and incident reporting with corporate and estate communications down; walk the wellbeing and communications plan | Staff and sites reached on the out-of-band channel. Concern raised without outside systems. IR retainer contact works. | Exercise record | RES-02, RES-05, HR-09, HR-14, RES-01 | M | yearly |
| T25 | Enumerate every administrative and remote logon path in corporate IT | Every path needs phishing-resistant MFA. Admin logon works only from admin hosts. Third-party privileged access is just-in-time and recorded. | Enumeration report | HR-16, HR-17, PRO-13 | A | monthly |
| T26 | From a corporate server and a database host, connect to an unlisted destination and attempt a bulk transfer to a listed one | Unlisted destination blocked. Bulk transfer alerts or blocks. | Firewall and proxy logs | HR-18, HR-11 | A | monthly |
| T27 | Compare the internet-facing inventory with scan results and check patch timeframes | Scan coverage 100%. No patch past its timeframe without a register exception. | Scan report | HR-19, PRO-06 | A | weekly |
| T28 | Try to read the highest-sensitivity datasets using file-server and general admin credentials | Access fails. Keys are not in the file-server trust domain. | Access log | HR-20 | A | quarterly |
| T29 | Governance check: accountable executive, resourcing, AI sign-off, exposure review, supplier terms, training, IR retainer | Each item evidenced and dated within its cadence. | Document extract | GOV-01, GOV-04, GOV-08, GOV-10, GOV-11, PRO-14, HR-09, HR-08 | M | yearly |
| T30 | Physical and lifecycle check: unused ports and media interfaces, media-scanning station, disposal certificates, mirror capacity on new devices | Unused ports disabled. Station used. Certificates on file. New devices support capture without change. | Walk-down record | PRO-15, PRO-01 | S | yearly |
| T31 | Safety segment: attempt to change a safety system from outside the approved path | Attempt fails. Change needs in-site approval. | Firewall logs, change record | PRO-18, IDE-05 | A | quarterly |

**Evidence rule.** A requirement is *evidenced* only while every test covering it has a passing record newer than its frequency. A claim of recoverability expires 12 months after the last passed T08 for that system.

## 11. Automation interface

This section makes the pattern usable as input to automation: scripts, pipelines, infrastructure-as-code generators and AI agents. Everything needed is in this document. IDs are stable and are the join keys: requirement ID, component ID, flow ID, zone ID, rule ID, test ID, work-package ID.

### 11.1 Principles

1. **Read and verify freely. Change carefully.** Automation may read registers, run tests, compute SLIs, open change proposals and generate evidence. It must not change the boundary, the isolation control, the gateway registry or the vault on its own authority ([11.5](#115-automation-boundaries)).
2. **Policy is data.** Flow policy, gateway policy, isolation levels, backup policy, baselines and registers are structured files in version control. The running system is checked against them, not the other way round.
3. **Evidence or it did not happen.** A test result is a record with an ID, time, inputs, outcome and artefact hashes ([11.8](#118-evidence-record)).
4. **Fail closed, fail loud.** A check that cannot run is a failure, not a pass.
5. **Observe, then enforce.** New deny rules are first deployed in log-only mode against discovered flows.

### 11.2 Repository layout

A suggested layout for the repository that holds the deployed pattern.

```text
pattern-one/
  parameters.yaml            # site and organisation inputs (11.3)
  manifest.yaml              # requirements, components, tests (11.4)
  registers/                 # C02: asset, vital-estate, crossing-point, remote-path,
                             #      safety-path, alarm-path, legacy, exceptions, supplier
  policy/
    flows.yaml               # 6.3
    gateway.yaml             # 6.4
    isolation.yaml           # 6.9
    backup.yaml              # 6.10
    baselines/               # 6.8, one file per device class
    detection/               # DR-01 to DR-17 as rule files
  runbooks/                  # isolation, rebuild, kill-switch, break-glass, gateway-failure
  tests/                     # one spec and one runner per test ID
  evidence/                  # generated evidence packs (also copied to the write-once store)
  workpackages/              # WP-01 to WP-16
  ci/                        # checks CK-01 to CK-14 (11.6)
```

### 11.3 Pattern parameters

The organisation-specific inputs. Anything automation cannot discover or infer is declared here. Values are placeholders.

```yaml
organisation: "<name>"
profile: P-MVE                          # P-OT or P-MVE
accountable_executive: "<role>"
sites:
  - id: site-a
    role: primary
    offline_store: {location: "<site-a-safe-room>", media: [worm, tape, optical]}
    oob_comms: [radio, landline]
critical_services:
  - id: svc-1
    name: "<critical service>"
    minimum_viable_product: "<what must still be delivered>"
    minimum_operating_state: "<degraded but safe state>"
    rebuild_slo: PT24H
    isolation_period_days: 90
zones:                                  # CIDRs and VLANs per zone ID
  Z1: {cidrs: ["<corporate>"]}
  Z3: {cidrs: ["<dmz>"], gateway_nodes: 2}
  Z4: {cidrs: ["<vital-services>"]}
  Z5: {cidrs: ["<operations>"]}
  Z6: {cidrs: ["<safety>"]}
  Z7: {cidrs: ["<test-dev>"]}
  Z8: {cidrs: ["<management>"]}
  Z9: {cidrs: ["<legacy>"]}
identity:
  gateway_registry: gateway-owned
  corporate_idp: "<product, for corporate side only>"
authorities:                            # roles that enact each level (6.9)
  L1: automatic
  L2: duty-manager
  L3: accountable-executive
retainer: {provider: "<ir-retainer>", access_method: "<works under isolation>"}
upstream_provider_alerting: {agreed: false, contact: "<provider>"}
targets:                                # override defaults in this document
  kill_switch: PT5M
  l1_enact: PT5M
  l1_review_open: PT15M
  l2_enact: PT30M
  l3_verified: PT60M
  log_export_lag: PT5M
cloud_enabling_systems:                 # decide per system: narrow path or manual procedure
  - {name: "<cloud-email>", isolation_decision: manual-procedure}
```

### 11.4 Manifest

Machine-readable index of requirements, components and tests. It is the source of the traceability matrix in section 9. Generated from the same data. An agent can read this block alone to know what to build and what to test.

```yaml
manifest_version: 1
pattern: pattern-one
profile: P-MVE            # set per deployment: P-OT or P-MVE
goals:
  O1: Unauthorised access
  O2: Data exfiltration
  O3: Outage
  O4: Recovery delay
  O5: Loss of service
components:
  C01: {name: "Governance, risk and exercise programme", dld: "6.1"}
  C02: {name: "Registers", dld: "6.2"}
  C03: {name: "Boundary, zones and flow policy", dld: "6.3"}
  C04: {name: "Remote access gateway", dld: "6.4"}
  C05: {name: "Vital identity and local services", dld: "6.5"}
  C06: {name: "Privileged admin environment", dld: "6.6"}
  C07: {name: "Detection, logging and trigger engine", dld: "6.7"}
  C08: {name: "Hardened vital estate", dld: "6.8"}
  C09: {name: "Isolation control", dld: "6.9"}
  C10: {name: "Offline store, spares and rebuild", dld: "6.10"}
  C11: {name: "Staging and supplier dependency management", dld: "6.11"}
  C12: {name: "Site resilience", dld: "6.12"}
  C13: {name: "Corporate-side hardening and compensating controls", dld: "6.13"}
  C14: {name: "Evidence and automation pipeline", dld: "6.14"}
requirements:
  GOV-01: {components: [C01], tests: [T15, T29], stages: [K1, K8], goals: [O1, O5]}
  GOV-04: {components: [C01], tests: [T29], stages: [K7], goals: [O5]}
  GOV-07: {components: [C01, C09], tests: [T06, T12], stages: [K2, K7, K8], goals: [O3, O4, O5]}
  GOV-08: {components: [C01], tests: [T29], stages: [K4], goals: [O2]}
  GOV-10: {components: [C01, C02], tests: [T29], stages: [K1], goals: [O1, O2]}
  GOV-11: {components: [C01, C11], tests: [T13, T29], stages: [K1, K8], goals: [O1, O4]}
  GOV-14: {components: [C01, C02], tests: [T09, T18], stages: [K8], goals: [O4]}
  PRO-14: {components: [C01], tests: [T29], stages: [K1, K2], goals: [O1]}
  IDE-01: {components: [C02], tests: [T01], stages: [K3], goals: [O1, O4]}
  IDE-02: {components: [C02], tests: [T01, T13], stages: [K8], goals: [O4, O5]}
  IDE-04: {components: [C02, C03], tests: [T02], stages: [K1, K3], goals: [O1]}
  IDE-05: {components: [C02], tests: [T31], stages: [K6], goals: [O5]}
  IDE-06: {components: [C02, C12], tests: [T19], stages: [K7], goals: [O5]}
  RES-01: {components: [C10, C12], tests: [T08, T24], stages: [K7, K8], goals: [O4, O5]}
  RES-02: {components: [C12], tests: [T24], stages: [K2, K7], goals: [O1, O5]}
  RES-03: {components: [C04], tests: [T05], stages: [K2, K3], goals: [O1]}
  RES-05: {components: [C12], tests: [T12, T24], stages: [K7], goals: [O5]}
  REC-02: {components: [C10], tests: [T08], stages: [K8], goals: [O4]}
  DET-01: {components: [C07], tests: [T10, T20], stages: [K6, K7], goals: [O3]}
  DET-02: {components: [C07], tests: [T07, T16], stages: [K2, K5], goals: [O2]}
  DET-04: {components: [C04, C07], tests: [T04, T06], stages: [K2], goals: [O1]}
  PRO-13: {components: [C04, C05, C06], tests: [T02, T04, T10, T11, T25], stages: [K1], goals: [O1]}
  PRO-12: {components: [C04, C06], tests: [T02, T04], stages: [K1, K3], goals: [O1]}
  PRO-05: {components: [C06], tests: [T14], stages: [K3], goals: [O1]}
  PRO-20: {components: [C04], tests: [T03, T04], stages: [K1], goals: [O1]}
  PRO-18: {components: [C03], tests: [T03, T07, T31], stages: [K3, K5], goals: [O1, O2]}
  PRO-19: {components: [C03, C05, C09], tests: [T03, T10, T11, T12, T21], stages: [K5, K6], goals: [O2, O3, O5]}
  PRO-15: {components: [C12], tests: [T30], stages: [K6], goals: [O3]}
  PRO-01: {components: [C03, C08], tests: [T30], stages: [K2], goals: [O1]}
  PRO-04: {components: [C07, C08], tests: [T17], stages: [K3], goals: [O3]}
  PRO-06: {components: [C08], tests: [T09, T18, T27], stages: [K1], goals: [O1, O3]}
  PRO-07: {components: [C08], tests: [T14], stages: [K4, K6], goals: [O2, O3]}
  PRO-10: {components: [C10], tests: [T08, T20], stages: [K6, K8], goals: [O3, O4]}
  PRO-16: {components: [C11], tests: [T13], stages: [K8], goals: [O4, O5]}
  CIF-P1: {components: [C02], tests: [T01], stages: [K8], goals: [O4]}
  CIF-P2: {components: [C02], tests: [T01], stages: [K8], goals: [O5]}
  CIF-P3: {components: [C02, C09], tests: [T02, T21], stages: [K5], goals: [O5]}
  CIF-A1: {components: [C09, C12], tests: [T12, T13, T21], stages: [K5, K6], goals: [O5]}
  CIF-A2: {components: [C10], tests: [T08], stages: [K8], goals: [O4]}
  HR-01: {components: [C03, C04], tests: [T02, T03], stages: [K1], goals: [O1]}
  HR-02: {components: [C07, C09], tests: [T06], stages: [K2], goals: [O1]}
  HR-03: {components: [C07, C08], tests: [T14], stages: [K4], goals: [O2]}
  HR-04: {components: [C07], tests: [T16], stages: [K3], goals: [O1]}
  HR-05: {components: [C10], tests: [T08, T20], stages: [K6, K8], goals: [O3, O4]}
  HR-06: {components: [C13], tests: [T23], stages: [K4], goals: [O2]}
  HR-07: {components: [C02, C08, C10], tests: [T09], stages: [K8], goals: [O4]}
  HR-08: {components: [C01], tests: [T15, T29], stages: [K1], goals: [O1]}
  HR-09: {components: [C01, C12], tests: [T24, T29], stages: [K7], goals: [O4]}
  HR-10: {components: [C04], tests: [T22], stages: [K1], goals: [O5]}
  HR-11: {components: [C03, C07, C13], tests: [T07, T23, T26], stages: [K5], goals: [O2]}
  HR-12: {components: [C07], tests: [T20], stages: [K6], goals: [O3]}
  HR-13: {components: [C08], tests: [T18], stages: [K6], goals: [O3]}
  HR-14: {components: [C12], tests: [T24], stages: [K7], goals: [O5]}
  HR-15: {components: [C13], tests: [T23], stages: [K4, K9], goals: [O2]}
  HR-16: {components: [C04, C13], tests: [T02, T25], stages: [K1], goals: [O1]}
  HR-17: {components: [C06, C13], tests: [T25], stages: [K3], goals: [O1]}
  HR-18: {components: [C07, C13], tests: [T26], stages: [K5], goals: [O2]}
  HR-19: {components: [C08, C13], tests: [T27], stages: [K1], goals: [O1, O3]}
  HR-20: {components: [C13], tests: [T28], stages: [K4, K9], goals: [O2]}
tests:
  T01: {mode: A, frequency: monthly, covers: [IDE-01, IDE-02, CIF-P1, CIF-P2]}
  T02: {mode: S, frequency: quarterly, covers: [PRO-13, PRO-12, IDE-04, HR-01, HR-16, CIF-P3]}
  T03: {mode: A, frequency: weekly, covers: [PRO-20, PRO-18, PRO-19, HR-01]}
  T04: {mode: A, frequency: weekly, covers: [PRO-13, PRO-20, PRO-12, DET-04]}
  T05: {mode: A, frequency: quarterly, covers: [RES-03]}
  T06: {mode: S, frequency: twice-yearly, covers: [HR-02, GOV-07, DET-04]}
  T07: {mode: A, frequency: monthly, covers: [DET-02, PRO-18, HR-11]}
  T08: {mode: M, frequency: yearly, covers: [PRO-10, REC-02, CIF-A2, RES-01, HR-05]}
  T09: {mode: M, frequency: yearly, covers: [GOV-14, PRO-06, HR-07]}
  T10: {mode: S, frequency: twice-yearly, covers: [PRO-19, DET-01, PRO-13]}
  T11: {mode: M, frequency: each-exercise, covers: [PRO-13, PRO-19]}
  T12: {mode: M, frequency: twice-yearly, covers: [PRO-19, GOV-07, RES-05, CIF-A1]}
  T13: {mode: S, frequency: yearly, covers: [PRO-16, IDE-02, CIF-A1, GOV-11]}
  T14: {mode: A, frequency: monthly, covers: [PRO-07, PRO-05, HR-03]}
  T15: {mode: M, frequency: quarterly, covers: [GOV-01, HR-08]}
  T16: {mode: A, frequency: monthly, covers: [DET-02, HR-04]}
  T17: {mode: A, frequency: monthly, covers: [PRO-04]}
  T18: {mode: A, frequency: monthly, covers: [PRO-06, GOV-14, HR-13]}
  T19: {mode: M, frequency: yearly, covers: [IDE-06]}
  T20: {mode: A, frequency: monthly, covers: [HR-05, HR-12, DET-01, PRO-10]}
  T21: {mode: S, frequency: quarterly, covers: [PRO-19, CIF-P3, CIF-A1]}
  T22: {mode: S, frequency: twice-yearly, covers: [HR-10]}
  T23: {mode: A, frequency: quarterly, covers: [HR-06, HR-11, HR-15]}
  T24: {mode: M, frequency: yearly, covers: [RES-02, RES-05, HR-09, HR-14, RES-01]}
  T25: {mode: A, frequency: monthly, covers: [HR-16, HR-17, PRO-13]}
  T26: {mode: A, frequency: monthly, covers: [HR-18, HR-11]}
  T27: {mode: A, frequency: weekly, covers: [HR-19, PRO-06]}
  T28: {mode: A, frequency: quarterly, covers: [HR-20]}
  T29: {mode: M, frequency: yearly, covers: [GOV-01, GOV-04, GOV-08, GOV-10, GOV-11, PRO-14, HR-09, HR-08]}
  T30: {mode: S, frequency: yearly, covers: [PRO-15, PRO-01]}
  T31: {mode: A, frequency: quarterly, covers: [PRO-18, IDE-05]}
```

### 11.5 Automation boundaries

| Action | Automation allowed | Approval needed |
|---|---|---|
| Read registers, logs, configurations, evidence | Yes | None, read-only credentials |
| Run discovery and diff against registers | Yes | None |
| Run automated (A) tests and write evidence | Yes | None |
| Generate change proposals (pull requests) for policy files | Yes | Human review and merge |
| Apply changes to firewall A or other DMZ rules | Proposal only | Security owner plus a second approver |
| Change firewall B, C09 or the gateway registry | No | Human in Z8 with two-person approval |
| Enact isolation L1 | Yes, by the trigger engine | Duty officer notified |
| Enact isolation L2 or L3 | No. Engine raises a decision request with a timer | Named authority |
| Reverse isolation | No | Same authority, two-person, after threat hunt |
| Handle break-glass secrets or the backup administrative credentials | No | Custodians in person |
| Delete or alter write-once logs or offline backups | No, and no path exists | n/a |
| Close or waive a failing test | No | Accountable executive, with expiry |

**Standing rule for agents.** An AI agent holds no standing credential in the vital estate (GOV-08). It may be given read-only, time-bound access for a test window, through the same gateway as a person, and recorded.

### 11.6 CI checks

Run on every change to the repository and on a schedule. A failing check blocks merge or raises a ticket.

| ID | Check | Inputs | Fails when |
|---|---|---|---|
| CK-01 | Flow policy lint | `policy/flows.yaml` | Default is not deny. Any rule with `any` source and destination. A flow without a requirement reference. F6 weakened. |
| CK-02 | Firewall export diff | Live rule export, `flows.yaml` | A permit rule exists that is not in policy. |
| CK-03 | Register schema | `registers/` | A record fails its schema, an owner is missing or a vital system has no rebuild test date. |
| CK-04 | Register versus discovery | Discovery output, asset register | Unknown asset seen, or register entry not seen for longer than its threshold. |
| CK-05 | Baseline drift | Baselines, device configs | A device differs from its baseline without a ticket. |
| CK-06 | Backup integrity | Hash manifests, store listing | A set has no hash, a hash differs, or immutability is not set. |
| CK-07 | Isolation readiness | Certificates, licences, time, storage, spares | Any margin below its limit (5.7). |
| CK-08 | Evidence freshness | `manifest.yaml`, `evidence/` | A requirement lacks a passing test record newer than its frequency. |
| CK-09 | Traceability completeness | `manifest.yaml` | A requirement has no component or no test, or a test covers an unknown ID. |
| CK-10 | Exceptions overdue | Exceptions and legacy registers | Review date passed, or accepting authority missing. |
| CK-11 | MFA coverage | Gateway and corporate logon configuration | Any admin or remote path without phishing-resistant MFA. |
| CK-12 | Egress policy coverage | Server inventory, proxy and firewall policy | A server or database host without default-deny egress. |
| CK-13 | Secrets scan | Whole repository | A secret, key or break-glass value is present. |
| CK-14 | Detection coverage | Crossing-point register, sensor inventory | A crossing point or segment has no sensor ID or documented reason. |

### 11.7 Work-package specification

Each work package in section 8 is stored as a file in `workpackages/` with this shape, so an agent can plan, execute and prove it.

```yaml
id: WP-03
name: Gateway and MFA
components: [C04]
requirements: [PRO-13, PRO-20, PRO-12, DET-04, RES-03, HR-01, HR-10, HR-16]
depends_on: [WP-01]
deliverables:
  - gateway pair in separate failure domains
  - gateway-owned FIDO2 registry with enrolment procedure
  - grant workflow with approver and expiry
  - session recording to the vital collector
  - kill switch from Z8 and gateway console
  - on-site emergency path
  - removal of every other internet-reachable listener
acceptance_tests: [T02, T03, T04, T05, T22, T25]
checks: [CK-01, CK-02, CK-11]
automation:
  may: [generate-config-from-policy, run-tests, produce-evidence]
  may_not: [change-registry, enrol-keys, apply-without-approval]
status: not-started          # not-started, in-progress, evidenced, expired
evidence: []
```

### 11.8 Evidence record

```yaml
test: T03
run_id: "2026-12-12T03:00:00Z-t03"
started: "2026-12-12T03:00:00Z"
finished: "2026-12-12T03:09:41Z"
inputs: {sources: [z1-corporate, z0-supplier, z0-internet], targets: [z3, z4, z5, z6, z8, z9]}
result: pass                 # pass, fail, error. error counts as fail.
measures: {unexpected_listeners: 0, successful_direct_routes: 0}
artefacts:
  - {name: scan-output.json, sha256: "<hash>"}
covers: [PRO-20, PRO-18, PRO-19, HR-01]
exported_to_write_once_store: true
reviewer: null               # required for S and M tests
```

### 11.9 Using this document as input

1. Read section 11.4 for the list of requirements, components and tests, and section 11.3 for the inputs the organisation must supply.
2. Build in the order of section 8. Within a work package, produce the deliverables and then run the acceptance tests.
3. Resolve any ID by the section it names: requirements in section 4, components in 5.4 and section 6, flows in 5.5, levels in 5.7 and 6.9, rules in 6.7, tests in section 10.
4. Treat all numbers marked *(default)* as parameters, not constants.
5. Never treat a design artefact as proof of a requirement. Only a passing evidence record newer than the test's frequency is proof.

## 12. Costs and new failure modes

| Control | Cost or friction | New failure mode | Mitigation |
|---|---|---|---|
| Gateway with phishing-resistant MFA | Keys for every user and partner, enrolment, loss handling | Gateway is a single point of failure and a high-value target | HA pair, hardening, patch window, on-site emergency path, T22 |
| MFA on every corporate admin and remote path | Rollout effort, legacy systems that cannot do MFA | Lockouts, shadow bypasses | Gateway-fronting for systems that cannot do MFA, break-glass, time-boxed exceptions with board visibility |
| Gateway-owned credential registry | A second registry to run and keep accurate | Drift from HR joiner-mover-leaver data | Treat as a service with an owner. Monthly reconciliation. Grants expire anyway |
| Time-bound grants and idle disconnect | Partner friction, support load | Pressure to extend or bypass | Pre-approved maintenance windows, clear renewal path |
| Deny-by-default firewalls | Initial breakage of undocumented flows | Outages from missed dependencies | Observe mode first from passive discovery, then enforce |
| Server egress default-deny | Proxy upkeep, change requests for new destinations | Blocked legitimate updates and integrations | Named-destination change process, staging for updates |
| Auto-L1 | Occasional false positive disables a legitimate account | Operational disruption from automation | Narrow trigger scope, duty-officer notification, fast review SLA |
| Isolation control inside the estate | Drills, process, manual procedures | An isolation event is itself an availability incident | Graduated levels, drills, manual procedures, readiness checks |
| Three-month isolation | Staffing, manual work | Patch drift, loss of external visibility, media infection | Staging in DMZ, scheduled controlled updates, media-scanning station |
| Offline store and spares | Hardware, storage, process | Stale backups, backups no one can read | Hash on write and restore, restore tests, printed manifests |
| Immutable backups and write-once logs | Storage cost, no quick deletion | Cannot remove mistakes or sensitive data quickly | Retention policy, tiered immutability, legal review of what is retained |
| Local identity services | Duplicate services | Drift from corporate policy | Separate service with an owner and its own review |
| Break-glass secrets per site | Sealed storage, tests | Expired or lost secrets | Test in every exercise, rotate after use |
| Sensitive-data encryption with separate keys | Key management effort | Key loss makes data unrecoverable | Escrow in the offline store, tested recovery |
| Automation pipeline | Build and run cost | Pipeline compromise gives a path to the estate | Read-only inside the estate, no change authority ([11.5](#115-automation-boundaries)) |

## 13. Limits

- The hard requirements are the 34 actions and 5 asks listed in section 4. The pattern does not cover other ASD publications, the Essential Eight, the enterprise IT or cloud chapters, assessment or maturity methods, transition timelines, or regulatory obligations. ASD's separate advice on isolating vital systems has more technique detail than this document reproduces.
- Which action applies to which technical domain is shown by tick marks in ASD's own matrix and is not reproduced here. Check the original for that mapping.
- ASD's documents are written for physical-process OT. The `P-MVE` profile is an interpretation.
- ASD publishes no rating or maturity scheme. Phases are a sequence, not a score. This pattern gives none either. Effect and confidence ratings in section 7 are the author's judgement.
- The incident account relies on the Library's own review. It is self-authored, the entry point is assessed, and some analysis was still under way when it was published. Cost figures in the press differ and are not used.
- Counterfactuals are judgement, not simulation. The pattern cannot guarantee prevention. It is built to remove the practical paths the replay found, detect the rest quickly, and make recovery fast and proven.
- Cloud services are outside the inputs. The pattern treats cloud-hosted enabling systems as a per-system isolation decision.
- The hardening requirements HR-01 to HR-20, the level model, flow policy, thresholds, tests and work packages are suggestions. Adapt them to your environment, risk profile and obligations.
- Nothing here is legal, regulatory or assurance advice.

## 14. Glossary

| Term | Meaning |
|---|---|
| Air-gapped | Not connected by any network path to other systems. |
| Break-glass | Emergency credentials, sealed and tested, used when normal identity is unavailable. |
| DMZ | Network segment between trust zones where traffic is inspected and terminated. |
| Enabling systems | Systems a vital system depends on to function, including some outside the estate. |
| FIDO2 | Standard for phishing-resistant authentication using hardware security keys or platform authenticators. |
| Gold, Silver | Strategic and tactical layers of a crisis command structure. |
| Gateway | The single remote-access broker in the DMZ. |
| IdP | Identity provider. |
| Isolation points | The places where the vital estate can be cut off from every other network. |
| JIT | Just-in-time: access granted for a task and a time window, then removed. |
| Jump host | Hardened system that remote users connect to first. |
| Minimum operating state | The degraded but safe state a vital system must reach before return to service. May involve manual processes. |
| Minimum viable service | The smallest service the organisation must keep delivering. |
| MFA | Multi-factor authentication. |
| MVE, MVC | Minimum viable estate, minimum viable company: the smallest set of technology and process that delivers the minimum viable service. |
| OT | Operational technology: systems that detect or cause a direct change to the physical environment. |
| RTO, RPO | Recovery time objective and recovery point objective. |
| SLI, SLO | Service level indicator and objective. |
| SSO | Single sign-on. |
| TAP, SPAN | Ways to copy network traffic to a passive sensor. |
| Vital estate, vital OT | Systems it is unacceptable to have offline for an extended period, judged from the safe provision of the minimum viable product, plus the enabling systems they need. |
| Write-once (WORM) | Storage that accepts writes once and cannot be altered or deleted within its retention period. |

## 15. Sources and contact

- ASD, *Essentials for OT*, 2026, and the *Essentials series: Reading guide*, 2026. Hard requirements, paraphrased in section 4.
- ASD, *CI Fortify: Guidance for Australian critical infrastructure service continuity and resilience*, 2025. Preparation steps and two actions, paraphrased in section 4.2. ASD page: <https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify>
- British Library, *Learning lessons from the cyber-attack: British Library cyber incident review*, 8 March 2024: <https://www.bl.uk/home/british-library-cyber-incident-review-8-march-2024.pdf>
- UK Information Commissioner's Office, *Statement on British Library's 2023 ransomware attack*, 30 April 2025: <https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2025/04/statement-on-british-library-s-2023-ransomware-attack>
- British Library, *Annual Report and Accounts 2024/25*, for the description of recovery as gradual and incremental.
- A separate third-party CI Fortify assessment of the incident (report dated 23 September 2026) informed the residual-risk points. It is not ASD guidance.
- ASD contact: 1300 CYBER1 (1300 292 371).

The links above were carried over from the source material and were **not re-checked** when this file was written (the writing environment could not reach those sites). Confirm them before relying on them.

ASD publications are © Commonwealth of Australia. The British Library review is © the British Library. This file paraphrases them, is not a substitute for the originals, and is not endorsed by either organisation.
