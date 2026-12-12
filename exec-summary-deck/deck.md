---
marp: true
theme: asd
paginate: true
size: 16:9
title: ASD Essentials for OT and CI Fortify
footer: "Sources: ASD Essentials for OT (2026); CI Fortify (2025). 'How best' is suggested good practice, not ASD-mandated."
---

<!-- _class: title -->
<!-- _paginate: false -->

# ASD Essentials for OT and CI Fortify

What is being asked, how best to do it, and a reference architecture for IT and OT.

1. ASD Essentials for OT
2. CI Fortify
3. Reference architecture

Unofficial summary for discussion. Not endorsed by ASD. Not an assessment.

---

<!-- header: "PART 1 | ASD ESSENTIALS FOR OT" -->

# ASD Essentials for OT in one page

Technology-agnostic guidance for operators of control, automation and safety systems. Every chapter has three layers: **Principles** (the security outcomes), **Actions** (what must be done) and **Domains** (where each action applies).

| Priority | Domains |
|---|---|
| Phase 1 | Boundary services; Critical processes and services |
| Phase 2 | Privileged environments; Identity services |
| Phase 3 | Business systems |
| Throughout | Governance and culture; Visibility and response |

Phases are a sequence, not a maturity rating (OT pp.7-8). Typically configured end-user devices should be prohibited in OT, so User devices is not a mapped technical domain (OT pp.5-6).

---

<!-- _class: req -->

# Governance and culture

Leadership decisions that make the technical work stick.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Accountability and resourcing**<br><small>GOV-01 · GOV-04 · GOV-08 · IT + OT</small> | Executives and the board own OT cyber risk, set risk appetite and review it. Enough skilled people and resources. Executive accountability for AI use. | Name an accountable executive. Put OT security duties in role descriptions. Review on a set cadence. |
| **Suppliers and legacy**<br><small>GOV-11 · GOV-14 · PRO-16 · IT + OT</small> | Assess supply-chain risk. Confirm essential providers understand vital OT and can meet agreed support. Manage legacy and unsupported systems until replaced. | Put priority-support terms in contracts. Keep a legacy register with an owner, the risk and an exit plan. |
| **Protect OT information**<br><small>GOV-10 · PRO-14 · OT</small> | Treat OT system information as high-value. Prevent public disclosure of OT device installation details, and require third parties to do the same. Tailored awareness training. | Add clauses to contracts. Review what is published online. Train staff on how they actually touch OT. |
| **Practise and improve**<br><small>GOV-07 · IT + OT</small> | Regular exercises of isolation and sustained isolated operation, including threat hunting before reconnection and safe removal of isolation. | Start with one site, then widen. Fix what broke before the next run. |

---

<!-- _class: req -->

# Visibility and response

Know what you have, see what happens, recover without help.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Know your assets**<br><small>IDE-01 · IDE-02 · IDE-04 · IT + OT</small> | Approved inventory with automated discovery. Document vital OT and what it depends on, including outside OT. Analyse the attack surface and isolation points. | Passive discovery plus site walk-downs. Start from the service and trace its dependencies. |
| **Safety paths**<br><small>IDE-05 · IDE-06 · OT</small> | Document safety components and the links between safety systems. Assure the alarm and communication paths that carry safety functions, even when degraded. | Draw each safety function end to end. Test alarm paths with normal communications switched off. |
| **Watch and log**<br><small>DET-01 · DET-02 · DET-04 · OT</small> | Host logging in OT that stays available when outside systems are down. Traffic capture on both sides of each DMZ. Record remote sessions and flag deviations. | Log collector inside OT. Passive sensors on mirror ports. Baseline normal traffic first. |
| **Respond and recover**<br><small>RES-01, 02, 03, 05 · REC-02 · IT + OT</small> | Tested OT incident plans. A way to report concerns and to disconnect remote access fast. Backup communications. Recover vital systems to a minimum service without the supplier. | Printed playbooks at each site. Radio or landline. One tested kill switch for remote access. |

---

<!-- _class: req -->

# Identity and access

Who can log in to OT, and how sure we are that it is them.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Phishing-resistant MFA**<br><small>PRO-13 · IT + OT</small> | Required for users who log in across the OT perimeter, or from any network not solely under OT administrative control. | FIDO2 security keys or smartcards. Enforce at the OT DMZ jump host or gateway, as many OT devices cannot do MFA themselves. |
| **Unique credentials, break-glass**<br><small>PRO-13 · OT</small> | Unique credentials per device and account. Change default, supplier and simple passwords before commissioning or replacement. Break-glass accounts proven to work during isolation. | Commissioning checklist and a vault. Sealed copies at each site, tested in the isolation exercise. |
| **Least privilege, secure admin**<br><small>PRO-12 · PRO-05 · IT + OT</small> | Separate admin roles on unique accounts with minimum privileges. Remote users approved, tracked and reviewed. Admin only from hardened, dedicated systems. | Named admin accounts. Dedicated admin workstations in a segment of equal or higher trust. Review remote approvals on a set cadence. |
| **SSO**<br><small>PRO-19 · IT + OT</small> | Not asked for by name. PRO-19 asks that services vital OT depends on run on separate software, credentials, storage, policy and servers. | SSO for IT is fine. Vital OT keeps its own identity service, so people can still log in when isolated. |

