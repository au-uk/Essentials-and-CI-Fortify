# ASD Essentials and CI Fortify: SRE Operator Guide

A technical summary of two ASD publications for the people who build and run OT: what each action asks for, how it is commonly implemented, how to test it, and a reference IT and OT architecture that gives every action a home.

> **Status.** Unofficial summary, paraphrased from ASD's *Essentials for OT* (2026), the *Essentials series reading guide* (2026) and *CI Fortify* (2025). Not endorsed by ASD. Not an assessment. The "Implementation" columns, the architecture and the tests are suggested good practice, not ASD requirements. ASD's actions are technology-agnostic.

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope and sources](#2-scope-and-sources)
3. [Essentials for OT: the model](#3-essentials-for-ot-the-model)
4. [Action reference](#4-action-reference)
5. [Identity design note: where SSO fits](#5-identity-design-note-where-sso-fits)
6. [CI Fortify](#6-ci-fortify)
7. [Reference architecture](#7-reference-architecture)
8. [Coverage matrix](#8-coverage-matrix)
9. [Verification plan](#9-verification-plan)
10. [Limits](#10-limits)
11. [Glossary](#11-glossary)
12. [Sources and contact](#12-sources-and-contact)

## 1. At a glance

CI Fortify asks operators to do three things, in order:

1. **Prepare.** Keep an inventory of OT assets and enabling systems. Identify vital OT. Identify the isolation points.
2. **Isolate.** Be able to cut vital OT and enabling systems off from the internet and all other networks, corporate and third-party included, for **3 months**, with critical services still running.
3. **Rebuild.** Prove you can rebuild vital OT and enabling systems completely and rapidly from **offline, known-good, tested** backups of firmware, configuration and processes.

Essentials for OT supplies the actions behind them. The ones operators ask about most:

| Question | Short answer | Action |
|---|---|---|
| MFA? | Phishing-resistant MFA for anyone authenticating across the OT perimeter, or from any network not solely under OT administrative control. | PRO-13 |
| SSO? | Not mentioned. Vital OT must not depend on outside identity, so it needs its own identity service. | PRO-19 |
| Remote access? | Never routed directly into OT. Terminates in the OT DMZ. Time-bound, no permanent connections, idle disconnect, recorded. | PRO-20, DET-04 |
| Segmentation? | Approved pathways only. Safety systems segmented at a network boundary. Non-production kept apart. | PRO-18 |
| Backups? | Per site, isolated from network access, restorable to a common point in time. Test rebuild against RTO and RPO, including without backups. | PRO-10 |
| Recovery? | Recover any system that cannot stay offline to a minimum viable service, without supplier support. | REC-02 |
| Logging? | Host logging in OT. Collection and investigation stay available when outside systems are down. | DET-01 |

## 2. Scope and sources

| Code | Document | Used for |
|---|---|---|
| OT | ASD Essentials for OT (21 pp, 2026) | Principles, actions, domains, phases |
| RG | ASD Essentials series reading guide (5 pp, 2026) | Which publication to read for what |
| CIF | CI Fortify: guidance for Australian critical infrastructure service continuity and resilience (8 pp, 2025) | Isolation and rebuild asks |

Conventions in this file:

- **IDs** such as `PRO-13` are ASD action identifiers. They are for traceability and do not set the order of work (OT pp.3-4).
- **Scope** is `OT` (mostly the OT team acts) or `IT+OT` (both teams act). This is a suggested split. ASD does not assign roles.
- **ATT&CK** lists the technique names the OT matrix attaches to an action, where it gives any.
- **Page references** such as `OT p.7` point to the source.

## 3. Essentials for OT: the model

Every Essentials chapter has three layers: **Principles** (security outcomes), **Actions** (what must be done) and **Domains** (where each action applies). Implement a chapter by working through each action in the domains it applies to (OT pp.3-4).

**OT** here means systems that detect or cause a direct change to the physical environment by monitoring or controlling devices, processes and events. **Vital OT** is the subset of critical systems it is unacceptable to have offline for an extended period, judged from the safe provision of a minimum viable product, taking manual processes and business continuity plans into account (OT p.3).

### Domains and phases

| Domain | Priority | Covers |
|---|---|---|
| Boundary services | Phase 1 | Assets brokering connectivity between environments of different trust: internet-facing services, edge devices, connections to other OT systems. |
| Critical processes and services | Phase 1 | Core systems and networks essential to safely deliver the product or service. |
| Privileged environments | Phase 2 | Systems and devices supporting privileged activity and high-impact administration. In OT, any device with connectivity inside a privileged environment is treated as privileged. |
| Identity services | Phase 2 | Directories, authentication and authorisation services, credential stores. |
| Business systems | Phase 3 | Enterprise support functions. May sit in IT but can count as OT through process support. |
| Governance and culture | Throughout | Capability domain. |
| Visibility and response | Throughout | Capability domain. In OT it also supports engineering fault analysis. |
| User devices | Not mapped | Typically configured end-user devices should be prohibited in OT, so this domain is left out of the technical matrix. |

Phases are a **sequence, not a rating**. They give no assurance of control effectiveness, compliance or maturity. In OT the technical domains are ordered to put safe, continuous operation of physical processes first (OT pp.7-8).

Non-production environments (development, test, staging) are in scope. Assign them to domains by function, connectivity, data, privileges and potential impact on production. Where one holds production trust, administrative access, or can modify or deploy to production, protect it to the same level as the production environment it can affect (OT pp.5-6).

> **Not reproduced here.** Which action applies to which technical domain is shown by tick marks in the OT matrix (OT pp.12-20). Check the PDF for that mapping.

## 4. Action reference

34 actions, grouped by theme. "Required" paraphrases ASD. "Implementation" is suggested.

### 4.1 Governance and culture

| ID | Required | Implementation (suggested) | ATT&CK | Scope |
|---|---|---|---|---|
| GOV-01 | Define executive and board accountabilities for OT cyber risk. Set, monitor and adjust risk appetite. Review at a defined cadence. | Named accountable executive. OT risk appetite statement. Review calendar. | | IT+OT |
| GOV-04 | Enough skilled people and resources to operate, monitor, maintain and manage controls across OT. Responsibilities in role descriptions. | RACI per control. Role descriptions that name OT security duties. | | IT+OT |
| GOV-08 | Executive accountability for AI use, governance and risk. | Extend the GOV-01 owner, or name an AI owner. | | IT+OT |
| GOV-10 | Treat OT system information, and outside systems critical to OT, as high-value. Prevent public disclosure of OT device installation details. Require third parties to do the same. | Contract clauses. Review public tenders, case studies and internet exposure. | | IT+OT |
| GOV-11 | Assess and manage supply-chain risk for hardware, software and third-party services. Confirm essential-service providers understand vital OT and can meet agreed prioritised support. Use only trustworthy suppliers. | Priority-support terms in contracts. Supplier security questionnaire and evidence. | | IT+OT |
| GOV-14 | Identify, assess and manage risk of legacy and unsupported systems that stay operationally critical until removed or replaced. | Legacy register with owner, risk, compensating controls, exit date. | | IT+OT |
| GOV-07 | Regularly exercise isolation and sustained isolated operation: isolation decision-making, threat hunting before reconnection, safe removal of isolation, operating for the defined period, artefact capture, staff movement in degraded communications. | Start with one site or segment, then widen. Record defects and fix before the next run. See [section 9](#9-verification-plan). | | IT+OT |
| PRO-14 | Awareness training tailored to how personnel interact with OT, updated regularly. | Role-based content for operators, engineers, contractors. | | OT |

### 4.2 Visibility and response

| ID | Required | Implementation (suggested) | ATT&CK | Scope |
|---|---|---|---|---|
| IDE-01 | Approved asset inventory with automated discovery of new or changed assets. Record physical and logical location, role, criticality, dependencies, known vulnerabilities, compensating controls. Treat infrastructure, OS, applications, identities, credentials and data as distinct assets. | Passive discovery from SPAN or TAP feeds, reconciled against site walk-downs. One register, versioned. | | IT+OT |
| IDE-02 | Identify and document vital OT and the enabling systems and services it depends on, including those outside OT. | Start from each critical service and its minimum viable product. Trace power, network, time, naming, identity, licences, supplier access. | | IT+OT |
| IDE-04 | Analyse the OT attack surface, security boundaries and connectivity, including the points through which complete isolation can be enacted. Review continuously. | Network diagrams with every crossing point numbered and owned. | | IT+OT |
| IDE-05 | Identify and document safety components of physical and electrical systems, and the connectivity and dependencies between safety systems. | One end-to-end drawing per safety function. | | OT |
| IDE-06 | Identify the communication and alerting infrastructure that carries safety functions to external alarm systems. Assure those paths when communications are degraded or unavailable. | Test alarm paths with normal communications switched off. | Loss of safety | OT |
| RES-01 | Update business and operational continuity plans for isolation impact. Documented, tested, approved OT incident procedures (safety events, who takes part including third parties, loss of visibility, workstation compromise). Per-site copies of playbooks, drawings, install, reset and configuration instructions, break-glass secrets and keys, emergency contacts, held independently of the systems being recovered. | Printed and offline copies at each site. Review after every exercise. | | IT+OT |
| RES-05 | Alternative site-to-site and site-to-staff communications for degraded conditions. A process to get the right staff to the right site when isolation is enacted. Forensic artefact collection built into response plans, for later offline analysis in pre-approved areas. | Radio, landline or phone tree with a printed contact list. Pre-approved offline analysis location. | | IT+OT |
| RES-03 | Establish, maintain and exercise a plan to rapidly disconnect remote access when malicious activity is found. | One documented kill switch at the gateway. Timed in exercises. | | IT+OT |
| RES-02 | A process for personnel to raise an OT cyber concern, independent of systems outside OT. | Phone or radio route to the OT control room. | | IT+OT |
| REC-02 | Recover, without supplier support, any system that cannot acceptably stay offline, at least to a minimum viable service. Include a plan to replace key OT devices after destructive attacks. | Spares pre-positioned at each site. Rebuild tests. See [section 9](#9-verification-plan). | | OT |
| DET-01 | Host-based logging on operator, engineering and server systems in OT. Log collection, query and investigation stay available when systems outside OT are down. | Collector and search inside OT with its own storage. Pass copies out only through the DMZ. | Indicator removal on host | OT |
| DET-02 | Continuous traffic capture and monitoring on both sides of every OT-connected DMZ boundary. Monitor traffic between OT segments with high signal-to-noise detection. Alert on control protocols crossing boundaries unexpectedly. | Passive sensors on mirror ports. Baseline normal flows first. | Port scanning; Remote services; Standard application layer protocol; Remote system discovery | OT |
| DET-04 | Record all remote sessions (user, timestamp, target). Monitor for deviations from validated patterns. | Session recording on the gateway. Baseline by user and target. | | OT |

### 4.3 Identity and access

| ID | Required | Implementation (suggested) | ATT&CK | Scope |
|---|---|---|---|---|
| PRO-13 | Phishing-resistant MFA for users authenticating across a perimeter into OT, or from any network not under the organisation's sole OT administrative control. Unique credentials per device and account. Change default, supplier and simple passwords before commissioning or replacement, with compensating controls where unique credentials are unsupported. Confirm break-glass accounts and their secrets work for admin access during isolation. | FIDO2 security keys or smartcards, enforced at the DMZ gateway because many OT devices cannot do MFA. Vault for device secrets. Credential change on the commissioning checklist. Sealed break-glass copies per site, tested in exercises. | Valid accounts; Remote services; Default credentials | IT+OT |
| PRO-12 | Grant, track and periodically review approval of all remote access users, using secure protocols and minimum access. Distinct administrative or privileged roles on unique accounts with minimum privileges. | Named admin accounts, separate from daily accounts. Access review on a set cadence. | Remote services; Valid accounts | IT+OT |
| PRO-05 | Manage supporting site infrastructure from a dedicated management network inside the most critical network it connects to. Admin, engineering and troubleshooting access only from dedicated, hardened environments isolated from unprivileged workloads, in a segment of equal or greater trust. | Dedicated admin workstations in the privileged segment. No email or browsing on them. | Lateral tool transfer; Remote services; Valid accounts | OT |

### 4.4 Connectivity and isolation

| ID | Required | Implementation (suggested) | ATT&CK | Scope |
|---|---|---|---|---|
| PRO-20 | Remote access is never routed directly into OT. Terminate all traffic in the OT DMZ before the next hop. Time-bound grants, no permanent connections, disconnect after inactivity. Notify local operators of authorised remote maintenance or supplier activity. | Hardened jump host or gateway in the DMZ. Just-in-time approval. Idle timeout. Remove always-on supplier VPNs. Announce supplier sessions to the site. | External remote services; Remote services; Valid accounts | OT |
| PRO-18 | OT talks to other networks only over explicitly approved pathways. Design so each service can sit in its own segment or enclave. Isolate OT sites and business function zones, with policy-driven DMZ communication. Segment safety systems from non-safety parts at a network boundary, not by device configuration alone, and protect them from change from outside the site safety boundary. Isolate non-production OT from production and from each other. | Deny-by-default firewalls. Separate safety, control and DMZ zones. Test and development in their own enclave. | Remote services; Internet accessible device; Lateral tool transfer; Loss of safety | OT |
| PRO-19 | DMZs isolating OT perimeters from all networks not under sole administrative control. Documented isolation procedures with clear physical identification of cables and equipment. Isolation points manageable only from within vital OT. Maintain the capability to isolate vital OT and sustain safe operation for a defined period aligned to critical service continuity, and verify isolation on enactment and throughout. Services vital OT depends on run independently of systems outside OT, with separate software, credentials, storage, policy and servers. | Isolation control inside the OT zone. Labelled cables and patch points. Local time, naming, identity and licence services. See [section 7](#7-reference-architecture). | External remote services; Exploitation of remote services; Internet accessible device; Lateral tool transfer; Remote services; Connection proxy; Loss of availability; Loss of control; Loss of view | IT+OT |
| PRO-15 | Site access controls and a safe operator environment that keep working in a degraded or isolated state. Physical security where physical access poses heightened risk. Disable unused physical ports and removable-media interfaces where continuity allows. | Badge or key control. Port blockers. Controlled media-scanning station. | Replication through removable media; Transient cyber asset | OT |
| PRO-01 | Size and configure new network devices so traffic capture can be enabled without later configuration change. Sanitise and securely dispose of hardware, including devices returned to suppliers, using trusted onsite or domestic disposal. | Capture capacity in procurement specs. Disposal procedure with certificate. | Theft of operational information | IT+OT |

### 4.5 Harden, maintain and recover

| ID | Required | Implementation (suggested) | ATT&CK | Scope |
|---|---|---|---|---|
| PRO-04 | Detect and respond to configuration changes in OT and its DMZs, including name-resolution records. Approved baselines that disable unneeded physical and communications ports, services, insecure settings and weak protocols, prevent unauthorised name-resolution changes, monitor access to exposed services, and bring updatable critical OT to the same baseline as IT equivalents. Harden new control software, including modelling, forecasting and decision-support systems that feed control, where it does not degrade availability or safety. | Golden baseline per device type. Change alerts on configuration and DNS or hosts records. | Modify parameter; Default credentials; Exploitation of remote services; Adversary in the middle; Remote system discovery; Internet accessible device; Modify program; Manipulation of control | OT |
| PRO-06 | Patch within defined risk-based timeframes. Record each asset that cannot or will not be patched, and why. Compensating protections for unpatched or unsupported-but-critical assets. Keep a register with the reason, compensating protections, accepted residual risk and accepting authority, reviewed on a defined cadence and when exposure changes. | Exceptions register in the same system as the asset register. | Exploitation of remote services; Exploit public-facing application; Internet accessible device | IT+OT |
| PRO-07 | Only approved, integrity-verified software executes where supported. Exceptions minimised, risk-accepted, time-bound and reviewed. | Application allow-listing on operator, engineering and server systems. | User execution; Scripting; Command line interface | OT |
| PRO-10 | Regularly test rebuild, backup and restoration against RTO and RPO, including rebuilding without backups. Back up firmware, configuration, licence, calibration, project and logic files, and supplier images needed to rebuild OT. Hold them per site, isolated from network access, on a schedule matched to criticality and rate of change, restorable to a common point in time. | Offline or air-gapped store at each site. Hash on write and on restore. Restore test on spare hardware. | Data destruction; Modify program | OT |
| PRO-16 | Identify, test and resolve third-party dependencies that would fail under isolation (licensing, activation, updates, supplier support, licences tied to hardware identifiers). Verify integrity and provenance of assets, software, components and updates, and record origin and handling history. | Dependency test: block outbound access to a test system and record what stops. Stage and verify updates in the DMZ. | Loss of availability; Supply chain compromise | IT+OT |

## 5. Identity design note: where SSO fits

ASD does not mention SSO. It does ask that services vital OT depends on run on **separate software, credentials, storage, policy and servers** (PRO-19), and it asks for phishing-resistant MFA at the perimeter crossing (PRO-13). A split that satisfies both, suggested here:

| Population | Identity store | MFA | Note |
|---|---|---|---|
| Corporate staff, IT systems | Corporate IdP with SSO | Per IT policy | SSO is a reasonable choice on the IT side. |
| Staff and suppliers reaching OT remotely | Their own identity, then an OT-side account | Phishing-resistant, enforced at the DMZ gateway | PRO-13, PRO-20. Session ends in the DMZ. |
| Operators and engineers on site | OT-hosted directory | Where the platform supports it | Unique accounts, no shared logins (PRO-13). |
| Administrators | OT-hosted admin accounts, separate from daily accounts | Phishing-resistant | Dedicated admin workstations (PRO-05, PRO-12). |
| Break-glass | Local accounts, secrets sealed per site | n/a | Tested during isolation exercises (PRO-13). |

Design rule: if the corporate IdP disappears, people on site must still be able to log in to vital OT.

## 6. CI Fortify

### 6.1 Why

State-sponsored actors routinely target Australian critical infrastructure, possibly for espionage or to prepare disruptive and destructive effects in a crisis or conflict. Cybercriminals add exfiltration, extortion and ransomware. CI Fortify traces OT-focused incidents from Stuxnet (2010) through Industroyer (2016), Triton (2017), Colonial Pipeline (2021, where an IT breach led to a proactive OT shutdown) and Industroyer 2 (2022) (CIF pp.1-3).

### 6.2 Definitions

- **Critical services:** services required to sustain the survival of Australians, or that support national security and economic stability.
- **Vital OT and enabling systems:** systems essential to the continuity of a critical service provided by a CI operator (CIF p.4).

### 6.3 Preparation

- [ ] **Inventory.** Up-to-date inventory of OT assets and enabling systems: type, role, location, dependencies, classified by function and criticality, kept current across the lifecycle. ASD's *Foundations for OT cybersecurity: Asset inventory guidance* covers this in more detail. (IDE-01)
- [ ] **Vital OT.** Define critical services, then decide which systems must stay functional to deliver them, considering business impact and technical dependencies. Not all OT is vital; decide per service. (IDE-02)
- [ ] **Isolation points.** Identify them once vital systems are known. (IDE-04, PRO-19)

### 6.4 Action 1: temporary isolation

Isolate vital OT and enabling systems from the internet, other networks and systems, including corporate and third-party, for **3 months** while maintaining critical services (CIF p.5).

- Have a **graduated plan**: define vital systems, prioritise their protection for continuity, and set thresholds to assess the risk and impact of isolating on operations and critical service continuity.
- Expect broken business processes. Automated flows that cross to adjacent networks will need manual completion. Write the manual procedure for each.
- Complete isolation may be hard at first, depending on architecture, business processes and staffing (CIF p.7).

An illustrative level model (not from ASD):

| Level | State | Trigger (example) | Typical actions |
|---|---|---|---|
| 0 | Normal | none | All approved paths open, monitored. |
| 1 | Restricted | Heightened threat advice | Suspend non-essential remote access and supplier sessions. Tighten DMZ policy. |
| 2 | External cut | Credible threat to IT | Cut corporate and third-party links to OT. Run on local services. |
| 3 | Full isolation | Confirmed compromise or crisis | Enact isolation points. Manual procedures for crossing processes. Verify isolation. |

### 6.5 Action 2: prove a complete rebuild

Show you can rebuild vital OT and enabling systems completely and rapidly (CIF p.6). This matters when malicious action occurs before or triggers after isolation, when isolation is not fully effective, when confidence in evicting the actor is low, or when normal backups are unavailable or untrusted.

- [ ] Assess the minimum requirements to rebuild each critical function.
- [ ] Decide which backup components are prioritised, which spares are held, and where they are pre-positioned.
- [ ] Hold offline, known-good, tested backups of firmware, configuration and processes for all vital systems.
- [ ] Define the minimum operating state. It may differ significantly from business as usual and may involve manual processes.

### 6.6 Parallel benefits

Proactive resilience (protect through isolation rather than per-incident fixes), long-term stability (readiness for contingencies including weather and safety events) and lower cost of disruption (current, tested plans cut recovery time and financial loss) (CIF p.6).

## 7. Reference architecture

One way to build IT and OT so every action in section 4 and every CI Fortify ask has a home. Illustrative. Numbers are component IDs used in the coverage matrix.

```mermaid
flowchart LR
  subgraph OUT["Outside"]
    NET["Internet"]
    SUP["Suppliers and vendors"]
    SITES["Other sites"]
  end
  subgraph IT["Corporate IT"]
    SSO["4: SSO IdP and MFA service"]
    BIZ["Business systems"]
  end
  FW1{{"Firewall: deny by default"}}
  subgraph DMZ["OT DMZ"]
    GW["4: Remote access gateway - MFA, time-bound, recorded"]
    STG["11: Software and patch staging"]
    SEN["7: Network sensors both sides"]
  end
  FW2{{"Firewall: deny by default"}}
  subgraph OT["Vital OT - isolation boundary"]
    ADM["5: Admin workstations"]
    IDS["6: OT identity, time, naming, licence"]
    LOG["7: Log collector and search"]
    REG["2: Asset and dependency register"]
    HMI["8: SCADA, HMI, engineering"]
    PLC["8: Controllers and field devices"]
    SAFE["8: Safety systems, own segment"]
    ISO["3: Isolation control"]
  end
  STORE["9: Per-site offline store"]
  RESIL["10: Site resilience"]
  GOV["1: Governance and people"]

  NET -.-> BIZ
  SUP --> FW1
  SSO --> FW1
  BIZ --> FW1
  FW1 --> GW
  GW --> FW2
  STG --> FW2
  FW2 --> ADM
  FW2 --> HMI
  HMI --> PLC
  SEN -.-> LOG
  ISO -.->|"cuts"| FW2
  STORE -.->|"rebuild"| HMI
  SITES -.-> SUP
  RESIL -.- OT
  GOV -.- IT

  classDef iso fill:#FCA311,stroke:#14213D,color:#14213D
  class ISO iso
```

### 7.1 Components

| # | Component | How it is built (suggested) |
|---|---|---|
| 1 | Governance and people | Accountable executive and budget. Supplier terms. Legacy register. Training. Exercise calendar. AI accountability. |
| 2 | Asset, dependency and safety-path register | Passive discovery plus walk-downs. Records vital OT, dependencies, isolation points, safety links and alarm paths. |
| 3 | Boundary, DMZs and isolation control | Deny-by-default firewalls. DMZs. Separate safety, control and test zones. Isolation control inside OT so it cannot be reversed from outside. |
| 4 | Remote access and MFA | Gateway in the DMZ. Phishing-resistant MFA. Time-bound approval. Idle timeout. Session recording. Kill switch. |
| 5 | Admin workstations and break-glass | Dedicated, hardened, in a segment of equal or greater trust. Named admin accounts. Sealed break-glass secrets per site. |
| 6 | OT-hosted services | Own identity, time, naming and licence services. Unique device credentials. No outside dependency. |
| 7 | Logging and monitoring | Collector and search inside OT. Passive sensors on both sides of each DMZ and between segments. |
| 8 | Hardened vital OT | Baselines with change alerts. Patch or compensate with an exceptions register. Allow-listing. Secure lifecycle. Safety segment. |
| 9 | Offline store per site | Offline known-good backups, spares, printed playbooks, break-glass secrets. Rebuild tested without the supplier. |
| 10 | Site resilience | Out-of-band communications. Physical and media controls. Tested incident plan. A way to raise concerns without outside systems. |
| 11 | Supplier and software staging | Third-party dependencies tested under isolation. Updates verified for integrity and provenance in the DMZ before use. |

### 7.2 Flow policy (intent)

Illustrative policy intent, not vendor syntax.

```yaml
default: deny
flows:
  - id: F1
    from: corporate-it
    to: ot-dmz/remote-gateway
    allow: gateway-session        # MFA, time-bound, recorded (PRO-13, PRO-20, DET-04)
  - id: F2
    from: supplier
    to: ot-dmz/remote-gateway
    allow: gateway-session        # approved, time-limited grant (PRO-12, PRO-20)
  - id: F3
    from: ot-dmz/remote-gateway
    to: vital-ot/admin-and-hmi
    allow: approved-admin-protocols   # session ends in the DMZ first (PRO-20)
  - id: F4
    from: ot-dmz/staging
    to: vital-ot/services
    allow: verified-updates       # integrity and provenance checked (PRO-16)
  - id: F5
    from: vital-ot/log-collector
    to: ot-dmz/export
    allow: log-copy               # collection stays inside OT (DET-01)
  - id: F6
    from: any
    to: vital-ot
    allow: none                   # no direct routes (PRO-20, PRO-19)
```

### 7.3 Isolation runbook outline

1. Decision: the named owner enacts the agreed level from the graduated plan (GOV-01, GOV-07).
2. Suspend remote access with the kill switch. Notify site operators (RES-03, PRO-20).
3. Enact isolation at the labelled points, from inside vital OT (PRO-19).
4. Verify isolation: no routes, no sessions, sensors quiet on the outside link (PRO-19, DET-02).
5. Switch to local services and manual procedures for crossing processes (PRO-19, CIF p.5).
6. Use out-of-band communications. Move staff to site where the plan says so (RES-05).
7. Capture forensic artefacts for offline analysis in the pre-approved area (RES-05).
8. Before reconnection: hunt for threats, then remove isolation safely and verify (GOV-07).

### 7.4 Rebuild runbook outline

1. Confirm the minimum operating state for the affected function (CIF p.6).
2. Retrieve playbooks, drawings and break-glass secrets from the per-site copy (RES-01).
3. Fetch firmware, configuration, licence, calibration, project and logic files and supplier images from the offline store. Verify hashes (PRO-10).
4. Rebuild on spares, without supplier support (REC-02).
5. Restore to a common point in time. Re-apply the baseline (PRO-10, PRO-04).
6. Re-issue credentials. Do not reuse suspect ones (PRO-13).
7. Verify behaviour against the safety documentation, then return to service (IDE-05, IDE-06).

## 8. Coverage matrix

Every action in section 4 maps to at least one component in section 7. Addressing an action in a design is not the same as meeting it in operation.

| ID | Action | Components |
|---|---|---|
| DET-01 | Centralised event logging | 7 |
| DET-02 | Event detection | 7 |
| DET-04 | Baselined high-risk access | 4 |
| GOV-01 | Executive cyber security accountability | 1 |
| GOV-04 | Cyber security resourcing | 1 |
| GOV-07 | Continuous improvement, isolation exercises | 1 |
| GOV-08 | Executive AI accountability | 1 |
| GOV-10 | System exposure minimisation | 1 |
| GOV-11 | Supplier cyber security assurance | 1 |
| GOV-14 | Legacy system management | 1 |
| IDE-01 | Asset identification | 2 |
| IDE-02 | Business criticality rating | 2 |
| IDE-04 | Security risk identification | 2 |
| IDE-05 | Asset interdependencies | 2 |
| IDE-06 | Resilience requirement identification | 2 |
| PRO-01 | Secure system lifecycle | 8 |
| PRO-04 | Secure configuration management | 8 |
| PRO-05 | Secure administration | 5 |
| PRO-06 | Vulnerability management | 8 |
| PRO-07 | Trustworthy software | 8 |
| PRO-10 | Regular and proven backups | 9 |
| PRO-12 | Least privilege access | 4, 5 |
| PRO-13 | Identity, credential and access management | 4, 5, 6 |
| PRO-14 | Awareness training | 1 |
| PRO-15 | Physical access control | 10 |
| PRO-16 | Cyber supply chain security | 11 |
| PRO-18 | Network segmentation and segregation | 3, 8 |
| PRO-19 | OT isolation | 3, 6 |
| PRO-20 | Remote access | 4 |
| REC-02 | System recovery assurance | 9 |
| RES-01 | Incident planning | 9, 10 |
| RES-02 | Incident reporting | 10 |
| RES-03 | Incident response (disconnect remote access) | 4 |
| RES-05 | Incident coordination | 10 |

CI Fortify asks:

| Ask | Where | Actions |
|---|---|---|
| Inventory OT assets | 2 | IDE-01 |
| Identify vital OT and enabling systems | 2, 6 | IDE-02 |
| Identify isolation points | 3 | IDE-04, PRO-19 |
| Isolate for 3 months | 3, 6, 10, 11 | PRO-19, PRO-16, GOV-07 |
| Prove a complete rebuild | 8, 9 | PRO-10, REC-02 |

## 9. Verification plan

A design is not evidence. Run these and keep the output. Pass criteria are suggested.

| # | Test | Pass criteria | Evidence | Covers |
|---|---|---|---|---|
| T1 | Reconcile discovery output with a site walk-down | No unknown assets. Differences logged and closed. | Diff report | IDE-01, IDE-02 |
| T2 | Dependency test: block outbound access from a test system | Every failure recorded with an owner and a fix | Test log | PRO-16, IDE-02 |
| T3 | Attempt a direct route into OT from corporate IT and from a supplier network | All attempts fail. Only gateway sessions succeed. | Firewall logs, scan results | PRO-20, PRO-18 |
| T4 | Remote session controls | MFA enforced. Grant expires. Idle session drops. Session recording present. | Gateway logs, recording | PRO-13, PRO-20, DET-04 |
| T5 | Kill switch | Remote access ends within the target time | Timed run | RES-03 |
| T6 | Break-glass during isolation | Admin access works with outside identity unavailable | Exercise record | PRO-13, PRO-19 |
| T7 | Isolation exercise, one segment first | Services run on local services for the period. Manual procedures work. Isolation verified on enactment and throughout. Threat hunt done before reconnection. | Exercise report | PRO-19, GOV-07, RES-05 |
| T8 | Rebuild one vital system on spares from the offline store, without the supplier | Rebuilt to the minimum operating state within the target time | Timed record, hashes | PRO-10, REC-02, CIF p.6 |
| T9 | Restore against RTO and RPO, including a rebuild without backups | Targets met, or gaps logged | Test report | PRO-10 |
| T10 | Send a control protocol across a boundary where it is not expected | Alert raised | Alert record | DET-02 |
| T11 | Take outside systems down | Logging, search and investigation still work inside OT | Screenshot, query output | DET-01 |
| T12 | Change a baseline setting and a name-resolution record | Both changes detected | Alert records | PRO-04 |
| T13 | Review the patch exceptions register | Every exception has a reason, compensating control, accepted risk and approver | Register extract | PRO-06, GOV-14 |
| T14 | Test alarm paths with normal communications off | Safety alerts still reach their destination | Test record | IDE-06 |

## 10. Limits

- This guide is built only from the three documents above. It does not cover the Essential Eight, the enterprise IT or cloud chapters, the Implementation planning guide, the Assessment process guide, transition timelines, or regulatory obligations.
- The IT side is limited to what vital OT depends on: identity, the boundary and supporting systems.
- The sources give no rating or maturity scheme. Phases are a sequence, not a score.
- CI Fortify's detailed isolation techniques are in ASD's separate *CI Fortify: Advice for isolating vital systems*. This guide does not reproduce them.
- The architecture, level model, flow policy, runbooks and tests are suggestions. Adapt them to your environment, risk profile and obligations.

## 11. Glossary

| Term | Meaning |
|---|---|
| DMZ | Network segment between trust zones where traffic is inspected and terminated. |
| Enabling systems | Systems a vital system depends on to function, including some outside OT. |
| FIDO2 | Standard for phishing-resistant authentication using hardware security keys or platform authenticators. |
| IdP | Identity provider. |
| Jump host | Hardened system that remote users connect to first. |
| MFA | Multi-factor authentication. |
| RTO, RPO | Recovery time objective and recovery point objective. |
| SSO | Single sign-on. |
| TAP, SPAN | Ways to copy network traffic to a passive sensor. |

## 12. Sources and contact

- ASD, *Essentials for OT*, 2026.
- ASD, *Essentials series: Reading guide*, 2026.
- ASD, *CI Fortify: Guidance for Australian critical infrastructure service continuity and resilience*, 2025.
- ASD CI Fortify page: <https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify> (checked 11 December 2026 against a stored copy of the page).
- ASD contact: 1300 CYBER1 (1300 292 371).

ASD publications are © Commonwealth of Australia. This file paraphrases them and is not a substitute for the originals.
