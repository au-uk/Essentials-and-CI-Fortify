# British Library ransomware attack vs ASD Essentials, CI Fortify and a reference architecture: SRE counterfactual

A technical comparison for SRE, platform and security engineering teams. It sets what happened in the October 2023 British Library ransomware attack against what plausibly would have happened had the Library implemented (1) the ASD Essentials for OT actions, (2) those plus CI Fortify, and (3) those plus a reference IT and OT architecture. "OT" is read here as the technology and process behind a **minimum viable company**.

> **Status.** Unofficial, independent counterfactual analysis. Not endorsed by ASD or the British Library. Not an assessment of either. The incident facts come from the Library's own March 2024 review (a self-authored lessons-learned paper, not an independent audit) plus later public sources. Everything labelled "would have", "expected effect" or "confidence" is the author's judgement, not a fact and not an ASD rating. ASD's actions are technology-agnostic and were written for physical-process OT, not for a library. The reinterpretation is explained in [section 4](#4-method-and-assumptions).

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope and sources](#2-scope-and-sources)
3. [What happened](#3-what-happened)
4. [Method and assumptions](#4-method-and-assumptions)
5. [Comparison one: ASD Essentials controls](#5-comparison-one-asd-essentials-controls)
6. [Comparison two: Essentials plus CI Fortify](#6-comparison-two-essentials-plus-ci-fortify)
7. [Comparison three: Essentials, CI Fortify and the reference architecture](#7-comparison-three-essentials-ci-fortify-and-the-reference-architecture)
8. [Side-by-side summary](#8-side-by-side-summary)
9. [Residual risk: what none of the three would have stopped](#9-residual-risk-what-none-of-the-three-would-have-stopped)
10. [Costs and new failure modes of the controls](#10-costs-and-new-failure-modes-of-the-controls)
11. [Verification plan](#11-verification-plan)
12. [Limits](#12-limits)
13. [Glossary](#13-glossary)
14. [Sources and contact](#14-sources-and-contact)

## 1. At a glance

**What happened.** An attacker (claimed by the Rhysida ransomware group) used what the Library assessed as compromised privileged credentials on an internet-reachable Terminal Services server that had no MFA. It was present about **56 hours** before the outage was noticed. In that time it copied about **600GB** (roughly half a million documents), pushed about 440GB out in one transfer, then encrypted or destroyed much of the server estate. Recovery was dominated by unsupported legacy applications that could not simply be restored. The Library paid no ransom. A searchable catalogue returned on day **79**. Recovery was still described as gradual and incremental more than a year on.

**The three comparisons are cumulative.** Each adds a layer to the one before.

| # | Layer | One-line claim |
|---|---|---|
| 1 | ASD Essentials actions (34 actions, README section 4) | Very likely blocks this specific entry vector and shrinks blast radius. Weak on investigating small intrusions and on personal and business file shares. |
| 2 | + CI Fortify (inventory, isolation for 3 months, proven rebuild) | Adds a decision path (detect, then graduated isolation) and a proven rebuild. Biggest gain is recovery. Adds nothing on MFA. |
| 3 | + Reference architecture (11 components) | Turns the asks into enforced choke points (gateway, deny-by-default, isolation control inside the trust zone, offline store). Best prevention and recovery. Still leaves data in ordinary corporate shares exposed. |

| Question | Actual | 1 Essentials | 2 + CI Fortify | 3 + Architecture |
|---|---|---|---|---|
| Does the stolen-credential entry succeed? | Yes | Very likely no (PRO-13, PRO-20) | Same as 1 (CI Fortify has no MFA ask) | Very likely no, enforced at one gateway |
| Dwell before impact noticed | ~56 h | Shorter. Remote-session baselines and boundary monitoring give earlier signal | Shorter again. Signal is wired to a pre-agreed isolation level | Shortest. Sensors on both sides of each boundary, kill switch, isolation control |
| 600GB data theft | Happened | Reduced if entry blocked. Reach limited if not | Vital zone protected. Ordinary file shares still exposed | Vital zone protected. File shares exposed only if attacker reaches corporate IT |
| Servers destroyed | Much of the estate | Partly contained | Vital subset rebuildable by design | Vital subset rebuildable from offline store onto spares |
| Time to minimum viable service | 79 days (searchable catalogue) | Weeks, bounded by legacy (low confidence) | Days to low weeks, bounded by proven rebuild time (medium-low) | Hours to days if the rebuild test passes (medium-low) |
| Biggest remaining risk | n/a | Legacy, investigation discipline | Credential theft, native-tool abuse | Corporate-side data theft, insider, supplier endpoint compromise |

Five findings an SRE should take from this:

1. **The root cause was a missing control at a crossing point, not a missing tool.** The Library had firewalls, antivirus, hardening and pen tests. MFA was deliberately scoped out of the on-premises domain for cost and programme reasons. Essentials removes that option for anything authenticating across a perimeter into the minimum viable estate.
2. **The decision path failed as much as the detection path.** The monitoring system blocked the first activity. Humans then reset a password and unblocked the account the same day. Neither Essentials nor CI Fortify has a line that says "investigate small intrusions deeply". They do give you a pre-agreed lever (kill switch, graduated isolation) that makes acting cheap.
3. **Recovery time was set by the worst legacy dependency.** CI Fortify's "prove a complete rebuild" is the one ask that would have forced that discovery in a drill, not in the incident.
4. **No layer prevents data theft from ordinary shares by an attacker already inside corporate IT.** Roughly 60% of the stolen data came from wholesale copies of Finance, Technology and People drives. The frameworks protect the minimum viable estate, not every file.
5. **Every layer adds operational cost and new failure modes** (gateway as single point of failure, token logistics, isolation drift). See [section 10](#10-costs-and-new-failure-modes-of-the-controls).

## 2. Scope and sources

| Code | Document | Used for |
|---|---|---|
| BLR | British Library, *Learning lessons from the cyber-attack: British Library cyber incident review*, 8 March 2024 (18 pp) | Incident facts, timeline, lessons |
| ICO | UK Information Commissioner's Office, *Statement on British Library's 2023 ransomware attack*, 30 April 2025 | Regulator outcome and recommendations |
| PRESS | Press and Library reporting on cost and recovery (see [section 14](#14-sources-and-contact)) | Cost and later recovery status. Figures vary by source and date |
| OT | ASD *Essentials for OT* (2026), as summarised in the operator guide | The 34 actions, domains, phases |
| CIF | ASD *CI Fortify: guidance for Australian critical infrastructure service continuity and resilience* (2025) | Isolation and rebuild asks |

Conventions in this file:

- **Action IDs** such as `PRO-13` are ASD action identifiers. They are for traceability and do not set the order of work.
- **K1 to K9** are the stages of the attack as used in this report ([section 3.3](#33-attack-chain-k1-to-k9)).
- **Effect** is the expected change at that stage: `Prevent`, `Detect`, `Contain`, `Recover`, `Weak` or `None`. **Confidence** is `H`, `M` or `L`. Both are the author's judgement. They are not ASD ratings, and ASD's phases are a sequence, not a rating.
- **Confirmed** means the Library's review states it. **Assessed** means the review says it is the likely explanation but cannot be proven.
- Dates are 2023 unless stated.

## 3. What happened

### 3.1 Summary

- **Attacker and outcome.** Ransomware claimed by Rhysida. Data was exfiltrated, much of the server estate was encrypted or destroyed, and all users were locked out. The Library did not pay or engage, in line with UK national policy. The data was then auctioned (a demand of about 20 BTC, roughly £600,000 at the time) and published on the dark web.
- **Detection.** The incident was declared at 07:35 on Saturday 28 October when a Technology Team member could not access the network.
- **Entry point (assessed).** Forensics were limited by damage and anti-forensic clean-up. The first detected unauthorised access was to a Terminal Services server installed in February 2020 for trusted external partners and internal IT administrators. Use grew during Covid. It had no MFA. MFA had been introduced in 2020 for cloud applications, but the on-premises domain, machine logon and on-premises servers were left out for practicality, cost and programme impact. The risk was logged but, in the Library's words, perhaps under-appraised. The most likely vector was compromise of privileged credentials by phishing or brute force. The ICO later described the attack as having escalated because an administrator account lacked MFA.
- **Mitigations that did exist.** Firewalls, antivirus, copy-and-paste prevention, CIS-standard hardening, routine security assessments and penetration tests.
- **What survived.** Cloud systems (email, finance, HR, payroll) and building and door systems were largely unaffected, so buildings stayed open. Secure copies of digital collections and metadata existed but needed integrity validation and somewhere to restore to.
- **Why recovery was slow.** A complex network topology gave attackers reach. Manual data transfers between older applications left extra copies of personal data on the network. Key systems, including the library services platform, could not be restored as they were because they were unsupported or would not run on secure infrastructure. Servers were destroyed, not just encrypted, so there was nowhere to restore to.
- **Aftermath.** A rebuild programme ("Rebuild & Renew", approved 20 December 2023, about 18 months) replaced the infrastructure. Reported total cost estimates ranged up to £6 to £7 million, with a Library figure of about £1.6 million lost to 31 March 2024 and funding drawn from reserves. These do not reconcile and are not used in the analysis. The ICO decided in April 2025 not to investigate further, citing its priorities and the Library's openness, and recommended comprehensive MFA, regular vulnerability scanning and timely patching.

### 3.2 Timeline

```mermaid
timeline
    title British Library attack, October 2023 to January 2024
    section Intrusion
        Wed 25 Oct 23h29 : First evidence of external presence on network
        Wed 25 Oct 23h32 : Movement around the network begins
        Thu 26 Oct 00h21 : Monitoring blocks suspect activity
        Thu 26 Oct 01h15 : IT Security Manager alerted
        Thu 26 Oct day : Password reset and account unblocked, no deep investigation
    section Impact
        Sat 28 Oct about 01h30 : Upstream provider sees about 440GB leave the estate
        Sat 28 Oct 07h35 : Staff cannot reach network, major incident declared
    section Response
        Sat 28 Oct 09h15 : Crisis Management Plan invoked
        Sat 28 Oct 10h00 : Gold team meets by WhatsApp video, email unavailable
        Sat 28 Oct 14h00 : NCSC attends
    section Recovery
        Dec 2023 : Unaffected backups confirmed, Rebuild and Renew approved 20 Dec
        15 Jan 2024 : Searchable online catalogue restored, day 79
        Mid Apr 2024 : Infrastructure rebuild target, about day 170
```

Derived numbers used later: first evidence to impact noticed is 56 h 6 min. Attack to searchable catalogue is 79 days. Attack to the infrastructure rebuild target is about 170 days.

### 3.3 Attack chain K1 to K9

| Stage | What happened | Status |
|---|---|---|
| K1 Initial access | Privileged credentials used against the Terminal Services server. No MFA on the on-premises domain. | Assessed |
| K2 Reconnaissance and first block | Activity from 23:32 on 25 Oct. Monitoring blocked it at 00:21 on 26 Oct. After a scan, log review and password reset the account was unblocked. In hindsight believed to be hostile reconnaissance. | Confirmed (timeline), assessed (intent) |
| K3 Dwell, privilege and persistence | About two days inside the network with reach across a flat, complex legacy topology. | Assessed |
| K4 Collection | About 60% wholesale copy of Finance, Technology and People drives. About 40% keyword-driven theft (for example "passport", "confidential"), including staff personal-use drives. Native admin utilities were used to back up 22 databases, which were then taken. | Confirmed |
| K5 Exfiltration | About 600GB in total. About 440GB seen leaving at about 01:30 on 28 Oct by the upstream network provider. | Confirmed |
| K6 Impact | Encryption and destruction of much of the server estate, anti-forensic clean-up, user lockout. A different endpoint product stopped encryption on laptops and desktops. Older defensive software on servers could not resist. | Confirmed |
| K7 Response | Crisis plan invoked 09:15. Gold team convened on WhatsApp video at 10:00. External incident responders engaged. NCSC attended 14:00. No ransom paid. | Confirmed |
| K8 Recovery | Unrestorable legacy applications, no infrastructure to restore to, integrity validation of surviving copies, phased rebuild. | Confirmed |
| K9 Data harm | Data auctioned and published. Individuals notified. Credit monitoring bought. ICO engaged. | Confirmed |

```mermaid
flowchart LR
  K1["K1 Valid privileged credentials<br/>Terminal Services server, no MFA"] --> K2["K2 Recon<br/>blocked, then unblocked"]
  K2 --> K3["K3 About 56h dwell<br/>flat legacy network"]
  K3 --> K4["K4 Collection<br/>shares, keyword theft, 22 DB backups"]
  K4 --> K5["K5 Exfiltration<br/>about 600GB, 440GB in one burst"]
  K5 --> K6["K6 Encrypt and destroy<br/>anti-forensics, lockout"]
  K6 --> K7["K7 Response<br/>WhatsApp Gold, no ransom"]
  K7 --> K8["K8 Recovery<br/>legacy cannot be restored"]
  K8 --> K9["K9 Data harm and regulator"]
```

### 3.4 Contributing conditions

| Condition | Evidence |
|---|---|
| Remote access path direct to a server holding privilege, no second factor | Terminal Services server, partners and admins, no MFA |
| Risk accepted at operational level, not aggregated | MFA scope-out logged, "perhaps under-appraised". Third-party access risk flagged late 2022 with review planned for 2024 and dependent on cloud migration |
| Signal seen, not acted on | Block at 00:21 on 26 Oct, unblock the same day |
| Flat, complex topology | Wide attacker reach (BLR lesson 5, segmentation) |
| Legacy and unsupported systems | Primary driver of recovery time (BLR lessons 8, 9) |
| Uneven server-side defence | Older software on servers, replacement planned |
| Sensitive data in ordinary shares and personal-use drives | Wholesale and keyword theft |
| Backups existed but there was no place or procedure to rebuild | Servers destroyed. Rebuild on equipment bought before the attack |

## 4. Method and assumptions

### 4.1 Reading "OT" as the minimum viable company

ASD defines OT as systems that detect or cause a direct change to the physical environment, and **vital OT** as the subset of critical systems it is unacceptable to have offline for an extended period, judged from the safe provision of a minimum viable product. This report generalises that: the **minimum viable company (MVC)** is the smallest set of technology and process that lets an organisation keep delivering its minimum viable service. Vital OT becomes the MVC estate. Enabling systems become everything the MVC estate depends on (identity, time, naming, licences, supplier support, network, power).

An illustrative MVC for the Library (assumption A1, not stated by the Library):

| Minimum viable service | MVC estate (analogue of vital OT) | Enabling systems |
|---|---|---|
| Custody and preservation of collections | Digital preservation store and metadata, environmental and safety systems for physical storage | Backup store, integrity tooling, power |
| Access to collections | Library services platform, catalogue, reader registration | Identity, naming, time, licences, supplier support |
| Staff continuity | Payroll, HR, finance, email (these were cloud-hosted) | Identity provider, internet |
| Safe public buildings | Door, fire and building systems | Local network, safety communications |

The cloud-hosted items were unaffected in the real attack. They are included because a three-month isolation ask would force a decision about them. See [section 6.4](#64-notes-on-applying-isolation-to-a-library).

### 4.2 Assumptions

| # | Assumption |
|---|---|
| A1 | OT is read as the MVC estate. Safety actions (IDE-05, IDE-06, PRO-18 safety segment) are read as the building, environmental and personnel safety systems. |
| A2 | In each scenario the controls were fully in place and working on 25 October 2023, implemented as the "suggested implementation" in the operator guide. |
| A3 | The attacker has the same skills and goals. Where a control blocks one path, the attacker may try another reasonable path. |
| A4 | Where the Library's review says the entry point is assessed, scenarios treat it as the most likely path and flag that other paths remain. |
| A5 | Counterfactual recovery times are order-of-magnitude judgements, not predictions. |

### 4.3 What "cumulative" means

Scenario 2 includes all of scenario 1. Scenario 3 includes all of scenario 2. The tables show, for each stage, which new element does the work.

### 4.4 Cautions on fit

- Essentials for OT lists user devices as a domain it deliberately leaves out of the technical matrix, on the basis that ordinary end-user devices should not be in OT at all. A library has staff laptops in the main estate. This report treats them as part of the enterprise estate, outside the MVC estate.
- Business systems are Phase 3 in ASD's sequence. For a library, finance and HR data was a prime target, which is a mismatch between ASD's priorities (safe continuous operation) and this incident's loss (confidentiality of staff data).
- ASD's three documents do not cover cloud. The Library's cloud services were the part that survived. This report does not analyse them further.

## 5. Comparison one: ASD Essentials controls

Scenario: the Library applied the 34 Essentials actions to its MVC estate and its perimeter, and kept its other practices.

### 5.1 Control effect by stage

| Stage | Controls that bear on it | Expected effect | Conf. | What would still be missing |
|---|---|---|---|---|
| K1 | PRO-13 phishing-resistant MFA for anyone authenticating across a perimeter into OT or from a network not solely under OT admin control. PRO-20 remote access terminates in an OT DMZ, time-bound, idle disconnect, no permanent connections. PRO-12 approval and review of remote users, minimum access. IDE-04 attack-surface and crossing-point analysis. GOV-01 board and executive risk appetite. | **Prevent** for a stolen or phished password: a FIDO2 key or smartcard is needed and the session ends in the DMZ. | H | Other vectors: malware on a compliant supplier endpoint, a flaw in the gateway itself, an insider. |
| K2 | DET-04 records all remote sessions and watches for deviation from validated patterns. DET-02 traffic capture both sides of DMZ boundaries. DET-01 host logging inside OT. RES-03 rehearsed plan to disconnect remote access when malicious activity is found. | **Detect** and **Contain**: a disconnect path exists and is cheap to use. | M | No action says "investigate even small signs of intrusion in depth" (BLR lesson 4). The password-reset-and-unblock decision could still be made. |
| K3 | PRO-05 admin only from dedicated hardened workstations in an equal or higher trust segment. PRO-12 distinct admin accounts. PRO-18 approved pathways, segments and enclaves. PRO-04 baselines and change detection. PRO-07 application allow-listing. | **Contain**: the attacker has fewer places to land and use native tools. | M | Allow-listing is "where supported", so legacy hosts may be excluded. |
| K4 | PRO-07 (command line, scripting techniques). PRO-18 reach limits. GOV-10 treat system information as high value. | **Weak**: native database backup utilities could be allow-listed for admins. | L | Finance, People and personal-use shares are enterprise data, outside the OT focus. |
| K5 | DET-02 (alert on unexpected flows). PRO-18 deny-by-default egress. | **Detect** or **Prevent** for the MVC estate and DMZ. A large burst to an unknown destination should alert. | M | The theft here was from ordinary shares. Boundary rules may not cover them. |
| K6 | PRO-04 (bring updatable critical OT to the same baseline as IT equivalents, which would have pushed the older server defences). PRO-07. DET-01 logs held in OT with their own storage (answers "indicator removal on host"). PRO-10 backups per site, isolated from network access. | **Contain** partially. Anti-forensics is mitigated only where logs are copied out. | M-L | Data destruction can still happen to anything the attacker reaches. |
| K7 | RES-01 tested incident procedures and per-site playbooks held independently of the systems being recovered. RES-05 alternative communications and forensic artefact capture. RES-02 a way to raise concerns without outside systems. GOV-07 exercises. | **Recover** faster: no scramble to find a working channel or the playbook. | M | The real response was already reasonable (rapid crisis plan, NCSC, no ransom). Gain is smaller than at K1 to K3. |
| K8 | GOV-14 legacy register with exit dates. PRO-06 exceptions register with compensating controls. PRO-16 third-party dependency tests. IDE-01 and IDE-02 inventory and dependencies. PRO-10 and REC-02 restore against RTO and RPO, rebuild without supplier support. | **Recover**: unrestorable legacy is at least known and risk-owned. | M | No action requires a *proven end-to-end rebuild within a stated time*. Legacy can be recorded, compensated and left. |
| K9 | Indirect, through K4 and K5. | **Weak** | L | |

### 5.2 Alternate timeline (scenario 1)

1. **Wed 25 Oct.** Credentials for a partner or admin are phished. The attacker reaches the DMZ gateway. Without the hardware key the session does not establish. The authentication failure pattern shows in gateway logs (DET-04). Most likely the attack stops here, or moves to a different path.
2. **If the attacker finds another path** (for example a compliant supplier endpoint), the session is time-bound, recorded and compared with a baseline. Deviation from the usual user, target or hours raises an alert.
3. **Thu 26 Oct.** A block event occurs. With a rehearsed kill switch (RES-03), disconnecting remote access is a single documented action rather than a judgement call. Whether the team investigates deeper still depends on culture and process.
4. **Fri to Sat.** Segmentation (PRO-18) and dedicated admin hosts (PRO-05) reduce what a single stolen credential reaches. A large unusual transfer from the MVC estate or DMZ is flagged.
5. **If destructive action still happens.** Per-site backups (PRO-10) exist and rebuild tests have been run. Legacy applications are on the register with known gaps.

### 5.3 What Essentials does not do here

- It does not require deep investigation of small intrusions (BLR lesson 4). It gives levers, not a rule.
- It does not govern personal-use drives or ordinary file shares (BLR lesson 14).
- It does not require proof of a complete, time-boxed rebuild of the whole MVC estate. PRO-10 and REC-02 test restoration and rebuild, but without a "must finish in X" bar for every vital system.
- It does not ask for a graduated isolation plan with triggers. GOV-07 requires isolation exercises and PRO-19 the ability to isolate, but not a plan tied to thresholds.

### 5.4 Net for scenario 1

Very likely prevents this attack as it happened. If the attacker had found another way in, containment and detection are meaningfully better. Recovery is better understood but not guaranteed fast.

## 6. Comparison two: Essentials plus CI Fortify

Scenario: everything in section 5, plus the three CI Fortify preparation steps and its two actions.

### 6.1 What CI Fortify adds

| Element | What it asks | Maps to |
|---|---|---|
| Prepare 1 | Keep an inventory of OT assets and enabling systems with roles, locations, dependencies, criticality | IDE-01 |
| Prepare 2 | Define critical services, then decide which systems are vital and which enabling systems they need | IDE-02 |
| Prepare 3 | Identify the isolation points | IDE-04, PRO-19 |
| Action 1 | Be able to isolate vital OT and enabling systems from the internet and all other networks, corporate and third-party, for **3 months** while critical services keep running. Have a graduated plan with thresholds. Write manual procedures for broken business processes. | PRO-19, GOV-07, RES-05, PRO-16 |
| Action 2 | Prove you can rebuild vital OT and enabling systems completely and rapidly from **offline, known-good, tested** backups of firmware, configuration and processes. Decide spares and where they are held. Define the minimum operating state. | PRO-10, REC-02 |

### 6.2 Control effect by stage (increment over scenario 1)

| Stage | New contribution | Expected effect | Conf. | Note |
|---|---|---|---|---|
| K1 | None directly. CI Fortify has no MFA ask. A mapped third-party and remote pathway inventory makes the Terminal Services path visible and owned. | **None** (over scenario 1) | H | An independent CI Fortify review of the Library also concluded credential theft remains possible under CI Fortify alone. |
| K2 | The 26 Oct block is a defined trigger for the first graduated level (see 6.3). Remote and supplier sessions can be suspended without debate. | **Contain** | M | Depends on the trigger being agreed in advance and on people trusting it. |
| K3 | If the attacker is already inside, cutting outbound paths removes command channels and data routes for the vital estate. | **Contain** | M | Isolation does not evict an attacker already in the isolated zone. |
| K4 | Vital estate holds a smaller, deliberately separated data set. | **Weak** | L | Corporate shares are outside the vital set. |
| K5 | Higher isolation levels would have shut external links before the 28 Oct transfer. | **Prevent** for the vital estate. **Weak** for corporate data. | M | The burst was seen at about 01:30 on 28 Oct, 6 hours before the outage was noticed. |
| K6 | Destruction inside the vital estate is still possible, but the estate has been designed to be rebuilt. | **Contain** | M | |
| K7 | Pre-agreed levels, manual procedures and out-of-band communications. | **Recover** faster | M | |
| K8 | Proof of complete rebuild forces the legacy discovery (the library services platform could not be restored as it was) to happen in a drill. Spares are held. Minimum operating state is defined. | **Recover** | H | The largest single gain in this scenario. |
| K9 | Indirect. | **Weak** | L | |

### 6.3 Applying the graduated plan to the real signals

The level model below is an illustration from the operator guide, not ASD text.

| Level | State | Real signal that would trigger it | Likely effect on the attacker |
|---|---|---|---|
| 0 | Normal | none | n/a |
| 1 Restricted | Suspend non-essential remote access and supplier sessions. Tighten DMZ policy. | 26 Oct 00:21: monitoring blocks suspicious activity on a partner-facing server. | Removes the path most likely used at K1. May or may not evict an established foothold. |
| 2 External cut | Cut corporate and third-party links to the vital estate. Run on local services. | Any further unexplained account or lateral movement activity. About 01:30 on 28 Oct: unusual 440GB egress reported by the network provider. | Stops exfiltration from the vital estate. Does not retrieve data already taken. |
| 3 Full isolation | Enact isolation points. Manual procedures. Verify isolation. | Confirmed compromise. 07:35 on 28 Oct at the latest. | Limits further spread. Preserves the vital estate for rebuild. |

The decision-latency metric (detect to enact) is what matters: in the real incident it was about 56 hours from first evidence to declaration, and the 01:30 to 07:35 gap on 28 Oct was about six hours with the data already leaving.

### 6.4 Notes on applying isolation to a library

- A three-month isolation of the vital estate still needs a decision on cloud-hosted payroll, HR and email. Those are enabling systems outside the estate (IDE-02). Isolation would mean either leaving a narrowly controlled path or running manual procedures. Plan this before you need it.
- Reader registration, remote access to licensed e-resources and legal-deposit flows cross to other networks. Each needs a manual completion procedure (CI Fortify says automated cross-network flows will need manual completion).
- Complete isolation may be hard at first, depending on architecture and staffing. CI Fortify says so.

### 6.5 Alternate timeline (scenario 2)

1. K1 is as scenario 1. If the entry is blocked, the incident ends there. If the attacker enters by another route:
2. **26 Oct 00:21.** The block triggers Level 1. Remote and supplier access to the vital estate is suspended. A full review is part of the pre-agreed playbook, not a discretionary extra.
3. **27 to 28 Oct.** Unexplained activity moves to Level 2. The 440GB transfer from the vital estate does not leave. Corporate file shares may still be taken.
4. **28 Oct.** If servers in the vital estate are destroyed, the rebuild runbook runs from offline known-good backups onto pre-positioned spares. The minimum operating state is defined. Legacy blockers were found in earlier rebuild tests and either replaced or given a documented manual fallback.

### 6.6 Net for scenario 2

Same entry-point result as scenario 1. Better containment of data leaving the vital estate. Recovery is the clear improvement: from "backups exist" to "the minimum critical function can be rebuilt". Prevention of first compromise is not improved.

## 7. Comparison three: Essentials, CI Fortify and the reference architecture

Scenario: everything in sections 5 and 6, built on the reference IT and OT architecture below. The architecture is a suggestion, not an ASD requirement.

### 7.1 The architecture, mapped to this incident

```mermaid
flowchart LR
  subgraph OUT["Outside"]
    NET["Internet"]
    SUP["Partners and suppliers"]
  end
  subgraph IT["Corporate IT"]
    SSO["4: SSO IdP and MFA service"]
    BIZ["Staff laptops and file shares"]
  end
  FW1{{"Firewall: deny by default"}}
  subgraph DMZ["MVC DMZ"]
    GW["4: Remote access gateway - MFA, time-bound, recorded"]
    STG["11: Software and patch staging"]
    SEN["7: Network sensors both sides"]
  end
  FW2{{"Firewall: deny by default"}}
  subgraph MVC["Minimum viable estate - isolation boundary"]
    ADM["5: Admin workstations"]
    IDS["6: Local identity, time, naming, licence"]
    LOG["7: Log collector and search"]
    REG["2: Asset and dependency register"]
    SVC["8: Library services platform, catalogue, registration"]
    DP["8: Digital preservation store"]
    BLD["8: Building and safety systems, own segment"]
    ISO["3: Isolation control"]
  end
  STORE["9: Per-site offline store and spares"]
  RESIL["10: Out-of-band comms, printed playbooks"]
  GOV["1: Governance and people"]

  NET -.-> BIZ
  SUP --> FW1
  SSO --> FW1
  BIZ --> FW1
  FW1 --> GW
  GW --> FW2
  STG --> FW2
  FW2 --> ADM
  FW2 --> SVC
  SVC --> DP
  SEN -.-> LOG
  ISO -.->|"cuts"| FW2
  STORE -.->|"rebuild"| SVC
  RESIL -.- MVC
  GOV -.- IT

  classDef iso fill:#FCA311,stroke:#14213D,color:#14213D
  class ISO iso
```

### 7.2 Component effect by stage (increment over scenario 2)

| Stage | Components and flows | Expected effect | Conf. | Why it adds to scenario 2 |
|---|---|---|---|---|
| K1 | 4 gateway enforces phishing-resistant MFA and session limits in one place, so a server with no MFA cannot be a path. Flow F6 denies any direct route into the estate. | **Prevent** | H | Control is enforced at the choke point, so it does not depend on each server being configured correctly. |
| K2 | 7 sensors both sides of each boundary, baselined flows, 4 session recording, one kill switch at the gateway. | **Detect** and **Contain** | M-H | The detection is by design on every path, not on a monitoring tool covering what it can see on a legacy topology (BLR lesson 1). |
| K3 | 5 dedicated admin workstations. 6 local identity so a corporate IdP compromise does not give the estate. Separate zones for safety, control, test. | **Contain** | M | Narrower blast radius than a flat network. |
| K4 | Vital estate holds only what the MVC needs. Test and dev kept apart. | **Contain** for the vital estate. **Weak** for corporate shares. | M / L | Staff laptops and file shares sit outside the boundary in Corporate IT. |
| K5 | Flow F5: only log copies leave, through the DMZ export. No other egress from the estate. 7 sensors alert on large unusual flows. | **Prevent** from the vital estate. **Detect** at DMZ. | M-H | |
| K6 | 3 isolation control sits inside the estate and cannot be reversed from outside. 9 offline store holds hashes, firmware, configuration, licences, supplier images. 7 collector keeps logs in the estate. | **Contain**, then **Recover** | M | Anti-forensics is blunted because logs are collected on a separate store. |
| K7 | 10 out-of-band comms, printed playbooks, break-glass secrets held per site. 1 named owner enacts the agreed level. | **Recover** faster | M | |
| K8 | 9 offline store plus spares, 11 staging verified updates, 2 register of dependencies and legacy, rebuild runbook tested. | **Recover** | H | Moves rebuild from policy to a rehearsed, timed runbook. |
| K9 | Indirect. | **Weak** | L | |

### 7.3 Flow policy applied to the Library

The reference intent (default deny) maps as follows.

| Flow | From | To | Allowed as | Would have changed |
|---|---|---|---|---|
| F1 | Corporate IT | Gateway | gateway session with MFA, time-bound, recorded | Staff remote admin |
| F2 | Partners | Gateway | approved, time-limited grant | The Terminal Services path |
| F3 | Gateway | Admin hosts and services | approved admin protocols, session ends in DMZ first | Direct partner-to-server access |
| F4 | Staging | Estate services | integrity and provenance verified updates | Update paths |
| F5 | Log collector | DMZ export | log copy only | Exfiltration routes from the estate |
| F6 | Any | Estate | none | Every direct route |

### 7.4 Identity design

Corporate staff keep single sign-on on the corporate side. Remote staff and suppliers use their own identity first, then an OT-side account, with phishing-resistant MFA enforced at the gateway. Operators on site use a directory hosted in the estate. Administrators use separate admin accounts. Break-glass accounts are local, with secrets sealed per site and tested. **Design rule:** if the corporate identity provider disappears, people on site must still be able to log in to the minimum viable estate. In the real incident, the on-premises domain was the thing that was compromised and then lost, so this rule matters.

### 7.5 Alternate timeline (scenario 3)

1. **25 Oct.** Phished credentials meet the gateway. No hardware key, no session. Alert raised on repeated failed MFA for a partner identity.
2. **If a path exists anyway.** Every flow crosses a sensor. Baselines flag the user, target or time. The kill switch ends the session in one action.
3. **26 Oct.** The block at 00:21 triggers Level 1 by a pre-agreed rule. A full review follows.
4. **28 Oct.** If the attacker is in corporate IT, ordinary file shares may still be copied. The vital estate does not send 440GB anywhere (F5 permits log copies only). Isolation control enacts Level 3 from inside the estate. Offline store and spares are used to rebuild the minimum viable service from tested runbooks.

### 7.6 Net for scenario 3

The strongest prevention and the strongest recovery. The remaining exposure is ordinary corporate data and attackers who obtain a valid hardware key, a compliant endpoint or a supplier's trust.

## 8. Side-by-side summary

### 8.1 By stage

| Stage | Actual | 1 Essentials | 2 + CI Fortify | 3 + Architecture |
|---|---|---|---|---|
| K1 Initial access | Succeeded | Prevent (H) | Prevent (H), no change | Prevent (H), enforced centrally |
| K2 Recon | Blocked then unblocked | Detect and Contain (M) | Contain (M), trigger-driven | Detect and Contain (M-H) |
| K3 Dwell | About 56 h, wide reach | Contain (M) | Contain (M) | Contain (M) |
| K4 Collection | 600GB, shares and DBs | Weak (L) | Weak (L) | Contain vital, Weak corporate (M / L) |
| K5 Exfiltration | 440GB burst | Detect or Prevent (M) | Prevent vital (M) | Prevent vital, Detect at DMZ (M-H) |
| K6 Impact | Servers destroyed | Contain partly (M-L) | Contain (M) | Contain then Recover (M) |
| K7 Response | Decent, improvised | Faster (M) | Faster (M) | Faster (M) |
| K8 Recovery | 79 days to catalogue | Better understood (M) | Proven rebuild (H) | Rehearsed runbook (H) |
| K9 Data harm | Large | Reduced if K1 held (L) | Reduced for vital data (L) | Reduced for vital data (L) |

### 8.2 Recovery expectations (order of magnitude)

| Scenario | Time to minimum viable service | Basis | Conf. |
|---|---|---|---|
| Actual | Catalogue searchable at day 79. Infrastructure rebuild targeted for about day 170. Recovery still gradual and incremental a year or more later. | Library's review and annual reports | High (facts) |
| 1 Essentials | Weeks, not months, for the registered vital subset. Legacy applications stay the long pole. | Essentials has recovery tests but no time bar | L |
| 2 + CI Fortify | Days to low weeks, set by the proven rebuild time | Rebuild is proven, spares held, minimum operating state defined | M-L |
| 3 + Architecture | Hours to days if the rebuild test passes | Offline store, spares, runbook, isolation control | M-L |

These are not predictions. The estimate is only as good as the last passed rebuild test (T8).

### 8.3 Where each layer is strongest

| Layer | Strongest at | Weakest at |
|---|---|---|
| Essentials | Prevention at the perimeter (K1), remote access discipline, legacy governance | Investigation culture, enterprise data, time-bound rebuild |
| CI Fortify | Decision path from detection to isolation, proven rebuild | MFA and credential theft, corporate data |
| Architecture | Making the asks enforceable and testable. Isolation that cannot be reversed from outside | Everything outside the boundary, new operational cost |

## 9. Residual risk: what none of the three would have stopped

| Risk | Why it remains | Mitigation outside these frameworks |
|---|---|---|
| Data theft from ordinary corporate shares | The controls protect the minimum viable estate. Finance, Technology and People drives sat in corporate IT. | Data classification, DLP, egress monitoring on corporate, share hygiene, retention limits |
| Personal-use storage on the network | Not covered. The Library itself added it as a lesson (BLR lesson 14). | Policy change, separate storage |
| Compromised compliant endpoint or supplier | Phishing-resistant MFA resists phishing, not malware on an approved device. | Endpoint hardening, supplier assurance (GOV-11), session monitoring |
| Insider or abuse of valid access | Valid accounts remain valid. | Least privilege reviews, behavioural baselines |
| Native-tool abuse by a valid admin | Allow-listing can permit the tool. | Admin session recording, just-in-time privilege |
| Anti-forensics | Only partly mitigated. No immutable logging is specified. | Write-once log store |
| Isolation side effects | Patch drift, reduced external visibility, removable-media infection (see section 10). | Staging in DMZ, media-scanning station |
| Cloud services | Outside the three source documents. | Cloud-specific controls |

## 10. Costs and new failure modes of the controls

| Control | Cost or friction | New failure mode | Mitigation |
|---|---|---|---|
| Gateway with phishing-resistant MFA | Tokens for every partner, onboarding and loss handling | Gateway becomes a single point of failure and a high-value target | Harden, patch, monitor, keep a tested emergency path |
| Time-bound grants and idle disconnect | Partner friction, support load | Pressure to extend or bypass | Pre-approved maintenance windows |
| Deny-by-default firewalls | Initial breakage of undocumented flows | Outages from missed dependencies | Passive discovery first, then enforce |
| Isolation control inside the estate | Process and drills | An isolation event itself is an availability incident | Graduated levels, drills, manual procedures |
| Three-month isolation | Manual procedures, staffing | Patch drift, loss of external visibility, media infection | Staging in DMZ, scheduled controlled updates |
| Offline store and spares | Hardware, storage, process | Stale backups, backups no one can read | Hash on write and restore, restore tests |
| Break-glass secrets per site | Sealed storage, tests | Expired or lost secrets | Test in every exercise |
| Local identity services | Duplicate services to run | Drift from corporate policy | Treat as a separate service with an owner |

## 11. Verification plan

A design is not evidence. These tests apply the lessons of this incident to your own estate. Pass criteria are suggested.

| # | Test | Pass criteria | Evidence | Covers |
|---|---|---|---|---|
| T1 | Reconcile discovery output with a site walk-down | No unknown assets. Differences logged and closed. | Diff report | IDE-01, IDE-02 |
| T2 | List every remote, partner and administrative path to privileged servers | Each has an owner, MFA, and a reason | Register extract | PRO-13, PRO-20, IDE-04 |
| T3 | Attempt a direct route into the estate from corporate IT and from a partner network | All attempts fail. Only gateway sessions succeed. | Firewall logs, scan results | PRO-20, PRO-18 |
| T4 | Remote session controls | MFA enforced. Grant expires. Idle session drops. Session recording exists. | Gateway logs | PRO-13, PRO-20, DET-04 |
| T5 | Replay the 26 Oct signal: a blocked suspicious account on a remote-access host | Defined level triggered. Review opened. Account not unblocked until review closes. Time to decision recorded. | Exercise record | RES-03, GOV-07 |
| T6 | Kill switch | Remote access ends within the target time | Timed run | RES-03 |
| T7 | Send a large unusual outbound transfer from a test host | Alert within target. Flow blocked or isolated. | Alert record | DET-02, PRO-18 |
| T8 | Rebuild one vital system on spares from the offline store, without the supplier | Rebuilt to the minimum operating state within the target time | Timed record, hashes | PRO-10, REC-02, CIF |
| T9 | Attempt to restore a legacy application as it was | Restores, or the gap is logged with an owner, plan and compensating control | Test report | GOV-14, PRO-06 |
| T10 | Take outside systems down, including the corporate identity provider | On-site login, logging and investigation still work | Screenshot, query output | PRO-19, DET-01 |
| T11 | Break-glass during isolation | Admin access works with outside identity unavailable | Exercise record | PRO-13, PRO-19 |
| T12 | Isolation exercise, one segment first | Services run on local services for the period. Manual procedures work. Isolation verified. Threat hunt done before reconnection. | Exercise report | PRO-19, GOV-07, RES-05 |
| T13 | Dependency test: block outbound access from a test system | Every failure recorded with an owner and a fix | Test log | PRO-16, IDE-02 |
| T14 | Run an admin-tool abuse test: use a native database backup utility from a non-admin context | Blocked or alerted | Alert record | PRO-07, PRO-05 |
| T15 | Review accepted risks in aggregate | Operationally accepted risks escalated and modelled together | Register extract, board minute | GOV-01 |

**Suggested SLIs from this incident.**

| SLI | Real value | Target to set |
|---|---|---|
| Dwell time (first evidence to declared incident) | About 56 h | Your target, measured in exercises |
| Decision latency (signal to enacted level) | Over 6 h on 28 Oct, and a same-day unblock on 26 Oct | Minutes to hours, by level |
| Time to minimum viable service | 79 days | Set per service. Evidence is the last passed T8 |
| Share of remote paths with phishing-resistant MFA | Not for the on-premises domain | 100% for perimeter-crossing |
| Share of vital systems with a passed rebuild test in the last 12 months | Not applicable | 100% |

## 12. Limits

- The incident account relies on the Library's own review. It is self-authored and some analysis was still under way when it was published. The exact entry point is assessed, not proven.
- Counterfactuals are judgement. They are not simulations, and different readers may rate effects differently.
- ASD's documents are written for physical-process OT. Mapping them to a library's minimum viable estate is an interpretation (assumption A1).
- This report does not cover the Essential Eight, the enterprise IT or cloud chapters, regulatory duties, or ASD's separate advice on isolating vital systems.
- Cost and recovery figures in the press and Library reports vary and are not reconciled. The analysis does not depend on them.
- The architecture, level model, flow policy and tests are suggestions from the source operator guide and this report. Adapt them to your environment, risk profile and obligations.

## 13. Glossary

| Term | Meaning |
|---|---|
| DMZ | Network segment between trust zones where traffic is inspected and terminated. |
| Enabling systems | Systems a vital system depends on to function, including some outside the estate. |
| FIDO2 | Standard for phishing-resistant authentication using hardware security keys or platform authenticators. |
| Gold, Silver | Strategic and tactical layers of a crisis command structure. |
| IdP | Identity provider. |
| ISM | Information Security Manual, the source of ASD's action identifiers. |
| Jump host | Hardened system that remote users connect to first. |
| MFA | Multi-factor authentication. |
| MVC | Minimum viable company: the smallest technology and process set that delivers the minimum viable service. Used here as the analogue of vital OT. |
| Rhysida | Ransomware-as-a-service group that claimed the attack. |
| RTO, RPO | Recovery time objective and recovery point objective. |
| SSO | Single sign-on. |
| Vital OT | In ASD terms, critical systems it is unacceptable to have offline for an extended period. |

## 14. Sources and contact

- British Library, *Learning lessons from the cyber-attack: British Library cyber incident review*, 8 March 2024: <https://www.bl.uk/home/british-library-cyber-incident-review-8-march-2024.pdf>
- UK Information Commissioner's Office, *Statement on British Library's 2023 ransomware attack*, 30 April 2025: <https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2025/04/statement-on-british-library-s-2023-ransomware-attack>
- British Library, *Annual Report and Accounts 2024/25* (recovery described as gradual and incremental, ICO guidance): <https://assets.publishing.service.gov.uk/media/68778282760bf6cedaf5bcda/WEB_ACCESSIBLE_British_Library_Annual_Report_and_Accounts_FY_2024_25.pdf>
- Computer Weekly, "British Library ransomware attack could cost up to £7m": <https://www.computerweekly.com/news/366565574/British-Library-ransomware-attack-could-cost-up-to-7m>
- Civil Society, "British Library to renew entire IT system as it reveals £1.6m cyber attack loss", 20 June 2024: <https://www.civilsociety.co.uk/news/british-library-to-renew-entire-it-system-amid-cuver-attack-loss.html>
- ASD, *Essentials for OT*, 2026. ASD, *Essentials series: Reading guide*, 2026. ASD, *CI Fortify: Guidance for Australian critical infrastructure service continuity and resilience*, 2025. Summarised via the operator guide. The page <https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify> is carried over from that guide and was not re-checked here.
- A separate third-party CI Fortify assessment of the British Library incident (report dated 23 September 2026) was consulted for the residual-risk points in sections 6 and 9. It is not ASD guidance.
- ASD contact: 1300 CYBER1 (1300 292 371).

ASD publications are © Commonwealth of Australia. The British Library review is © the British Library. This file paraphrases them and is not a substitute for the originals.
