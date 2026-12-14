# Pattern One, Variant A: FOSS-only solution blueprint

A technical solution blueprint for SRE, platform and security engineering teams. It takes **Pattern One** (a way to build and run the technology behind a *minimum viable service* so that it can be cut off from every other network, kept running for months, and rebuilt completely from offline known-good material) and selects **free and open-source software (FOSS)** projects and tools for each technology requirement. It recommends different picks and different ways of operating them for four levels of customer operating maturity: console-led, scripted, GitOps and continuous assurance. It is written so that people and automation can use it without any other document.

> **Status.** Unofficial, independent. Not endorsed by ASD, the British Library or any project named. Not an assessment of anyone. The requirements come from ASD's *Essentials for OT* (2026) and *CI Fortify* (2025), paraphrased in the Pattern One reference architecture, and from lessons in the British Library's March 2024 review of its October 2023 ransomware attack. Product choices, versions, sizing, targets and ratings are the author's judgement and are **not** ASD requirements. **Project licence and maintenance facts were checked on the web on 2026-12-14.** Software changes quickly. Pin versions at build time.

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope, sources and conventions](#2-scope-sources-and-conventions)
3. [Design basis carried over from Pattern One](#3-design-basis-carried-over-from-pattern-one)
4. [Selection method](#4-selection-method)
5. [Recommended stack](#5-recommended-stack)
6. [Reference builds by operating maturity](#6-reference-builds-by-operating-maturity)
7. [Traceability: requirement to building block to project](#7-traceability-requirement-to-building-block-to-project)
8. [Verification](#8-verification)
9. [Automation interface](#9-automation-interface)
10. [Operating model and skills](#10-operating-model-and-skills)
11. [Risks and failure modes of a FOSS-only build](#11-risks-and-failure-modes-of-a-foss-only-build)
12. [Variants B and C: guidance](#12-variants-b-and-c-guidance)
13. [Limits](#13-limits)
14. [Glossary](#14-glossary)
15. [Sources and verification log](#15-sources-and-verification-log)

## 1. At a glance

This is a **solution blueprint** using FOSS. In TOGAF terms the reference architecture defines *architecture building blocks* (what a component must do) and a solution blueprint chooses *solution building blocks* (the products that realise them). This document uses that name and the abbreviation **SBB**. The suggested stack of documents is:

| Level | Name | Contents | Technology-specific | One per |
|---|---|---|---|---|
| 1 | Reference architecture (HLD, DLD) | Requirements, zones, components, flows, tests | No | Pattern |
| 2 | **Solution blueprint** (this document) | Products per building block, operating mode per maturity level, gaps, tests mapped to tools | Yes | Variant |
| 3 | Build specification | Pinned versions, configuration, infrastructure as code, sizing from measurements | Yes, to the letter | Customer environment |
| 4 | Runbooks | Step-by-step operation, exercises, recovery | Yes | Customer environment |

**What this blueprint decides.** There are 45 solution building blocks (SB-01 to SB-45) covering all 14 components (C01 to C14) and all 59 requirements of the reference architecture. Each building block has a recommended FOSS core, how to operate it at each maturity level, alternatives, rejected options with reasons, a licence and verification status, and an honest coverage rating.

**Coverage, honestly.** A FOSS-only build covers most of the pattern in software. It does not cover all of it. The gaps are Windows application control, Windows server protection, inline DLP, licence servers, and physical controls. Hardware, media and spares are also outside FOSS. See [5.4](#54-gaps-the-foss-only-design-cannot-close).

**Coverage by outcome goal.** The rating of a requirement is the lowest rating among the building blocks whose shortfall actually limits it (see the Limited by column in section 7). Read it with [5.4](#54-gaps-the-foss-only-design-cannot-close).

| Goal | Name | Requirements | Full | Full in software | Partial | Gap |
|---|---|---|---|---|---|---|
| O1 | Unauthorised access | 23 | 4 | 8 | 11 | 0 |
| O2 | Data exfiltration | 12 | 3 | 4 | 3 | 2 |
| O3 | Outage | 12 | 1 | 3 | 5 | 3 |
| O4 | Recovery delay | 14 | 2 | 8 | 4 | 0 |
| O5 | Loss of service | 16 | 4 | 11 | 1 | 0 |
| All | All 59 requirements | 59 | 13 | 23 | 19 | 4 |


**Default stack in one view.**

| Function              | Default FOSS core                                     | Why this one                                                               |
| --------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------- |
| Zone firewall         | OPNsense                                              | BSD-licensed, UI and API, Suricata included, config is one exportable file |
| Remote access gateway | Apache Guacamole with Keycloak                        | Clientless brokered sessions, recording, Apache-2.0, FIDO2 through OIDC    |
| Vital identity        | FreeIPA (Linux)                                       | Local directory, Kerberos, CA, DNS, passkeys in FreeIPA                    |
| Time, naming          | chrony, Knot or FreeIPA DNS with Unbound              | Small, offline by design                                                   |
| Secrets and CA        | OpenBao with step-ca                                  | MPL-2.0, community governed, Vault-compatible                              |
| Detection             | Wazuh, OpenSearch, Malcolm (Zeek, Suricata, Arkime)   | Host and network, ICS parsers, offline run                                 |
| Trigger engine        | Event-Driven Ansible                                  | Same language as the playbooks that act                                    |
| Evidence logs         | SeaweedFS or Ceph object lock, plus tape or ZFS holds | WORM in software, hard copy on media                                       |
| Backup                | restic with append-only rest-server                   | Simple, verifiable, scriptable                                             |
| Source and pipeline   | Forgejo with Actions, or Woodpecker                   | Runs on site, signed commits                                               |
| Automation            | Ansible, with Semaphore UI for console-led teams      | One tool at every maturity level                                           |
| Registers             | NetBox Community, CISO Assistant Community            | Source of truth plus governance records                                    |
| Supply chain          | Zarf or Hauler, Harbor or Zot, cosign, syft, grype    | Air-gap bundles, signed artefacts, SBOMs                                   |

**Same products, different operating mode.** The main finding is that maturity level changes *how* a project is run far more than *which* project is chosen. For most building blocks one product serves all four levels, because a team that starts with the web console can move to files in Git without replacing the tool. The picks that change with maturity are few: Semaphore UI for console-led teams gives way to pipeline-driven runs, Oxidized plus manual diffs gives way to Batfish and Conftest in CI, and a wiki gives way to docs-as-code. Choose products that have a UI **and** an API and file-based configuration. Avoid those that have only one.

**The rule that keeps console-led operation safe.** *Use the UI to operate. Keep files to recover.* At every maturity level the state of the boundary, gateway, isolation control and vault must be exportable to files, kept in an offline copy and restorable by script. Without this the rebuild test (T08) cannot pass.

**There will be three variants of solution-blueprint (A FOSS, B hybrid, C vendor-led).** I aim to build them, but not as three separate designs. Three *selections* over one shared catalogue of building blocks, requirements and tests. Details are in [section 12](#12-variants-b-and-c-guidance). 

In short:

- The gaps listed in [5.4](#54-gaps-the-foss-only-design-cannot-close) are the natural vendor slots of the hybrid variant. Variant B is Variant A plus a short list of named vendor products.
- Rename C **vendor-led**. Vendor products embed FOSS, and customers still depend on FOSS they did not choose. The honest differentiator is who carries support and integration burden.
- The test that matters for every variant is whether the product works for 90 days with no outside network (no cloud management plane, no licence call-home, no telemetry dependence). Many vendor products fail this gate. Apply it to all three variants.
- Suggested order: A (this document), then B, then C. B is the smallest step from A and tests the overlay approach. C needs the most product-specific verification.

**Status of each claim.** Section 15 records, for each building block, what was verified on the internet on 2026-12-14 and what was not.

## 2. Scope, sources and conventions

**Scope.** Variant A selects software that is free and open source for every building block it can. A project counts as FOSS here if its **current release** is under a licence approved by the Open Source Initiative (OSI) and its source and release artefacts are available without a commercial agreement. Source-available licences (Elastic License v2, SSPL, BUSL, Polyform, vendor community licences with revenue limits) do **not** count. Paid *support* for a FOSS project is allowed and is noted where it matters, but it moves the design toward Variant B. Hardware, media, vendor-supplied OT firmware, vendor licence servers and the Windows platform are not FOSS. They appear as named non-FOSS dependencies.

**What this document is not.** It is not a build specification. It gives no version pins, no sizing from measurements and no configuration files beyond examples. Those belong to Level 3 and are produced per customer.

**Conventions.**

| Term            | Meaning                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FOSS            | Free and open-source software as defined above                                                                                                                                                                                                                                                                                                                           |
| SBB             | Solution building block. An ID `SB-nn` for one function realised by named FOSS projects                                                                                                                                                                                                                                                                                  |
| OM1 to OM4      | Customer operating maturity levels ([4.1](#41-operating-maturity-levels))                                                                                                                                                                                                                                                                                                |
| Coverage        | **F** Full: FOSS meets the technical need. **H** Full in software: the software is covered, but hardware, media or procedure outside FOSS is needed (a GNSS receiver, tape drives, spares). **P** Partial: FOSS meets part, or only by composition with custom glue. **G** Gap: a non-FOSS element is required. Coverage assumes the vital estate includes Windows hosts |
| Verification    | **V** licence and maintenance checked on the web on 2026-12-14. **M** mixed: the stated claim was checked, the rest was not. **K** not checked: verify before relying                                                                                                                                                                                                    |
| Requirement ID  | `GOV-nn`, `IDE-nn`, `PRO-nn`, `DET-nn`, `RES-nn`, `REC-nn` are ASD *Essentials for OT* action IDs. `CIF-P1` to `P3` and `CIF-A1`, `A2` are CI Fortify preparatory steps and planned actions. `HR-01` to `HR-20` are hardening requirements added by Pattern One                                                                                                          |
| Test ID         | `T01` to `T31` are Pattern One tests. `FT-01` to `FT-09` are tests added for FOSS-only builds                                                                                                                                                                                                                                                                            |
| Default targets | Numeric values (5 minutes, 120 days) are starting values to be set per service                                                                                                                                                                                                                                                                                           |

**Requirement coverage is a statement about tooling.** A requirement shown as Full means the software side can be met with FOSS. It does not mean the requirement is met in operation. Only the passing tests ([8](#8-verification)) show that.

## 3. Design basis carried over from Pattern One

This section restates what the blueprint depends on, so no other document is needed.

**Intent.** Pattern One does all that is practical to prevent **O1** unauthorised access, **O2** data exfiltration, **O3** outage, **O4** recovery delay and **O5** loss of service. It does this by: identifying a **vital estate** (the minimum set of systems and enabling services needed for the minimum viable service); wrapping it in a deny-by-default boundary with one DMZ; ending all remote access at one **gateway** with phishing-resistant MFA, time-bound grants, recording and a kill switch; giving the vital estate its **own** identity, time, naming and licence services; placing the **isolation control inside** the vital estate; tying detection to pre-agreed **isolation levels**; and keeping **immutable offline backups, spares and printed playbooks** with a rebuild proven on a schedule.

**Zones.**

| Zone | Name | Holds |
|---|---|---|
| Z0 | Outside | Internet, supplier and partner networks |
| Z1 | Corporate IT | Staff devices, corporate identity, shares, business systems |
| Z2 | Evidence | Write-once log store, administered from outside the vital estate |
| Z3 | OT DMZ | Gateway pair, staging, export relay, passive sensors |
| Z4 | Vital services | Identity, time, naming, licence, collector and search, registers |
| Z5 | Operations | Systems that deliver the minimum viable service |
| Z6 | Safety | Safety and protection systems |
| Z7 | Test and development | Non-production |
| Z8 | Privileged management | Admin workstations, isolation control, secrets vault, break-glass material |
| Z9 | Legacy enclave | Unsupported but operationally critical systems |

**Flows.** Default deny. Only the gateway listener in Z3 is reachable from outside. F1 corporate staff to gateway. F2 supplier to gateway. F3 gateway to named targets in Z4, Z5, Z8. F4 staging to Z4 and Z5 (verified updates). F5 collector in Z4 to export relay in Z3 and on to Z2 (one-way log copy). F6 anything to Z4–Z9 (none). F7 staging to allow-listed vendor repositories in Z0 (approved package pull). F8 isolation control in Z8 to the export relay (signed state beacon, one way, no content).

**Isolation levels.** L0 normal. **L1 restricted**: automatic on a block or lockout on a remote-access host or privileged account, with a repeated-failed-MFA or out-of-baseline-session trigger; disables the account and session class, suspends supplier sessions, opens a review, and the account **stays disabled until the review closes** (HR-02); 5 minutes to enact. **L2 external cut**: duty manager closes F1 and F2, runs on local services; 30 minutes. **L3 full isolation**: accountable executive enacts isolation points from inside Z8; 60 minutes to verified. Reversal needs a threat hunt and two-person approval. The estate must be able to run for **90 days plus margin (120 days)** isolated: certificates, licences, time, naming, packages, log storage, spares and staff are checked continuously.

**Recovery tiers.** R0 continue manually. R1 rebuild vital services in Z4 on spares without the supplier. R2 rebuild operations to the minimum operating state. R3 restore data to a common point in time. R4 re-converge one flow at a time after threat hunting. **Backup classes** B1 firmware and images, B2 configuration, B3 licence and calibration, B4 project and logic, B5 data, B6 identity and trust, B7 documents. Copy model **4/3/2/1** (a design target taken from the British Library target architecture) with immutable, air-gapped, offsite and hot copies.

**Components.**

| ID | Component |
|---|---|
| C01 | Governance, risk and exercise programme |
| C02 | Registers |
| C03 | Boundary, zones and flow policy |
| C04 | Remote access gateway |
| C05 | Vital identity and local services |
| C06 | Privileged admin environment |
| C07 | Detection, logging and trigger engine |
| C08 | Hardened vital estate |
| C09 | Isolation control |
| C10 | Offline store, spares and rebuild |
| C11 | Staging and supplier dependency management |
| C12 | Site resilience |
| C13 | Corporate-side hardening and compensating controls |
| C14 | Evidence and automation pipeline |

### 3.1 Requirement catalogue

The 59 requirements, with the component that carries each. Sources: 34 ASD actions, 5 CI Fortify items, 20 Pattern One hardening requirements.

| ID | Requirement | Source | Components | Goals |
|---|---|---|---|---|
| GOV-01 | Executive cyber security accountability | ASD Essentials for OT | C01 | O1, O5 |
| GOV-04 | Cyber security resourcing | ASD Essentials for OT | C01 | O5 |
| GOV-07 | Continuous improvement, isolation exercises | ASD Essentials for OT | C01, C09 | O3, O4, O5 |
| GOV-08 | Executive AI accountability | ASD Essentials for OT | C01 | O2 |
| GOV-10 | System exposure minimisation | ASD Essentials for OT | C01, C02 | O1, O2 |
| GOV-11 | Supplier cyber security assurance | ASD Essentials for OT | C01, C11 | O1, O4 |
| GOV-14 | Legacy system management | ASD Essentials for OT | C01, C02 | O4 |
| PRO-14 | Awareness training | ASD Essentials for OT | C01 | O1 |
| IDE-01 | Asset identification | ASD Essentials for OT | C02 | O1, O4 |
| IDE-02 | Business criticality identification | ASD Essentials for OT | C02 | O4, O5 |
| IDE-04 | Security risk identification | ASD Essentials for OT | C02, C03 | O1 |
| IDE-05 | Asset interdependencies, safety | ASD Essentials for OT | C02 | O5 |
| IDE-06 | Resilience requirements, alarm paths | ASD Essentials for OT | C02, C12 | O5 |
| RES-01 | Incident planning | ASD Essentials for OT | C10, C12 | O4, O5 |
| RES-02 | Incident reporting | ASD Essentials for OT | C12 | O1, O5 |
| RES-03 | Incident response, disconnect remote access | ASD Essentials for OT | C04 | O1 |
| RES-05 | Incident coordination | ASD Essentials for OT | C12 | O5 |
| REC-02 | System recovery assurance | ASD Essentials for OT | C10 | O4 |
| DET-01 | Centralised event logging | ASD Essentials for OT | C07 | O3 |
| DET-02 | Event detection | ASD Essentials for OT | C07 | O2 |
| DET-04 | Baselined high-risk access | ASD Essentials for OT | C04, C07 | O1 |
| PRO-13 | Identity, credential and access management | ASD Essentials for OT | C04, C05, C06 | O1 |
| PRO-12 | Least privilege access | ASD Essentials for OT | C04, C06 | O1 |
| PRO-05 | Secure administration | ASD Essentials for OT | C06 | O1 |
| PRO-20 | Remote access | ASD Essentials for OT | C04 | O1 |
| PRO-18 | Network segmentation and segregation | ASD Essentials for OT | C03 | O1, O2 |
| PRO-19 | OT isolation | ASD Essentials for OT | C03, C05, C09 | O2, O3, O5 |
| PRO-15 | Physical access control | ASD Essentials for OT | C12 | O3 |
| PRO-01 | Secure system lifecycle | ASD Essentials for OT | C03, C08 | O1 |
| PRO-04 | Secure configuration management | ASD Essentials for OT | C07, C08 | O3 |
| PRO-06 | Vulnerability management | ASD Essentials for OT | C08 | O1, O3 |
| PRO-07 | Trustworthy software | ASD Essentials for OT | C08 | O2, O3 |
| PRO-10 | Regular and proven backups | ASD Essentials for OT | C10 | O3, O4 |
| PRO-16 | Cyber supply chain security | ASD Essentials for OT | C11 | O4, O5 |
| CIF-P1 | Inventory OT assets and enabling systems | CI Fortify | C02 | O4 |
| CIF-P2 | Identify vital OT and enabling systems | CI Fortify | C02 | O5 |
| CIF-P3 | Identify isolation points | CI Fortify | C02, C09 | O5 |
| CIF-A1 | Isolate for 3 months | CI Fortify | C09, C12 | O5 |
| CIF-A2 | Prove a complete rebuild | CI Fortify | C10 | O4 |
| HR-01 | Gateway is the only reachable path | Pattern One hardening | C03, C04 | O1 |
| HR-02 | Block triggers L1 and review | Pattern One hardening | C07, C09 | O1 |
| HR-03 | Native admin tool limits | Pattern One hardening | C07, C08 | O2 |
| HR-04 | Designed-in detection coverage | Pattern One hardening | C07 | O1 |
| HR-05 | Immutable offline backups | Pattern One hardening | C10 | O3, O4 |
| HR-06 | Share hygiene and no personal storage | Pattern One hardening | C13 | O2 |
| HR-07 | Legacy ring-fence and rebuild test | Pattern One hardening | C02, C08, C10 | O4 |
| HR-08 | Aggregate risk and scope-out control | Pattern One hardening | C01 | O1 |
| HR-09 | IR retainer that works under isolation | Pattern One hardening | C01, C12 | O4 |
| HR-10 | Gateway HA and emergency path | Pattern One hardening | C04 | O5 |
| HR-11 | Egress allow-list and volume alerts | Pattern One hardening | C03, C07, C13 | O2 |
| HR-12 | Write-once log copy | Pattern One hardening | C07 | O3 |
| HR-13 | Server protection parity | Pattern One hardening | C08 | O3 |
| HR-14 | Wellbeing and communications plan | Pattern One hardening | C12 | O5 |
| HR-15 | Minimise data copies | Pattern One hardening | C13 | O2 |
| HR-16 | MFA on every admin and remote path | Pattern One hardening | C04, C13 | O1 |
| HR-17 | Tiered admin and JIT third-party access | Pattern One hardening | C06, C13 | O1 |
| HR-18 | Corporate server egress default-deny | Pattern One hardening | C07, C13 | O2 |
| HR-19 | Scanning and patching, both estates | Pattern One hardening | C08, C13 | O1, O3 |
| HR-20 | Sensitive-data encryption, separate keys | Pattern One hardening | C13 | O2 |


## 4. Selection method

### 4.1 Operating maturity levels

Maturity describes how the customer operates technology. It is not the security level. **Every level must pass the same tests.** What changes is how changes are made, how evidence is produced and how fast the team can move.

| Level | Name | How change is made | How evidence is produced | Typical team | Typical weakness |
|---|---|---|---|---|---|
| OM1 | Console-led | Operators use web consoles and vendor UIs. Changes by ticket. Config exported on a schedule | Screenshots, exports and checklists, signed by a person. Tests run by UI-triggered jobs | Two to four generalists, shared on-call | Drift, undocumented changes, slow rebuild |
| OM2 | Scripted | Operators use CLI and Ansible from an admin host. Files are in Git but pushed by hand | Scripts write evidence files. Some review | Four to eight, some SRE skills | Git and reality diverge, scripts run by one person |
| OM3 | GitOps | Git is the source of truth. Pull requests, review, signed commits. Pipeline applies. Drift detected | Pipeline writes and signs evidence. Freshness enforced | Platform or SRE team with on-call | Pipeline becomes a single point of failure and a target. Needs its own rebuild |
| OM4 | Continuous assurance | Events trigger automation within policy limits. Policy-as-code gates runtime as well as merge | Evidence generated continuously, attested and trended. Isolation drills automated | Platform plus detection engineering | Automation does too much. Boundaries must hold ([9.5](#95-automation-boundaries)) |

**A floor for every level.** Even at OM1 the following must be exportable to files, held in an offline copy and restorable by script: boundary firewall configuration, gateway connection and realm definitions, isolation level definitions, vault policies, directory and DNS data, and detection rules. OM1 teams use a UI-driven runner (Semaphore) so that tests and playbooks still run as jobs, not as by-hand steps.

### 4.2 Hard gates

A project is recommended for a building block only if it passes all of these. A project that fails a gate may still appear as an alternative, with the reason.

| # | Gate | Why |
|---|---|---|
| G1 | **OSI-approved licence** for the current release, without revenue or employee-size limits | Definition of FOSS here. Avoids relicensing traps |
| G2 | **Works fully offline.** Install, run, update and licence from a local mirror. Internet needed only to build the mirror | PRO-16, CIF-A1, 90-day isolation |
| G3 | **No licence activation, call-home or required telemetry** | PRO-16: licences and activation must not fail under isolation |
| G4 | **Both a UI and a scriptable interface** (API, CLI or files) | Lets one tool serve OM1 to OM4 |
| G5 | **Signed releases and a source tarball** or reproducible build, ideally an SBOM | Provenance (PRO-16) |
| G6 | **Maintained**: a release in the last 12 months and more than one active maintainer or a foundation | Avoids the abandonment risk seen with AWX (paused since July 2024) and MinIO Community (maintenance mode) |
| G7 | **Runs on infrastructure we can rebuild** from the offline store without a cloud control plane | REC-02, CIF-A2 |

### 4.3 Licence-risk watchlist

Licences and governance change. The checked facts below are the reason the build keeps a watchlist (test FT-07).

| Project or family | Finding | Treatment |
|---|---|---|
| Teleport | Community Edition under a commercial licence since v16 (June 2024), limited to small companies. Versions before 16 stayed Apache-2.0 | Not recommended (V) |
| MinIO Community | Maintenance mode since Dec 2025. No pre-built binaries since Oct 2025. UI features removed | Not recommended. Use SeaweedFS or Ceph RGW (V) |
| AWX upstream | Releases paused since July 2024. Last release 24.6.1 | Do not rely. Use Ansible CLI with Semaphore or a pipeline (V) |
| Ascender (CIQ) | Derived from AWX. Pro tier is commercial. Galaxy Proxy is open source | Not FOSS-only for the platform. Galaxy Proxy is acceptable (V) |
| Security Onion 2.4+ | Elastic components under Elastic License v2, not OSI-approved | Excluded (V). Use Malcolm or Wazuh with OpenSearch |
| Elasticsearch, Kibana | AGPL option added Sept 2024 | OSI-approved again as an option. OpenSearch preferred for governance (V) |
| NetBox | Core is Apache-2.0. Some new add-ons (for example Diode) use non-OSI licences | Use core only (V) |
| Forgejo | GPL-3.0 or later since v9.0, MIT before | Acceptable (V) |
| Wazuh | Sources disagree on GPL-2.0 or MIT | Read the repository LICENSE at pin time (V, unresolved) |
| HashiCorp Vault, Terraform, Packer | Business Source Licence since 2023 | Use OpenBao, OpenTofu, and image tools in SB-30 (K) |
| Chef InSpec | Licensing changed | Use Cinc Auditor or Goss (K) |
| TheHive 5 | Commercial licence | Use DFIR-IRIS or Request Tracker (K) |
| Nmap | Custom NPSL, not OSI-approved | Not a default. Passive tools in OT (K) |
| Grafana, Loki | AGPL-3.0 | Acceptable for internal use. Take legal advice if you modify and offer it to others (K) |

**Copyleft in plain terms.** GPL and AGPL obligations apply mainly when you distribute software or offer a modified network service to others. Internal operation of unmodified or lightly patched code is the usual case here. Local patches kept in-house raise questions only for AGPL. Take legal advice. This is not legal advice.

### 4.4 Supply-chain rules

1. Nothing in Z4 to Z9 pulls from the internet. F7 pulls only from allow-listed destinations into Z3 staging.
2. Every artefact is hashed on entry, signed by the customer's own key after verification, and checked again by the host that installs it (FT-03). Upstream signatures are verified where they exist and recorded.
3. Every release has an SBOM. Licences are scanned against the approved list and CVEs are watched daily (FT-04, FT-06).
4. Versions are pinned. Upgrades are rehearsed from the offline mirror (FT-05).
5. Public transparency services such as the Sigstore public instance cannot be used from an isolated estate. Use key-based signing, or a private instance.
6. Prefer packages from the OS vendor repository over upstream binaries when the OS vendor patches security issues in them.

### 4.5 GitOps in an air-gapped estate

A pull-based GitOps controller that polls an outside Git host cannot run inside Pattern One. The recommended shape is a **promotion path**:

```mermaid
flowchart LR
  subgraph Z7["Z7 Test and dev"]
    F1[Forgejo master] --> CI[CI: lint, test, build, sign]
  end
  CI --> BND[Signed bundle: git bundle, images, packages, SBOM]
  subgraph Z3["Z3 DMZ staging"]
    BND --> VER[Verify signature and hashes, scan media]
  end
  subgraph Z4["Z4 Vital services"]
    VER -->|F4| MIR[Internal mirror and registry]
  end
  subgraph Z8["Z8 Privileged management"]
    MIR -->|named pull| REP[Forgejo replica]
    REP --> RUN[Runner: ansible-navigator]
  end
  RUN -->|named flows| TGT[Z4 and Z5 targets]
```

- The master repository lives in Z7 (or Z1 for small sites). It is **not** trusted by the vital estate.
- A change is accepted in Z8 only if the commit and the bundle are signed by approved keys and the pipeline in Z8 re-runs the policy checks.
- The runner in Z8 applies changes by named flows. The flows are in `policy/flows.yaml` like any other.
- If Z7 is down or isolated, Z8 still has the replica and can rebuild. Emergency changes made in Z8 are committed there and reconciled later.
- OM1 teams use the same path with a UI approval and a Semaphore job instead of a pipeline.

## 5. Recommended stack

### 5.1 Building-block catalogue

One row per solution building block. **Verification**: V checked on the internet Dec 2026, M mixed, K needs checking. **Coverage**: F full; H full in software but needs hardware, media or procedure outside FOSS; P partial; G gap.

| ID    | Building block                                              | Components | Recommended FOSS core                                                                                                                                                                                   | Licence                                                                                          | Ver. | Cov. |
| ----- | ----------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---- | ---- |
| SB-01 | Governance, risk and exercise tracker                       | C01        | CISO Assistant Community Edition                                                                                                                                                                        | AGPL-3.0 (community); the commercial Pro and Enterprise code is separate                         | V    | H    |
| SB-02 | Source-of-truth registers                                   | C02        | NetBox Community                                                                                                                                                                                        | Apache-2.0 (core)                                                                                | V    | F    |
| SB-03 | Asset discovery and passive inventory                       | C02        | Malcolm and Hedgehog sensors (Zeek asset views), Wazuh syscollector, osquery                                                                                                                            | Zeek BSD, osquery Apache-2.0 or GPL-2.0 (K), Wazuh see SB-18, Malcolm licence to verify          | M    | P    |
| SB-04 | Zone firewall and flow enforcement                          | C03        | OPNsense (HA pair per boundary)                                                                                                                                                                         | BSD-2-Clause                                                                                     | V    | F    |
| SB-05 | Network configuration backup, validation and drift          | C03        | Oxidized (config backup to Git), Batfish (supported network OSes), OPA/Conftest                                                                                                                         | Oxidized Apache-2.0 (K), Batfish Apache-2.0 (V), Conftest Apache-2.0 (K)                         | M    | P    |
| SB-06 | Switching, physical separation and one-way transfer         | C03        | Existing managed switches under Oxidized and Ansible. Optional SONiC or Open vSwitch on supported white-box.                                                                                            | SONiC Apache-2.0 (K), Open vSwitch Apache-2.0 (K)                                                | K    | H    |
| SB-07 | Remote access gateway                                       | C04        | Apache Guacamole (HA pair in Z3) with guacd, session recording on                                                                                                                                       | Apache-2.0                                                                                       | V    | P    |
| SB-08 | Gateway identity: phishing-resistant MFA and FIDO2 registry | C04        | Keycloak (dedicated instance for the gateway, not the corporate IdP)                                                                                                                                    | Apache-2.0 (K)                                                                                   | M    | F    |
| SB-09 | Time-bound grants and approvals                             | C04        | Composition: Forgejo issues for requests, Keycloak group membership with expiry, an Ansible job that applies and revokes                                                                                | As SB-40, SB-08, SB-41                                                                           | K    | P    |
| SB-10 | Vital directory and authentication                          | C05        | FreeIPA (Linux and OT-light estates) replicated inside Z4                                                                                                                                               | FreeIPA GPL-3.0 (K), Samba GPL-3.0 (K)                                                           | M    | P    |
| SB-11 | Time service                                                | C05        | chrony with a GNSS receiver and a holdover oscillator. linuxptp where PTP is needed                                                                                                                     | GPL-2.0 (K)                                                                                      | K    | H    |
| SB-12 | Naming (DNS)                                                | C05        | FreeIPA integrated DNS (OM1) or Knot DNS with Unbound resolvers (OM2 and above)                                                                                                                         | Knot GPL-3.0, Unbound BSD, BIND MPL-2.0 (all K)                                                  | K    | F    |
| SB-13 | Secrets, break-glass and certificate authority              | C05        | OpenBao (vault) plus step-ca or OpenBao PKI. SOPS with age for Git-stored secrets. Printed Shamir shares for break-glass.                                                                               | OpenBao MPL-2.0 (V), step-ca Apache-2.0 (K), SOPS MPL-2.0 (K), age BSD (K)                       | M    | H    |
| SB-14 | Vendor licence and activation services                      | C05        | Host vendor licence managers inside Z4. Record each in NetBox with expiry. Test under isolation.                                                                                                        | Vendor, not FOSS                                                                                 | K    | G    |
| SB-15 | Privileged admin workstation and management plane           | C06        | Hardened Debian, AlmaLinux or Rocky Linux image built with mkosi or osbuild. LUKS. SSSD passkey logon. Client access to Z8 only.                                                                        | Image tools LGPL or Apache (K)                                                                   | K    | P    |
| SB-16 | Corporate-side MFA and tiered admin                         | C13        | Keycloak or privacyIDEA in front of corporate Linux, SSH and web admin. OpenBao SSH CA for short-lived admin certificates. Wazuh reports logon paths.                                                   | As SB-08, SB-13, SB-18                                                                           | K    | P    |
| SB-17 | Network sensing                                             | C07        | Malcolm with Hedgehog sensors. Suricata and Zeek with ICS protocol parsers (ICSNPP, ACID). Arkime for full packet capture.                                                                              | Zeek BSD, Suricata GPL-2.0, Arkime Apache-2.0 (K). Malcolm licence to verify                     | M    | F    |
| SB-18 | Host telemetry, detection and search                        | C07        | Wazuh (manager, agents) with OpenSearch. osquery for queries. Sigma rules converted to Wazuh and OpenSearch.                                                                                            | Wazuh GPL-2.0 or MIT (sources disagree, verify the repository), OpenSearch Apache-2.0 (V)        | M    | F    |
| SB-19 | Log transport and write-once evidence store                 | C07        | Vector or Fluent Bit to a collector, then F5 through the export relay to Z2. Store: SeaweedFS S3 with Object Lock (compliance mode), or Ceph RGW with Object Lock, or OpenZFS with snapshots and holds. | Vector MPL-2.0, Fluent Bit Apache-2.0, Ceph LGPL, OpenZFS CDDL (all K). SeaweedFS Apache-2.0 (K) | M    | P    |
| SB-20 | Metrics, SLI, SLO and alerting                              | C07, C14   | Prometheus, Alertmanager, Grafana. Sloth, Pyrra or OpenSLO to generate rules from SLI specs. Blackbox, chrony and certificate exporters.                                                                | Prometheus Apache-2.0, Grafana AGPL-3.0 (K)                                                      | K    | F    |
| SB-21 | Level trigger engine                                        | C07, C09   | Event-Driven Ansible (ansible-rulebook) reading Wazuh, Alertmanager and webhooks. Actions: disable account, set hold flag, suspend grants, tighten firewall set, open review issue.                     | Apache-2.0                                                                                       | V    | P    |
| SB-22 | Hunt and forensic collection                                | C07, C09   | Velociraptor server inside Z4 with offline collectors. Arkime and Zeek for network retro-hunt.                                                                                                          | Open source (V). Licence text not checked, believed AGPL-3.0                                     | M    | F    |
| SB-23 | Configuration baselines and compliance scanning             | C08        | OpenSCAP with SCAP Security Guide profiles. Ansible hardening roles. Lynis. Goss or testinfra for assertions.                                                                                           | LGPL, GPL, Apache (K)                                                                            | K    | P    |
| SB-24 | Application allow-listing and execution control             | C08        | Linux: fapolicyd, SELinux or AppArmor, kernel IMA where supported.                                                                                                                                      | GPL (K)                                                                                          | K    | G    |
| SB-25 | Vulnerability scanning and patch orchestration              | C08, C13   | Greenbone Community for authenticated and passive-friendly scans. Trivy, grype and OSV-Scanner for images and packages. Local OS mirror (SB-31). Ansible for patching.                                  | Greenbone GPL or AGPL (K), Trivy Apache-2.0 (K)                                                  | K    | P    |
| SB-26 | Server protection parity                                    | C08        | Wazuh with auditd, ClamAV, YARA, Sigma. Falco for containers. File integrity monitoring with AIDE.                                                                                                      | Apache-2.0 (Falco), GPL (ClamAV, AIDE) (K)                                                       | K    | G    |
| SB-27 | Isolation control plane                                     | C09        | OPNsense pre-bound rule sets for L1 to L3, Ansible playbooks run from Z8, a one-way state beacon, scripted verification probes, OpenBao control groups or a protected branch for two-person reversal.   | As SB-04, SB-21, SB-13, SB-40                                                                    | K    | H    |
| SB-28 | Backup engine                                               | C10        | restic with rest-server in append-only mode. Kopia or BorgBackup as alternatives. Bareos where tape is used.                                                                                            | BSD, Apache, AGPL (K)                                                                            | K    | H    |
| SB-29 | Immutable and offline media                                 | C10        | Isolated backup host with OpenZFS snapshots and holds, pull-only. LTO tape with LTFS. Rotated removable disks. 4/3/2/1 mapping.                                                                         | OpenZFS CDDL (K)                                                                                 | K    | H    |
| SB-30 | Rebuild, imaging and spares                                 | C10        | Image build with mkosi, osbuild or diskimage-builder. Bare metal with MAAS, Tinkerbell or Foreman. Imaging with ReaR or Clonezilla. Virtual platform with Proxmox VE or KVM and libvirt.                | AGPL, GPL, Apache (K)                                                                            | K    | H    |
| SB-31 | Staging, offline mirror and artefact intake                 | C11        | Zarf or Hauler for air-gap bundles. Harbor or Zot as OCI registry. aptly, Pulp or Foreman for packages. Media station with ClamAV, YARA and hashes.                                                     | Zarf Apache-2.0 (K), Harbor and Zot Apache-2.0 (K)                                               | M    | P    |
| SB-32 | Supply-chain integrity, SBOM and licence scan               | C11, C14   | cosign with locally managed keys, syft, grype, Dependency-Track, ScanCode toolkit or ORT, minisign or gpg.                                                                                              | Apache-2.0 (K)                                                                                   | K    | F    |
| SB-33 | Dependency and isolation soak harness                       | C11, C09   | nftables egress block on a replica, Ansible, Prometheus exporters for certificate expiry, time offset, licence expiry, mirror capacity and disk.                                                        | GPL, Apache (K)                                                                                  | K    | F    |
| SB-34 | Out-of-band communications and printed packs                | C12        | Asterisk or FreePBX for on-site telephony. Matrix (Synapse) on-site for messaging. Documents built as PDF with typst or pandoc. Printed per site.                                                       | GPL, AGPL, Apache (K)                                                                            | K    | H    |
| SB-35 | Incident reporting and case management                      | C12        | Request Tracker or GLPI as an independent instance in Z4. DFIR-IRIS for case work.                                                                                                                      | GPL, LGPL (K)                                                                                    | K    | F    |
| SB-36 | Documentation and playbook store                            | C01, C12   | MkDocs or BookStack with offline PDF export. Content in Git.                                                                                                                                            | BSD, MIT (K)                                                                                     | K    | H    |
| SB-37 | Egress control and server default-deny                      | C13, C03   | Squid explicit proxy with allow-list, Unbound response policy zones, host and firewall nftables, ntopng or Zeek on egress.                                                                              | GPL (K)                                                                                          | K    | F    |
| SB-38 | Data discovery, minimisation and detection of misuse        | C13        | Microsoft Presidio and ripgrep or YARA scanners for discovery. Canarytokens or OpenCanary honeytokens. Share inventory scripts.                                                                         | MIT, BSD (K)                                                                                     | K    | P    |
| SB-39 | Encryption and key separation                               | C13        | LUKS and gocryptfs or age. Application-level encryption for sensitive datasets. Keys held in OpenBao in a separate trust domain.                                                                        | GPL (K)                                                                                          | K    | P    |
| SB-40 | Source control and pipeline                                 | C14        | Forgejo with Actions runner, or Woodpecker CI. Replica in Z8 receives signed bundles for in-estate apply.                                                                                               | Forgejo GPL-3.0 or later (V). Woodpecker Apache-2.0 (K)                                          | M    | F    |
| SB-41 | Automation runner and infrastructure as code                | C14        | Ansible with ansible-navigator and execution environments. Semaphore UI for UI-driven teams. OpenTofu for infrastructure where used.                                                                    | Ansible GPL-3.0 (V). Semaphore MIT (V). OpenTofu MPL-2.0 (K)                                     | V    | F    |
| SB-42 | Policy-as-code and CI checks                                | C14        | OPA with Conftest, yamllint, ansible-lint, jsonschema, custom Python for CK-01 to CK-14.                                                                                                                | Apache-2.0, MIT (K)                                                                              | K    | F    |
| SB-43 | Evidence store and reporting                                | C14        | Signed evidence commits in Git, OpenSearch for test output, Grafana for SLI, typst or pandoc for evidence packs.                                                                                        | As SB-40, SB-18, SB-20                                                                           | K    | F    |
| SB-44 | Platform and operating system                               | C05, C08   | Debian stable, AlmaLinux or Rocky Linux on bare metal or KVM with libvirt or Proxmox VE. Podman with systemd for services. Kubernetes only at OM3 and above where skills exist (k3s, RKE2 or Talos).    | Many (K)                                                                                         | K    | F    |
| SB-45 | Physical, port and removable-media control                  | C12        | USBGuard and udev policy on hosts. Media station (SB-31). Door, badge and CCTV systems are site hardware. Port state reported by Wazuh and switch configs.                                              | GPL-2.0 (K)                                                                                      | K    | G    |

### 5.2 Detail by component and operating maturity

Each block says how the same core is operated at each maturity level. OM1 console-led, OM2 scripted, OM3 GitOps, OM4 continuous assurance.

#### C01 Governance, risk and exercise programme

**SB-01 Governance, risk and exercise tracker** (requirements: GOV-01, GOV-04, GOV-07, GOV-08, GOV-10, GOV-11, PRO-14, HR-08, HR-09)

- **Core:** CISO Assistant Community Edition
- **Licence:** AGPL-3.0 (community); the commercial Pro and Enterprise code is separate. **Verification:** V. **Coverage:** Full in software. **Zone:** Z1 or Z7 (not in the vital estate).
- **OM1:** Web UI. Risks, exceptions, exercises and decisions recorded by hand.
- **OM2:** Import frameworks and registers with its API from scripts.
- **OM3:** Libraries and register exports kept in Git. API sync from CI. Review dates become CI failures.
- **OM4:** Exercise and test evidence links attach automatically. Overdue decisions raise tickets.
- **Alternatives:** SimpleRisk (licence not verified)
- **Rejected:** Eramba (free but not open source per the source checked). CISO Assistant Pro or Enterprise (commercial).
- **Coverage note:** The tool holds decisions and dates. Accountability, resourcing and training content are human work.
- **Verification note:** Community edition is AGPL-3.0 with a separate commercial tier. Files under its enterprise directory are not FOSS.

**SB-36 Documentation and playbook store** (requirements: RES-01, PRO-14)

- **Core:** MkDocs or BookStack with offline PDF export. Content in Git.
- **Licence:** BSD, MIT (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z4 and printed.
- **OM1:** BookStack wiki.
- **OM2:** MkDocs from Git, PDF by script.
- **OM3:** Docs in the same PR as the change.
- **OM4:** Doc freshness check.
- **Alternatives:** Forgejo wiki
- **Rejected:** Corporate SharePoint or wiki.
- **Coverage note:** Training content and exercises are human work.
- **Verification note:** Needs Review.

#### C02 Registers

**SB-02 Source-of-truth registers** (requirements: IDE-01, IDE-02, IDE-04, IDE-05, IDE-06, CIF-P1, CIF-P2, CIF-P3, GOV-14, GOV-10, HR-07)

- **Core:** NetBox Community
- **Licence:** Apache-2.0 (core). **Verification:** V. **Coverage:** Full. **Zone:** Z4 (vital copy). Master in Z8 or Z7.
- **OM1:** NetBox UI with custom fields for criticality, vital flag, rebuild date and owner.
- **OM2:** pynetbox and the Ansible inventory plugin read it. Registers exported to YAML nightly.
- **OM3:** Registers are the Git files. NetBox is loaded from them in CI and is a rendered view. Schema checks block bad records.
- **OM4:** Drift between discovery and registers opens a ticket automatically.
- **Alternatives:** Nautobot (Apache-2.0, not verified)
- **Rejected:** NetBox Cloud and Enterprise. NetBox add-ons under non-OSI licences.
- **Coverage note:** Custom fields and a data model for vital estate, crossing points and safety paths must be built.
- **Verification note:** Core NetBox stays Apache-2.0. Some new NetBox Labs add-ons (for example Diode) use non-OSI licences and are excluded.

**SB-03 Asset discovery and passive inventory** (requirements: IDE-01, IDE-05, CIF-P1)

- **Core:** Malcolm and Hedgehog sensors (Zeek asset views), Wazuh syscollector, osquery
- **Licence:** Zeek BSD, osquery Apache-2.0 or GPL-2.0 (K), Wazuh see SB-18, Malcolm licence to verify. **Verification:** M. **Coverage:** Partial. **Zone:** Z3 to Z6 sensors. Collector in Z4.
- **OM1:** Malcolm UI lists devices seen on the wire. Hand-reconcile into NetBox.
- **OM2:** Export Malcolm and Wazuh inventory by API and diff against NetBox with a script.
- **OM3:** Scheduled job diffs discovery against registers and opens a PR or issue.
- **OM4:** CK-04 style check blocks release if an unknown asset persists.
- **Alternatives:** Passive Zeek and ARP/flow tools only inside OT
- **Rejected:** Nmap (source-available NPSL, not OSI-approved, and active scans can disturb OT). Active scanning is not a default in OT.
- **Coverage note:** Passive discovery sees only what talks. Silent devices need a walk-down (test T01).
- **Verification note:** Malcolm is open source and bundles Zeek, Suricata and Arkime. Its licence text was not confirmed. The others are Needs Review.

#### C03 Boundary, zones and flow policy

**SB-04 Zone firewall and flow enforcement** (requirements: PRO-18, PRO-19, PRO-01, HR-01, HR-11, IDE-04)

- **Core:** OPNsense (HA pair per boundary)
- **Licence:** BSD-2-Clause. **Verification:** V. **Coverage:** Full. **Zone:** All zone edges.
- **OM1:** OPNsense web UI. Rules built in the UI. Config exported weekly.
- **OM2:** API and the Ansible OPNsense collection (K). Rules rendered from flows.yaml by script.
- **OM3:** Rules rendered from policy/flows.yaml in CI, reviewed by PR, applied by pipeline. Live export diffed against policy.
- **OM4:** Level triggers L1 to L3 switch pre-bound rule sets. Any permit not in policy raises an alert.
- **Alternatives:** Linux nftables on a hardened host (OM3 teams). VyOS (source open, stable binaries may need a subscription, K).
- **Rejected:** pfSense CE (stewardship and release cadence concerns, not verified). Any firewall that needs a licence server.
- **Coverage note:** Full for L3/L4 policy. Application-layer control protocol inspection needs Suricata or Zeek rules you write.
- **Verification note:** Community 26.7.10 reported 23 to 24 Nov 2026. Includes Suricata and a wazuh-agent plugin.

**SB-05 Network configuration backup, validation and drift** (requirements: PRO-04, IDE-04, PRO-18, HR-01)

- **Core:** Oxidized (config backup to Git), Batfish (supported network OSes), OPA/Conftest
- **Licence:** Oxidized Apache-2.0 (K), Batfish Apache-2.0 (V), Conftest Apache-2.0 (K). **Verification:** M. **Coverage:** Partial. **Zone:** Z8.
- **OM1:** Oxidized web UI diffs. Weekly look.
- **OM2:** Scripted diff against golden configs. Batfish run by hand for changes on supported switches and routers.
- **OM3:** Batfish and Conftest run in CI against every proposed change. Oxidized commits to a Git repo.
- **OM4:** Unapproved diff alerts and can trigger an L1 style response for boundary devices.
- **Alternatives:** ansible-lint with network collections. Suzieq for state (K).
- **Rejected:** Closed vendor network analysers.
- **Coverage note:** Validation is strong for supported network OSes and weaker for firewall appliances. Use rendered-policy tests for OPNsense.
- **Verification note:** Batfish Apache-2.0, release 2026.08.27 reported. The others are Needs Review. Batfish does not parse every platform (check OPNsense/pf support before relying).

**SB-06 Switching, physical separation and one-way transfer** (requirements: PRO-19, PRO-18, PRO-01)

- **Core:** Existing managed switches under Oxidized and Ansible. Optional SONiC or Open vSwitch on supported white-box.
- **Licence:** SONiC Apache-2.0 (K), Open vSwitch Apache-2.0 (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z3 to Z9.
- **OM1:** Vendor switch UI. Port maps documented. Isolation points are physical patch panels.
- **OM2:** Ansible network collections push port and VLAN policy.
- **OM3:** Switch configs rendered from Git. Mirror ports for sensors defined in code.
- **OM4:** Isolation drift (re-patched cable) detected by probes (T21).
- **Alternatives:** Linux bridge with nftables for small sites
- **Rejected:** Anything that needs a vendor cloud controller.
- **Coverage note:** No mature FOSS data diode or hardware one-way product. F5 and F8 are enforced by firewall and a transmit-only link. A hardware diode is a non-FOSS purchase. Switch silicon and firmware are usually vendor-supplied.
- **Verification note:** Needs more review.

Also contributes: SB-37 (Egress control and server default-deny).

#### C04 Remote access gateway

**SB-07 Remote access gateway** (requirements: PRO-20, PRO-12, DET-04, RES-03, HR-01, HR-10, PRO-13)

- **Core:** Apache Guacamole (HA pair in Z3) with guacd, session recording on
- **Licence:** Apache-2.0. **Verification:** V. **Coverage:** Partial. **Zone:** Z3.
- **OM1:** Guacamole UI. Connections created by hand. Recordings played in browser.
- **OM2:** Connections and users managed with its REST API from Ansible.
- **OM3:** Connection definitions in Git, applied by CI. Recording store replicated to Z2.
- **OM4:** Grant expiry, idle drop and kill switch driven by automation. Session baselines feed detection.
- **Alternatives:** JumpServer CE (GPL-3.0, V: MFA, recording, command filter; JIT and approval workflow are Enterprise only; Aug 2026 vulnerability fixed in v3.10.23 and v4.10.19 or later). OpenSSH with FIDO2 sk keys and step-ca certificates for SSH-only estates.
- **Rejected:** Teleport (since v16, June 2024, a commercial licence for community builds; V). Warpgate and others not verified.
- **Coverage note:** Covers brokered RDP, SSH, VNC, recording and kill via API. No native time-bound grant, no supplier device posture check, no FIDO2 without OIDC. These are composed (SB-08, SB-09).
- **Verification note:** Release 1.6.0 reported. TOTP, RADIUS, Duo and OpenID/SAML SSO verified. Native WebAuthn not confirmed, so FIDO2 comes through OIDC to SB-08.

**SB-08 Gateway identity: phishing-resistant MFA and FIDO2 registry** (requirements: PRO-13, HR-16, PRO-12, HR-01, HR-10)

- **Core:** Keycloak (dedicated instance for the gateway, not the corporate IdP)
- **Licence:** Apache-2.0 (K). **Verification:** M. **Coverage:** Full. **Zone:** Z3.
- **OM1:** Keycloak admin console. Passkey-only authentication flow. Users enrolled in person.
- **OM2:** kcadm.sh and the admin API through Ansible.
- **OM3:** Realm exported as code, applied by CI with review. Two HA nodes with a replicated database.
- **OM4:** Failed-MFA and enrolment events feed rules DR-01 and DR-03.
- **Alternatives:** privacyIDEA (AGPL-3.0, V; 3.13 passkeys, RADIUS) when RADIUS-only clients need FIDO2. FreeIPA passkeys (V since 4.11) for Linux logon.
- **Rejected:** Corporate IdP as the registry. Authelia, authentik and Zitadel were not verified.
- **Coverage note:** Hardware FIDO2 keys are a non-FOSS purchase (open-source key firmware exists but is not assumed).
- **Verification note:** Passkeys and WebAuthn fully supported from 26.4.0 (30 Sep 2025) and recovery codes from 26.3 are verified. 

**SB-09 Time-bound grants and approvals** (requirements: PRO-12, PRO-20, HR-17)

- **Core:** Composition: Forgejo issues for requests, Keycloak group membership with expiry, an Ansible job that applies and revokes
- **Licence:** As SB-40, SB-08, SB-41. **Verification:** K. **Coverage:** Partial. **Zone:** Z3 and Z8.
- **OM1:** Ticket in the issue tracker. A named admin adds the user to a group and writes the end time. Calendar reminder.
- **OM2:** Playbook adds and removes the grant. Expiry set at grant time by cron or systemd timer.
- **OM3:** Grant request is a PR to a grants file. Two approvers. Merge applies. Timer or pipeline revokes. CI fails on any grant without an expiry.
- **OM4:** Rulebook revokes on L1 or on posture failure. Expired-grant sweep reports as an SLI.
- **Alternatives:** JumpServer Enterprise or Teleport would give this off the shelf but are not FOSS.
- **Rejected:** None in FOSS-only.
- **Coverage note:** Custom glue is required. It must be tested (T04) and kept small.
- **Verification note:** Design by composition. No single product.

#### C05 Vital identity and local services

**SB-10 Vital directory and authentication** (requirements: PRO-13, PRO-19, HR-17)

- **Core:** FreeIPA (Linux and OT-light estates) or Samba AD DC (Windows-dependent estates), replicated inside Z4
- **Licence:** FreeIPA GPL-3.0 (K), Samba GPL-3.0 (K). **Verification:** M. **Coverage:** Partial. **Zone:** Z4.
- **OM1:** FreeIPA web UI. Samba tools plus RSAT from an admin host.
- **OM2:** ipa CLI and ansible-freeipa. samba-tool.
- **OM3:** Host and user definitions in Git applied by ansible-freeipa. Replicas rebuilt from code.
- **OM4:** Account disable on L1 and hold-until-review attribute enforced by automation.
- **Alternatives:** Existing in-estate AD where it is already isolated from corporate
- **Rejected:** Corporate AD or Entra as the vital directory.
- **Coverage note:** Samba AD DC has functional-level and Group Policy limits. Windows OT hosts may need testing. Hardware token enrolment is manual.
- **Verification note:** FreeIPA passkey authentication (FIDO2 via SSSD) is verified from FreeIPA 4.11 and SSSD 2.9.

**SB-11 Time service** (requirements: PRO-19)

- **Core:** chrony with a GNSS receiver and a holdover oscillator. linuxptp where PTP is needed
- **Licence:** GPL-2.0 (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z4.
- **OM1:** chrony.conf by hand on two or three servers.
- **OM2:** Config by Ansible. Offset graphs in Grafana.
- **OM3:** Config in Git. Exporter feeds SLI and 120-day holdover check.
- **OM4:** Holdover estimate gates the isolation readiness check (CK-07).
- **Alternatives:** ntpd-rs (K)
- **Rejected:** Public NTP pools inside the vital estate.
- **Coverage note:** Software is free. GNSS receiver and oscillator are hardware.
- **Verification note:** Needs review.

**SB-12 Naming (DNS)** (requirements: PRO-19, PRO-04)

- **Core:** FreeIPA integrated DNS (OM1) or Knot DNS with Unbound resolvers (OM2 and above)
- **Licence:** Knot GPL-3.0, Unbound BSD, BIND MPL-2.0 (all K). **Verification:** K. **Coverage:** Full. **Zone:** Z4.
- **OM1:** FreeIPA UI for zones. One resolver pair.
- **OM2:** Zone files in Git applied by script. DNSSEC signing local.
- **OM3:** dnscontrol or octoDNS (K) applies zones from Git. Record change alerts in SIEM.
- **OM4:** Unapproved record change alerts and opens a ticket (T17).
- **Alternatives:** PowerDNS (GPL-2.0, K), BIND 9
- **Rejected:** Forwarding to corporate or public resolvers from Z4.
- **Verification note:** Needs review.

**SB-13 Secrets, break-glass and certificate authority** (requirements: PRO-13, PRO-19, RES-01, HR-20)

- **Core:** OpenBao (vault) plus step-ca or OpenBao PKI. SOPS with age for Git-stored secrets. Printed Shamir shares for break-glass.
- **Licence:** OpenBao MPL-2.0 (V), step-ca Apache-2.0 (K), SOPS MPL-2.0 (K), age BSD (K). **Verification:** M. **Coverage:** Full in software. **Zone:** Z8 (vault). Z4 (CA replicas).
- **OM1:** OpenBao UI with a manual unseal ceremony. Break-glass in a sealed envelope.
- **OM2:** bao CLI. Policies and mounts applied by scripts.
- **OM3:** Policies, mounts and roles as code. OpenTofu or Ansible applies. Auto-unseal avoided in Z8.
- **OM4:** Two-person approval for reversal and break-glass through control groups. Rotation after each exercise is automated.
- **Alternatives:** KeePassXC for offline break-glass records (GPL-3.0, K). Passbolt for shared human passwords (AGPL-3.0, K).
- **Rejected:** HashiCorp Vault after the licence change to BUSL (K). Any cloud KMS.
- **Coverage note:** An HSM is hardware. Use a hardware token or software HSM and accept the lower assurance.
- **Verification note:** OpenBao is MPL-2.0 under the Linux Foundation and OpenSSF. A v2.6 line (Aug 2026) and v2.7 (reported Nov 2026, control groups and external keys) were seen. Check that control groups ship in the OSS build.

**SB-14 Vendor licence and activation services** (requirements: PRO-16, IDE-02)

- **Core:** Host vendor licence managers inside Z4. Record each in NetBox with expiry. Test under isolation.
- **Licence:** Vendor, not FOSS. **Verification:** K. **Coverage:** Gap. **Zone:** Z4.
- **OM1:** Hosted by vendor tool. Expiry in a register.
- **OM2:** Expiry exporter feeds Grafana.
- **OM3:** Expiry in Git and CI check.
- **OM4:** Readiness margin 120 days gates changes.
- **Coverage note:** FOSS cannot replace a vendor licence server or activation token. This is a named non-FOSS dependency.
- **Verification note:** Not FOSS by nature.

**SB-44 Platform and operating system** (requirements: PRO-01, PRO-19)

- **Core:** Debian stable, AlmaLinux or Rocky Linux on bare metal or KVM with libvirt or Proxmox VE. Podman with systemd for services. Kubernetes only at OM3 and above where skills exist (k3s, RKE2 or Talos).
- **Licence:** Many (K). **Verification:** K. **Coverage:** Full. **Zone:** Z4 to Z8.
- **OM1:** VMs from templates. Services from packages.
- **OM2:** Ansible builds VMs and services.
- **OM3:** Whole platform declared in Git.
- **OM4:** Immutable image rollouts.
- **Alternatives:** Ceph for storage at scale (K)
- **Rejected:** Kubernetes for identity, time and naming at OM1 or OM2.
- **Coverage note:** Do not run vital identity, time and naming on a platform that needs the corporate network or a cloud control plane.
- **Verification note:** N/A.

#### C06 Privileged admin environment

**SB-15 Privileged admin workstation and management plane** (requirements: PRO-05, PRO-12, HR-17)

- **Core:** Hardened Debian, AlmaLinux or Rocky Linux image built with mkosi or osbuild. LUKS. SSSD passkey logon. Client access to Z8 only.
- **Licence:** Image tools LGPL or Apache (K). **Verification:** K. **Coverage:** Partial. **Zone:** Z8.
- **OM1:** Golden image built once and cloned. Documented checklist.
- **OM2:** Image built by script. Ansible applies hardening.
- **OM3:** Image built in CI from Git, signed, and only signed images boot.
- **OM4:** Workstation attestation by Wazuh and configuration check on each logon.
- **Alternatives:** Fedora Silverblue-style image-based OS (K)
- **Rejected:** Windows admin workstations as the only option, a non-FOSS choice if the engineering tool needs it.
- **Coverage note:** Some OT engineering tools run only on Windows. Those hosts need a Windows PAW. Harden it with Ansible. It is not FOSS.
- **Verification note:** N/A.

#### C07 Detection, logging and trigger engine

**SB-17 Network sensing** (requirements: DET-02, HR-04, PRO-04)

- **Core:** Malcolm with Hedgehog sensors. Suricata and Zeek with ICS protocol parsers (ICSNPP, ACID). Arkime for full packet capture.
- **Licence:** Zeek BSD, Suricata GPL-2.0, Arkime Apache-2.0 (K). Malcolm licence to verify. **Verification:** M. **Coverage:** Full. **Zone:** Z3, Z4, Z5 (mirror ports).
- **OM1:** Malcolm UI. Sensors installed from the Hedgehog image.
- **OM2:** Sensor settings and rule updates by script from an internal mirror.
- **OM3:** Suricata and Zeek rules and scripts in Git. Rules tested in CI against pcap fixtures.
- **OM4:** Sensor silence (T16) and rule hit rates become SLIs. Detections feed the trigger engine.
- **Alternatives:** Security Onion is excluded below. OPNsense inline Suricata for the DMZ.
- **Rejected:** Security Onion 2.4 and later (Elastic components under Elastic License v2, not OSI approved, V).
- **Coverage note:** TAPs or span ports are hardware. OT rule content is yours to maintain.
- **Verification note:** Malcolm bundles Zeek, Suricata, Arkime, OpenSearch and a Hedgehog Linux sensor. It parses many ICS protocols and includes ACID. Internet is needed only to build, not to run. Licence not confirmed.

**SB-18 Host telemetry, detection and search** (requirements: DET-01, DET-02, DET-04, HR-03, HR-04, PRO-04)

- **Core:** Wazuh (manager, agents) with OpenSearch. osquery for queries. Sigma rules converted to Wazuh and OpenSearch.
- **Licence:** Wazuh GPL-2.0 or MIT (sources disagree, verify the repository), OpenSearch Apache-2.0 (V). **Verification:** M. **Coverage:** Full. **Zone:** Z4 (manager, indexer). Agents everywhere.
- **OM1:** Wazuh dashboard. Default rules plus a small local set.
- **OM2:** Rules and agent groups as files applied by script.
- **OM3:** Rules, decoders and Sigma sources in Git, tested in CI, deployed by pipeline.
- **OM4:** Rule hit and silence SLIs. Detections drive SB-21.
- **Alternatives:** Elasticsearch AGPL (V as an option), Graylog (licence believed SSPL, not verified)
- **Rejected:** Security Onion (ELv2). Anything under SSPL or ELv2.
- **Coverage note:** Detection and logging are fully covered. Windows behavioural prevention is a separate block (SB-26).
- **Verification note:** Wazuh 4.14.7 reported 30 Jul 2026. Its indexer and dashboard are OpenSearch based. OpenSearch is under the Linux Foundation and Apache-2.0. Elasticsearch and Kibana have an AGPL option again since Sept 2024.

**SB-19 Log transport and write-once evidence store** (requirements: DET-01, HR-12, HR-05)

- **Core:** Vector or Fluent Bit to a collector, then F5 through the export relay to Z2. Store: SeaweedFS S3 with Object Lock (compliance mode), or Ceph RGW with Object Lock, or OpenZFS with snapshots and holds.
- **Licence:** Vector MPL-2.0, Fluent Bit Apache-2.0, Ceph LGPL, OpenZFS CDDL (all K). SeaweedFS Apache-2.0 (K). **Verification:** M. **Coverage:** Partial. **Zone:** Z4 collector, Z3 relay, Z2 store.
- **OM1:** rsyslog to a receive host. Z2 store administered separately. Daily hash manifest.
- **OM2:** Vector pipelines by Ansible. Lock set per bucket by script.
- **OM3:** Pipelines in Git. Hash chain and bucket policy checked in CI and by T20 monthly.
- **OM4:** Continuous hash verification and lag SLI. Alerts on any delete attempt.
- **Alternatives:** Pull-based ZFS replication with holds. LTFS tape for a hard WORM copy.
- **Rejected:** MinIO Community Edition (V). Any store that the vital-estate admin credentials can delete from.
- **Coverage note:** Software WORM is bounded by whoever administers Z2. For a hard guarantee add tape or hardware WORM (non-FOSS media and drives).
- **Verification note:** SeaweedFS Object Lock with governance and compliance modes, legal hold and versioning is documented (implementation dates from mid 2025). Maturity under attack is not proven, so test T20 must pass. MinIO Community is in maintenance mode, no pre-built binaries since Oct 2025 (V).

**SB-20 Metrics, SLI, SLO and alerting** (requirements: DET-01, HR-04)

- **Core:** Prometheus, Alertmanager, Grafana. Sloth, Pyrra or OpenSLO to generate rules from SLI specs. Blackbox, chrony and certificate exporters.
- **Licence:** Prometheus Apache-2.0, Grafana AGPL-3.0 (K). **Verification:** K. **Coverage:** Full. **Zone:** Z4 and Z8.
- **OM1:** Grafana dashboards by hand. A handful of alerts.
- **OM2:** Rules and dashboards as files in a repo, copied by script.
- **OM3:** SLI spec in Git generates recording and alert rules. Dashboards provisioned.
- **OM4:** Burn-rate alerts on the 16 SLIs of the reference architecture. Evidence snapshots signed.
- **Alternatives:** VictoriaMetrics (Apache-2.0, K)
- **Rejected:** Hosted monitoring.
- **Verification note:** Grafana moved to AGPL in 2021.

**SB-21 Level trigger engine** (requirements: HR-02, DET-04, RES-03, PRO-19, GOV-07)

- **Core:** Event-Driven Ansible (ansible-rulebook) reading Wazuh, Alertmanager and webhooks. Actions: disable account, set hold flag, suspend grants, tighten firewall set, open review issue.
- **Licence:** Apache-2.0. **Verification:** V. **Coverage:** Partial. **Zone:** Z4 (engine). Z8 (playbooks).
- **OM1:** Wazuh active response runs a script. A Semaphore job button runs the same playbook. Duty officer clicks.
- **OM2:** ansible-rulebook run as a service with a small rulebook set.
- **OM3:** Rulebooks in Git, tested with replayed events in CI, deployed by pipeline.
- **OM4:** Replay of the block signal every month (T06). Hold flag is checked before any unblock.
- **Alternatives:** StackStorm (maintenance not verified)
- **Rejected:** Trigger engines that need a cloud service.
- **Coverage note:** Rulebooks and the no-unblock rule are custom work. The no-unblock state must live outside the account itself (HR-02).
- **Verification note:** ansible-rulebook 1.1.x on PyPI under Apache-2.0. ansible-core 2.22.0 released 2 Nov 2026.

**SB-22 Hunt and forensic collection** (requirements: GOV-07, RES-05, HR-02)

- **Core:** Velociraptor server inside Z4 with offline collectors. Arkime and Zeek for network retro-hunt.
- **Licence:** Open source (V). Licence text not checked, believed AGPL-3.0. **Verification:** M. **Coverage:** Full. **Zone:** Z4 (server), Z8 (operator).
- **OM1:** Velociraptor UI. Standard artefact packs.
- **OM2:** Hunts and collections written in VQL and run from files.
- **OM3:** Artefacts stored in Git. Collection triggered on L2 by rulebook.
- **OM4:** Pre-reconnection hunt is a scripted checklist that must pass before reversal.
- **Alternatives:** osquery fleet queries (K)
- **Rejected:** GRR (unmaintained, not verified)
- **Verification note:** Velociraptor is open source and now backed by Rapid7. Release 0.77.3 reported Oct 2026. Rapid7 has noted that threat actors have used it for persistence, so restrict the server and its certificates.

#### C08 Hardened vital estate

**SB-23 Configuration baselines and compliance scanning** (requirements: PRO-04, HR-19, PRO-06)

- **Core:** OpenSCAP with SCAP Security Guide profiles. Ansible hardening roles. Lynis. Goss or testinfra for assertions.
- **Licence:** LGPL, GPL, Apache (K). **Verification:** K. **Coverage:** Partial. **Zone:** All hosts.
- **OM1:** Scan by hand with OpenSCAP and read the HTML report.
- **OM2:** Ansible applies the profile. Scheduled scan.
- **OM3:** Baseline in Git. Scan on every change and nightly. Drift fails CK-05.
- **OM4:** Drift without a ticket raises an alert (T17).
- **Alternatives:** Cinc Auditor (K)
- **Rejected:** Chef InSpec (licence changed, K).
- **Coverage note:** Strong for Linux. For Windows, CIS and STIG baselines are documents. Apply them with Ansible Windows modules and verify with Wazuh checks.
- **Verification note:** N/A.

**SB-24 Application allow-listing and execution control** (requirements: PRO-07, HR-03)

- **Core:** Linux: fapolicyd, SELinux or AppArmor, kernel IMA where supported.
- **Licence:** GPL (K). **Verification:** K. **Coverage:** Gap. **Zone:** Z4, Z5.
- **OM1:** fapolicyd in learning mode first. Policy by hand.
- **OM2:** Policy files via Ansible.
- **OM3:** Policy in Git. Test with known-bad binaries in CI.
- **OM4:** Denials stream to SIEM. Native database backup utility rule (T14).
- **Coverage note:** Windows allow-listing (WDAC, AppLocker) is a platform feature, not FOSS. Windows hosts in OT remain a named non-FOSS dependency.
- **Verification note:** Needs Review.

**SB-25 Vulnerability scanning and patch orchestration** (requirements: PRO-06, HR-19)

- **Core:** Greenbone Community for authenticated and passive-friendly scans. Trivy, grype and OSV-Scanner for images and packages. Local OS mirror (SB-31). Ansible for patching.
- **Licence:** Greenbone GPL or AGPL (K), Trivy Apache-2.0 (K). **Verification:** K. **Coverage:** Partial. **Zone:** Z4 (scanner), Z1 (corporate scans).
- **OM1:** Greenbone UI scans on a schedule. Patch window by calendar.
- **OM2:** Scheduled scans exported to CSV. Ansible patches.
- **OM3:** Scan results to NetBox and tickets. Patch timeframes enforced by CI check and exception register.
- **OM4:** Exposure-based patch priority. CVE watch on the SBOM (FT-06).
- **Alternatives:** OpenVAS scanner only (same project family)
- **Rejected:** Scanners that need a cloud license check.
- **Coverage note:** Scanning OT can disrupt it, so use passive and authenticated methods and test windows. Feed sync across the boundary is a managed transfer.
- **Verification note:** Needs Review. Feed updates need an offline procedure for Greenbone.

**SB-26 Server protection parity** (requirements: HR-13, PRO-07)

- **Core:** Wazuh with auditd, ClamAV, YARA, Sigma. Falco for containers. File integrity monitoring with AIDE.
- **Licence:** Apache-2.0 (Falco), GPL (ClamAV, AIDE) (K). **Verification:** K. **Coverage:** Gap. **Zone:** All servers.
- **OM1:** Agents installed from a package. Defaults.
- **OM2:** Agent config by Ansible.
- **OM3:** Rules and exclusions in Git.
- **OM4:** Parity report: servers with an agent divided by all servers.
- **Coverage note:** No FOSS product matches commercial behavioural EDR and prevention on Windows servers. The reference architecture's server parity requirement is met for Linux. For Windows it needs a non-FOSS tool or an accepted exception.
- **Verification note:** Needs Review.

Also contributes: SB-44 (Platform and operating system).

#### C09 Isolation control

**SB-27 Isolation control plane** (requirements: PRO-19, CIF-A1, CIF-P3, GOV-07, HR-02)

- **Core:** OPNsense pre-bound rule sets for L1 to L3, Ansible playbooks run from Z8, a one-way state beacon, scripted verification probes, OpenBao control groups or a protected branch for two-person reversal.
- **Licence:** As SB-04, SB-21, SB-13, SB-40. **Verification:** K. **Coverage:** Full in software. **Zone:** Z8 and Z4.
- **OM1:** Runbook with three Semaphore jobs (L1, L2, L3) and printed steps for physical points.
- **OM2:** Three playbooks. Probe script verifies no route. Beacon via a timer.
- **OM3:** Level definitions are Git files. Reversal is a PR needing two approvers and a hunt record.
- **OM4:** Beacon compared with probe results. Drift alerts (T21).
- **Rejected:** Isolation points that can be changed from outside the vital estate.
- **Coverage note:** Physical isolation points (cables, switch ports) and any data diode are not software.
- **Verification note:** Design by composition.

Also contributes: SB-21 (Level trigger engine), SB-22 (Hunt and forensic collection), SB-33 (Dependency and isolation soak harness).

#### C10 Offline store, spares and rebuild

**SB-28 Backup engine** (requirements: PRO-10, HR-05, REC-02, CIF-A2)

- **Core:** restic with rest-server in append-only mode. Kopia or BorgBackup as alternatives. Bareos where tape is used.
- **Licence:** BSD, Apache, AGPL (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z4 and offline.
- **OM1:** restic run by hand or Semaphore job. Hash manifest.
- **OM2:** Scheduled by Ansible. Backup classes B1 to B7 as separate repos.
- **OM3:** Policy in Git. Restore test job in CI. CK-06 checks manifests.
- **OM4:** Automated restore and hash compare (T08 rehearsal).
- **Alternatives:** Proxmox Backup Server (AGPL-3.0, K) if the platform is Proxmox
- **Rejected:** Backups that the production admin can delete.
- **Coverage note:** Offline copies are media and procedure. Append-only is software-enforced.
- **Verification note:** Needs Review.

**SB-29 Immutable and offline media** (requirements: HR-05, PRO-10, CIF-A2)

- **Core:** Isolated backup host with OpenZFS snapshots and holds, pull-only. LTO tape with LTFS. Rotated removable disks. 4/3/2/1 mapping.
- **Licence:** OpenZFS CDDL (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Offline, plus an isolated host.
- **OM1:** Rotate disks by calendar. Keep a log.
- **OM2:** Scripted snapshot, hold and replicate.
- **OM3:** Retention policy in Git. CK-06 verifies.
- **OM4:** Alert when a set has no hold.
- **Alternatives:** Ceph RGW Object Lock (K)
- **Rejected:** Network-mounted backup shares.
- **Coverage note:** Tape drives, media and safes are hardware.
- **Verification note:** Needs Review.

**SB-30 Rebuild, imaging and spares** (requirements: REC-02, CIF-A2, PRO-10, HR-07, RES-01)

- **Core:** Image build with mkosi, osbuild or diskimage-builder. Bare metal with MAAS, Tinkerbell or Foreman. Imaging with ReaR or Clonezilla. Virtual platform with Proxmox VE or KVM and libvirt.
- **Licence:** AGPL, GPL, Apache (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z8 and offline.
- **OM1:** Rebuild runbook. Golden images on offline media.
- **OM2:** Rebuild playbooks and images versioned. Timed manually.
- **OM3:** Rebuild is a pipeline run into a spare cell. Result measured against SLO.
- **OM4:** Monthly automated rebuild of one system with hashes (T08).
- **Alternatives:** NixOS or Talos for fully declarative hosts (K, team skills needed)
- **Rejected:** Packer and Terraform after the BUSL change (K).
- **Coverage note:** Spare hardware, firmware and vendor images are not FOSS. OT controllers rebuild from vendor tools.
- **Verification note:** Needs Review.

#### C11 Staging and supplier dependency management

**SB-31 Staging, offline mirror and artefact intake** (requirements: PRO-16, GOV-11, PRO-01, PRO-07)

- **Core:** Zarf or Hauler for air-gap bundles. Harbor or Zot as OCI registry. aptly, Pulp or Foreman for packages. Media station with ClamAV, YARA and hashes.
- **Licence:** Zarf Apache-2.0 (K), Harbor and Zot Apache-2.0 (K). **Verification:** M. **Coverage:** Partial. **Zone:** Z3 staging.
- **OM1:** Mirror synced by a person on a staging host. Media scanned at a station.
- **OM2:** Sync scripts. Zarf packages built by hand.
- **OM3:** Bundles built and signed in CI. Verified on entry by F4.
- **OM4:** Allow-listed pull on F7 only. Mirror completeness check (FT-01).
- **Alternatives:** Nix cache (K)
- **Rejected:** Public registries pulled directly by vital-estate hosts.
- **Coverage note:** Vendor OT firmware can be checked only against vendor-published hashes or signatures.
- **Verification note:** Zarf is an OpenSSF project (donated June 2024), 1.0 reported stable, with SBOMs and air-gap delivery. Others Needs Review.

**SB-32 Supply-chain integrity, SBOM and licence scan** (requirements: PRO-16, PRO-07, GOV-11)

- **Core:** cosign with locally managed keys, syft, grype, Dependency-Track, ScanCode toolkit or ORT, minisign or gpg.
- **Licence:** Apache-2.0 (K). **Verification:** K. **Coverage:** Full. **Zone:** Z7 and Z3.
- **OM1:** Hash list checked by a person.
- **OM2:** Scripts sign and verify.
- **OM3:** CI signs. Hosts verify before install. SBOM per release.
- **OM4:** Licence and CVE watch on SBOM (FT-04, FT-06).
- **Alternatives:** in-toto, SLSA provenance (K)
- **Rejected:** Unsigned artefacts.
- **Verification note:** Needs Review. Public Sigstore services need the internet. Use key-based signing or a private stack.

**SB-33 Dependency and isolation soak harness** (requirements: PRO-16, IDE-02, CIF-A1, GOV-07)

- **Core:** nftables egress block on a replica, Ansible, Prometheus exporters for certificate expiry, time offset, licence expiry, mirror capacity and disk.
- **Licence:** GPL, Apache (K). **Verification:** K. **Coverage:** Full. **Zone:** Z7 and Z4.
- **OM1:** Block egress on a test host and watch for errors by hand.
- **OM2:** Script runs the block and collects errors.
- **OM3:** Soak job in CI on a replica. Margin checks continuous.
- **OM4:** Margin below 120 days blocks changes.
- **Verification note:** Needs Review.

#### C12 Site resilience

**SB-34 Out-of-band communications and printed packs** (requirements: RES-05, RES-02, RES-01, HR-14, IDE-06)

- **Core:** Asterisk or FreePBX for on-site telephony. Matrix (Synapse) on-site for messaging. Documents built as PDF with typst or pandoc. Printed per site.
- **Licence:** GPL, AGPL, Apache (K). **Verification:** K. **Coverage:** Full in software. **Zone:** Z4 and site.
- **OM1:** Pack built by hand. Phone tree on paper.
- **OM2:** Pack built by script on each change.
- **OM3:** Packs generated in CI from the registers. Hash recorded.
- **OM4:** Pack currency checked (a pack older than its register fails).
- **Alternatives:** Mumble (K)
- **Rejected:** Corporate chat or telephony.
- **Coverage note:** Radios, satellite phones, alarm paths and handsets are hardware.
- **Verification note:** Needs Review.

**SB-35 Incident reporting and case management** (requirements: RES-02, HR-09, HR-14)

- **Core:** Request Tracker or GLPI as an independent instance in Z4. DFIR-IRIS for case work.
- **Licence:** GPL, LGPL (K). **Verification:** K. **Coverage:** Full. **Zone:** Z4.
- **OM1:** Web forms and an email-free queue.
- **OM2:** Scripts create cases from alerts.
- **OM3:** Cases linked to alerts and exercises.
- **OM4:** Time-to-report SLI.
- **Alternatives:** Forgejo issues for small teams
- **Rejected:** TheHive 5 (commercial licence, K). Corporate ticketing.
- **Verification note:** Needs Review.

**SB-45 Physical, port and removable-media control** (requirements: PRO-15, PRO-01)

- **Core:** USBGuard and udev policy on hosts. Media station (SB-31). Door, badge and CCTV systems are site hardware. Port state reported by Wazuh and switch configs.
- **Licence:** GPL-2.0 (K). **Verification:** K. **Coverage:** Gap. **Zone:** Site.
- **OM1:** Checklist walk-down and port blanking by hand.
- **OM2:** USBGuard policy by Ansible.
- **OM3:** Policy in Git. Port state checked against register.
- **OM4:** Unexpected device attach alerts.
- **Coverage note:** Physical access control, locks and safe operator environments are not software. Only host port policy and monitoring are FOSS.
- **Verification note:** Needs Review.

Also contributes: SB-36 (Documentation and playbook store).

#### C13 Corporate-side hardening and compensating controls

**SB-16 Corporate-side MFA and tiered admin** (requirements: HR-16, HR-17)

- **Core:** Keycloak or privacyIDEA in front of corporate Linux, SSH and web admin. OpenBao SSH CA for short-lived admin certificates. Wazuh reports logon paths.
- **Licence:** As SB-08, SB-13, SB-18. **Verification:** K. **Coverage:** Partial. **Zone:** Z1.
- **OM1:** Per-service MFA configured in UI. Enumeration by hand.
- **OM2:** Ansible enforces PAM and sshd settings. Weekly path enumeration script (T25).
- **OM3:** Policy in Git. CK-11 fails the build on any path without phishing-resistant MFA.
- **OM4:** Just-in-time admin certificates by default.
- **Coverage note:** If corporate IT is Windows and Entra or Active Directory, tier-zero admin controls, Conditional Access and Windows logon MFA are Microsoft platform features. FOSS covers Linux, network and web admin only.
- **Verification note:** Needs Review.

**SB-37 Egress control and server default-deny** (requirements: HR-11, HR-18)

- **Core:** Squid explicit proxy with allow-list, Unbound response policy zones, host and firewall nftables, ntopng or Zeek on egress.
- **Licence:** GPL (K). **Verification:** K. **Coverage:** Full. **Zone:** Z1.
- **OM1:** Proxy allow-list edited in UI-ish tool or text file. Firewall rules by hand.
- **OM2:** Allow-list in a file, applied by Ansible.
- **OM3:** Allow-list in Git. CK-12 compares to server inventory.
- **OM4:** Volume alerts T07, T26.
- **Alternatives:** OPNsense proxy plugin
- **Rejected:** Open egress with a blocklist only.
- **Verification note:** Needs Review.

**SB-38 Data discovery, minimisation and detection of misuse** (requirements: HR-06, HR-15, HR-11)

- **Core:** Microsoft Presidio and ripgrep or YARA scanners for discovery. Canarytokens or OpenCanary honeytokens. Share inventory scripts.
- **Licence:** MIT, BSD (K). **Verification:** K. **Coverage:** Partial. **Zone:** Z1.
- **OM1:** Quarterly scan and a spreadsheet.
- **OM2:** Scheduled discovery. Reports to the register.
- **OM3:** Findings become tickets.
- **OM4:** Honeytoken access alerts L2 style.
- **Coverage note:** Discovery, volume alerts and honeytokens are covered. There is no mature FOSS inline DLP (content inspection at egress) product.
- **Verification note:** Needs Review.

**SB-39 Encryption and key separation** (requirements: HR-20)

- **Core:** LUKS and gocryptfs or age. Application-level encryption for sensitive datasets. Keys held in OpenBao in a separate trust domain.
- **Licence:** GPL (K). **Verification:** K. **Coverage:** Partial. **Zone:** Z1 and Z4.
- **OM1:** LUKS on hosts. Keys in vault by hand.
- **OM2:** Keys rotated by script.
- **OM3:** Key policies in Git.
- **OM4:** Access attempts with file-server admin credentials are tested (T28).
- **Coverage note:** Database-level transparent encryption is not available in the community build. Use disk or application-level encryption.
- **Verification note:** Needs Review. Community PostgreSQL has no built-in transparent data encryption.

Also contributes: SB-25 (Vulnerability scanning and patch orchestration).

#### C14 Evidence and automation pipeline

**SB-40 Source control and pipeline** (requirements: GOV-07, PRO-04, PRO-16)

- **Core:** Forgejo with Actions runner, or Woodpecker CI. Replica in Z8 receives signed bundles for in-estate apply.
- **Licence:** Forgejo GPL-3.0 or later (V). Woodpecker Apache-2.0 (K). **Verification:** M. **Coverage:** Full. **Zone:** Z7 (master). Z8 (replica).
- **OM1:** Forgejo UI with protected main branch. Pipelines optional.
- **OM2:** Pipelines run linters and tests.
- **OM3:** Pull requests required, signed commits, required approvals, pipelines gate merge.
- **OM4:** Policy-as-code gates, signed evidence commits.
- **Alternatives:** Gitea (MIT, K)
- **Rejected:** GitHub or GitLab SaaS in the vital path.
- **Verification note:** Forgejo v17.0.0 reported 15 Oct 2026, supported to 28 Jan 2027, so choose the current supported release. v16 point releases also seen. The earlier MIT licence applied only before v9.0.

**SB-41 Automation runner and infrastructure as code** (requirements: GOV-07, PRO-04)

- **Core:** Ansible with ansible-navigator and execution environments. Semaphore UI for UI-driven teams. OpenTofu for infrastructure where used.
- **Licence:** Ansible GPL-3.0 (V). Semaphore MIT (V). OpenTofu MPL-2.0 (K). **Verification:** V. **Coverage:** Full. **Zone:** Z8 (runner).
- **OM1:** Semaphore UI with job templates and approvals.
- **OM2:** ansible-playbook from Git on an admin host.
- **OM3:** Pipeline runs ansible-navigator in a signed execution environment.
- **OM4:** Event-triggered runs through SB-21 with policy checks.
- **Alternatives:** Rundeck Community (Apache-2.0, K)
- **Rejected:** AWX (paused upstream, V). Ascender (an AWX-derived product, the Pro tier is commercial, V). Terraform (BUSL, K).
- **Verification note:** ansible-core 2.22.0 and community package 15.0.0 reported Nov 2026. Semaphore MIT, v2.18.20 reported Jul 2026. AWX upstream releases paused since July 2024 (last 24.6.1).

**SB-42 Policy-as-code and CI checks** (requirements: GOV-07, PRO-04, PRO-18)

- **Core:** OPA with Conftest, yamllint, ansible-lint, jsonschema, custom Python for CK-01 to CK-14.
- **Licence:** Apache-2.0, MIT (K). **Verification:** K. **Coverage:** Full. **Zone:** Z7 and Z8.
- **OM1:** Checks run manually before changes.
- **OM2:** Checks run by a script on each change.
- **OM3:** Checks gate merge.
- **OM4:** Checks gate runtime too.
- **Alternatives:** Kyverno where Kubernetes is used
- **Verification note:** Needs Review.

**SB-43 Evidence store and reporting** (requirements: GOV-01, GOV-07)

- **Core:** Signed evidence commits in Git, OpenSearch for test output, Grafana for SLI, typst or pandoc for evidence packs.
- **Licence:** As SB-40, SB-18, SB-20. **Verification:** K. **Coverage:** Full. **Zone:** Z7 and Z2.
- **OM1:** Evidence uploaded by a person after each test.
- **OM2:** Test scripts write evidence files.
- **OM3:** Pipeline writes and signs evidence. CK-08 enforces freshness.
- **OM4:** Evidence pack built and signed on schedule.
- **Verification note:** Design by composition.

Also contributes: SB-20 (Metrics, SLI, SLO and alerting), SB-32 (Supply-chain integrity, SBOM and licence scan).

### 5.3 Where each block runs

| Building block | Zone placement (recommended) |
|---|---|
| SB-01 Governance, risk and exercise tracker | Z1 or Z7 (not in the vital estate) |
| SB-02 Source-of-truth registers | Z4 (vital copy). Master in Z8 or Z7 |
| SB-03 Asset discovery and passive inventory | Z3 to Z6 sensors. Collector in Z4 |
| SB-04 Zone firewall and flow enforcement | All zone edges |
| SB-05 Network configuration backup, validation and drift | Z8 |
| SB-06 Switching, physical separation and one-way transfer | Z3 to Z9 |
| SB-07 Remote access gateway | Z3 |
| SB-08 Gateway identity: phishing-resistant MFA and FIDO2 registry | Z3 |
| SB-09 Time-bound grants and approvals | Z3 and Z8 |
| SB-10 Vital directory and authentication | Z4 |
| SB-11 Time service | Z4 |
| SB-12 Naming (DNS) | Z4 |
| SB-13 Secrets, break-glass and certificate authority | Z8 (vault). Z4 (CA replicas) |
| SB-14 Vendor licence and activation services | Z4 |
| SB-15 Privileged admin workstation and management plane | Z8 |
| SB-16 Corporate-side MFA and tiered admin | Z1 |
| SB-17 Network sensing | Z3, Z4, Z5 (mirror ports) |
| SB-18 Host telemetry, detection and search | Z4 (manager, indexer). Agents everywhere |
| SB-19 Log transport and write-once evidence store | Z4 collector, Z3 relay, Z2 store |
| SB-20 Metrics, SLI, SLO and alerting | Z4 and Z8 |
| SB-21 Level trigger engine | Z4 (engine). Z8 (playbooks) |
| SB-22 Hunt and forensic collection | Z4 (server), Z8 (operator) |
| SB-23 Configuration baselines and compliance scanning | All hosts |
| SB-24 Application allow-listing and execution control | Z4, Z5 |
| SB-25 Vulnerability scanning and patch orchestration | Z4 (scanner), Z1 (corporate scans) |
| SB-26 Server protection parity | All servers |
| SB-27 Isolation control plane | Z8 and Z4 |
| SB-28 Backup engine | Z4 and offline |
| SB-29 Immutable and offline media | Offline, plus an isolated host |
| SB-30 Rebuild, imaging and spares | Z8 and offline |
| SB-31 Staging, offline mirror and artefact intake | Z3 staging |
| SB-32 Supply-chain integrity, SBOM and licence scan | Z7 and Z3 |
| SB-33 Dependency and isolation soak harness | Z7 and Z4 |
| SB-34 Out-of-band communications and printed packs | Z4 and site |
| SB-35 Incident reporting and case management | Z4 |
| SB-36 Documentation and playbook store | Z4 and printed |
| SB-37 Egress control and server default-deny | Z1 |
| SB-38 Data discovery, minimisation and detection of misuse | Z1 |
| SB-39 Encryption and key separation | Z1 and Z4 |
| SB-40 Source control and pipeline | Z7 (master). Z8 (replica) |
| SB-41 Automation runner and infrastructure as code | Z8 (runner) |
| SB-42 Policy-as-code and CI checks | Z7 and Z8 |
| SB-43 Evidence store and reporting | Z7 and Z2 |
| SB-44 Platform and operating system | Z4 to Z8 |
| SB-45 Physical, port and removable-media control | Site |

Each placement is a named flow in `policy/flows.yaml`. The master repository and the CI runner for the vital estate are **not** trusted by it ([4.5](#45-gitops-in-an-air-gapped-estate)).

### 5.4 Gaps the FOSS-only design cannot close

These are the honest limits of Variant A. **Gap** means a non-FOSS element is required. **Partial** means FOSS does part of the job or needs custom glue. **Full in software** means the software side is covered and hardware, media or procedure sits outside FOSS. Gap and partial items are the natural vendor slots for a hybrid variant. This table assumes the vital estate includes Windows hosts, as most OT estates do.

| ID | Rating | What is missing | Likely non-FOSS element |
|---|---|---|---|
| SB-14 Vendor licence and activation services | Gap | FOSS cannot replace a vendor licence server or activation token. This is a named non-FOSS dependency. | Vendor licence servers and activation tokens |
| SB-24 Application allow-listing and execution control | Gap | Windows allow-listing (WDAC, AppLocker) is a platform feature, not FOSS. Windows hosts in OT remain a named non-FOSS dependency. | Windows application control (WDAC, AppLocker, or a vendor product) |
| SB-26 Server protection parity | Gap | No FOSS product matches commercial behavioural EDR and prevention on Windows servers. The reference architecture's server parity requirement is met for Linux. For Windows it needs a non-FOSS tool or an accepted exception. | Behavioural EDR or server protection for Windows servers |
| SB-45 Physical, port and removable-media control | Gap | Physical access control, locks and safe operator environments are not software. Only host port policy and monitoring are FOSS. | Locks, door systems, safes, controlled media stations |
| SB-03 Asset discovery and passive inventory | Partial | Passive discovery sees only what talks. Silent devices need a walk-down (test T01). | Walk-down for silent devices |
| SB-05 Network configuration backup, validation and drift | Partial | Validation is strong for supported network OSes and weaker for firewall appliances. Use rendered-policy tests for OPNsense. | Appliance-specific validators |
| SB-07 Remote access gateway | Partial | Covers brokered RDP, SSH, VNC, recording and kill via API. No native time-bound grant, no supplier device posture check, no FIDO2 without OIDC. These are composed (SB-08, SB-09). | Glue for grants and posture checks |
| SB-09 Time-bound grants and approvals | Partial | Custom glue is required. It must be tested (T04) and kept small. | Custom grant service |
| SB-10 Vital directory and authentication | Partial | Samba AD DC has functional-level and Group Policy limits. Windows OT hosts may need testing. Hardware token enrolment is manual. | Windows Group Policy depth |
| SB-15 Privileged admin workstation and management plane | Partial | Some OT engineering tools run only on Windows. Those hosts need a Windows PAW. Harden it with Ansible. It is not FOSS. | Windows engineering workstations |
| SB-16 Corporate-side MFA and tiered admin | Partial | If corporate IT is Windows and Entra or Active Directory, tier-zero admin controls, Conditional Access and Windows logon MFA are Microsoft platform features. FOSS covers Linux, network and web admin only. | Microsoft tier-zero and Conditional Access features |
| SB-19 Log transport and write-once evidence store | Partial | Software WORM is bounded by whoever administers Z2. For a hard guarantee add tape or hardware WORM (non-FOSS media and drives). | Hardware WORM or tape for a hard guarantee |
| SB-21 Level trigger engine | Partial | Rulebooks and the no-unblock rule are custom work. The no-unblock state must live outside the account itself (HR-02). | Custom rulebooks |
| SB-23 Configuration baselines and compliance scanning | Partial | Strong for Linux. For Windows, CIS and STIG baselines are documents. Apply them with Ansible Windows modules and verify with Wazuh checks. | Windows baselines |
| SB-25 Vulnerability scanning and patch orchestration | Partial | Scanning OT can disrupt it, so use passive and authenticated methods and test windows. Feed sync across the boundary is a managed transfer. | Offline feed sync procedure |
| SB-31 Staging, offline mirror and artefact intake | Partial | Vendor OT firmware can be checked only against vendor-published hashes or signatures. | Vendor-published hashes only for OT firmware |
| SB-38 Data discovery, minimisation and detection of misuse | Partial | Discovery, volume alerts and honeytokens are covered. There is no mature FOSS inline DLP (content inspection at egress) product. | Inline data loss prevention product |
| SB-39 Encryption and key separation | Partial | Database-level transparent encryption is not available in the community build. Use disk or application-level encryption. | Database transparent encryption |
| SB-01 Governance, risk and exercise tracker | Full in software | The tool holds decisions and dates. Accountability, resourcing and training content are human work. | People: accountable executive, resourcing, training content |
| SB-06 Switching, physical separation and one-way transfer | Full in software | No mature FOSS data diode or hardware one-way product. F5 and F8 are enforced by firewall and a transmit-only link. A hardware diode is a non-FOSS purchase. Switch silicon and firmware are usually vendor-supplied. | Hardware data diode or transmit-only link; vendor switch firmware |
| SB-11 Time service | Full in software | Software is free. GNSS receiver and oscillator are hardware. | GNSS receiver and holdover oscillator |
| SB-13 Secrets, break-glass and certificate authority | Full in software | An HSM is hardware. Use a hardware token or software HSM and accept the lower assurance. | HSM or hardware token |
| SB-27 Isolation control plane | Full in software | Physical isolation points (cables, switch ports) and any data diode are not software. | Physical isolation points, cabling labels |
| SB-28 Backup engine | Full in software | Offline copies are media and procedure. Append-only is software-enforced. | Offline media and rotation procedure |
| SB-29 Immutable and offline media | Full in software | Tape drives, media and safes are hardware. | Tape drives, media, safes |
| SB-30 Rebuild, imaging and spares | Full in software | Spare hardware, firmware and vendor images are not FOSS. OT controllers rebuild from vendor tools. | Spare hardware, vendor firmware and images |
| SB-34 Out-of-band communications and printed packs | Full in software | Radios, satellite phones, alarm paths and handsets are hardware. | Radios, satellite phones, handsets, alarm paths |
| SB-36 Documentation and playbook store | Full in software | Training content and exercises are human work. | Training content and exercises |

**Other non-FOSS dependencies.** Hardware not tied to a single block: GNSS time receivers, FIDO2 security keys, HSM, tape drives and media, spare hardware, TAPs and mirror ports, radios and satellite phones. Vendor OT firmware and engineering tools are also outside FOSS.

## 6. Reference builds by operating maturity

### 6.1 What runs where

The same products appear at every level. The table shows how each zone is built and run.

| Zone | OM1 Console-led | OM2 Scripted | OM3 GitOps | OM4 Continuous assurance |
|---|---|---|---|---|
| Z3 DMZ | OPNsense HA pair by UI. Two Guacamole and Keycloak nodes from VM templates. One staging host. One Malcolm sensor. Export relay with Vector or rsyslog | Same, built by Ansible. Rules rendered from `flows.yaml` by script | Same, all declared in Git. Pipeline applies. CK-02 diff on every run | Grants expire by rulebook. Sensor silence and rule drift trigger tickets |
| Z4 Vital services | Two FreeIPA or Samba replicas, two chrony hosts with GNSS, DNS in FreeIPA, OpenBao, one Wazuh and OpenSearch all-in-one, NetBox, case tracker, mirror and registry | Same, built and patched by playbooks. DNS zones in Git | Same, plus a clustered indexer where log volume needs it. Registers are Git files | Readiness margins gate changes. Replay of the block signal monthly |
| Z8 Management | Hardened admin workstations. Semaphore UI. Isolation playbooks as jobs. Break-glass sealed | Admin host with ansible-navigator. Playbooks in a local Git | Forgejo replica and runner. Two-person reversal by pull request | Automated isolation drills in a replica cell |
| Z2 Evidence | Object-lock store (SeaweedFS or Ceph) or ZFS pull target, separate admin | Same, hash manifests by script | Same, lock settings in Git, T20 monthly | Continuous hash verification, deletion attempts alert |
| Z7 Test and dev | Replica cell for dependency and rebuild tests. Forgejo for repositories | Forgejo with a runner for lint and tests | Forgejo with CI, signing, SBOM, policy gates | Soak and upgrade rehearsal in CI |
| Offline | restic repos on rotated disks. Tape. Printed packs built by hand | Backups by schedule. Packs built by script | Backups and packs from Git and the pipeline. Restore tested in CI | Monthly automated rebuild of one vital system |

**Indicative size (author estimate, K).** One vital estate on one site is of the order of 25 to 35 hosts or virtual machines for the services above, excluding the vital systems themselves. Log storage, indexer size and mirror size must come from measured ingest and package counts, not from this document. Size the mirror and logs for 120 days of isolation ([3](#3-design-basis-carried-over-from-pattern-one)).

### 6.2 Moving up one level

Do not skip stages. Run the rebuild test (T08) after each step.

| Step | From | To | Action |
|---|---|---|---|
| 1 | OM1 | OM2 | Export every console configuration to files. Put them in a local Git repository. Write a restore script for each. Run restores in a replica |
| 2 | OM2 | OM2+ | Stand up Forgejo and a runner. Run Ansible in check mode only, to detect drift |
| 3 | OM2+ | OM3 | Render firewall, gateway and realm definitions from files. Protect the main branch. Make the pipeline the only apply path. Remove day-to-day console write rights, keep break-glass |
| 4 | OM3 | OM3 | Add CI gates: policy lint (CK-01), register schema (CK-03), signing and SBOM (FT-03, FT-04) |
| 5 | OM3 | OM4 | Add rulebooks for the L1 trigger and grant expiry. Add continuous readiness and evidence freshness. Keep the automation boundaries ([9.5](#95-automation-boundaries)) |

### 6.3 Choosing between alternatives

| Choice | Pick | When to pick the other |
|---|---|---|
| Gateway | Apache Guacamole | JumpServer CE if you need a ready asset catalogue and command filtering and accept that JIT approval is not in the community edition. OpenSSH plus step-ca if the estate is SSH only |
| Directory | FreeIPA | Samba AD DC when vital Windows hosts must join a domain with Group Policy. Test the specific OT software |
| Evidence store | SeaweedFS object lock | Ceph RGW if you already run Ceph and have the skills. ZFS holds with pull replication if the team is small |
| SIEM | Wazuh with OpenSearch | Malcolm alone for network-only monitoring at small sites. Both for larger estates |
| Forge | Forgejo | Woodpecker CI if you want a lighter CI. Gitea if you accept company governance |
| Runner | Ansible plus Semaphore | Rundeck Community if the team already uses it. Not AWX |
| Secrets | OpenBao | KeePassXC for an offline break-glass record alongside it |
| Backup | restic with rest-server | Bareos where tape is the main medium. Proxmox Backup Server on a Proxmox platform |

## 7. Traceability: requirement to building block to project

Every requirement maps to at least one building block and one test. **Coverage** is the lowest rating among its blocks. **Limited by** names that block.

| Requirement | Name | Building blocks | Coverage | Limited by | Tests |
|---|---|---|---|---|---|
| GOV-01 | Executive cyber security accountability | SB-01, SB-43 | Full in software | SB-01 | T15, T29 |
| GOV-04 | Cyber security resourcing | SB-01 | Full in software | SB-01 | T29 |
| GOV-07 | Continuous improvement, isolation exercises | SB-01, SB-21, SB-22, SB-27, SB-33, SB-40, SB-41, SB-42, SB-43 | Full in software | SB-01 | T06, T12 |
| GOV-08 | Executive AI accountability | SB-01 | Full in software | SB-01 | T29 |
| GOV-10 | System exposure minimisation | SB-01, SB-02 | Full in software | SB-01 | T29 |
| GOV-11 | Supplier cyber security assurance | SB-01, SB-31, SB-32 | Full in software | SB-01 | T13, T29 |
| GOV-14 | Legacy system management | SB-02 | Full | - | T09, T18 |
| PRO-14 | Awareness training | SB-01, SB-36 | Full in software | SB-01 | T29 |
| IDE-01 | Asset identification | SB-02, SB-03 | Partial | SB-03 | T01 |
| IDE-02 | Business criticality identification | SB-02, SB-14, SB-33 | Full | - | T01, T13 |
| IDE-04 | Security risk identification | SB-02, SB-04, SB-05 | Full | - | T02 |
| IDE-05 | Asset interdependencies, safety | SB-02, SB-03 | Full | - | T31 |
| IDE-06 | Resilience requirements, alarm paths | SB-02, SB-34 | Full in software | SB-34 | T19 |
| RES-01 | Incident planning | SB-13, SB-30, SB-34, SB-36 | Full in software | SB-30 | T08, T24 |
| RES-02 | Incident reporting | SB-34, SB-35 | Full in software | SB-34 | T24 |
| RES-03 | Incident response, disconnect remote access | SB-07, SB-21 | Partial | SB-07 | T05 |
| RES-05 | Incident coordination | SB-22, SB-34 | Full in software | SB-34 | T12, T24 |
| REC-02 | System recovery assurance | SB-28, SB-30 | Full in software | SB-28 | T08 |
| DET-01 | Centralised event logging | SB-18, SB-19, SB-20 | Full | - | T10, T20 |
| DET-02 | Event detection | SB-17, SB-18 | Full | - | T07, T16 |
| DET-04 | Baselined high-risk access | SB-07, SB-18, SB-21 | Full | - | T04, T06 |
| PRO-13 | Identity, credential and access management | SB-07, SB-08, SB-10, SB-13 | Partial | SB-10 | T02, T04, T10, T11, T25 |
| PRO-12 | Least privilege access | SB-07, SB-08, SB-09, SB-15 | Partial | SB-07 | T02, T04 |
| PRO-05 | Secure administration | SB-15 | Partial | SB-15 | T14 |
| PRO-20 | Remote access | SB-07, SB-09 | Partial | SB-07 | T03, T04 |
| PRO-18 | Network segmentation and segregation | SB-04, SB-05, SB-06, SB-42 | Full in software | SB-06 | T03, T07, T31 |
| PRO-19 | OT isolation | SB-04, SB-06, SB-10, SB-11, SB-12, SB-13, SB-21, SB-27, SB-44 | Full in software | SB-06 | T03, T10, T11, T12, T21 |
| PRO-15 | Physical access control | SB-45 | Gap | SB-45 | T30 |
| PRO-01 | Secure system lifecycle | SB-04, SB-06, SB-31, SB-44, SB-45 | Full in software | SB-06 | T30 |
| PRO-04 | Secure configuration management | SB-05, SB-12, SB-17, SB-18, SB-23, SB-40, SB-41, SB-42 | Partial | SB-05 | T17 |
| PRO-06 | Vulnerability management | SB-23, SB-25 | Partial | SB-25 | T09, T18, T27 |
| PRO-07 | Trustworthy software | SB-24, SB-26, SB-31, SB-32 | Gap | SB-24 | T14 |
| PRO-10 | Regular and proven backups | SB-28, SB-29, SB-30 | Full in software | SB-28 | T08, T20 |
| PRO-16 | Cyber supply chain security | SB-14, SB-31, SB-32, SB-33, SB-40 | Partial | SB-31 | T13 |
| CIF-P1 | Inventory OT assets and enabling systems | SB-02, SB-03 | Partial | SB-03 | T01 |
| CIF-P2 | Identify vital OT and enabling systems | SB-02 | Full | - | T01 |
| CIF-P3 | Identify isolation points | SB-02, SB-27 | Full in software | SB-27 | T02, T21 |
| CIF-A1 | Isolate for 3 months | SB-27, SB-33 | Full in software | SB-27 | T12, T13, T21 |
| CIF-A2 | Prove a complete rebuild | SB-28, SB-29, SB-30 | Full in software | SB-28 | T08 |
| HR-01 | Gateway is the only reachable path | SB-04, SB-05, SB-07, SB-08 | Full | - | T02, T03 |
| HR-02 | Block triggers L1 and review | SB-21, SB-22, SB-27 | Partial | SB-21 | T06 |
| HR-03 | Native admin tool limits | SB-18, SB-24 | Gap | SB-24 | T14 |
| HR-04 | Designed-in detection coverage | SB-17, SB-18, SB-20 | Full | - | T16 |
| HR-05 | Immutable offline backups | SB-19, SB-28, SB-29 | Partial | SB-19 | T08, T20 |
| HR-06 | Share hygiene and no personal storage | SB-38 | Partial | SB-38 | T23 |
| HR-07 | Legacy ring-fence and rebuild test | SB-02, SB-30 | Full in software | SB-30 | T09 |
| HR-08 | Aggregate risk and scope-out control | SB-01 | Full in software | SB-01 | T15, T29 |
| HR-09 | IR retainer that works under isolation | SB-01, SB-35 | Full in software | SB-01 | T24, T29 |
| HR-10 | Gateway HA and emergency path | SB-07, SB-08 | Full | - | T22 |
| HR-11 | Egress allow-list and volume alerts | SB-04, SB-37, SB-38 | Full | - | T07, T23, T26 |
| HR-12 | Write-once log copy | SB-19 | Partial | SB-19 | T20 |
| HR-13 | Server protection parity | SB-26 | Gap | SB-26 | T18 |
| HR-14 | Wellbeing and communications plan | SB-34, SB-35 | Full in software | SB-34 | T24 |
| HR-15 | Minimise data copies | SB-38 | Partial | SB-38 | T23 |
| HR-16 | MFA on every admin and remote path | SB-08, SB-16 | Partial | SB-16 | T02, T25 |
| HR-17 | Tiered admin and JIT third-party access | SB-09, SB-10, SB-15, SB-16 | Partial | SB-09 | T25 |
| HR-18 | Corporate server egress default-deny | SB-37 | Full | - | T26 |
| HR-19 | Scanning and patching, both estates | SB-23, SB-25 | Partial | SB-25 | T27 |
| HR-20 | Sensitive-data encryption, separate keys | SB-13, SB-39 | Partial | SB-39 | T28 |

**Building block to component.**

| Component | Building blocks |
|---|---|
| C01 Governance, risk and exercise programme | SB-01, SB-36 |
| C02 Registers | SB-02, SB-03 |
| C03 Boundary, zones and flow policy | SB-04, SB-05, SB-06, SB-37 |
| C04 Remote access gateway | SB-07, SB-08, SB-09 |
| C05 Vital identity and local services | SB-10, SB-11, SB-12, SB-13, SB-14, SB-44 |
| C06 Privileged admin environment | SB-15 |
| C07 Detection, logging and trigger engine | SB-17, SB-18, SB-19, SB-20, SB-21, SB-22 |
| C08 Hardened vital estate | SB-23, SB-24, SB-25, SB-26, SB-44 |
| C09 Isolation control | SB-21, SB-22, SB-27, SB-33 |
| C10 Offline store, spares and rebuild | SB-28, SB-29, SB-30 |
| C11 Staging and supplier dependency management | SB-31, SB-32, SB-33 |
| C12 Site resilience | SB-34, SB-35, SB-36, SB-45 |
| C13 Corporate-side hardening and compensating controls | SB-16, SB-25, SB-37, SB-38, SB-39 |
| C14 Evidence and automation pipeline | SB-20, SB-32, SB-40, SB-41, SB-42, SB-43 |


## 8. Verification

The 31 tests of Pattern One are unchanged. This section shows how each is run with the chosen tools, then adds nine tests that apply only to FOSS-only builds. Evidence rule: a requirement is *evidenced* only while every covering test has a passing record newer than its frequency.

### 8.1 Pattern One tests with this variant's tools

| Test | Name | Mode | Frequency | How it is run with the chosen tools |
|---|---|---|---|---|
| T01 | Reconcile discovery output with a site walk-down | A | monthly | SB-03 export diffed with SB-02 by CI job. Site walk-down by hand. |
| T02 | List every remote, partner, supplier and administrative path to privileged systems in both estates | S | quarterly | SB-07 and SB-08 exports plus SB-16 enumeration compared with NetBox remote-path records. |
| T03 | Attempt a direct route into Z3 to Z9 from corporate IT, from a supplier network and from the internet | A | weekly | nftables or scapy probes from Z0 and Z1 test hosts (SB-33). Scan results against SB-04 policy. |
| T04 | Remote session controls | A | weekly | Guacamole REST API and Keycloak event logs checked by script. Recordings verified present (SB-07, SB-08). |
| T05 | Kill switch | A | quarterly | Playbook kills sessions through the Guacamole API and closes the listener at SB-04. Timed by the pipeline. |
| T06 | Replay the block signal: a blocked privileged account on a remote-access host | S | twice-yearly | Replay a recorded Wazuh event into SB-21. Measure L1 time. Check hold flag. |
| T07 | Send a large unusual outbound transfer from a test host in the vital estate, the DMZ and corporate IT | A | monthly | Test host sends data. Suricata, Zeek and the SB-37 proxy raise alerts (SB-17, SB-37). |
| T08 | Rebuild one vital system on spares from the offline store, without the supplier | M | yearly | Rebuild pipeline in SB-30 into a spare cell. Hash compare with the backup manifest (SB-28). |
| T09 | Attempt to restore each legacy application as it was | M | yearly | Restore job per legacy host. Results written to the legacy register. |
| T10 | Take outside systems down, including the corporate identity provider | S | twice-yearly | Block outbound at SB-04. Run queries in SB-18 and a grant in SB-08. |
| T11 | Break-glass during isolation | M | each-exercise | Manual with OpenBao break-glass procedure. Rotation script after. |
| T12 | Isolation exercise, one segment first, then wider | M | twice-yearly | Isolation playbooks (SB-27) plus soak harness (SB-33). Manual exercise. |
| T13 | Dependency test: block outbound access from a test system or replica | S | yearly | SB-33 egress-block run on a replica. Error log to the register. |
| T14 | Admin-tool abuse: run a native database backup utility from a non-allowed context and in bulk; attempt a destructive action alone | A | monthly | Wazuh and fapolicyd rules (SB-18, SB-24). Test script runs the utility. |
| T15 | Review accepted risks in aggregate and every scope-out of a perimeter control | M | quarterly | SB-01 report of accepted risks and scope-outs. |
| T16 | Send a control or admin protocol across a boundary where it is not expected; switch off one sensor | A | monthly | Replay pcap with an unexpected protocol. Stop one sensor and check silence alert (SB-17, SB-20). |
| T17 | Change a baseline setting and a name-resolution record | A | monthly | Change a baseline and a DNS record. Wazuh FIM and zone diff alert (SB-23, SB-12). |
| T18 | Review the exceptions and server-protection registers | A | monthly | Query SB-01 and SB-02 for overdue dates. |
| T19 | Test alarm paths with normal communications off | M | yearly | Manual alarm path test with communications off (SB-34). |
| T20 | Tamper test: with the most privileged estate and corporate credentials, try to alter or delete write-once logs and offline backups | A | monthly | Script attempts delete and overwrite on SB-19 store and SB-28 repos using Z8 and Z1 credentials. |
| T21 | Isolation verification: enact L3 in a test segment, then re-patch a cable | S | quarterly | SB-27 probes and beacon compared. Re-patch drill. |
| T22 | Gateway failure: stop one node, then both | S | twice-yearly | Stop Guacamole nodes (SB-07) and test the on-site path. |
| T23 | Corporate exfiltration simulation: bulk read of shares and a large upload from a corporate host | A | quarterly | Bulk read and upload from a corporate host. SB-37, SB-38 alerts. |
| T24 | Out-of-band communications and incident reporting with corporate and estate communications down; walk the wellbeing and communications plan | M | yearly | Manual exercise on SB-34 and SB-35. |
| T25 | Enumerate every administrative and remote logon path in corporate IT | A | monthly | SB-16 enumeration script with CK-11. |
| T26 | From a corporate server and a database host, connect to an unlisted destination and attempt a bulk transfer to a listed one | A | monthly | Connection tests from a corporate server through SB-37. |
| T27 | Compare the internet-facing inventory with scan results and check patch timeframes | A | weekly | SB-25 scan results compared with the internet-facing list. |
| T28 | Try to read the highest-sensitivity datasets using file-server and general admin credentials | A | quarterly | Script reads sensitive datasets with file-server credentials. Keys are in SB-13 or SB-39. |
| T29 | Governance check: accountable executive, resourcing, AI sign-off, exposure review, supplier terms, training, IR retainer | M | yearly | SB-01 and SB-36 extracts. |
| T30 | Physical and lifecycle check: unused ports and media interfaces, media-scanning station, disposal certificates, mirror capacity on new devices | S | yearly | Walk-down checklist stored in SB-01. |
| T31 | Safety segment: attempt to change a safety system from outside the approved path | A | quarterly | Probe from outside the approved path to the safety segment (SB-04). |

Pass criteria and evidence for T01 to T31 are unchanged. Mode: `A` automated, `S` semi-automated, `M` manual. At OM1, tests marked A still run as scheduled jobs from the runner (Semaphore), not by hand.

### 8.2 Additional tests for FOSS-only builds

| Test | Name | Pass criteria | Evidence | Building blocks | Mode | Frequency |
|---|---|---|---|---|---|---|
| FT-01 | Offline rebuild of the whole stack from the mirror | With all outside networks blocked, build every SBB from the mirror and signed bundles into a spare cell. All services come up. Hashes match the manifest. | Run log, hash report | SB-30 SB-31 SB-32 | S | yearly |
| FT-02 | 90-day no-egress soak, run at least once before go-live and each year as a compressed 14-day run with clock acceleration of certificates and licences | Zero DNS, HTTP or telemetry egress except F5 and F8. No component fails on a licence, update check, key refresh or certificate expiry. Readiness margin stays above 120 days. | Flow logs, soak report | SB-33 SB-04 | S | yearly |
| FT-03 | Artefact verification | Every deployed artefact has a valid signature or hash and an SBOM entry. Unsigned artefacts are refused. | Verification report | SB-32 SB-31 | A | each release |
| FT-04 | Licence and phone-home scan | SBOM licences are all on the approved list. Each component run with the network denied starts and works. No component contacts an outside address. | Licence report, deny-network run | SB-32 SB-33 | A | each release |
| FT-05 | Upgrade rehearsal | Previous to current version in a replica, from the offline mirror only. Rollback within the set time. | Rehearsal log | SB-30 SB-40 | S | each upgrade |
| FT-06 | CVE watch | A new CVE against a pinned component produces a ticket within 24 hours. Patch or register exception within the defined timeframe. | Ticket records | SB-25 SB-32 | A | daily |
| FT-07 | Project health review | Each pinned project has a release in the last 12 months, an active maintainer group and no licence change. Results go to the watchlist. | Review record | SB-01 | M | quarterly |
| FT-08 | Operating-level drift | At OM3 and above: Git state equals deployed state. At OM1 and OM2: a console export diff against the last approved export shows no unticketed change. | Drift report | SB-40 SB-41 SB-05 | A | weekly |
| FT-09 | Operator cover | At least two named operators can run each runbook for each vital component without the supplier. Verified by a timed walk-through. | Walk-through record | SB-36 | M | yearly |


## 9. Automation interface

This document can be read by automation. The machine-readable parts are the selections manifest ([9.1](#91-selections-manifest)), the building-block catalogue in section 5, and the tests in section 8.

### 9.1 Selections manifest

`variant-a/selections.yaml` is the single record of what was chosen. It is generated from the catalogue in this document and then edited per customer. Strings are JSON-quoted so the file parses as YAML.

```yaml
manifest_version: 1
pattern: pattern-one
variant: A
variant_name: foss-only
date_verified: 2026-12-14
maturity: OM2            # set per customer: OM1, OM2, OM3 or OM4
profile: P-MVE            # P-OT or P-MVE, as in the reference architecture
verification_codes: {V: web-checked, M: partly-checked, K: not-checked-verify}
coverage_codes: {F: full, H: full-in-software-needs-non-foss-element, P: partial, G: gap}
building_blocks:
  SB-01: {name: "Governance, risk and exercise tracker", components: [C01], requirements: [GOV-01, GOV-04, GOV-07, GOV-08, GOV-10, GOV-11, PRO-14, HR-08, HR-09], core: "CISO Assistant Community Edition", licence: "AGPL-3.0 (community); the commercial Pro and Enterprise code is separate", verification: V, coverage: H, zone: "Z1 or Z7 (not in the vital estate)", tests: [T15, T18, T29, T30, FT-07]}
  SB-02: {name: "Source-of-truth registers", components: [C02], requirements: [IDE-01, IDE-02, IDE-04, IDE-05, IDE-06, CIF-P1, CIF-P2, CIF-P3, GOV-14, GOV-10, HR-07], core: "NetBox Community", licence: "Apache-2.0 (core)", verification: V, coverage: F, zone: "Z4 (vital copy). Master in Z8 or Z7", tests: [T01, T18]}
  SB-03: {name: "Asset discovery and passive inventory", components: [C02], requirements: [IDE-01, IDE-05, CIF-P1], core: "Malcolm and Hedgehog sensors (Zeek asset views), Wazuh syscollector, osquery", licence: "Zeek BSD, osquery Apache-2.0 or GPL-2.0 (K), Wazuh see SB-18, Malcolm licence to verify", verification: M, coverage: P, zone: "Z3 to Z6 sensors. Collector in Z4", tests: [T01]}
  SB-04: {name: "Zone firewall and flow enforcement", components: [C03], requirements: [PRO-18, PRO-19, PRO-01, HR-01, HR-11, IDE-04], core: "OPNsense (HA pair per boundary)", licence: "BSD-2-Clause", verification: V, coverage: F, zone: "All zone edges", tests: [T03, T05, T10, T31, FT-02]}
  SB-05: {name: "Network configuration backup, validation and drift", components: [C03], requirements: [PRO-04, IDE-04, PRO-18, HR-01], core: "Oxidized (config backup to Git), Batfish (supported network OSes), OPA/Conftest", licence: "Oxidized Apache-2.0 (K), Batfish Apache-2.0 (V), Conftest Apache-2.0 (K)", verification: M, coverage: P, zone: "Z8", tests: [FT-08]}
  SB-06: {name: "Switching, physical separation and one-way transfer", components: [C03], requirements: [PRO-19, PRO-18, PRO-01], core: "Existing managed switches under Oxidized and Ansible. Optional SONiC or Open vSwitch on supported white-box.", licence: "SONiC Apache-2.0 (K), Open vSwitch Apache-2.0 (K)", verification: K, coverage: H, zone: "Z3 to Z9", tests: []}
  SB-07: {name: "Remote access gateway", components: [C04], requirements: [PRO-20, PRO-12, DET-04, RES-03, HR-01, HR-10, PRO-13], core: "Apache Guacamole (HA pair in Z3) with guacd, session recording on", licence: "Apache-2.0", verification: V, coverage: P, zone: "Z3", tests: [T02, T04, T22]}
  SB-08: {name: "Gateway identity: phishing-resistant MFA and FIDO2 registry", components: [C04], requirements: [PRO-13, HR-16, PRO-12, HR-01, HR-10], core: "Keycloak (dedicated instance for the gateway, not the corporate IdP)", licence: "Apache-2.0 (K)", verification: M, coverage: F, zone: "Z3", tests: [T02, T04, T10]}
  SB-09: {name: "Time-bound grants and approvals", components: [C04], requirements: [PRO-12, PRO-20, HR-17], core: "Composition: Forgejo issues for requests, Keycloak group membership with expiry, an Ansible job that applies and revokes", licence: "As SB-40, SB-08, SB-41", verification: K, coverage: P, zone: "Z3 and Z8", tests: []}
  SB-10: {name: "Vital directory and authentication", components: [C05], requirements: [PRO-13, PRO-19, HR-17], core: "FreeIPA (Linux and OT-light estates) or Samba AD DC (Windows-dependent estates), replicated inside Z4", licence: "FreeIPA GPL-3.0 (K), Samba GPL-3.0 (K)", verification: M, coverage: P, zone: "Z4", tests: []}
  SB-11: {name: "Time service", components: [C05], requirements: [PRO-19], core: "chrony with a GNSS receiver and a holdover oscillator. linuxptp where PTP is needed", licence: "GPL-2.0 (K)", verification: K, coverage: H, zone: "Z4", tests: []}
  SB-12: {name: "Naming (DNS)", components: [C05], requirements: [PRO-19, PRO-04], core: "FreeIPA integrated DNS (OM1) or Knot DNS with Unbound resolvers (OM2 and above)", licence: "Knot GPL-3.0, Unbound BSD, BIND MPL-2.0 (all K)", verification: K, coverage: F, zone: "Z4", tests: [T17]}
  SB-13: {name: "Secrets, break-glass and certificate authority", components: [C05], requirements: [PRO-13, PRO-19, RES-01, HR-20], core: "OpenBao (vault) plus step-ca or OpenBao PKI. SOPS with age for Git-stored secrets. Printed Shamir shares for break-glass.", licence: "OpenBao MPL-2.0 (V), step-ca Apache-2.0 (K), SOPS MPL-2.0 (K), age BSD (K)", verification: M, coverage: H, zone: "Z8 (vault). Z4 (CA replicas)", tests: [T28]}
  SB-14: {name: "Vendor licence and activation services", components: [C05], requirements: [PRO-16, IDE-02], core: "Host vendor licence managers inside Z4. Record each in NetBox with expiry. Test under isolation.", licence: "Vendor, not FOSS", verification: K, coverage: G, zone: "Z4", tests: []}
  SB-15: {name: "Privileged admin workstation and management plane", components: [C06], requirements: [PRO-05, PRO-12, HR-17], core: "Hardened Debian, AlmaLinux or Rocky Linux image built with mkosi or osbuild. LUKS. SSSD passkey logon. Client access to Z8 only.", licence: "Image tools LGPL or Apache (K)", verification: K, coverage: P, zone: "Z8", tests: []}
  SB-16: {name: "Corporate-side MFA and tiered admin", components: [C13], requirements: [HR-16, HR-17], core: "Keycloak or privacyIDEA in front of corporate Linux, SSH and web admin. OpenBao SSH CA for short-lived admin certificates. Wazuh reports logon paths.", licence: "As SB-08, SB-13, SB-18", verification: K, coverage: P, zone: "Z1", tests: [T02, T25]}
  SB-17: {name: "Network sensing", components: [C07], requirements: [DET-02, HR-04, PRO-04], core: "Malcolm with Hedgehog sensors. Suricata and Zeek with ICS protocol parsers (ICSNPP, ACID). Arkime for full packet capture.", licence: "Zeek BSD, Suricata GPL-2.0, Arkime Apache-2.0 (K). Malcolm licence to verify", verification: M, coverage: F, zone: "Z3, Z4, Z5 (mirror ports)", tests: [T07, T16]}
  SB-18: {name: "Host telemetry, detection and search", components: [C07], requirements: [DET-01, DET-02, DET-04, HR-03, HR-04, PRO-04], core: "Wazuh (manager, agents) with OpenSearch. osquery for queries. Sigma rules converted to Wazuh and OpenSearch.", licence: "Wazuh GPL-2.0 or MIT (sources disagree, verify the repository), OpenSearch Apache-2.0 (V)", verification: M, coverage: F, zone: "Z4 (manager, indexer). Agents everywhere", tests: [T10, T14]}
  SB-19: {name: "Log transport and write-once evidence store", components: [C07], requirements: [DET-01, HR-12, HR-05], core: "Vector or Fluent Bit to a collector, then F5 through the export relay to Z2. Store: SeaweedFS S3 with Object Lock (compliance mode), or Ceph RGW with Object Lock, or OpenZFS with snapshots and holds.", licence: "Vector MPL-2.0, Fluent Bit Apache-2.0, Ceph LGPL, OpenZFS CDDL (all K). SeaweedFS Apache-2.0 (K)", verification: M, coverage: P, zone: "Z4 collector, Z3 relay, Z2 store", tests: [T20]}
  SB-20: {name: "Metrics, SLI, SLO and alerting", components: [C07, C14], requirements: [DET-01, HR-04], core: "Prometheus, Alertmanager, Grafana. Sloth, Pyrra or OpenSLO to generate rules from SLI specs. Blackbox, chrony and certificate exporters.", licence: "Prometheus Apache-2.0, Grafana AGPL-3.0 (K)", verification: K, coverage: F, zone: "Z4 and Z8", tests: [T16]}
  SB-21: {name: "Level trigger engine", components: [C07, C09], requirements: [HR-02, DET-04, RES-03, PRO-19, GOV-07], core: "Event-Driven Ansible (ansible-rulebook) reading Wazuh, Alertmanager and webhooks. Actions: disable account, set hold flag, suspend grants, tighten firewall set, open review issue.", licence: "Apache-2.0", verification: V, coverage: P, zone: "Z4 (engine). Z8 (playbooks)", tests: [T06]}
  SB-22: {name: "Hunt and forensic collection", components: [C07, C09], requirements: [GOV-07, RES-05, HR-02], core: "Velociraptor server inside Z4 with offline collectors. Arkime and Zeek for network retro-hunt.", licence: "Open source (V). Licence text not checked, believed AGPL-3.0", verification: M, coverage: F, zone: "Z4 (server), Z8 (operator)", tests: []}
  SB-23: {name: "Configuration baselines and compliance scanning", components: [C08], requirements: [PRO-04, HR-19, PRO-06], core: "OpenSCAP with SCAP Security Guide profiles. Ansible hardening roles. Lynis. Goss or testinfra for assertions.", licence: "LGPL, GPL, Apache (K)", verification: K, coverage: P, zone: "All hosts", tests: [T17]}
  SB-24: {name: "Application allow-listing and execution control", components: [C08], requirements: [PRO-07, HR-03], core: "Linux: fapolicyd, SELinux or AppArmor, kernel IMA where supported.", licence: "GPL (K)", verification: K, coverage: G, zone: "Z4, Z5", tests: [T14]}
  SB-25: {name: "Vulnerability scanning and patch orchestration", components: [C08, C13], requirements: [PRO-06, HR-19], core: "Greenbone Community for authenticated and passive-friendly scans. Trivy, grype and OSV-Scanner for images and packages. Local OS mirror (SB-31). Ansible for patching.", licence: "Greenbone GPL or AGPL (K), Trivy Apache-2.0 (K)", verification: K, coverage: P, zone: "Z4 (scanner), Z1 (corporate scans)", tests: [T27, FT-06]}
  SB-26: {name: "Server protection parity", components: [C08], requirements: [HR-13, PRO-07], core: "Wazuh with auditd, ClamAV, YARA, Sigma. Falco for containers. File integrity monitoring with AIDE.", licence: "Apache-2.0 (Falco), GPL (ClamAV, AIDE) (K)", verification: K, coverage: G, zone: "All servers", tests: []}
  SB-27: {name: "Isolation control plane", components: [C09], requirements: [PRO-19, CIF-A1, CIF-P3, GOV-07, HR-02], core: "OPNsense pre-bound rule sets for L1 to L3, Ansible playbooks run from Z8, a one-way state beacon, scripted verification probes, OpenBao control groups or a protected branch for two-person reversal.", licence: "As SB-04, SB-21, SB-13, SB-40", verification: K, coverage: H, zone: "Z8 and Z4", tests: [T12, T21]}
  SB-28: {name: "Backup engine", components: [C10], requirements: [PRO-10, HR-05, REC-02, CIF-A2], core: "restic with rest-server in append-only mode. Kopia or BorgBackup as alternatives. Bareos where tape is used.", licence: "BSD, Apache, AGPL (K)", verification: K, coverage: H, zone: "Z4 and offline", tests: [T08, T20]}
  SB-29: {name: "Immutable and offline media", components: [C10], requirements: [HR-05, PRO-10, CIF-A2], core: "Isolated backup host with OpenZFS snapshots and holds, pull-only. LTO tape with LTFS. Rotated removable disks. 4/3/2/1 mapping.", licence: "OpenZFS CDDL (K)", verification: K, coverage: H, zone: "Offline, plus an isolated host", tests: []}
  SB-30: {name: "Rebuild, imaging and spares", components: [C10], requirements: [REC-02, CIF-A2, PRO-10, HR-07, RES-01], core: "Image build with mkosi, osbuild or diskimage-builder. Bare metal with MAAS, Tinkerbell or Foreman. Imaging with ReaR or Clonezilla. Virtual platform with Proxmox VE or KVM and libvirt.", licence: "AGPL, GPL, Apache (K)", verification: K, coverage: H, zone: "Z8 and offline", tests: [T08, FT-01, FT-05]}
  SB-31: {name: "Staging, offline mirror and artefact intake", components: [C11], requirements: [PRO-16, GOV-11, PRO-01, PRO-07], core: "Zarf or Hauler for air-gap bundles. Harbor or Zot as OCI registry. aptly, Pulp or Foreman for packages. Media station with ClamAV, YARA and hashes.", licence: "Zarf Apache-2.0 (K), Harbor and Zot Apache-2.0 (K)", verification: M, coverage: P, zone: "Z3 staging", tests: [FT-01, FT-03]}
  SB-32: {name: "Supply-chain integrity, SBOM and licence scan", components: [C11, C14], requirements: [PRO-16, PRO-07, GOV-11], core: "cosign with locally managed keys, syft, grype, Dependency-Track, ScanCode toolkit or ORT, minisign or gpg.", licence: "Apache-2.0 (K)", verification: K, coverage: F, zone: "Z7 and Z3", tests: [FT-01, FT-03, FT-04, FT-06]}
  SB-33: {name: "Dependency and isolation soak harness", components: [C11, C09], requirements: [PRO-16, IDE-02, CIF-A1, GOV-07], core: "nftables egress block on a replica, Ansible, Prometheus exporters for certificate expiry, time offset, licence expiry, mirror capacity and disk.", licence: "GPL, Apache (K)", verification: K, coverage: F, zone: "Z7 and Z4", tests: [T03, T12, T13, FT-02, FT-04]}
  SB-34: {name: "Out-of-band communications and printed packs", components: [C12], requirements: [RES-05, RES-02, RES-01, HR-14, IDE-06], core: "Asterisk or FreePBX for on-site telephony. Matrix (Synapse) on-site for messaging. Documents built as PDF with typst or pandoc. Printed per site.", licence: "GPL, AGPL, Apache (K)", verification: K, coverage: H, zone: "Z4 and site", tests: [T19, T24]}
  SB-35: {name: "Incident reporting and case management", components: [C12], requirements: [RES-02, HR-09, HR-14], core: "Request Tracker or GLPI as an independent instance in Z4. DFIR-IRIS for case work.", licence: "GPL, LGPL (K)", verification: K, coverage: F, zone: "Z4", tests: [T24]}
  SB-36: {name: "Documentation and playbook store", components: [C01, C12], requirements: [RES-01, PRO-14], core: "MkDocs or BookStack with offline PDF export. Content in Git.", licence: "BSD, MIT (K)", verification: K, coverage: H, zone: "Z4 and printed", tests: [T29, FT-09]}
  SB-37: {name: "Egress control and server default-deny", components: [C13, C03], requirements: [HR-11, HR-18], core: "Squid explicit proxy with allow-list, Unbound response policy zones, host and firewall nftables, ntopng or Zeek on egress.", licence: "GPL (K)", verification: K, coverage: F, zone: "Z1", tests: [T07, T23, T26]}
  SB-38: {name: "Data discovery, minimisation and detection of misuse", components: [C13], requirements: [HR-06, HR-15, HR-11], core: "Microsoft Presidio and ripgrep or YARA scanners for discovery. Canarytokens or OpenCanary honeytokens. Share inventory scripts.", licence: "MIT, BSD (K)", verification: K, coverage: P, zone: "Z1", tests: [T23]}
  SB-39: {name: "Encryption and key separation", components: [C13], requirements: [HR-20], core: "LUKS and gocryptfs or age. Application-level encryption for sensitive datasets. Keys held in OpenBao in a separate trust domain.", licence: "GPL (K)", verification: K, coverage: P, zone: "Z1 and Z4", tests: [T28]}
  SB-40: {name: "Source control and pipeline", components: [C14], requirements: [GOV-07, PRO-04, PRO-16], core: "Forgejo with Actions runner, or Woodpecker CI. Replica in Z8 receives signed bundles for in-estate apply.", licence: "Forgejo GPL-3.0 or later (V). Woodpecker Apache-2.0 (K)", verification: M, coverage: F, zone: "Z7 (master). Z8 (replica)", tests: [FT-05, FT-08]}
  SB-41: {name: "Automation runner and infrastructure as code", components: [C14], requirements: [GOV-07, PRO-04], core: "Ansible with ansible-navigator and execution environments. Semaphore UI for UI-driven teams. OpenTofu for infrastructure where used.", licence: "Ansible GPL-3.0 (V). Semaphore MIT (V). OpenTofu MPL-2.0 (K)", verification: V, coverage: F, zone: "Z8 (runner)", tests: [FT-08]}
  SB-42: {name: "Policy-as-code and CI checks", components: [C14], requirements: [GOV-07, PRO-04, PRO-18], core: "OPA with Conftest, yamllint, ansible-lint, jsonschema, custom Python for CK-01 to CK-14.", licence: "Apache-2.0, MIT (K)", verification: K, coverage: F, zone: "Z7 and Z8", tests: []}
  SB-43: {name: "Evidence store and reporting", components: [C14], requirements: [GOV-01, GOV-07], core: "Signed evidence commits in Git, OpenSearch for test output, Grafana for SLI, typst or pandoc for evidence packs.", licence: "As SB-40, SB-18, SB-20", verification: K, coverage: F, zone: "Z7 and Z2", tests: []}
  SB-44: {name: "Platform and operating system", components: [C05, C08], requirements: [PRO-01, PRO-19], core: "Debian stable, AlmaLinux or Rocky Linux on bare metal or KVM with libvirt or Proxmox VE. Podman with systemd for services. Kubernetes only at OM3 and above where skills exist (k3s, RKE2 or Talos).", licence: "Many (K)", verification: K, coverage: F, zone: "Z4 to Z8", tests: []}
  SB-45: {name: "Physical, port and removable-media control", components: [C12], requirements: [PRO-15, PRO-01], core: "USBGuard and udev policy on hosts. Media station (SB-31). Door, badge and CCTV systems are site hardware. Port state reported by Wazuh and switch configs.", licence: "GPL-2.0 (K)", verification: K, coverage: G, zone: "Site", tests: []}
requirements:
  GOV-01: {building_blocks: [SB-01, SB-43], coverage: H}
  GOV-04: {building_blocks: [SB-01], coverage: H}
  GOV-07: {building_blocks: [SB-01, SB-21, SB-22, SB-27, SB-33, SB-40, SB-41, SB-42, SB-43], coverage: H}
  GOV-08: {building_blocks: [SB-01], coverage: H}
  GOV-10: {building_blocks: [SB-01, SB-02], coverage: H}
  GOV-11: {building_blocks: [SB-01, SB-31, SB-32], coverage: H}
  GOV-14: {building_blocks: [SB-02], coverage: F}
  PRO-14: {building_blocks: [SB-01, SB-36], coverage: H}
  IDE-01: {building_blocks: [SB-02, SB-03], coverage: P}
  IDE-02: {building_blocks: [SB-02, SB-14, SB-33], coverage: F}
  IDE-04: {building_blocks: [SB-02, SB-04, SB-05], coverage: F}
  IDE-05: {building_blocks: [SB-02, SB-03], coverage: F}
  IDE-06: {building_blocks: [SB-02, SB-34], coverage: H}
  RES-01: {building_blocks: [SB-13, SB-30, SB-34, SB-36], coverage: H}
  RES-02: {building_blocks: [SB-34, SB-35], coverage: H}
  RES-03: {building_blocks: [SB-07, SB-21], coverage: P}
  RES-05: {building_blocks: [SB-22, SB-34], coverage: H}
  REC-02: {building_blocks: [SB-28, SB-30], coverage: H}
  DET-01: {building_blocks: [SB-18, SB-19, SB-20], coverage: F}
  DET-02: {building_blocks: [SB-17, SB-18], coverage: F}
  DET-04: {building_blocks: [SB-07, SB-18, SB-21], coverage: F}
  PRO-13: {building_blocks: [SB-07, SB-08, SB-10, SB-13], coverage: P}
  PRO-12: {building_blocks: [SB-07, SB-08, SB-09, SB-15], coverage: P}
  PRO-05: {building_blocks: [SB-15], coverage: P}
  PRO-20: {building_blocks: [SB-07, SB-09], coverage: P}
  PRO-18: {building_blocks: [SB-04, SB-05, SB-06, SB-42], coverage: H}
  PRO-19: {building_blocks: [SB-04, SB-06, SB-10, SB-11, SB-12, SB-13, SB-21, SB-27, SB-44], coverage: H}
  PRO-15: {building_blocks: [SB-45], coverage: G}
  PRO-01: {building_blocks: [SB-04, SB-06, SB-31, SB-44, SB-45], coverage: H}
  PRO-04: {building_blocks: [SB-05, SB-12, SB-17, SB-18, SB-23, SB-40, SB-41, SB-42], coverage: P}
  PRO-06: {building_blocks: [SB-23, SB-25], coverage: P}
  PRO-07: {building_blocks: [SB-24, SB-26, SB-31, SB-32], coverage: G}
  PRO-10: {building_blocks: [SB-28, SB-29, SB-30], coverage: H}
  PRO-16: {building_blocks: [SB-14, SB-31, SB-32, SB-33, SB-40], coverage: P}
  CIF-P1: {building_blocks: [SB-02, SB-03], coverage: P}
  CIF-P2: {building_blocks: [SB-02], coverage: F}
  CIF-P3: {building_blocks: [SB-02, SB-27], coverage: H}
  CIF-A1: {building_blocks: [SB-27, SB-33], coverage: H}
  CIF-A2: {building_blocks: [SB-28, SB-29, SB-30], coverage: H}
  HR-01: {building_blocks: [SB-04, SB-05, SB-07, SB-08], coverage: F}
  HR-02: {building_blocks: [SB-21, SB-22, SB-27], coverage: P}
  HR-03: {building_blocks: [SB-18, SB-24], coverage: G}
  HR-04: {building_blocks: [SB-17, SB-18, SB-20], coverage: F}
  HR-05: {building_blocks: [SB-19, SB-28, SB-29], coverage: P}
  HR-06: {building_blocks: [SB-38], coverage: P}
  HR-07: {building_blocks: [SB-02, SB-30], coverage: H}
  HR-08: {building_blocks: [SB-01], coverage: H}
  HR-09: {building_blocks: [SB-01, SB-35], coverage: H}
  HR-10: {building_blocks: [SB-07, SB-08], coverage: F}
  HR-11: {building_blocks: [SB-04, SB-37, SB-38], coverage: F}
  HR-12: {building_blocks: [SB-19], coverage: P}
  HR-13: {building_blocks: [SB-26], coverage: G}
  HR-14: {building_blocks: [SB-34, SB-35], coverage: H}
  HR-15: {building_blocks: [SB-38], coverage: P}
  HR-16: {building_blocks: [SB-08, SB-16], coverage: P}
  HR-17: {building_blocks: [SB-09, SB-10, SB-15, SB-16], coverage: P}
  HR-18: {building_blocks: [SB-37], coverage: F}
  HR-19: {building_blocks: [SB-23, SB-25], coverage: P}
  HR-20: {building_blocks: [SB-13, SB-39], coverage: P}
tests_added:
  FT-01: {mode: S, frequency: "yearly", building_blocks: [SB-30, SB-31, SB-32]}
  FT-02: {mode: S, frequency: "yearly", building_blocks: [SB-33, SB-04]}
  FT-03: {mode: A, frequency: "each release", building_blocks: [SB-32, SB-31]}
  FT-04: {mode: A, frequency: "each release", building_blocks: [SB-32, SB-33]}
  FT-05: {mode: S, frequency: "each upgrade", building_blocks: [SB-30, SB-40]}
  FT-06: {mode: A, frequency: "daily", building_blocks: [SB-25, SB-32]}
  FT-07: {mode: M, frequency: "quarterly", building_blocks: [SB-01]}
  FT-08: {mode: A, frequency: "weekly", building_blocks: [SB-40, SB-41, SB-05]}
  FT-09: {mode: M, frequency: "yearly", building_blocks: [SB-36]}
```


### 9.2 Repository layout

```text
variant-a/
  selections.yaml          # chosen SBBs, maturity level, versions pinned at build
  versions.lock            # exact versions, hashes, source, licence, date verified
  mirror/                  # manifest of what the offline mirror must hold
  policy/                  # flows.yaml and conftest rules (shared with Pattern One)
  ansible/                 # roles per SBB, playbooks for levels L1 to L3 and rebuild
  rulebooks/               # event-driven rules for the trigger engine
  pipelines/               # CI definitions: lint, test, build, sign, SBOM
  tests/                   # T01-T31 and FT-01 to FT-09 as runnable checks
  evidence/                # signed test records
  docs/                    # runbooks, printed pack sources
```

### 9.3 Check mapping

The CK checks of Pattern One are implemented here with these tools.

| Check | What it enforces | Tool in this variant |
|---|---|---|
| CK-01 | Flow policy lint | Conftest on `policy/flows.yaml` |
| CK-02 | Firewall export diff | OPNsense API export compared with rendered policy (SB-04) |
| CK-03 | Register schema | jsonschema on register files and a NetBox API check (SB-02) |
| CK-04 | Register versus discovery | Malcolm and Wazuh inventory compared with NetBox (SB-03) |
| CK-05 | Baseline drift | OpenSCAP and Wazuh checks, Oxidized diffs (SB-05, SB-23) |
| CK-06 | Backup integrity | restic check, hash manifests, append-only and object-lock settings queried (SB-28, SB-19) |
| CK-07 | Isolation readiness | Prometheus rules on certificate, licence, time offset, mirror and storage exporters (SB-33, SB-20) |
| CK-08 | Evidence freshness | Script over `manifest.yaml` and `evidence/` (SB-43) |
| CK-09 | Traceability completeness | Script (the generator for this document runs the same assertions) |
| CK-10 | Exceptions overdue | CISO Assistant API and NetBox query (SB-01, SB-02) |
| CK-11 | MFA coverage | Keycloak admin API and sshd and PAM settings scan (SB-08, SB-16) |
| CK-12 | Egress policy coverage | Server inventory compared with Squid and nftables policy (SB-37) |
| CK-13 | Secrets scan | gitleaks or similar on the whole repository (K) |
| CK-14 | Detection coverage | Sensor inventory compared with the crossing-point register (SB-17) |

### 9.4 Work packages for this variant

Add one foundation package ahead of Pattern One's WP-01 to WP-16, and use the building blocks below inside each.

| Package | Name | Building blocks | Added acceptance tests |
|---|---|---|---|
| FW-00 | Foundation: platform, forge, runner, mirror and signing | SB-44, SB-40, SB-41, SB-42, SB-31, SB-32 | FT-01, FT-03, FT-05 |
| WP-01 | Vital-estate declaration and registers | SB-02, SB-03 | - |
| WP-02 | Governance and ownership | SB-01, SB-36 | - |
| WP-03 | Gateway and MFA | SB-07, SB-08, SB-09 | - |
| WP-04 | Boundary, zones and flow policy | SB-04, SB-05, SB-06, SB-37 | - |
| WP-05 | Detection and logging | SB-17, SB-18, SB-19, SB-20, SB-21, SB-22 | FT-04 |
| WP-06 | Offline store and first rebuild | SB-28, SB-29, SB-30 | - |
| WP-07 | Vital identity and break-glass | SB-10, SB-11, SB-12, SB-13, SB-14 | - |
| WP-08 | Admin environment and tiering | SB-15, SB-16, SB-25, SB-37, SB-38, SB-39 | - |
| WP-09 | Isolation control and levels | SB-21, SB-22, SB-27, SB-33 | FT-02 |
| WP-10 | Hardening and allow-listing | SB-23, SB-24, SB-25, SB-26 | - |
| WP-11 | Corporate hardening | SB-16, SB-25, SB-37, SB-38, SB-39 | - |
| WP-12 | Staging and dependencies | SB-33 | FT-03, FT-04 |
| WP-13 | Site resilience | SB-34, SB-35, SB-36, SB-45 | - |
| WP-14 | Legacy ring-fence and rebuild | SB-23, SB-24, SB-25, SB-26, SB-28, SB-29, SB-30 | - |
| WP-15 | Exercises | SB-27, SB-33, SB-21, SB-22 | FT-02, FT-09 |
| WP-16 | Evidence and automation pipeline | SB-20, SB-43 | FT-06, FT-07, FT-08 |

FW-00 comes first and must pass before WP-01. The reference architecture's dependencies between WP-01 and WP-16 are unchanged. Packages in the table are the **FOSS deliverables inside** each reference package. Components C06 and C13 share WP-08 and WP-11.


### 9.5 Automation boundaries

Automation may read registers, run tests, compute SLIs, open change proposals and generate evidence. It must **not** change the boundary, the isolation control, the gateway registry or the vault on its own authority. The exception is the pre-agreed **L1 action** (disable account, set hold flag, suspend grants, tighten a pre-bound rule set), which is automatic and logged, and which cannot be reversed by the same automation. Reversal needs a threat hunt and two-person approval. Rulebooks (SB-21) and pipelines (SB-40, SB-41) are themselves privileged and are protected like the gateway.

## 10. Operating model and skills

| Item | OM1 | OM2 | OM3 | OM4 |
|---|---|---|---|---|
| Core skills | Linux admin, firewall basics, reading logs | Shell, Ansible, Git basics | Git workflow, CI, Ansible roles, testing, SLIs | Detection engineering, event-driven design, policy-as-code |
| Minimum cover | Two operators per runbook (FT-09) | Two, plus a script owner | Two, on call, with review rota | A platform team and a detection function |
| Patch rhythm | Monthly window by calendar | Monthly by playbook | Per release by pipeline, rehearsed (FT-05) | Continuous with exposure-based priority |
| Evidence | Signed checklists plus jobs | Script output | Pipeline output | Continuous attestation |
| Support | Paid support contract for the hard parts is advisable | Same | Community plus selective support | Community plus a vendor-neutral integrator |
| Training | Runbook exercises | Scripted exercises | Game days | Automated drills |

**Cost shape.** A FOSS-only build moves cost from licences to people, integration and assurance. Expect more engineering time on glue (grants, rulebooks, evidence), on upgrade rehearsal and on watching project health. Paid support for individual FOSS projects is common and keeps the build FOSS, but each such contract moves the design toward Variant B.

**Patch drift under isolation.** While isolated, the estate cannot take upstream updates. Plan a managed transfer path (F4) with a cadence, and record what you decide not to patch. This is the same trade-off as any isolated estate.

## 11. Risks and failure modes of a FOSS-only build

| Risk | Example | Mitigation | Test |
|---|---|---|---|
| Relicensing | Teleport, Vault, Elastic changes | Watchlist, pin the last OSI version, prefer foundation-governed projects | FT-07, FT-04 |
| Project abandonment | AWX paused, MinIO Community in maintenance | Gate G6, alternatives per block, avoid single-vendor-controlled projects at the core | FT-07 |
| Glue code becomes a single point of failure | Grants, rulebooks, isolation playbooks | Keep small, test monthly, review by two people | T04, T06, T21 |
| Software WORM is not hard WORM | Object lock bounded by Z2 admins | Separate admin, tape or hardware WORM copy, T20 monthly | T20 |
| Security response time | No vendor SLA | CVE watch, support contract for core components, mirror of patched builds | FT-06 |
| Supply-chain compromise | Backdoored release or package | Verify signatures and hashes, SBOM, staged rollout in a replica, minimal dependencies | FT-03, FT-05 |
| Pipeline compromise | Forge or runner as the new crown jewel | Treat as privileged, signed commits, two-person merge, runner in Z8 only | CK-13, T14 |
| Phone-home surprises | Update checks, telemetry, feed syncs | Run each component with the network denied | FT-02, FT-04 |
| Skills concentration | One expert holds the stack | Cover rule of two, runbook walk-throughs | FT-09 |
| Upgrade fragility | Breaking changes between releases | Rehearse from the mirror, pin, rollback plan | FT-05 |
| Windows gap | No FOSS allow-listing or EDR | Name it, accept or buy ([5.4](#54-gaps-the-foss-only-design-cannot-close)) | T14, T18 |
| Misreading the maturity level | OM1 team adopts OM3 tooling | Move one level at a time, rebuild test after each step | T08 |

## 12. Variants B and C: guidance

FOSS only, hybrid, and vendor-led only.

1. **One catalogue, three selections.** The requirements, tests, zones and building-block functions are the same. A variant is a list of choices, one per SBB, plus the operating burden that follows. Keep the SBB IDs stable across variants so tests and traceability are shared.
2. **Variant B (hybrid) as an overlay.** Start from Variant A. For each SBB with coverage P or G ([5.4](#54-gaps-the-foss-only-design-cannot-close)), allow a named vendor product. The usual vendor slots are: Windows execution control, behavioural EDR on servers, DLP, hardware diode, JIT privileged access with approval, HSM, hardware WORM, and managed detection support. Write B as `variant-b/overlay.yaml` that references A. A example:

```yaml
extends: variant-a
overrides:
  SB-24: {core: "vendor application control for Windows", coverage: F, reason: "Windows hosts in Z5"}
  SB-26: {core: "vendor EDR", coverage: F, reason: "server protection parity"}
keeps_foss: [SB-04, SB-07, SB-10, SB-13, SB-17, SB-19, SB-28]
```

3. **Add a decision record per SBB.** Record choice, alternatives, reason, who carries support, and exit cost. This is what a customer actually trades.

| | A FOSS | B Hybrid | C Vendor-led |
|---|---|---|---|
| Licence cost | Low | Medium | High |
| Engineering and integration effort | High | Medium | Lower |
| Single support owner | No | Partly | Yes |
| Exposure to relicensing | Watch | Mixed | Vendor risk |
| Isolation compatibility | Designed in | Check vendor slots | Must be proven per product |
| Skills needed | Deep | Mixed | Vendor certification |

## 13. Limits

- **Not verified products.** Items marked K were not checked on 2026-12-14. Licences, versions and maintenance state may have changed. Check each before you commit.
- **Web checks were limited** to what search returned. Official release pages and licence files were not read directly for every project, and some searches returned secondary sites. Where sources disagreed (Wazuh licence) the conflict is recorded.
- **Links** were carried from search results and were not fetched or re-checked.
- **No testing** of any product was done for this document. Capability statements (for example, that a project supports a given feature) are from documentation or descriptions and must be proven in the tests in section 8.
- **Sizing, targets and costs** are indicative.
- **Legal.** Licence comments are not legal advice.
- **Coverage ratings** are the author's judgement.
- **Not covered**: build-level configuration, specific vendor products, OT controller and vendor firmware tooling, regulatory advice.

## 14. Glossary

| Term | Meaning |
|---|---|
| ABB, SBB | Architecture building block, solution building block |
| ASD | Australian Signals Directorate |
| ClickOps | Operating by clicking in web consoles |
| DMZ | Demilitarised zone. Z3 here |
| FOSS | Free and open-source software, as defined in section 2 |
| GitOps | Git as the source of truth, with automated apply and drift detection |
| JIT | Just in time (privileged access granted for a short period) |
| L1, L2, L3 | Isolation levels |
| OM1 to OM4 | Operating maturity levels |
| OSI | Open Source Initiative |
| PAW | Privileged access workstation |
| R0 to R4 | Recovery tiers |
| SBOM | Software bill of materials |
| WORM | Write once, read many |
| Vital estate | The minimum set of systems and enabling services needed for the minimum viable service |

## 15. Sources and verification log

### 15.1 Status of each building block

| ID    | Core                                                                                                                                                                                                    | Ver. | Note                                                                                                                                                                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SB-01 | CISO Assistant Community Edition                                                                                                                                                                        | V    | Community edition is AGPL-3.0 with a separate commercial tier. Files under its enterprise directory are not FOSS.                                                                                                                                                                       |
| SB-02 | NetBox Community                                                                                                                                                                                        | V    | Core NetBox stays Apache-2.0. Some new NetBox Labs add-ons (for example Diode) use non-OSI licences and are excluded.                                                                                                                                                                   |
| SB-03 | Malcolm and Hedgehog sensors (Zeek asset views), Wazuh syscollector, osquery                                                                                                                            | M    | Malcolm is open source and bundles Zeek, Suricata and Arkime. Its licence text was not confirmed. The others are Needs Review.                                                                                                                                               |
| SB-04 | OPNsense (HA pair per boundary)                                                                                                                                                                         | V    | Community 26.7.10 reported 23 to 24 Nov 2026. Includes Suricata and a wazuh-agent plugin.                                                                                                                                                                                               |
| SB-05 | Oxidized (config backup to Git), Batfish (supported network OSes), OPA/Conftest                                                                                                                         | M    | Batfish Apache-2.0, release 2026.08.27 reported. The others are Needs Review. Batfish does not parse every platform (check OPNsense/pf support before relying).                                                                                                              |
| SB-06 | Existing managed switches under Oxidized and Ansible. Optional SONiC or Open vSwitch on supported white-box.                                                                                            | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-07 | Apache Guacamole (HA pair in Z3) with guacd, session recording on                                                                                                                                       | V    | Release 1.6.0 reported. TOTP, RADIUS, Duo and OpenID/SAML SSO verified. Native WebAuthn not confirmed, so FIDO2 comes through OIDC to SB-08.                                                                                                                                            |
| SB-08 | Keycloak (dedicated instance for the gateway, not the corporate IdP)                                                                                                                                    | M    | Passkeys and WebAuthn fully supported from 26.4.0 (30 Sep 2025) and recovery codes from 26.3 are verified. Licence Needs Review.                                                                                                                                             |
| SB-09 | Composition: Forgejo issues for requests, Keycloak group membership with expiry, an Ansible job that applies and revokes                                                                                | K    | Design by composition. No single product.                                                                                                                                                                                                                                               |
| SB-10 | FreeIPA (Linux and OT-light estates) or Samba AD DC (Windows-dependent estates), replicated inside Z4                                                                                                   | M    | FreeIPA passkey authentication (FIDO2 via SSSD) is verified from FreeIPA 4.11 and SSSD 2.9. The licences are Needs Review.                                                                                                                                                   |
| SB-11 | chrony with a GNSS receiver and a holdover oscillator. linuxptp where PTP is needed                                                                                                                     | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-12 | FreeIPA integrated DNS (OM1) or Knot DNS with Unbound resolvers (OM2 and above)                                                                                                                         | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-13 | OpenBao (vault) plus step-ca or OpenBao PKI. SOPS with age for Git-stored secrets. Printed Shamir shares for break-glass.                                                                               | M    | OpenBao is MPL-2.0 under the Linux Foundation and OpenSSF. A v2.6 line (Aug 2026) and v2.7 (reported Nov 2026, control groups and external keys) were seen. Check that control groups ship in the OSS build.                                                                            |
| SB-14 | Host vendor licence managers inside Z4. Record each in NetBox with expiry. Test under isolation.                                                                                                        | K    | Not FOSS by nature.                                                                                                                                                                                                                                                                     |
| SB-15 | Hardened Debian, AlmaLinux or Rocky Linux image built with mkosi or osbuild. LUKS. SSSD passkey logon. Client access to Z8 only.                                                                        | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-16 | Keycloak or privacyIDEA in front of corporate Linux, SSH and web admin. OpenBao SSH CA for short-lived admin certificates. Wazuh reports logon paths.                                                   | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-17 | Malcolm with Hedgehog sensors. Suricata and Zeek with ICS protocol parsers (ICSNPP, ACID). Arkime for full packet capture.                                                                              | M    | Malcolm bundles Zeek, Suricata, Arkime, OpenSearch and a Hedgehog Linux sensor. It parses many ICS protocols and includes ACID. Internet is needed only to build, not to run. Licence not confirmed.                                                                                    |
| SB-18 | Wazuh (manager, agents) with OpenSearch. osquery for queries. Sigma rules converted to Wazuh and OpenSearch.                                                                                            | M    | Wazuh 4.14.7 reported 30 Jul 2026. Its indexer and dashboard are OpenSearch based. OpenSearch is under the Linux Foundation and Apache-2.0. Elasticsearch and Kibana have an AGPL option again since Sept 2024.                                                                         |
| SB-19 | Vector or Fluent Bit to a collector, then F5 through the export relay to Z2. Store: SeaweedFS S3 with Object Lock (compliance mode), or Ceph RGW with Object Lock, or OpenZFS with snapshots and holds. | M    | SeaweedFS Object Lock with governance and compliance modes, legal hold and versioning is documented (implementation dates from mid 2025). Maturity under attack is not proven, so test T20 must pass. MinIO Community is in maintenance mode, no pre-built binaries since Oct 2025 (V). |
| SB-20 | Prometheus, Alertmanager, Grafana. Sloth, Pyrra or OpenSLO to generate rules from SLI specs. Blackbox, chrony and certificate exporters.                                                                | K    | Needs Review. Grafana moved to AGPL in 2021.                                                                                                                                                                                                                                 |
| SB-21 | Event-Driven Ansible (ansible-rulebook) reading Wazuh, Alertmanager and webhooks. Actions: disable account, set hold flag, suspend grants, tighten firewall set, open review issue.                     | V    | ansible-rulebook 1.1.x on PyPI under Apache-2.0. ansible-core 2.22.0 released 2 Nov 2026.                                                                                                                                                                                               |
| SB-22 | Velociraptor server inside Z4 with offline collectors. Arkime and Zeek for network retro-hunt.                                                                                                          | M    | Velociraptor is open source and now backed by Rapid7. Release 0.77.3 reported Oct 2026. Rapid7 has noted that threat actors have used it for persistence, so restrict the server and its certificates.                                                                                  |
| SB-23 | OpenSCAP with SCAP Security Guide profiles. Ansible hardening roles. Lynis. Goss or testinfra for assertions.                                                                                           | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-24 | Linux: fapolicyd, SELinux or AppArmor, kernel IMA where supported.                                                                                                                                      | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-25 | Greenbone Community for authenticated and passive-friendly scans. Trivy, grype and OSV-Scanner for images and packages. Local OS mirror (SB-31). Ansible for patching.                                  | K    | Needs Review. Feed updates need an offline procedure for Greenbone.                                                                                                                                                                                                          |
| SB-26 | Wazuh with auditd, ClamAV, YARA, Sigma. Falco for containers. File integrity monitoring with AIDE.                                                                                                      | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-27 | OPNsense pre-bound rule sets for L1 to L3, Ansible playbooks run from Z8, a one-way state beacon, scripted verification probes, OpenBao control groups or a protected branch for two-person reversal.   | K    | Design by composition.                                                                                                                                                                                                                                                                  |
| SB-28 | restic with rest-server in append-only mode. Kopia or BorgBackup as alternatives. Bareos where tape is used.                                                                                            | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-29 | Isolated backup host with OpenZFS snapshots and holds, pull-only. LTO tape with LTFS. Rotated removable disks. 4/3/2/1 mapping.                                                                         | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-30 | Image build with mkosi, osbuild or diskimage-builder. Bare metal with MAAS, Tinkerbell or Foreman. Imaging with ReaR or Clonezilla. Virtual platform with Proxmox VE or KVM and libvirt.                | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-31 | Zarf or Hauler for air-gap bundles. Harbor or Zot as OCI registry. aptly, Pulp or Foreman for packages. Media station with ClamAV, YARA and hashes.                                                     | M    | Zarf is an OpenSSF project (donated June 2024), 1.0 reported stable, with SBOMs and air-gap delivery. Others Needs Review.                                                                                                                                                   |
| SB-32 | cosign with locally managed keys, syft, grype, Dependency-Track, ScanCode toolkit or ORT, minisign or gpg.                                                                                              | K    | Needs Review. Public Sigstore services need the internet. Use key-based signing or a private stack.                                                                                                                                                                          |
| SB-33 | nftables egress block on a replica, Ansible, Prometheus exporters for certificate expiry, time offset, licence expiry, mirror capacity and disk.                                                        | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-34 | Asterisk or FreePBX for on-site telephony. Matrix (Synapse) on-site for messaging. Documents built as PDF with typst or pandoc. Printed per site.                                                       | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-35 | Request Tracker or GLPI as an independent instance in Z4. DFIR-IRIS for case work.                                                                                                                      | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-36 | MkDocs or BookStack with offline PDF export. Content in Git.                                                                                                                                            | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-37 | Squid explicit proxy with allow-list, Unbound response policy zones, host and firewall nftables, ntopng or Zeek on egress.                                                                              | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-38 | Microsoft Presidio and ripgrep or YARA scanners for discovery. Canarytokens or OpenCanary honeytokens. Share inventory scripts.                                                                         | K    | Needs Review.                                                                                                                                                                                                                                                                |
| SB-39 | LUKS and gocryptfs or age. Application-level encryption for sensitive datasets. Keys held in OpenBao in a separate trust domain.                                                                        | K    | Needs Review. Community PostgreSQL has no built-in transparent data encryption.                                                                                                                                                                                              |
| SB-40 | Forgejo with Actions runner, or Woodpecker CI. Replica in Z8 receives signed bundles for in-estate apply.                                                                                               | M    | Forgejo v17.0.0 reported 15 Oct 2026, supported to 28 Jan 2027, so choose the current supported release. v16 point releases also seen. The earlier MIT licence applied only before v9.0.                                                                                                |
| SB-41 | Ansible with ansible-navigator and execution environments. Semaphore UI for UI-driven teams. OpenTofu for infrastructure where used.                                                                    | V    | ansible-core 2.22.0 and community package 15.0.0 reported Nov 2026. Semaphore MIT, v2.18.20 reported Jul 2026. AWX upstream releases paused since July 2024 (last 24.6.1).                                                                                                              |
| SB-42 | OPA with Conftest, yamllint, ansible-lint, jsonschema, custom Python for CK-01 to CK-14.                                                                                                                | K    | N/A.                                                                                                                                                                                                                                                                                    |
| SB-43 | Signed evidence commits in Git, OpenSearch for test output, Grafana for SLI, typst or pandoc for evidence packs.                                                                                        | K    | N/A                                                                                                                                                                                                                                                                                     |
| SB-44 | Debian stable, AlmaLinux or Rocky Linux on bare metal or KVM with libvirt or Proxmox VE. Podman with systemd for services. Kubernetes only at OM3 and above where skills exist (k3s, RKE2 or Talos).    | K    | N/A                                                                                                                                                                                                                                                                                     |
| SB-45 | USBGuard and udev policy on hosts. Media station (SB-31). Door, badge and CCTV systems are site hardware. Port state reported by Wazuh and switch configs.                                              | K    | N/A                                                                                                                                                                                                                                                                                     |

### 15.3 Source documents behind the requirements

- ASD, *Essentials for OT* (2026), and the Essentials reading guide.
- ASD, *CI Fortify: Guidance for Australian critical infrastructure service continuity and resilience* (2025).
- British Library, *Learning lessons from the cyber-attack: British Library cyber incident review* (8 March 2024).
- A third-party counterfactual assessment applying CI Fortify to the British Library incident (2026).
- The Pattern One reference architecture (HLD and DLD) from which this blueprint descends.

Contact for ASD guidance on critical infrastructure: 1300 CYBER1 (1300 292 371).