---

<!-- _class: req -->

# Connectivity and boundaries

Every path in is approved, narrow and watched.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Remote access**<br><small>PRO-20 · OT</small> | Never routed directly into OT. Terminate in the OT DMZ. Time-bound grants, no permanent connections, disconnect after inactivity. | Hardened jump host or gateway in the DMZ. Just-in-time approval and an idle timeout. Remove always-on supplier VPNs. |
| **Segmentation**<br><small>PRO-18 · OT</small> | OT talks to other networks only over approved pathways. Each service can sit in its own segment. Safety systems segmented at a network boundary. Non-production kept apart. | Deny-by-default firewalls. Separate safety, control and DMZ zones. Test and development in their own enclave. |
| **Physical access**<br><small>PRO-15 · OT</small> | Site access controls and a safe operator environment that keep working when degraded or isolated. Disable unused ports and removable-media interfaces where continuity allows. | Badge or key control at each site. Port blockers and a controlled media-scanning station. |
| **Secure by design**<br><small>PRO-01 · IT + OT</small> | Size and configure new network devices so traffic capture can be enabled later without change. Securely sanitise and dispose of hardware, including devices returned to suppliers. | Specify capture capacity in procurement. Use trusted onsite or domestic disposal. |

---

<!-- _class: req -->

# Harden and maintain

Keep OT in a known, approved state.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Secure configuration**<br><small>PRO-04 · OT</small> | Approved baselines that disable unneeded ports, services and weak protocols. Detect and respond to configuration changes in OT and its DMZs. | Baseline each device type. Alert on change, including name-resolution records. Harden new control software where it does not affect safety or availability. |
| **Patch or compensate**<br><small>PRO-06 · IT + OT</small> | Patch within risk-based timeframes. Record each asset that cannot be patched: why, the compensating protections, the accepted risk and who accepted it. | Keep an exceptions register, reviewed on a set cadence and when exposure changes. |
| **Approved software only**<br><small>PRO-07 · OT</small> | Only approved, integrity-verified software runs where supported. Exceptions minimised, risk-accepted, time-bound and reviewed. | Application allow-listing on operator, engineering and server systems. Verify vendor updates before use. |

---

<!-- header: "PART 2 | CI FORTIFY" -->
<!-- _footer: "Sources: CI Fortify (2025), ASD Essentials for OT (2026). [cyber.gov.au/ci-fortify](https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify)" -->

# What CI Fortify asks for

Three things, in order. Part 1 supplies the controls behind each.

| Step | What is asked |
|---|---|
| **1. Prepare** | Inventory OT assets. Identify vital OT and enabling systems. Mark the isolation points. |
| **2. Isolate** | Cut vital OT off from the internet, corporate and third-party networks for 3 months, with critical services still running. |
| **3. Rebuild** | Prove you can rebuild vital OT completely and quickly, from offline, known-good, tested backups. |

**Why:** state-sponsored actors routinely target Australian critical infrastructure, possibly to prepare disruptive effects in a crisis. Cybercriminals add ransomware and extortion (CIF pp.1-3).

**Vital OT and enabling systems:** systems essential to the continuity of a critical service (CIF p.4).

---

<!-- _class: req -->
<!-- _footer: "Sources: CI Fortify (2025), ASD Essentials for OT (2026). 'How best' is suggested good practice, not ASD-mandated. [cyber.gov.au/ci-fortify](https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify)" -->

# CI Fortify: isolate and rebuild

The two planned actions, and how best to meet them.

| Requirement | What is asked | How best to achieve it (suggested) |
|---|---|---|
| **Isolate vital OT**<br><small>CIF p.5 · PRO-19 · IT + OT</small> | Cut vital OT and enabling systems off from the internet and all other networks, corporate and third-party included, for 3 months while critical services run. | DMZs and isolation points inside OT. A graduated plan: restrict first, cut fully on named triggers. |
| **Run without outside help**<br><small>CIF p.5 · PRO-19 · IT + OT</small> | Expect broken business processes: automated flows across networks need manual completion. Services vital OT needs must run inside OT. | Local identity, time, naming and licence services. A manual procedure for each process that breaks. |
| **Back up offline**<br><small>CIF p.6 · PRO-10 · OT</small> | Offline, known-good, tested backups of firmware, configuration and processes for all vital systems. | A per-site offline store. Include licence, calibration, project and logic files and supplier images. |
| **Prove a complete rebuild**<br><small>CIF p.6 · REC-02 · OT</small> | Show you can rebuild vital OT completely and rapidly, even when backups are untrusted or isolation failed. Spares ready and pre-positioned. | Rebuild one vital system on spares each cycle and time it. Plan the minimum operating state, including manual operation. |

---

<!-- header: "PART 3 | REFERENCE ARCHITECTURE" -->
<!-- _class: arch -->
<!-- _footer: "Numbers match the coverage tables that follow. Thick vertical bars are firewalls. Illustrative design, not an ASD-endorsed design or an assessment." -->

# Reference architecture: IT and OT

![Reference architecture. Outside networks and corporate IT connect through a firewall to the OT DMZ, then through a second firewall to vital OT. Eleven numbered components are shown.](diagrams/architecture.svg)

---

<!-- _class: cover -->
<!-- _footer: "Every Essentials for OT action in the source pack maps to a component. Numbers match the markers on the diagram." -->

# Coverage check (1 of 2)

| Component | How it is built (suggested) | Essentials actions addressed |
|---|---|---|
| **1. Governance and people** | Accountable executive and budget, supplier terms, legacy register, training, exercise calendar, AI accountability. | GOV-01, GOV-04, GOV-07, GOV-08, GOV-10, GOV-11, GOV-14, PRO-14 |
| **2. Asset, dependency and safety-path register** | Automated discovery plus site walk-downs. Records vital OT, dependencies, isolation points, safety links, alarm paths. | IDE-01, IDE-02, IDE-04, IDE-05, IDE-06 |
| **3. Boundary, DMZs and isolation control** | Deny-by-default firewalls and DMZs. Separate safety, control and test zones. Isolation control sits inside OT. | PRO-18, PRO-19 |
| **4. Remote access and MFA** | Gateway in the DMZ: phishing-resistant MFA, time-bound approval, idle timeout, session recording, kill switch. | PRO-20, PRO-13, PRO-12, DET-04, RES-03 |
| **5. Admin workstations, break-glass** | Dedicated hardened admin workstations in an equal-trust segment. Named admin accounts. Sealed break-glass secrets. | PRO-05, PRO-12, PRO-13 |
| **6. OT-hosted services** | Own identity, time, naming and licence services, so vital OT runs with no outside link. Unique device credentials. | PRO-19, PRO-13 |

---

<!-- _class: cover -->
<!-- _footer: "Every Essentials for OT action in the source pack maps to a component. Numbers match the markers on the diagram." -->

# Coverage check (2 of 2)

| Component | How it is built (suggested) | Essentials actions addressed |
|---|---|---|
| **7. Logging and monitoring** | Collector and search inside OT. Passive sensors on both sides of each DMZ and between segments. | DET-01, DET-02 |
| **8. Hardened vital OT** | Baselines with change alerts, exceptions register, allow-listing, secure lifecycle, safety segment. | PRO-04, PRO-06, PRO-07, PRO-01, PRO-18 |
| **9. Offline store per site** | Offline known-good backups, spares, printed playbooks. Rebuild tested without supplier support. | PRO-10, REC-02, RES-01 |
| **10. Site resilience** | Out-of-band comms, physical and media controls, tested incident plan, a way to raise concerns without outside systems. | RES-01, RES-02, RES-05, PRO-15 |
| **11. Supplier and software staging** | Third-party dependencies tested under isolation. Updates verified for integrity and provenance before use. | PRO-16 |

---

<!-- _class: proof -->
<!-- _footer: "A drawing is not evidence: meeting the asks means building and testing. The assessment method is not in the source pack. [cyber.gov.au/ci-fortify](https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify)" -->

# Meeting CI Fortify

Each ask, where it sits in the design, and how you prove it.

| CI Fortify ask | Where in the design | How you prove it |
|---|---|---|
| **Inventory OT assets**<br><small>CIF p.4</small> | Component 2: register with automated discovery, kept current across the lifecycle. | Reconcile discovery output with a site walk-down. No unknown assets. |
| **Identify vital OT**<br><small>CIF p.4</small> | Components 2 and 6: each critical service traced to the systems and enabling services it needs. | Walk each service through its dependencies, including outside OT. |
| **Mark isolation points**<br><small>CIF p.4</small> | Component 3: isolation control and DMZs, with physical cables and equipment labelled. | Walk each point on site and match it to the diagram. |
| **Isolate for 3 months**<br><small>CIF p.5</small> | Components 3, 6, 10 and 11: no outside dependencies, local services, manual procedures. | Exercise isolation and run on local services. Hunt before reconnecting. Extend towards the full period. |
| **Prove a complete rebuild**<br><small>CIF p.6</small> | Components 8 and 9: offline known-good backups, spares, hardened baselines. | Rebuild a vital system from offline backups on spares, without the supplier. Record the time. |
