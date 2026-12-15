 # Pattern One, Variant A: FOSS-first build specification

A build specification for SRE, platform and infrastructure engineers. It is the level below the Pattern One Variant A (FOSS-only) solution blueprint. It **pins versions and standards** and states, component by component, **how to build, back up, patch and rebuild** a Pattern One estate with the **fastest** bare-metal build and rebuild, **fastest** backup and recovery and **fastest** patching that a **simple** and **reliable** open source stack can give, and it **recommends proprietary products** where open source cannot meet the need. It is written so that people and automation (including runbook generation) can use it without any other document.

> **Status.** Unofficial, independent. Not endorsed by ASD, the British Library or any project or vendor named. Not an assessment of anyone. Requirements originate in ASD's *Essentials for OT* (2026) and *CI Fortify* (2025) and in lessons from the British Library's March 2024 review of its October 2023 ransomware attack. All version pins, sizes, time targets and product choices are the author's judgement and are **not** ASD requirements. **Nothing here has been built or timed.** Time figures are **targets** that section 13 turns into measured tests. Version facts were checked on the web on 2026-12-14 and 2026-12-15 only where the status column says V. K means: Please confirm at time of deployment.

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope, sources and conventions](#2-scope-sources-and-conventions)
3. [Decisions register](#3-decisions-register)
4. [Version policy and pinned bill of materials](#4-version-policy-and-pinned-bill-of-materials)
5. [Hardware standards and site profiles](#5-hardware-standards-and-site-profiles)
6. [Network, zones, addressing and naming](#6-network-zones-addressing-and-naming)
7. [Virtual machine inventory and storage](#7-virtual-machine-inventory-and-storage)
8. [Bare-metal and cluster build](#8-bare-metal-and-cluster-build)
9. [Golden image and virtual machine build](#9-golden-image-and-virtual-machine-build)
10. [Backup and recovery design](#10-backup-and-recovery-design)
11. [Patching design](#11-patching-design)
12. [Time budgets](#12-time-budgets)
13. [Acceptance tests](#13-acceptance-tests)
14. [Runbook hooks](#14-runbook-hooks)
15. [Proprietary recommendations](#15-proprietary-recommendations)
16. [Build specification by component](#16-build-specification-by-component)
17. [Automation interface](#17-automation-interface)
18. [Risks, limits and known issues](#18-risks-limits-and-known-issues)
19. [Glossary](#19-glossary)
20. [Sources and verification log](#20-sources-and-verification-log)

## 1. At a glance

**What this level is called.** The documents form a stack. This one is level 3.

| Level | Name | Contents | One per |
|---|---|---|---|
| 1 | Reference architecture (HLD, DLD) | Requirements, zones, components, flows, tests. Technology neutral. | Pattern |
| 2 | Solution blueprint | Products per building block (SB-01 to SB-45) and operating modes by maturity. | Variant |
| 3 | **Build specification** (this document) | Pinned versions, hardware and OS standards, build pipeline, per-component build facts, time budgets, acceptance tests, runbook hooks, proprietary recommendations. | Variant and customer environment |
| 4 | Runbooks | Step by step operation, exercises and recovery, generated from the hooks in section 14. | Customer environment |

**The design in one paragraph.** Bare-metal servers run **Proxmox VE 9** in small clusters, one cluster per trust group. Every service runs in an **AlmaLinux 10** virtual machine cloned from one signed golden image. Containers run inside those VMs under Podman Quadlet and systemd. There is no Kubernetes. **Proxmox Backup Server (PBS)** gives incremental backups, verify jobs and live restore, and an **isolated second PBS plus LTO tape** supplies the offline copies. Updates arrive as **dated repository snapshots** carried in on signed bundles and rolled out in three rings. Ansible configures everything from Git. Hardware, tape, time sources, firewalls appliances, Windows controls and support are proprietary recommendations (section 15).

**Why these choices, against the three goals (Fast, Simple & Reliable).**

| Goal | What makes it fast, simple and reliable here |
|---|---|
| Fast build and rebuild | One automated installer for every hardware node. One golden image for every guest. A node is rebuilt in about 30 minutes and a VM in about 5 minutes (targets TB-01, TB-02). |
| Fast backup and recovery | PBS backs up only changed blocks, keeps a dirty-bitmap so incrementals finish in seconds to minutes, and can start a restored VM while its data is still streaming in (live restore). All-flash datastores keep restore speed high. Tape is the slow, safe last copy (TB-04 to TB-09). |
| Fast patching | Patches are tested once in the test ring, then the same snapshot is applied everywhere. Proxmox nodes patch one at a time by live migration. A backup is taken before every ring. Roll-back is a restore (TB-10 to TB-13). |
| Simple | One hypervisor with a web UI, one OS family, one backup tool for VMs, systemd for containers, one automation tool. Few moving parts that can fail while the estate is isolated. |
| Reliable | Long-lived releases and the most widely used choice in each category. Pins sit on supported release lines. Where support is short, the end date is stated. |

**Numbers.** 37 build components (BC-01 to BC-37) implement all 45 blueprint building blocks. 12 decisions, 15 time budgets, 20 acceptance tests, 18 runbook hooks and 14 proprietary recommendations. The 59 reference requirements are traced in section 16.2.

**What you must do first.** (1) Choose a site profile (section 5.2). (2) Buy the proprietary items marked *Required* in section 15. (3) Confirm every pin marked K in section 4 against the vendor's release notes at time of deployment. (4) Build the lab (profile S) and run the acceptance tests in section 13 to replace the time targets with measurements.

## 2. Scope, sources and conventions

**Scope.** Everything needed to stand up, back up, patch and rebuild the technology that Pattern One places in zones Z2, Z3, Z4, Z7, Z8 and the firewalls between them. Zones Z5 (operations), Z6 (safety) and Z9 (legacy enclave) hold the operator's own OT equipment: this document does not build them. It only specifies how they are monitored, backed up and isolated.

**Pattern One in brief** (so this document needs no other). Pattern One keeps the minimum viable service running while isolated from every other network for months, and rebuilds it completely from offline known-good material. Its goals are O1 to O5: stop unauthorised access, stop data exfiltration, stop outages, shorten recovery, avoid loss of service. Zones are Z0 outside, Z1 corporate IT, Z2 evidence and write-once logs, Z3 OT DMZ, Z4 vital services, Z5 operations, Z6 safety, Z7 test and development, Z8 privileged management, Z9 legacy enclave. Flows F1 to F8 are default deny. Isolation levels L1, L2, L3 cut paths at 5, 30 and 60 minutes. Recovery tiers R0 to R4 order the rebuild. Backup classes follow a 4/3/2/1 model: four copies, three media types, two sites, one offline.

**Conventions.**

| Item | Meaning |
|---|---|
| BC-nn | Build component in this document. |
| SB-nn | Solution building block from the blueprint (section 16.1 maps them). |
| BD-nn, TB-nn, AT-nn, RB-nn, PR-nn | Decision, time budget, acceptance test, runbook hook, proprietary recommendation. |
| V | Fact checked on the web on 2026-12-14 or 2026-12-15. |
| M | Mixed: part checked on the web, part K. |
| K | Please confirm at time of deployment. |
| D | Distribution-supplied. The version is whatever the pinned AlmaLinux repository snapshot carries. |
| Target | A planned figure, not a measurement. |
| Class A, B, C, D | Service classes (section 7.2) used for backup frequency and restore order. |

**Terms.** *Golden image* is the signed VM template every guest starts from. *Ring* is a group of hosts that receive an update together (ring0 test, ring1 pilot, ring2 production). *Snapshot* in a repository context is a dated frozen copy of a package repository. *Bundle* is a signed directory of artefacts carried across a boundary.

## 3. Decisions register

Each decision records why, what else was considered, and how it relates to the solution blueprint. Where it **deviates** from the blueprint, the deviation is stated.

| ID | Topic | Decision | Reason | Alternatives rejected | Relation to blueprint |
|---|---|---|---|---|---|
| BD-01 | Hypervisor and guest model | Proxmox VE 9.3 on bare metal, guests are AlmaLinux 10 VMs cloned from one golden template. Containers run inside VMs under Podman Quadlet. | The blueprint allowed bare metal, KVM or Proxmox. Proxmox gives a web UI (simple), one-command clone and live migration (fast), and ZFS replication. VMs, not LXC, keep the isolation boundary firm. | Plain KVM with libvirt (more parts to assemble), VMware (licence cost and policy risk), Kubernetes (not in the baseline blueprint) | Builds on the blueprint SB-44. Adds Proxmox as the single platform. |
| BD-02 | Guest operating system | AlmaLinux 10.3. Rocky Linux 10 is the drop-in alternative. | 10-year lifecycle, binary compatible with RHEL, SELinux and fapolicyd built in, FreeIPA and OpenSCAP are native. Not Fedora (13-month life). | Debian 13 (shorter support, no FreeIPA server in the distribution), Ubuntu LTS (good, but FreeIPA server and SELinux are weaker) | The blueprint SB-44 listed Debian, Alma or Rocky: this fixes one. |
| BD-03 | Backup engine | Proxmox Backup Server as primary for VMs, with proxmox-backup-client for bare metal Linux files. restic with rest-server is kept for files that cannot use PBS (appliance configs, secrets). | Incremental, deduplicated, fast restore with live restore (the VM starts while data streams in), verify jobs, tape support. This is the fastest route for the stated goal. restic stays as the independent second tool so one defect cannot affect all backups. | restic only (slower VM restore, no live restore), Bareos (heavier), Veeam (proprietary, listed at PR-10 for Windows) | The blueprint chose restic as primary. This is a deviation: PBS becomes primary for VMs. See BD-04. |
| BD-04 | Immutability | No reliance on PBS immutability. Protection comes from a separate isolated PBS (HN-C) that pulls from the primary, with no stored credentials on the primary pointing at HN-C, plus LTO tape with WORM cartridges, plus ZFS snapshot holds on HN-C. | Reports show regular PBS datastores have no true immutable mode. S3 immutability for PBS is discussed but not implemented in what was checked. An air gap is more reliable. | Wait for PBS immutability (not available), append-only restic as the only offline copy (slower restore) | Documents a known limit. Re-check on each PBS release. |
| BD-05 | Bare-metal build method | Proxmox automated installer with an answer file fetched over HTTP. PXE or virtual media boots it. Ansible takes over at first boot. | One method for every node. Install takes about 10 minutes. No extra provisioning server needed. | MAAS, Foreman, Tinkerbell (more moving parts for a small estate) | Blueprint listed several bare-metal options: this fixes one. |
| BD-06 | Golden image build | A scripted build with the AlmaLinux GenericCloud image, virt-customize and Ansible, producing a qcow2 template. A monthly rebuild creates the new template. No Packer (licence change to BUSL). | Simple, reproducible, no new tools beyond libguestfs and Ansible. | mkosi or osbuild (valid, but slower to learn), Packer (BUSL) | Blueprint SB-33 listed mkosi, osbuild, diskimage-builder. |
| BD-07 | Patching model | Dated repository snapshots, three rings (Z7 ring0, pilot ring1, production ring2), a backup before each ring, rolling restart, automatic roll-back by VM snapshot or PBS restore. | Fast, predictable and testable. The same snapshot is applied everywhere. | Direct updates from outside (breaks isolation), Foreman or Pulp (heavier) | Aligns with blueprint SB-31 and SB-25. |
| BD-08 | Containers | Podman Quadlet on VMs. No Kubernetes in this baseline. | Systemd manages the container as any service, which operators already know. Fewer parts that can fail while isolated. | Kubernetes (valid at OM3 and above, see the blueprint variants) | Same as the blueprint SB-44. |
| BD-09 | Database standard | PostgreSQL, one instance per application, from the distribution stream. | Simplest and most proven. No shared database to become a single point of failure. | One shared cluster (larger blast radius) | New standard, not in the blueprint. |
| BD-10 | Versions policy | Pin to a release line (major.minor) and to a dated repository snapshot. Adopt a new minor only after its second patch release and a pass in Z7. | Predictable and safe. Pins marked K are checked at build time. | Always latest (unstable), fixed forever (unpatched) | New. |
| BD-11 | Proprietary items | Recommended where open source cannot meet the need (hardware, tape, time, firewalls appliances, Windows controls, support). See section 15. | Cost is justified by time saved or risk removed. | Open source only (leaves gaps) | As requested. |
| BD-12 | Time budgets | Section 12 sets targets, not measurements. Each target has a test in section 13 that produces a measured value. | Honest planning: measure on your hardware. | Quote vendor numbers (not credible) | New. |

## 4. Version policy and pinned bill of materials

### 4.1 Policy

1. **Pin twice.** Pin the release line (major.minor, or the LTS name) and pin the dated repository snapshot or image digest. Never use *latest* in a build.
2. **Adopt a new minor after its second patch release** and a pass of the acceptance tests in the test ring (ring0).
3. **Prefer long-support lines.** Where a project publishes a long-term-support line, use it. Plan its end date now (section 4.3).
4. **Distribution packages take the snapshot's version** (status D). They are not pinned separately, because the snapshot is the pin.
5. **Pull by digest.** Containers are pulled by digest from the local registry (BC-20) and are never updated automatically.
6. **K pins are not final pins.** A K entry names the line to choose. Please confirm at time of deployment, then record the confirmed version in `build-specification.yaml` before the first build.

### 4.2 Pinned bill of materials

| BC | Component | Pin | Status | Licence |
|---|---|---|---|---|
| BC-01 | Proxmox VE (hypervisor and cluster) | 9.3.x (9.3 released 2026-11-25, Debian 13 base). Adopt each new minor after its second patch release. | V | AGPL-3.0 |
| BC-02 | Proxmox Backup Server (backup engine) | 4.2.x (4.2 released 2026-04-29, Debian 13 base). Keep PBS on the same minor line as PVE support allows. | V | AGPL-3.0 |
| BC-03 | AlmaLinux (guest and bare-metal operating system) | 10.3 (released 2026-11-16, 10-year lifecycle, security support to 2035-05-31). Use the dated repository snapshot of BC-21. | V | GPL and others (EX-01) |
| BC-04 | OPNsense (zone firewall pairs) | 26.7.x (26.7 released July 2026, latest 26.7.11 on 2026-12-08). Two major releases a year. Support ends about 6 months after the next release, so plan two upgrades a year. | V | BSD-2-Clause |
| BC-05 | FreeIPA (directory, Kerberos, DNS, certificate authority) | Distribution package at the pinned snapshot (4.12 or 4.13 line, K). Not a container. | D | GPL-3.0 |
| BC-06 | chrony with GNSS and holdover (time service) | Distribution package at the pinned snapshot (4.x, K). linuxptp where PTP is needed. | D | GPL-2.0 |
| BC-07 | OpenBao (secrets, SSH CA, break-glass) | 2.6.x latest patch at build time. 2.6.1 was released 2026-07-22. The patch must include the fix for the remote-code-execution flaw reported in October 2026. Only the latest release line receives fixes. | V | MPL-2.0 |
| BC-08 | Keycloak (gateway identity, phishing-resistant MFA) | 26.8.x (26.8 released 2026-10-01, latest 26.8.2 on 2026-11-05). Keycloak supports only the latest minor. | V | Apache-2.0 |
| BC-09 | Apache Guacamole (remote access gateway and session recording) | 1.6.0 (the 1.6.x line). | V | Apache-2.0 |
| BC-10 | PostgreSQL (shared pattern, one instance per application) | Distribution AppStream stream at the pinned snapshot stream: use the newest stream offered in AppStream. PostgreSQL 18 is supported to 2030-11-14 (V). Whether AlmaLinux 10 offers the 18 stream is K: check. If only 16 is offered, its community support ends 2028-11-09 (K, five-year policy). | D | PostgreSQL licence |
| BC-11 | NetBox (registers: source of truth) | Latest 4.x stable at build time (K). Check supported PostgreSQL and Python versions in the release notes. | K | Apache-2.0 |
| BC-12 | Wazuh (manager, indexer, dashboard, agents) | 4.14.x (4.14.7 released 2026-07-30). All three server parts and the agents must share the same version. Check whether a 5.0 release exists (K) and do not adopt it before its second patch release. | V | GPL-2.0 (platform, with Apache-2.0 parts). One source lists the engine as AGPL-3.0 or later: legal review before final selection. |
| BC-13 | Malcolm with Hedgehog sensors (network sensing) | Latest Malcolm release at build time (K). Zeek and Suricata versions are fixed inside the release: record them. Suricata 8.0.8 was released 2026-10-29 (V). Zeek 9.0 LTS was released 2026-09-14 (V). | M | Malcolm Apache-2.0, Zeek BSD, Suricata GPL-2.0, Arkime Apache-2.0 |
| BC-14 | Prometheus, Alertmanager and exporters (metrics and alerting) | Prometheus 3.13.x LTS (3.13.6 released 2026-12-03, LTS security support to 2027-07-31). Plan the move to the next LTS in mid-2027. | V | Apache-2.0 |
| BC-15 | Grafana (dashboards) | 13.3.x, latest patch at build time (13.3 has security support to 2027-07-20). 13.4.0 was released 2026-12-08: wait for its second patch release before moving. | V | AGPL-3.0 |
| BC-16 | Fluent Bit (log and event transport) | 4.x latest patch at build time (K). | K | Apache-2.0 |
| BC-17 | SeaweedFS (S3 object store with Object Lock) and LTO WORM tape | Latest 4.x release at build time (K). Object Lock behaviour must pass AT-20 in the lab before use. | K | Apache-2.0 |
| BC-18 | ansible-core and Semaphore UI (automation runner) | ansible-core 2.21.x (2.21.7 seen on 2026-12-14; 2.22.1 was released 2026-11-30 and 2.20 is supported to 2027-05-31, so confirm the 2.21 end date). Collections pinned with hashes in requirements.yml. Semaphore latest stable at build time (K). | V | GPL-3.0 (ansible-core), MIT (Semaphore) |
| BC-19 | Forgejo and Forgejo runner (source forge and CI) | 15.0.x LTS (15.0.13 released 2026-12-10, support to 2027-07-15). Quarterly feature releases (17.0 released 2026-10-15) are not used. | V | GPL-3.0 or later (from v9.0) |
| BC-20 | Zot registry, Trivy, cosign, syft, grype (images and artefacts) | Zot latest stable (K). Trivy, cosign, syft, grype latest stable at build time (K). | K | Apache-2.0 |
| BC-21 | Local OS repository mirror (reposync, createrepo_c, nginx) | Dated snapshots of the AlmaLinux 10 BaseOS, AppStream, CRB and EPEL (if used) repositories. | D | GPL and others |
| BC-22 | proxmox-offline-mirror (Proxmox repositories) | Latest release from Proxmox. | K | AGPL-3.0 |
| BC-23 | ansible-rulebook (event-driven trigger engine) | Version that ships with the ansible-core 2.21 execution environment (K). | K | Apache-2.0 |
| BC-24 | Velociraptor (hunt and forensic collection) | Latest 0.7x release at build time (K). | K | AGPL-3.0 |
| BC-25 | Host hardening set (OpenSCAP, fapolicyd, AIDE, USBGuard, auditd, nftables) | Distribution packages at the pinned snapshot. | D | LGPL, GPL |
| BC-26 | Squid and Unbound (egress control and resolver) | Distribution packages at the pinned snapshot. | D | GPL-2.0 (Squid), BSD (Unbound) |
| BC-27 | DFIR-IRIS (incident reporting and case management) | Latest stable at build time (K). | K | LGPL-3.0 |
| BC-28 | MkDocs and nginx (documentation and printed packs) | Latest stable MkDocs at build time (K). Pandoc or Typst for PDF. | K | BSD |
| BC-29 | Matrix Synapse and Element Web (out-of-band messaging), paging | Latest stable at build time (K). | K | AGPL-3.0 (Synapse), Apache-2.0 (Element) |
| BC-30 | osquery (host queries) | Latest stable at build time (K). | K | Apache-2.0 or GPL-2.0 at your option |
| BC-31 | Oxidized, Batfish and OpenCanary (network config, analysis and honeytokens) | Latest stable at build time (K). | K | Apache-2.0 |
| BC-32 | Podman and Quadlet (container runtime on VMs) | Distribution package at the pinned snapshot (5.x line). | D | Apache-2.0 |
| BC-33 | Release bundle tooling (skopeo, minisign, bundle script) | Distribution packages for skopeo. minisign latest stable (K). | K | Apache-2.0, ISC |
| BC-34 | Privileged admin workstation image (PAW) | AlmaLinux 10.3 workstation profile from the BC-03 pipeline. Kernel and packages at the pinned snapshot. | D | GPL and others |
| BC-35 | CISO Assistant Community Edition (governance and exercise tracker, optional) | Latest stable release at build time (K). Use the community edition only. | K | AGPL-3.0 (community edition) |
| BC-36 | Network switching (existing managed switches) | Vendor firmware at the version approved by the supplier. Not pinned here. | K | Vendor |
| BC-37 | Vendor licence and activation services | Vendor products. Versions as supplied by the vendors. | K | Vendor |

### 4.3 Support end dates to plan for

Dates are those found on 2026-12-14 or 2026-12-15 (status V). Treat each as a calendar item for the platform owner.


| Item | Date or fact | Action |
|---|---|---|
| Proxmox VE 8 | Ended 2026-08-31 | Do not build on it. Use 9.x. |
| Proxmox VE 9 | Security support at least as long as the Debian 13 base, about 3 years from release | Review at each minor release. |
| AlmaLinux 10 | Active support to 2030-05-31, security support to 2035-05-31 | None before 2030. |
| AlmaLinux 9 | Active support ends May 2027 | Do not start new builds on it. |
| OPNsense 26.1 | Ended 2026-07-15 | Run 26.7. Plan the January 2027 and July 2027 upgrades. |
| Keycloak | Only the latest minor is supported | Upgrade every release cycle. |
| Prometheus 3.13 LTS | Supported to 2027-07-31 | Move to the next LTS by mid 2027. |
| Grafana 13.3 | Security support to 2027-07-20 | Move to a later minor in the first half of 2027. |
| Forgejo 15.0 LTS | Supported to 2027-07-15 | Move to the next LTS by April 2027. |
| Podman 5.8 LTS | Security support to 2027-06-07 (if taken from upstream rather than the distribution) | Use the distribution package. Check its support. |
| ansible-core 2.20 | Supported to 2027-05-31 | Run 2.21 or later. Confirm the 2.21 end date. |
| PostgreSQL 16 (if the 18 stream is not offered) | Community support to 2028-11-09 (K) | Plan a move to 18 before 2028. |
| Fedora (any) | About 13 months | Not used in any production role. |

## 5. Hardware standards and site profiles

### 5.1 Hardware node types

Standardise on as few types as possible. Each type is a **specification**, not a model. Pick one server family per site and buy matching spares.

| ID | Type | Specification | Quantity | Proprietary note |
|---|---|---|---|---|
| HN-A | Hypervisor node | 2U rack server, one CPU with 16 to 24 cores, 256 GB ECC memory, two 480 GB enterprise SSD in a ZFS mirror for boot, four to eight 3.84 TB NVMe for guests (ZFS mirrors), 2 x 25 GbE for services and backup, 2 x 10 GbE or 1 GbE for cluster and management, baseboard management controller with Redfish, TPM 2.0, Secure Boot capable. No hardware RAID card: use host bus adapters. | 3 to 4 per zone cluster | Proprietary server hardware from one vendor family per site (Dell PowerEdge, HPE ProLiant or Lenovo ThinkSystem). Pick the family your staff already support. |
| HN-B | Primary backup node | 2U rack server, one CPU with 16 cores, 128 GB memory, mirrored boot, datastore of 8 to 12 NVMe or SATA SSD in ZFS (all flash for fast restore), 2 x 25 GbE. | 1 per site | All flash is the speed choice. Capacity: three times the protected data as a starting point. |
| HN-C | Isolated backup node and tape host | As HN-B, plus a SAS host bus adapter for a tape library, and a separate network with no inbound path from production. | 1 per site | LTO-9 library (IBM, HPE or Quantum). Include WORM cartridges for evidence. |
| HN-D | Sensor appliance (Hedgehog) | 1U or fanless industrial server with a capture NIC (2 or 4 ports) and a management port, 32 GB memory, 1 TB SSD. | 1 per monitored boundary | Network tap or mirror port licences from the switch vendor if needed. |
| HN-E | Time server | 1U server or small appliance with a GNSS receiver (PPS), OCXO or rubidium holdover. | 2 per site | Proprietary: Meinberg, Microchip SyncServer or Trimble. Chrony reads it. Antenna and lightning protection are site works. |
| HN-F | Firewall appliance | Small rack appliance with 8 or more 10 GbE ports and a serial console, two per boundary for CARP. | 2 per boundary (pair) | Deciso DEC series (OPNsense project hardware) with a business subscription, or a generic server with Intel NICs. Keep one cold spare per site. |
| HN-G | Admin workstation (PAW) | Business laptop or small desktop with TPM 2.0 and FIDO2 key slot. | 2 to 4 per site | Image rebuilt from Git. FIDO2 keys: YubiKey 5 series or Nitrokey 3, two per person. |

**Why these hardware rules.**
- **No hardware RAID.** ZFS needs the disks directly. Host bus adapters in pass-through mode.
- **All-flash datastores for backup.** Restore speed is set by random read speed. Spinning disks restore slowly.
- **Redfish management.** A bare-metal build can mount an installer image and set boot order with one script.
- **TPM 2.0 and Secure Boot.** Used for disk encryption and image checks.
- **25 GbE for backup and storage.** A 100 GB VM moves in about one to two minutes at line speed.
- **Same CPU family in a cluster.** Live migration needs it.
- **Check the kernel against the hardware.** Proxmox 9 uses a Debian 13 base, and reports show newer kernels dropping support for some older servers. Test the exact model in the lab before buying a fleet (section 18.3).

### 5.2 Site profiles

| Profile | Layout | VM count | Use |
|---|---|---|---|
| S (lab or small site) | One 3-node PVE cluster (HN-A x3) with VLAN-separated bridges and one OPNsense VM pair. One PBS (HN-B) and one USB or tape target. Zones are logically separated only. Not for vital production. | About 25 VMs | Lab, demonstration, training, acceptance of the build. |
| M (standard production site) | Three PVE clusters: C-DMZ (Z3, 2 nodes plus quorum device), C-VITAL (Z4 and Z2 collectors, 3 nodes), C-MGMT (Z8, 2 nodes plus quorum device). One small cluster C-TEST (Z7, 1 to 2 nodes). OPNsense pairs between zones. PBS primary and isolated PBS with tape. | About 40 VMs on 8 to 10 nodes | Production sites with vital OT. |
| L (large or multi-site) | Profile M at each site plus a disaster recovery site that holds a PBS pull replica and enough nodes to restore Class A and B services. | Profile M times sites | Operators with several sites or a DR obligation. |

**Sizing method.** Start from the VM inventory in section 7.1 (profile M). Add 30 per cent CPU and memory headroom so that any one node can fail and its VMs restart on the remaining nodes (N+1). Measure after the lab build and adjust. These sizes are starting points taken from the component pages of the projects and the author's judgement, not measurements (K).

## 6. Network, zones, addressing and naming

### 6.1 Zone to cluster map

```mermaid
flowchart LR
  subgraph Outside
    Z0[Z0 Outside]
    Z1[Z1 Corporate IT]
  end
  subgraph Site
    FW1{{OPNsense pair}}
    Z3[Z3 OT DMZ cluster C-DMZ]
    FW2{{OPNsense pair}}
    Z4[Z4 Vital services cluster C-VITAL]
    Z2[Z2 Evidence store]
    Z8[Z8 Management cluster C-MGMT]
    Z7[Z7 Test cluster C-TEST]
    Z5[Z5 Operations]
    Z6[Z6 Safety]
    Z9[Z9 Legacy enclave]
    PBS1[(PBS primary)]
    PBS2[(PBS isolated + tape)]
  end
  Z0 --- Z1
  Z1 --- FW1
  FW1 --- Z3
  Z3 --- FW2
  FW2 --- Z4
  FW2 --- Z5
  FW2 --- Z9
  Z4 -. one way .-> Z2
  Z8 --- FW2
  Z7 -. signed bundles .-> Z8
  Z4 --- PBS1
  PBS2 -. pull only .-> PBS1
```

Each cluster is a separate Proxmox cluster with its own quorum. A fault or compromise of one cluster does not share a control plane with another. Z6 safety systems are not reachable from any cluster here.

### 6.2 Addressing plan

Use one private block per site, one /24 (or larger) per zone and function. The plan below is a **template**. Replace the first two octets with your allocation. Record the result in NetBox.

Pattern: `10.<site>.<zone-number>.0/24` for services, and `10.<site>.<zone-number+100>.0/24` for out-of-band and management of the same zone.

| Zone | Services subnet | Management subnet | VLAN ID | Notes |
|---|---|---|---|---|
| Z1 Corporate | 10.S.1.0/24 | 10.S.101.0/24 | 101 | Egress proxy, corporate-side MFA. |
| Z2 Evidence | 10.S.2.0/24 | 10.S.102.0/24 | 102 | One way in. No route out except to tape host. |
| Z3 OT DMZ | 10.S.3.0/24 | 10.S.103.0/24 | 103 | Gateway, staging, export relay. |
| Z4 Vital services | 10.S.4.0/24 | 10.S.104.0/24 | 104 | Identity, registers, detection, monitoring, backup. |
| Z5 Operations | As the operator's plan | 10.S.105.0/24 | 105 | Not built here. |
| Z6 Safety | As the operator's plan | none | none | No management route from this estate. |
| Z7 Test and development | 10.S.7.0/24 | 10.S.107.0/24 | 107 | Same software as production, no production data. |
| Z8 Privileged management | 10.S.8.0/24 | 10.S.108.0/24 | 108 | Admin workstations, vault, automation. |
| Z9 Legacy enclave | As the operator's plan | 10.S.109.0/24 | 109 | Not built here. |
| Backup network | 10.S.200.0/24 | - | 200 | PBS traffic only, jumbo frames if the whole path supports them. |
| Cluster network | 10.S.201.0/24 and 10.S.202.0/24 | - | 201, 202 | Two corosync links, one per physical switch. |
| Isolated backup | 10.S.210.0/24 | - | 210 | HN-C only. No route to any other network. Pull is started from here. |

**Rules.** (1) VLANs are an **interim** separation only. The blueprint requires physical or cryptographic separation at the boundaries to Z0, Z1 and Z3, so the firewall pairs are separate hardware. (2) Corosync, backup and migration traffic never share a link with service traffic. (3) The isolated backup network has no gateway.

### 6.3 Naming

Format: `<role>-<nn>.<zone>.<site>.p1.internal`, for example `ipa-01.z4.s01.p1.internal`. Hardware nodes use `pve-<cluster>-<nn>`. Names are lower case, letters, digits and hyphens. NetBox is the source of truth. DNS records are generated from it and held in FreeIPA. No names that reveal the function to the public are used in public DNS (requirement GOV-10: minimise system exposure).

## 7. Virtual machine inventory and storage

### 7.1 Inventory for profile M

Counts are per site. CPU, memory and disk are the starting allocation per VM and are targets to confirm by measurement. A dash means the item is a hardware appliance.

| Name | Zone | Cluster or hardware | vCPU | RAM GB | Disk GB | Class | Count | Components | Notes |
|---|---|---|---|---|---|---|---|---|---|
| fw-* | all boundaries | hardware | - | - | - | A | 2 | BC-04 | OPNsense HA pair per boundary. Bare metal appliances. |
| gw | Z3 | C-DMZ | 4 | 8 | 60 | A | 2 | BC-09 BC-08 BC-10 BC-32 | Guacamole, guacd, Keycloak (gateway) and PostgreSQL. Pair behind a virtual IP. |
| stage | Z3 | C-DMZ | 4 | 8 | 500 | B | 1 | BC-21 BC-33 BC-20 | Import staging and verification. Offline mirror receiver. |
| relay | Z3 | C-DMZ | 2 | 4 | 100 | A | 1 | BC-16 | Export relay to Z2. One-way where a diode is present. |
| ipa | Z4 | C-VITAL | 4 | 8 | 80 | A | 2 | BC-05 | FreeIPA servers with DNS and CA. Third replica in the isolated enclave. |
| time | Z4 | hardware (HN-E) | - | - | - | A | 2 | BC-06 | Chrony on time servers. |
| vault | Z8 | C-MGMT | 2 | 4 | 40 | A | 3 | BC-07 | OpenBao Raft. One member per node. |
| reg | Z4 | C-VITAL | 4 | 8 | 500 | A | 1 | BC-20 BC-21 | Registry and OS repository replica. |
| nb | Z4 | C-VITAL | 4 | 8 | 100 | A | 1 | BC-11 BC-10 BC-32 | NetBox. |
| wzi | Z4 | C-VITAL | 8 | 32 | 1000 | B | 3 | BC-12 | Wazuh indexer nodes. |
| wzm | Z4 | C-VITAL | 4 | 16 | 200 | B | 2 | BC-12 | Wazuh manager nodes. |
| wzd | Z4 | C-VITAL | 2 | 8 | 40 | C | 1 | BC-12 | Wazuh dashboard. |
| mal | Z4 | C-VITAL | 16 | 64 | 4000 | B | 1 | BC-13 | Malcolm server. |
| mon | Z4 | C-VITAL | 4 | 16 | 500 | B | 2 | BC-14 BC-15 | Prometheus, Alertmanager and Grafana per cluster. |
| evid | Z2 | hardware (HN-B class) | - | - | - | B | 2 | BC-17 | SeaweedFS pair on dedicated nodes. |
| auto | Z8 | C-MGMT | 4 | 8 | 100 | B | 1 | BC-18 BC-23 BC-31 | Runner, Semaphore, rulebook, Oxidized and Batfish. |
| forge-r | Z8 | C-MGMT | 2 | 4 | 200 | B | 1 | BC-19 | Read-only forge replica. |
| paw | Z8 | hardware (HN-G) | - | - | - | B | 2 | BC-25 | Admin workstations. |
| hunt | Z4 | C-VITAL | 4 | 16 | 500 | C | 1 | BC-24 | Velociraptor. |
| case | Z4 | C-VITAL | 2 | 8 | 100 | C | 1 | BC-27 | DFIR-IRIS. |
| docs | Z4 | C-VITAL | 2 | 4 | 50 | C | 1 | BC-28 | Static documentation site. |
| chat | Z4 | C-VITAL | 2 | 8 | 100 | C | 1 | BC-29 | Matrix Synapse and Element. |
| egress | Z1 | corporate platform | 2 | 4 | 50 | C | 2 | BC-26 BC-31 | Squid, Unbound and OpenCanary. |
| kc-corp | Z1 | corporate platform | 2 | 4 | 40 | C | 1 | BC-08 | Corporate-side MFA. |
| forge | Z7 | C-TEST | 4 | 8 | 500 | C | 1 | BC-19 | Forge master. |
| ci | Z7 | C-TEST | 8 | 16 | 500 | C | 1 | BC-19 BC-20 BC-33 | CI runner, image builds and bundle signing. |
| sensor-* | Z3, Z4, Z5 | hardware (HN-D) | - | - | - | B | 3 | BC-13 | Hedgehog sensors on mirror ports. |
| pbs-1 | Z4 | hardware (HN-B) | - | - | - | A | 1 | BC-02 | Primary PBS. |
| pbs-2 | Z8 (isolated) | hardware (HN-C) | - | - | - | A | 1 | BC-02 | Isolated PBS with tape. |

### 7.2 Service classes

| Class | Members | Restore target (RTO) | Data loss allowed (RPO) | Backup rule |
|---|---|---|---|---|
| A | Identity, time, naming, registers, secrets, gateway, backups, firewalls, collector | 1 hour | 5 minutes (replicated storage, HA restart) | Tier-0 hourly backup |
| B | Detection, monitoring, evidence, automation, forge replica, sensors | 4 hours | 1 hour | Every 4 hours |
| C | Dashboards, documentation, case management, chat, hunt, test and development | 8 hours | 24 hours | Daily |
| D | Whole estate from bare metal with no running service | 24 hours | 24 hours for B and C, 1 hour for A | Not applicable |

The RPO for Class A is met by two mechanisms: ZFS storage replication to another node every 5 minutes (for fast restart after a node failure) and a PBS backup every hour (for corruption or compromise). Class B and C use backup only.

### 7.3 Storage design

- **Hypervisor boot:** ZFS mirror on two small SSDs.
- **Guest storage:** ZFS pool of mirrored NVMe pairs, compression on (lz4 or zstd), no deduplication (memory cost). Replication to a second node for Class A.
- **Backup storage (PBS):** ZFS on all-flash with a special device for metadata if the pool uses spinning disks for capacity.
- **Evidence (Z2):** SeaweedFS on its own nodes, not on the guest storage. No shared storage between clusters.
- **No shared SAN.** A shared array is a shared fault. ZFS replication and live migration give most of what a SAN gives with fewer parts (decision BD-01).
- **Encryption:** guest disks are encrypted at the hypervisor with ZFS native encryption, keys held by OpenBao and a sealed paper copy. PBS backups use client-side encryption with a key kept offline.

## 8. Bare-metal and cluster build

### 8.1 Prerequisites kept offline and per site

1. Signed ISO bundle for Proxmox VE and PBS, and the matching offline repository snapshot (BC-22).
2. Answer files, one per node, generated from NetBox (template below).
3. A build station in Z8 that serves answer files over HTTPS and holds a TFTP and HTTP boot service, or a USB stick holding the same ISO with the answer file embedded.
4. Redfish credentials for each node in OpenBao (sealed paper copy as the break-glass path).
5. A written wiring list from NetBox.

### 8.2 Steps (RB-01)

```text
1  Set BIOS: UEFI, Secure Boot on, TPM on, hardware RAID off, virtualization on.   (Redfish script)
2  Mount installer ISO (virtual media) or PXE boot.
3  Installer fetches its answer file by node serial number and installs to the ZFS mirror.
4  First boot: Ansible bootstrap role runs (SSH key from OpenBao CA, repos pointed at the local mirror,
   NTP to the local time servers, hardening, exporters, agent, backup client).
5  Join the cluster (new cluster: create it; existing: join using a one-time token).
6  Create storage replication jobs and HA group membership according to NetBox.
7  Register the node in NetBox as active. Run acceptance test AT-01 checks.
```

### 8.3 Answer file template

```toml
[global]
keyboard = "en-us"
country = "au"
fqdn = "pve-cmgmt-01.z8.s01.p1.internal"
mailto = "ops@p1.internal"
timezone = "UTC"
root-password-hashed = "<hash from OpenBao, rotated at first boot>"
root-ssh-keys = ["<ssh CA-signed key or break-glass public key>"]

[network]
source = "from-answer"
cidr = "10.1.108.11/24"
dns = "10.1.4.10"
gateway = "10.1.108.1"
filter.INTERFACE = "eno1*"

[disk-setup]
filesystem = "zfs"
zfs.raid = "raid1"
disk-list = ["sda", "sdb"]

[first-boot]
source = "from-url"
ordering = "fully-up"
url = "https://build.z8.s01.p1.internal/first-boot/pve-cmgmt-01"
```

This template follows the structure documented for the Proxmox automated installer (K for exact key names: Please confirm at time of deployment). The `first-boot` hook starts the bootstrap role.

### 8.4 Cluster rules

- Three nodes per cluster where possible. Two nodes plus a quorum device (a small Debian VM or a Raspberry Pi class device placed in a different failure domain) otherwise.
- Two corosync links on separate switches.
- Never place both nodes of an application pair on the same host (anti-affinity rule in HA).
- HA recovery policy: restart on another node. Fencing by hardware watchdog.
- Guests marked *protected* in Proxmox cannot be removed by an accidental click.
- Management web interface and API reachable from Z8 only.

## 9. Golden image and virtual machine build

### 9.1 Golden image

One image serves every guest. Roles are applied after the clone. Build steps (RB-03):

```text
1  Take the official AlmaLinux 10 GenericCloud image (checksum and signature verified; taken in at the media station).
2  Boot it offline in the build VM with the pinned repository snapshot as the only source.
3  Apply the hardening role: SELinux enforcing, CIS-style profile through SCAP Security Guide, auditd rules,
   nftables default deny, sshd settings (certificates only, no passwords), chrony to local servers,
   Podman and Quadlet, node exporter, Fluent Bit, Wazuh agent (not enrolled), proxmox qemu guest agent.
4  Remove machine identity (machine-id, SSH host keys, cloud-init state).
5  Scan: OpenSCAP report, vulnerability scan against the snapshot. No high or critical findings.
6  Convert and sign: qcow2, SHA-256, signature by the pipeline key (cosign blob or minisign).
7  Import to each cluster as a template. Keep the last two templates.
```

Rebuild monthly with the new repository snapshot, and on demand for an emergency patch.

### 9.2 Creating a VM (RB-02)

1. Ansible reads the VM definition from NetBox (name, zone, class, CPU, memory, disk, roles).
2. It clones the template, resizes the disk, attaches the cloud-init ISO (hostname, static address, SSH CA public key).
3. It starts the VM and waits for SSH.
4. It runs the roles named in the inventory. Services start under systemd (Quadlet) or as packages.
5. It enrols the host with FreeIPA, Wazuh and Prometheus, adds it to the backup job and records it in NetBox.

### 9.3 Container standard

- One Quadlet file per container, stored in Git and deployed to `/etc/containers/systemd/`.
- Image reference by digest from the local registry. A policy file refuses unsigned images.
- Rootless where the application allows. SELinux labels on volumes (`:Z`).
- Health checks defined. `Restart=always` with a start limit.
- No auto-update. Image change is a Git change.

## 10. Backup and recovery design

### 10.1 Copies (the 4/3/2/1 model)

| Copy | Where | Medium | Written by | Protection | Purpose |
|---|---|---|---|---|---|
| 1 live | Production guest storage | ZFS NVMe | - | Replication to a second node (Class A) | Service |
| 2 local | PBS primary (HN-B) | All-flash ZFS | PVE backup jobs | Separate network, client-side encryption, verify weekly | Fast restore |
| 3 isolated | PBS isolated (HN-C) | ZFS (hard disk or flash) | **Pulls** from PBS primary | No inbound path. Pull started from HN-C. ZFS snapshots held. No credentials for HN-C stored anywhere in production | Restore after compromise of production or PBS primary |
| 4 offline | LTO-9 WORM and rewritable tapes | Tape | PBS tape jobs on HN-C | Cartridges leave the library to a fireproof safe, second site | Last resort, evidence |
| 5 file level | restic repository on append-only rest-server | Disk | Scheduled jobs | Separate credentials, append-only | Appliance configs, secrets, anything outside PBS |

The model meets *four copies, three media types (flash, disk, tape), two sites (tape and a second PBS pull replica at the second site), one offline* when tape is rotated off-site (profile M with off-site vault, or profile L).

### 10.2 Schedules

- Class A: backup hourly to PBS primary (retain 24 hourly, 14 daily, 8 weekly, 12 monthly). Pull to isolated PBS every 4 hours. Tape weekly.
- Class B: every 4 hours. Pull nightly. Tape weekly.
- Class C: daily. Pull nightly. Tape monthly.
- Verify: every snapshot verified once after 7 days, then re-verified every 30 days.
- A backup older than twice its schedule raises an alert.

### 10.3 Restore order

Rebuild by tier. Within each tier the restore order is taken from NetBox dependency data, so that a VM never starts before the services it needs.

| Tier | What | Order |
|---|---|---|
| R0 | Hardware, network, firewalls | Rebuild from answer files and config.xml (RB-01, RB-13) |
| R1 | Time, secrets, identity | chrony, OpenBao, FreeIPA (RB-09, RB-15, RB-16) |
| R2 | Registers, registry, repositories, backup | NetBox, Zot, repository mirror, PBS |
| R3 | Gateway, detection, monitoring, automation | Guacamole, Wazuh, Prometheus, runner |
| R4 | Everything else | Class C and test |

### 10.4 Fast restore techniques

1. **Live restore.** PBS can start the VM as soon as the first blocks arrive, then fetch the rest in the background. Use it for Class A and B. Not for databases where the first slow reads would cause timeouts: test per service.
2. **Restore in parallel,** limited by the backup network (25 GbE). Do not restore more VMs than the datastore's read speed can feed.
3. **Keep the last Class A backup on the PVE nodes' local storage** using replication, so a node loss never needs a backup restore.
4. **Never restore to the same broken host.** Rebuild the node first (RB-01), then restore.
5. **Restore to a new name first** when compromise is suspected, test, then switch.
6. **Practise monthly** with a random VM (RB-18). Practise quarterly with a whole class (AT-06).

### 10.5 Immutability, stated honestly

Reports found during research say that a regular PBS datastore has no true immutable mode, that S3 immutability for PBS was being discussed but was not implemented, and that the recommended defence against ransomware is a separate PBS behind a firewall that pulls from the primary. This build therefore relies on *distance and direction* rather than on a feature: the isolated PBS pulls, tape is physically removed and WORM tape cannot be rewritten. Test this with AT-20 and re-check the PBS release notes at every upgrade. If a later release adds verified immutability, add it as a further layer.

## 11. Patching design

### 11.1 Principles

1. **Nothing updates itself.** Automatic update agents are off. All change arrives through a dated snapshot.
2. **One snapshot, three rings.** The same bytes go to ring0 (Z7 and test VMs), ring1 (a pilot of each role in production), ring2 (the rest). A ring is a symbolic link on the repository server (`ring0`, `ring1`, `ring2`) pointing to a dated directory. Promotion moves the link. Roll-back moves it back.
3. **Backup first, then patch.** Every ring starts with a PBS backup of each host and verifies that it exists.
4. **Rolling.** Pairs and clusters patch one member at a time. Never two members of a quorum together.
5. **Automated tests gate promotion.** The post-patch checks in 11.3 must pass on ring0 before ring1, and on ring1 before ring2, with a soak time between.
6. **Emergency path.** A critical vulnerability skips the monthly calendar. The target is applied within 72 hours of the package being available (TB-13).

### 11.2 Monthly cycle

| Day | Step | Where | Tool |
|---|---|---|---|
| Week 1, day 1 | Fetch Proxmox, PBS and Debian updates at the media station | Z0 media station | proxmox-offline-mirror (BC-22) |
| Week 1, day 1 | Fetch AlmaLinux and other repositories | Z0 media station | reposync and createrepo_c (BC-21) |
| Week 1, day 2 | Scan, sign, create the bundle | Z7 | Bundle tooling (BC-33), Trivy, grype |
| Week 1, day 3 | Import to staging and verify signatures | Z3 | RB-17 |
| Week 1, day 3 | Rebuild golden image | Z7 | RB-03 |
| Week 1, day 4 | Ring0 patch and tests | Z7 | RB-10 |
| Week 2, day 1 | Ring1 patch (pilot) | Production | RB-10 |
| Week 2, day 4 | Ring2 patch | Production | RB-10, RB-11 |
| Week 3 | Firewall and appliance updates when released (OPNsense twice a year) | Boundaries | RB-13 method on the spare unit first |
| Week 4 | Review: report, exceptions register, next month's plan | Z8 | Register in NetBox |

### 11.3 Post-patch checks

- All hosts report the expected snapshot date.
- Every service's health check passes. Prometheus has no new critical alerts for 30 minutes.
- Backups still succeed and verify (one test backup per host).
- Time offset under 1 ms against the local servers.
- FreeIPA replication healthy. OpenBao unsealed. Wazuh agents connected.
- Evidence ingestion lag under 60 seconds.

### 11.4 Platform specifics

- **Proxmox VE node:** migrate guests off with live migration, apply updates, reboot, check cluster and replication, migrate back. One node at a time. Target 20 minutes per node.
- **Proxmox Backup Server:** patch the isolated PBS first (it has no production dependency), then the primary in a window with no backup running.
- **Kernels:** a new kernel is not installed on a ring until the previous ring has run it for the soak time. Keep the previous kernel installed. Where a newer kernel breaks older hardware, pin the older kernel with the proxmox-boot-tool pin command (K for syntax: Please confirm at time of deployment) until the lab confirms the new one (known issue KI-01).
- **Guest OS:** `dnf update` against the ring's repository. Services restart through `needs-restarting`. A reboot is scheduled per host in rolling order.
- **Containers:** new image digest in Git, scanned and signed, pulled from the registry, Quadlet restart.
- **OPNsense:** upgrade the standby unit, test, fail over, upgrade the other unit.
- **Live kernel patching (optional, proprietary):** see PR-11. Use it only for Class A hosts where a reboot is not acceptable between windows.

### 11.5 Fast patching in numbers

| Step | Why it is fast |
|---|---|
| One download per month | The estate shares one snapshot. No host reaches outside. |
| Backup before patch | Incremental PBS jobs take under 2 minutes. |
| Parallel rings | Hosts patch in parallel inside a ring up to the limit that keeps redundancy. |
| Live migration | Proxmox nodes patch without guest downtime. |
| Roll-back is a restore | Or a VM snapshot for the first 24 hours. |

## 12. Time budgets

These are **targets** for planning, derived from the design (flash storage, incremental backup, live restore, parallel work). Each has an acceptance test that produces a measured value. Replace the targets with measurements after the lab build. Do not quote them as guarantees.

| ID | Activity | Target | Assumptions | How it is achieved | Test |
|---|---|---|---|---|---|
| TB-01 | Install a bare-metal Proxmox node from power on to cluster joined | 30 minutes | Answer file ready, 25 GbE link, local mirror, Redfish virtual media or PXE | Automated installer then join playbook | AT-01 |
| TB-02 | Create a new VM from the golden template | 5 minutes to login, 10 minutes to service ready | Local template storage, cloud-init ISO from Ansible | Linked or full clone on ZFS then role run | AT-02 |
| TB-03 | Rebuild golden image | 60 minutes | Local snapshot mirror | Scripted build, test boot, scan, sign | AT-03 |
| TB-04 | Full backup of a 100 GB VM, first run | 15 minutes | 10 GbE or better, PBS on SSD | PBS chunked backup | AT-04 |
| TB-05 | Incremental backup of the same VM | Under 2 minutes | Dirty bitmap kept (VM not restarted) | PBS dirty bitmap tracking | AT-04 |
| TB-06 | Restore a 100 GB VM and start it | Under 5 minutes to running, 20 minutes to complete | 25 GbE, PBS on SSD | PBS live restore | AT-05 |
| TB-07 | Restore the full Class A set (about 14 VMs) | Under 1 hour to running | Parallel restore from PBS | Scripted restore order from NetBox | AT-06 |
| TB-08 | Restore the whole estate (about 40 VMs) onto rebuilt hardware | Under 24 hours | Nodes rebuilt in parallel, backup from isolated PBS or tape | Sections 8 and 10 | AT-07 |
| TB-09 | Restore from LTO tape | About 360 MB/s native (K): 1 TB in about 50 minutes after the cartridge is loaded | LTO-9 library, SAS HBA | PBS tape restore | AT-08 |
| TB-10 | Patch one VM through a ring | Under 15 minutes including backup | Repository snapshot local | Ansible dnf update then reboot | AT-09 |
| TB-11 | Patch a Proxmox node | 20 minutes per node | Guests migrate live | Rolling update | AT-10 |
| TB-12 | Patch the whole production ring | Under 4 hours | Rolling in parallel across clusters | Ring plan | AT-11 |
| TB-13 | Critical CVE emergency patch | Applied within 72 hours of the package being available | Snapshot made and imported | Emergency path in section 11 | AT-12 |
| TB-14 | Rebuild a firewall from config | 30 minutes | Spare appliance ready | Restore config.xml | AT-13 |
| TB-15 | Rebuild identity (all FreeIPA replicas lost) | 2 hours | Backup restore and replica rebuild | Procedure in RB-09 | AT-14 |

**Where the time goes in a full rebuild (TB-08).** Hardware nodes rebuild in parallel (30 minutes). Identity, time and secrets restore first (about 2 hours including checks). Class A completes in under 1 hour of restore time, Class B and C in the remaining hours, mostly limited by datastore read speed. Allow time for checks and human decisions: the 24-hour target assumes the isolated PBS holds the data. A tape-only rebuild adds the cartridge handling and read time (TB-09).

## 13. Acceptance tests

Run these in the lab (profile S) before the first production build, then on the schedule in the runbooks. Each produces a measured value stored as evidence in Git. They add to the Pattern One tests T01 to T31 (see section 16.4).

| ID | Test | Method | Pass |
|---|---|---|---|
| AT-01 | Bare-metal node install time | Wipe a spare node and run RB-01 timing it. | Joined within 30 minutes (TB-01) |
| AT-02 | VM clone time | Run RB-02 ten times. | Median 5 minutes or less to login |
| AT-03 | Golden image rebuild | Run RB-03 offline. | Under 60 minutes, scan with no high findings, signed |
| AT-04 | Backup speed | Full then incremental of a 100 GB VM. | First 15 minutes or less, incremental under 2 minutes |
| AT-05 | Single VM restore | Restore with live restore, compare checksums. | Running within 5 minutes, checksums match |
| AT-06 | Class A restore | Delete all Class A VMs in the lab. Run RB-06. | All running in under 1 hour |
| AT-07 | Whole estate rebuild | Quarterly exercise in the lab or an agreed window. | Under 24 hours, FT-03 passes |
| AT-08 | Tape restore | Restore from a cartridge on a different drive. | Dataset reads and verifies |
| AT-09 | VM patch | Apply a ring on one VM. | Under 15 minutes, no alert |
| AT-10 | Node patch | Rolling patch of one cluster. | No guest downtime beyond migration, 20 minutes per node |
| AT-11 | Production ring | Run RB-10 for ring2. | Under 4 hours |
| AT-12 | Emergency patch | Practice with a recent minor update. | Applied in 72 hours or less including test |
| AT-13 | Firewall rebuild | Replace a unit from config. | Traffic passes in 30 minutes |
| AT-14 | Identity rebuild | Remove all but the isolated replica. | Domain healthy in 2 hours |
| AT-15 | Isolation enact | Enact L1 then L2 in the lab. | Rule set active, flows blocked as listed, reversible only from Z8 |
| AT-16 | Seal and unseal | Seal all members then unseal using three shares. | Cluster active within 30 minutes |
| AT-17 | Time failure | Remove GNSS for 30 minutes. | Offset within 1 ms of peers |
| AT-18 | Bundle import | Corrupt one file in a bundle. | Import refused |
| AT-19 | No outside route | Block egress from all zones for 90 days of simulated time (or 7 days real) in the lab. | All services up, no failures from missing outside services (FT-02) |
| AT-20 | Immutability check | Try deleting a snapshot on HN-C and an object in Z2 with credentials from the primary. | Both are refused |

## 14. Runbook hooks

Each hook is the **contract** for one runbook: its inputs, outputs, components and linked tests. A runbook generator can create the runbook from the hook, the per-component facts in section 16 and the steps in sections 8 to 11. Use the same identifiers in the runbook.

**Runbook template.** Every generated runbook should contain: purpose; who may run it and who approves; inputs (from the table); preconditions (backup exists, quorum healthy, hold flag state); numbered steps (taken from sections 8 to 11 and the component's recovery text); checks after each step; back-out; outputs and evidence to store; linked test; time target; contacts. Printed copies exist for every site and are independent of the systems being recovered.

| ID | Runbook | Inputs | Outputs | Components | Time budget and test |
|---|---|---|---|---|---|
| RB-01 | Build a bare-metal Proxmox node | node name, role, cluster, management IP, disks, answer file path | a joined node in NetBox status active | BC-01 BC-21 BC-22 BC-18 | TB-01 AT-01 |
| RB-02 | Create a VM from the golden template | vm name, zone, class, cpu, ram, disk, roles | running VM registered in NetBox and backup job | BC-03 BC-18 BC-02 | TB-02 AT-02 |
| RB-03 | Rebuild the golden image | snapshot date | new template ID and scan report | BC-03 BC-25 BC-21 | TB-03 AT-03 |
| RB-04 | Start a backup job and verify | vm id or group, namespace | backup ID and verify result | BC-02 | TB-04 AT-04 |
| RB-05 | Restore one VM | vm id, backup time, target node, live restore yes or no | running VM and a test result | BC-02 | TB-06 AT-05 |
| RB-06 | Restore Class A | site, backup time | all Class A VMs running | BC-02 BC-18 | TB-07 AT-06 |
| RB-07 | Full estate rebuild | site, backup source (isolated PBS or tape) | estate running per recovery tier | All | TB-08 AT-07 |
| RB-08 | Tape restore | cartridge label, datastore, snapshot | datastore populated | BC-02 | TB-09 AT-08 |
| RB-09 | Rebuild identity | which replicas are lost | a healthy domain | BC-05 BC-07 BC-06 | TB-15 AT-14 |
| RB-10 | Patch a ring | ring, snapshot date | patched hosts and report | BC-21 BC-22 BC-18 BC-02 | TB-10 TB-12 AT-09 AT-11 |
| RB-11 | Patch a Proxmox node | node | patched node | BC-01 BC-22 | TB-11 AT-10 |
| RB-12 | Emergency patch | CVE ID, affected packages | patched hosts | BC-21 BC-18 | TB-13 AT-12 |
| RB-13 | Replace a firewall | boundary, which unit | restored pair | BC-04 | TB-14 AT-13 |
| RB-14 | Enact isolation level | L1, L2 or L3, reason, approvers | rule set enabled, test results | BC-04 BC-18 BC-23 | AT-15 |
| RB-15 | Unseal OpenBao | custodians, share count | unsealed cluster | BC-07 | AT-16 |
| RB-16 | Rotate time source | new source | time check results | BC-06 | AT-17 |
| RB-17 | Import a release bundle | bundle path | verified, imported content | BC-33 BC-20 BC-21 | AT-18 |
| RB-18 | Restore test (monthly) | random VM, target | restore time and checksum result | BC-02 | AT-05 |

## 15. Proprietary recommendations

Open source meets most of this build. These items are where it does not, or where a purchase buys speed or support. *Required* means the pattern is materially weaker without it. Prices are not given. Product names are examples (K): Please confirm at time of deployment their current availability and support for the pinned versions.

| ID | Item | Why | Recommendation | Open alternative | Need |
|---|---|---|---|---|---|
| PR-01 | Proxmox VE and PBS subscription | Access to the stable enterprise repositories and support tickets. Unsubscribed repositories carry no stability guarantee. The offline mirror tool still needs a subscription key at the media station. | Proxmox Basic or Standard subscription per CPU socket on every PVE and PBS node. Use Standard on Class A clusters. | Community subscription | Required for production. Optional in the lab. |
| PR-02 | Server hardware family | A single family reduces spares, firmware and skills overhead. Redfish and virtual media make bare-metal builds faster. | Dell PowerEdge or HPE ProLiant (iDRAC or iLO with Redfish). Lenovo ThinkSystem is equivalent. | Supermicro (less consistent firmware tooling, K) | Required. |
| PR-03 | Perimeter firewall appliances | Open source firewall software needs reliable hardware, and support for stable updates. | Deciso DEC series with OPNsense Business subscription, two per boundary, plus a cold spare. | Generic servers with Intel NICs, which gives a spares risk | Required for the physical boundaries. |
| PR-04 | Data diode or one-way gateway | A software-only one-way path is not a physical guarantee. | Waterfall Security or Owl Cyber Defense hardware diode on the Z3 to Z2 evidence path and on the Z6 tap path where the risk assessment requires it. | A simple optical transmit-only link with a UDP-based sender (lower assurance, K) | Optional. Required where the regulator or the risk owner demands physical one-way. |
| PR-05 | LTO tape library and media | Tape is the offline, air-gapped, cheapest per terabyte and it does not share credentials with the network. WORM cartridges give a true write-once copy. | LTO-9 library (IBM, HPE or Quantum) with SAS connection, plus LTO-9 WORM for evidence. Barcode labels and a fireproof off-site safe. | Removable disk datastore on PBS (lower assurance) | Required for the offline copy. |
| PR-06 | GNSS time server with holdover | A clean time source is needed for logs, certificates and Kerberos. Holdover keeps time under isolation. | Meinberg, Microchip SyncServer or Trimble with OCXO or rubidium holdover, two units. | Hardware PPS GPS card in a server (lower assurance) | Required. |
| PR-07 | Windows Server, Active Directory and client licences | Windows OT hosts and some SCADA products require Active Directory and Windows. FreeIPA cannot replace that. | Microsoft Windows Server Datacenter for the PVE Windows guests where used. Run a separate AD forest inside Z4 and trust nothing from corporate. | None | Only where the OT estate depends on Windows. |
| PR-08 | Windows application control | No open source allow-listing exists for Windows OT hosts. | Windows App Control for Business (WDAC) in audit mode first, then enforce. AppLocker where WDAC is not possible. | Third-party allow-listing products (Airlock Digital, K) | Required for Windows hosts. |
| PR-09 | Windows and server endpoint protection that works offline | Wazuh gives detection and file integrity but not full behavioural prevention on Windows. | An on-premises-managed endpoint protection product with an offline update mirror, for example ESET PROTECT On-Prem or Trellix ePO On-Prem. Test that it runs 90 days with no outside route (FT-02). Avoid products that need a cloud console to work. | Microsoft Defender with the offline update package (limited management without a cloud) | Required for Windows servers. |
| PR-10 | Windows and bare-metal image backup | PBS backs up VMs and Linux hosts. It has no client for Windows bare metal. | Veeam Agent for Windows with a Veeam hardened Linux repository, or the full Veeam platform if the customer already runs it. Veeam also supports Proxmox VE as an option. | Windows Server Backup to a share, with lower assurance | Required where Windows runs on bare metal. |
| PR-11 | Kernel live patching | Reboot-free patching shortens the patch window on Class A hosts. | TuxCare KernelCare for AlmaLinux 10 (K, check support for the exact kernel). The service needs a patch mirror that works offline. | Reboot in rolling windows (the default) | Optional. |
| PR-12 | Hardware security module | Auto-unseal of OpenBao and protection of the offline CA root. | A network or USB HSM (Thales, Entrust or YubiHSM 2). Check that the OpenBao version supports the PKCS#11 interface you buy (K). | Shamir shares held by custodians (the default) | Optional. |
| PR-13 | FIDO2 security keys | Phishing-resistant MFA for the gateway, Keycloak and admin logins. | YubiKey 5 series or Nitrokey 3, two per user, plus spares. | Platform passkeys on managed devices | Required. |
| PR-14 | Vendor support for open source | Staff time and incident response speed. | Optional support contracts for AlmaLinux (TuxCare or a partner), Wazuh, Malcolm and OpenSearch from their vendors. Decide by risk. | Community support only | Optional. |

## 16. Build specification by component

### 16.1 Blueprint building blocks to build components

| SB | Building block | Blueprint core | Build components |
|---|---|---|---|
| SB-01 | Governance, risk and exercise tracker | CISO Assistant Community Edition | BC-35 |
| SB-02 | Source-of-truth registers | NetBox Community | BC-10 BC-11 |
| SB-03 | Asset discovery and passive inventory | Malcolm and Hedgehog sensors (Zeek asset views), Wazuh syscollector, osquery | BC-13 BC-30 |
| SB-04 | Zone firewall and flow enforcement | OPNsense (HA pair per boundary) | BC-04 |
| SB-05 | Network configuration backup, validation and drift | Oxidized (config backup to Git), Batfish (supported network OSes), OPA/Conftest | BC-11 BC-31 |
| SB-06 | Switching, physical separation and one-way transfer | Existing managed switches under Oxidized and Ansible. Optional SONiC or Open vSwitch on supported white-box. | BC-36 |
| SB-07 | Remote access gateway | Apache Guacamole (HA pair in Z3) with guacd, session recording on | BC-09 |
| SB-08 | Gateway identity: phishing-resistant MFA and FIDO2 registry | Keycloak (dedicated instance for the gateway, not the corporate IdP) | BC-08 BC-10 |
| SB-09 | Time-bound grants and approvals | Composition: Forgejo issues for requests, Keycloak group membership with expiry, an Ansible job that applies and revokes | BC-09 BC-10 |
| SB-10 | Vital directory and authentication | FreeIPA (Linux and OT-light estates) or Samba AD DC (Windows-dependent estates), replicated inside Z4 | BC-05 |
| SB-11 | Time service | chrony with a GNSS receiver and a holdover oscillator. linuxptp where PTP is needed | BC-06 |
| SB-12 | Naming (DNS) | FreeIPA integrated DNS (OM1) or Knot DNS with Unbound resolvers (OM2 and above) | BC-05 |
| SB-13 | Secrets, break-glass and certificate authority | OpenBao (vault) plus step-ca or OpenBao PKI. SOPS with age for Git-stored secrets. Printed Shamir shares for break-glass. | BC-05 BC-07 |
| SB-14 | Vendor licence and activation services | Host vendor licence managers inside Z4. Record each in NetBox with expiry. Test under isolation. | BC-37 |
| SB-15 | Privileged admin workstation and management plane | Hardened Debian, AlmaLinux or Rocky Linux image built with mkosi or osbuild. LUKS. SSSD passkey logon. Client access to Z8 only. | BC-34 |
| SB-16 | Corporate-side MFA and tiered admin | Keycloak or privacyIDEA in front of corporate Linux, SSH and web admin. OpenBao SSH CA for short-lived admin certificates. Wazuh reports logon paths. | BC-08 |
| SB-17 | Network sensing | Malcolm with Hedgehog sensors. Suricata and Zeek with ICS protocol parsers (ICSNPP, ACID). Arkime for full packet capture. | BC-13 |
| SB-18 | Host telemetry, detection and search | Wazuh (manager, agents) with OpenSearch. osquery for queries. Sigma rules converted to Wazuh and OpenSearch. | BC-12 |
| SB-19 | Log transport and write-once evidence store | Vector or Fluent Bit to a collector, then F5 through the export relay to Z2. Store: SeaweedFS S3 with Object Lock (compliance mode), or Ceph RGW with Object Lock, or OpenZFS with snapshots and holds. | BC-16 BC-17 |
| SB-20 | Metrics, SLI, SLO and alerting | Prometheus, Alertmanager, Grafana. Sloth, Pyrra or OpenSLO to generate rules from SLI specs. Blackbox, chrony and certificate exporters. | BC-14 BC-15 |
| SB-21 | Level trigger engine | Event-Driven Ansible (ansible-rulebook) reading Wazuh, Alertmanager and webhooks. Actions: disable account, set hold flag, suspend grants, tighten firewall set, open review issue. | BC-14 BC-23 |
| SB-22 | Hunt and forensic collection | Velociraptor server inside Z4 with offline collectors. Arkime and Zeek for network retro-hunt. | BC-24 BC-30 |
| SB-23 | Configuration baselines and compliance scanning | OpenSCAP with SCAP Security Guide profiles. Ansible hardening roles. Lynis. Goss or testinfra for assertions. | BC-12 BC-25 |
| SB-24 | Application allow-listing and execution control | Linux: fapolicyd, SELinux or AppArmor, kernel IMA where supported. | BC-25 |
| SB-25 | Vulnerability scanning and patch orchestration | Greenbone Community for authenticated and passive-friendly scans. Trivy, grype and OSV-Scanner for images and packages. Local OS mirror (SB-31). Ansible for patching. | BC-12 BC-21 |
| SB-26 | Server protection parity | Wazuh with auditd, ClamAV, YARA, Sigma. Falco for containers. File integrity monitoring with AIDE. | BC-12 |
| SB-27 | Isolation control plane | OPNsense pre-bound rule sets for L1 to L3, Ansible playbooks run from Z8, a one-way state beacon, scripted verification probes, OpenBao control groups or a protected branch for two-person reversal. | BC-04 BC-07 BC-23 |
| SB-28 | Backup engine | restic with rest-server in append-only mode. Kopia or BorgBackup as alternatives. Bareos where tape is used. | BC-02 |
| SB-29 | Immutable and offline media | Isolated backup host with OpenZFS snapshots and holds, pull-only. LTO tape with LTFS. Rotated removable disks. 4/3/2/1 mapping. | BC-02 BC-17 |
| SB-30 | Rebuild, imaging and spares | Image build with mkosi, osbuild or diskimage-builder. Bare metal with MAAS, Tinkerbell or Foreman. Imaging with ReaR or Clonezilla. Virtual platform with Proxmox VE or KVM and libvirt. | BC-01 |
| SB-31 | Staging, offline mirror and artefact intake | Zarf or Hauler for air-gap bundles. Harbor or Zot as OCI registry. aptly, Pulp or Foreman for packages. Media station with ClamAV, YARA and hashes. | BC-20 BC-21 BC-22 BC-33 |
| SB-32 | Supply-chain integrity, SBOM and licence scan | cosign with locally managed keys, syft, grype, Dependency-Track, ScanCode toolkit or ORT, minisign or gpg. | BC-20 BC-33 |
| SB-33 | Dependency and isolation soak harness | nftables egress block on a replica, Ansible, Prometheus exporters for certificate expiry, time offset, licence expiry, mirror capacity and disk. | BC-18 |
| SB-34 | Out-of-band communications and printed packs | Asterisk or FreePBX for on-site telephony. Matrix (Synapse) on-site for messaging. Documents built as PDF with typst or pandoc. Printed per site. | BC-29 |
| SB-35 | Incident reporting and case management | Request Tracker or GLPI as an independent instance in Z4. DFIR-IRIS for case work. | BC-27 BC-29 |
| SB-36 | Documentation and playbook store | MkDocs or BookStack with offline PDF export. Content in Git. | BC-28 |
| SB-37 | Egress control and server default-deny | Squid explicit proxy with allow-list, Unbound response policy zones, host and firewall nftables, ntopng or Zeek on egress. | BC-26 |
| SB-38 | Data discovery, minimisation and detection of misuse | Microsoft Presidio and ripgrep or YARA scanners for discovery. Canarytokens or OpenCanary honeytokens. Share inventory scripts. | BC-31 |
| SB-39 | Encryption and key separation | LUKS and gocryptfs or age. Application-level encryption for sensitive datasets. Keys held in OpenBao in a separate trust domain. | BC-07 |
| SB-40 | Source control and pipeline | Forgejo with Actions runner, or Woodpecker CI. Replica in Z8 receives signed bundles for in-estate apply. | BC-19 |
| SB-41 | Automation runner and infrastructure as code | Ansible with ansible-navigator and execution environments. Semaphore UI for UI-driven teams. OpenTofu for infrastructure where used. | BC-18 |
| SB-42 | Policy-as-code and CI checks | OPA with Conftest, yamllint, ansible-lint, jsonschema, custom Python for CK-01 to CK-14. | BC-18 |
| SB-43 | Evidence store and reporting | Signed evidence commits in Git, OpenSearch for test output, Grafana for SLI, typst or pandoc for evidence packs. | BC-15 BC-17 |
| SB-44 | Platform and operating system | Debian stable, AlmaLinux or Rocky Linux on bare metal or KVM with libvirt or Proxmox VE. Podman with systemd for services. Kubernetes only at OM3 and above where skills exist (k3s, RKE2 or Talos). | BC-01 BC-03 BC-32 |
| SB-45 | Physical, port and removable-media control | USBGuard and udev policy on hosts. Media station (SB-31). Door, badge and CCTV systems are site hardware. Port state reported by Wazuh and switch configs. | BC-25 |

### 16.2 Requirement traceability

| Requirement | Name | Build components |
|---|---|---|
| GOV-01 | Executive cyber security accountability | BC-15 BC-17 BC-35 |
| GOV-04 | Cyber security resourcing | BC-35 |
| GOV-07 | Continuous improvement, isolation exercises | BC-04 BC-07 BC-14 BC-15 BC-17 BC-18 BC-19 BC-23 BC-24 BC-30 BC-35 |
| GOV-08 | Executive AI accountability | BC-35 |
| GOV-10 | System exposure minimisation | BC-10 BC-11 BC-35 |
| GOV-11 | Supplier cyber security assurance | BC-20 BC-21 BC-22 BC-33 BC-35 |
| GOV-14 | Legacy system management | BC-10 BC-11 |
| PRO-14 | Awareness training | BC-28 BC-35 |
| IDE-01 | Asset identification | BC-10 BC-11 BC-13 BC-30 |
| IDE-02 | Business criticality identification | BC-10 BC-11 BC-18 BC-37 |
| IDE-04 | Security risk identification | BC-04 BC-10 BC-11 BC-31 |
| IDE-05 | Asset interdependencies, safety | BC-10 BC-11 BC-13 BC-30 |
| IDE-06 | Resilience requirements, alarm paths | BC-10 BC-11 BC-29 |
| RES-01 | Incident planning | BC-01 BC-05 BC-07 BC-28 BC-29 |
| RES-02 | Incident reporting | BC-27 BC-29 |
| RES-03 | Incident response, disconnect remote access | BC-09 BC-14 BC-23 |
| RES-05 | Incident coordination | BC-24 BC-29 BC-30 |
| REC-02 | System recovery assurance | BC-01 BC-02 |
| DET-01 | Centralised event logging | BC-12 BC-14 BC-15 BC-16 BC-17 |
| DET-02 | Event detection | BC-12 BC-13 |
| DET-04 | Baselined high-risk access | BC-09 BC-12 BC-14 BC-23 |
| PRO-13 | Identity, credential and access management | BC-05 BC-07 BC-08 BC-09 BC-10 |
| PRO-12 | Least privilege access | BC-08 BC-09 BC-10 BC-34 |
| PRO-05 | Secure administration | BC-34 |
| PRO-20 | Remote access | BC-09 BC-10 |
| PRO-18 | Network segmentation and segregation | BC-04 BC-11 BC-18 BC-31 BC-36 |
| PRO-19 | OT isolation | BC-01 BC-03 BC-04 BC-05 BC-06 BC-07 BC-14 BC-23 BC-32 BC-36 |
| PRO-15 | Physical access control | BC-25 |
| PRO-01 | Secure system lifecycle | BC-01 BC-03 BC-04 BC-20 BC-21 BC-22 BC-25 BC-32 BC-33 BC-36 |
| PRO-04 | Secure configuration management | BC-05 BC-11 BC-12 BC-13 BC-18 BC-19 BC-25 BC-31 |
| PRO-06 | Vulnerability management | BC-12 BC-21 BC-25 |
| PRO-07 | Trustworthy software | BC-12 BC-20 BC-21 BC-22 BC-25 BC-33 |
| PRO-10 | Regular and proven backups | BC-01 BC-02 BC-17 |
| PRO-16 | Cyber supply chain security | BC-18 BC-19 BC-20 BC-21 BC-22 BC-33 BC-37 |
| CIF-P1 | Inventory OT assets and enabling systems | BC-10 BC-11 BC-13 BC-30 |
| CIF-P2 | Identify vital OT and enabling systems | BC-10 BC-11 |
| CIF-P3 | Identify isolation points | BC-04 BC-07 BC-10 BC-11 BC-23 |
| CIF-A1 | Isolate for 3 months | BC-04 BC-07 BC-18 BC-23 |
| CIF-A2 | Prove a complete rebuild | BC-01 BC-02 BC-17 |
| HR-01 | Gateway is the only reachable path | BC-04 BC-08 BC-09 BC-10 BC-11 BC-31 |
| HR-02 | Block triggers L1 and review | BC-04 BC-07 BC-14 BC-23 BC-24 BC-30 |
| HR-03 | Native admin tool limits | BC-12 BC-25 |
| HR-04 | Designed-in detection coverage | BC-12 BC-13 BC-14 BC-15 |
| HR-05 | Immutable offline backups | BC-02 BC-16 BC-17 |
| HR-06 | Share hygiene and no personal storage | BC-31 |
| HR-07 | Legacy ring-fence and rebuild test | BC-01 BC-10 BC-11 |
| HR-08 | Aggregate risk and scope-out control | BC-35 |
| HR-09 | IR retainer that works under isolation | BC-27 BC-29 BC-35 |
| HR-10 | Gateway HA and emergency path | BC-08 BC-09 BC-10 |
| HR-11 | Egress allow-list and volume alerts | BC-04 BC-26 BC-31 |
| HR-12 | Write-once log copy | BC-16 BC-17 |
| HR-13 | Server protection parity | BC-12 |
| HR-14 | Wellbeing and communications plan | BC-27 BC-29 |
| HR-15 | Minimise data copies | BC-31 |
| HR-16 | MFA on every admin and remote path | BC-08 BC-10 |
| HR-17 | Tiered admin and JIT third-party access | BC-05 BC-08 BC-09 BC-10 BC-34 |
| HR-18 | Corporate server egress default-deny | BC-26 |
| HR-19 | Scanning and patching, both estates | BC-12 BC-21 BC-25 |
| HR-20 | Sensitive-data encryption, separate keys | BC-05 BC-07 |

### 16.3 Component specifications

Each entry gives the facts a builder or a runbook needs. *Install* says how it arrives. *Configuration* states the settings that matter. *Ports* lists listening ports and who may reach them (the firewall rule set is generated from these). *Data* names what must be kept. *Backup*, *Patch* and *Recover* give the operating facts. *Monitor* says what is watched.

#### BC-01 Proxmox VE (hypervisor and cluster)

| Field | Value |
|---|---|
| Blueprint blocks | SB-44 SB-30 |
| Pin | 9.3.x (9.3 released 2026-11-25, Debian 13 base). Adopt each new minor after its second patch release. |
| Status | V |
| Licence | AGPL-3.0 |
| Install | Automated installer: answer file (TOML) served by HTTP or embedded in a prepared ISO with proxmox-auto-install-assistant. Offline repositories from BC-22. |
| Configuration | ZFS mirror root. ZFS mirror NVMe pool for guests. Cluster of 3 nodes (or 2 plus a quorum device) with two corosync links. Storage replication between nodes (1 to 15 minute interval). HA groups per service class. PVE firewall off (zones are enforced by BC-04). Management on the Z8 network only. |
| Ports | 8006/tcp web and API, 22/tcp ssh (admin network only), 5405-5412/udp corosync (cluster network only), 60000-60050/tcp live migration (cluster network only) |
| Data | /etc/pve (cluster database), ZFS pools rpool and vmpool |
| Backup | Host config exported by BC-18 nightly. Guests by BC-02. No host image backup needed because a host rebuilds from the answer file in minutes. |
| Patch | Rolling, one node at a time: migrate guests off, apply updates from the offline mirror, reboot, migrate back. About 20 minutes per node (target). |
| Recover | Reinstall from the answer file, run the join playbook, let replication and HA refill the node. Target 30 minutes to a joined node. |
| Monitor | Node, quorum and replication status to BC-14 through the PVE metrics export. Alert on lag over 2 intervals. |
| Runbooks | RB-01 RB-07 RB-11 |

#### BC-02 Proxmox Backup Server (backup engine)

| Field | Value |
|---|---|
| Blueprint blocks | SB-28 SB-29 |
| Pin | 4.2.x (4.2 released 2026-04-29, Debian 13 base). Keep PBS on the same minor line as PVE support allows. |
| Status | V |
| Licence | AGPL-3.0 |
| Install | Automated installer ISO with answer file. Dedicated hardware (HN-B primary, HN-C isolated). |
| Configuration | Datastore on ZFS (NVMe special vdev or all-flash). Per-zone namespaces. Verify job weekly. Prune and garbage collection weekly. Encryption keys held offline (printed and in BC-07 break-glass). Pull-sync from the isolated PBS (HN-C) so that neither PVE nor the primary PBS holds credentials for HN-C. Tape jobs from HN-C to LTO. |
| Ports | 8007/tcp web and API (backup network only) |
| Data | ZFS datastore, tape inventory |
| Backup | The isolated PBS (HN-C) is itself the copy. Tape is the last copy. Config exported nightly. |
| Patch | Same as BC-01 but only in a quiet window. Pin kernel if the hardware has a kernel regression (see sections 11.4 and 18.3). |
| Recover | Reinstall, restore config, re-pull from the isolated PBS or read tape. Target: primary PBS serving restores again within 4 hours of hardware being available, data refill in the background. |
| Monitor | Datastore usage, last backup age per guest, verify status and sync lag to BC-14. Alert if any guest backup is older than 2 times its schedule. |
| Runbooks | RB-02 RB-04 RB-05 RB-06 RB-07 RB-08 RB-10 RB-18 |

#### BC-03 AlmaLinux (guest and bare-metal operating system)

| Field | Value |
|---|---|
| Blueprint blocks | SB-44 |
| Pin | 10.3 (released 2026-11-16, 10-year lifecycle, security support to 2035-05-31). Use the dated repository snapshot of BC-21. |
| Status | V |
| Licence | GPL and others (EX-01) |
| Install | Golden image (qcow2 template) built by the pipeline from the official GenericCloud image plus hardening (see section 9). Cloud-init supplies hostname, network and first-boot key. |
| Configuration | Minimal install. SELinux enforcing. firewalld off, nftables host rules from BC-18. chrony to BC-06. SSSD to FreeIPA. auditd on. fapolicyd on vital hosts. Hardware must support x86-64-v3 for standard builds (x86-64-v2 needs the AlmaLinux v2 images). |
| Ports | 22/tcp ssh (from admin network only), 123/udp chrony (clients), service ports per component |
| Data | / on xfs, /var on separate volume |
| Backup | Whole VMs by BC-02. Files by proxmox-backup-client where a host is bare metal. |
| Patch | Monthly dated snapshot, three rings (section 11). Emergency path for critical CVEs within 72 hours (target). |
| Recover | Clone the golden image, run the role. Target 5 minutes to a clean host, then service time. |
| Monitor | node exporter and journald forward through BC-16. |
| Runbooks | RB-02 RB-03 RB-07 |

#### BC-04 OPNsense (zone firewall pairs)

| Field | Value |
|---|---|
| Blueprint blocks | SB-04 SB-27 |
| Pin | 26.7.x (26.7 released July 2026, latest 26.7.11 on 2026-12-08). Two major releases a year. Support ends about 6 months after the next release, so plan two upgrades a year. |
| Status | V |
| Licence | BSD-2-Clause |
| Install | Bare metal on HN-F appliances (HA pair per boundary). Config.xml kept in Git and applied by BC-18. Update from a local mirror. |
| Configuration | CARP HA pair per boundary. Default deny. Named rule sets for flows F1 to F8 and pre-bound isolation sets L1, L2, L3 held disabled in Git. Management only from Z8. Logs to BC-16. |
| Ports | 443/tcp web (Z8 only), 22/tcp ssh (Z8 only) |
| Data | config.xml |
| Backup | config.xml in Git (BC-19 replica in Z8) and on BC-02 through a nightly file push. |
| Patch | Test on the spare unit first. Failover to the second unit. Two upgrades a year. |
| Recover | Restore config.xml to a pre-staged spare appliance. Target 30 minutes. |
| Monitor | State, CARP status and rule hit counters to BC-14. |
| Runbooks | RB-07 RB-13 RB-14 |

#### BC-05 FreeIPA (directory, Kerberos, DNS, certificate authority)

| Field | Value |
|---|---|
| Blueprint blocks | SB-10 SB-12 SB-13 |
| Pin | Distribution package at the pinned snapshot (4.12 or 4.13 line, K). Not a container. |
| Status | D |
| Licence | GPL-3.0 |
| Install | RPM on AlmaLinux VM. Two servers per site plus one replica in the isolated enclave. Domain p1.internal. |
| Configuration | Integrated DNS and CA. Offline root signs the intermediate. Host certificate lifetime 400 days. User certificate 30 days. SSSD on clients. HBAC rules per zone. Passkey logon where supported. |
| Ports | 389,636/tcp LDAP, 88,464/tcp+udp Kerberos, 53/tcp+udp DNS, 80,443/tcp web |
| Data | LDAP database, CA database |
| Backup | ipa-backup nightly to BC-02 plus whole VM image. |
| Patch | Replica by replica, never both at once. |
| Recover | Rebuild a replica from the golden image and ipa-replica-install. Target 20 minutes. |
| Monitor | ipa-healthcheck exporter to BC-14. |
| Runbooks | RB-07 RB-09 |

#### BC-06 chrony with GNSS and holdover (time service)

| Field | Value |
|---|---|
| Blueprint blocks | SB-11 |
| Pin | Distribution package at the pinned snapshot (4.x, K). linuxptp where PTP is needed. |
| Status | D |
| Licence | GPL-2.0 |
| Install | RPM on two dedicated time VMs or small hardware servers. GNSS receiver with PPS on serial or PCIe. |
| Configuration | GNSS and PPS as reference, NTS or peer sources from the hardware time server as fallback, free-running holdover for at least 120 days of drift budget. All other hosts use these servers only. |
| Ports | 123/udp, 4460/tcp (NTS key exchange) |
| Data | Drift file |
| Backup | Config only (in Git). |
| Patch | With the OS. |
| Recover | Re-image. Target 10 minutes. |
| Monitor | Offset, stratum, source count to BC-14. |
| Runbooks | RB-07 RB-09 RB-16 |

#### BC-07 OpenBao (secrets, SSH CA, break-glass)

| Field | Value |
|---|---|
| Blueprint blocks | SB-13 SB-39 SB-27 |
| Pin | 2.6.x latest patch at build time. 2.6.1 was released 2026-07-22. The patch must include the fix for the remote-code-execution flaw reported in October 2026. Only the latest release line receives fixes. |
| Status | V |
| Licence | MPL-2.0 |
| Install | Podman Quadlet container on three VMs in Z8 (integrated Raft storage), image from BC-20. |
| Configuration | Raft with 3 members. Shamir split into 5 shares, any 3 unseal, printed and sealed, with named custodians. SSH CA with 8-hour certificates. PKI mount for non-IPA services. Policies and mounts held as files in Git and applied by BC-18. Audit log to BC-16. |
| Ports | 8200/tcp API (Z8 and named Z4 clients), 8201/tcp cluster |
| Data | Raft data |
| Backup | Raft snapshot every 15 minutes to BC-02 and the shares on paper. Snapshot encryption key separate. |
| Patch | One member at a time. Always take a snapshot first. |
| Recover | Rebuild a member and join. For total loss restore the snapshot on a new cluster and unseal with shares. Target 1 hour. |
| Monitor | Seal state, leader and audit lag to BC-14. |
| Runbooks | RB-07 RB-09 RB-15 |

#### BC-08 Keycloak (gateway identity, phishing-resistant MFA)

| Field | Value |
|---|---|
| Blueprint blocks | SB-08 SB-16 |
| Pin | 26.8.x (26.8 released 2026-10-01, latest 26.8.2 on 2026-11-05). Keycloak supports only the latest minor. |
| Status | V |
| Licence | Apache-2.0 |
| Install | Podman Quadlet container on two VMs (Z3 for the gateway, Z1 for corporate). |
| Configuration | Realm, clients and flows held as exported JSON in Git. A reconcile job applies them with keycloak-config-cli, because realm import does not update an existing realm. WebAuthn passkeys required for the gateway realm. No social login. No outside identity provider. |
| Ports | 8443/tcp via nginx 443 |
| Data | PostgreSQL database |
| Backup | pg_dump nightly plus VM backup. Realm export hourly to Git replica. |
| Patch | Test the new minor in Z7 first. Upgrade one node at a time. |
| Recover | Clone, restore the database dump, apply realm JSON. Target 30 minutes. |
| Monitor | Admin events to BC-16. Login failure rate to BC-14. |
| Runbooks | RB-07 |

#### BC-09 Apache Guacamole (remote access gateway and session recording)

| Field | Value |
|---|---|
| Blueprint blocks | SB-07 SB-09 |
| Pin | 1.6.0 (the 1.6.x line). |
| Status | V |
| Licence | Apache-2.0 |
| Install | Podman Quadlet containers (guacamole, guacd) on two VMs in Z3, behind nginx with OIDC to BC-08. |
| Configuration | Session recording on for every connection. Inactivity cut-off 15 minutes. Connections generated from NetBox by a job. Grants expire through BC-18 revoke jobs. No direct routes into OT. |
| Ports | 443/tcp (to users), 4822/tcp guacd (local), outbound RDP, SSH, VNC to approved targets only |
| Data | PostgreSQL database, recordings |
| Backup | Database dump nightly. Recordings shipped to Z2 by BC-16 at session end. |
| Patch | Rolling pair. Container tag pinned. |
| Recover | Clone, restore database, start containers. Target 20 minutes. |
| Monitor | Active sessions and recording lag to BC-14. |
| Runbooks | RB-07 |

#### BC-10 PostgreSQL (shared pattern, one instance per application)

| Field | Value |
|---|---|
| Blueprint blocks | SB-02 SB-08 SB-09 |
| Pin | Distribution AppStream stream at the pinned snapshot stream: use the newest stream offered in AppStream. PostgreSQL 18 is supported to 2030-11-14 (V). Whether AlmaLinux 10 offers the 18 stream is K: check. If only 16 is offered, its community support ends 2028-11-09 (K, five-year policy). |
| Status | D |
| Licence | PostgreSQL licence |
| Install | RPM. One instance per application VM. No shared database server. |
| Configuration | Streaming replica for Class A applications. WAL archiving to BC-02 file backups. Checksums on. |
| Ports | 5432/tcp (local or application network only) |
| Data | Data directory |
| Backup | pg_basebackup plus WAL archive, and VM backup. |
| Patch | Minor updates with the OS ring. |
| Recover | Restore base backup and replay WAL. Target 30 minutes. |
| Monitor | pg exporter to BC-14. |
| Runbooks | RB-07 |

#### BC-11 NetBox (registers: source of truth)

| Field | Value |
|---|---|
| Blueprint blocks | SB-02 SB-05 |
| Pin | Latest 4.x stable at build time (K). Check supported PostgreSQL and Python versions in the release notes. |
| Status | K |
| Licence | Apache-2.0 |
| Install | Podman Quadlet containers (netbox, worker) plus Valkey or Redis container, on one VM in Z4. Master copy in Z7, rendered copy in Z4. |
| Configuration | Custom fields: vital flag, criticality, rebuild date, owner, crossing point, safety path. Data loaded from YAML in Git by BC-18. |
| Ports | 443/tcp via nginx |
| Data | PostgreSQL database, media |
| Backup | Database dump nightly, YAML export hourly to Git. |
| Patch | With the application ring. |
| Recover | Rebuild from YAML in Git and restore database. Target 30 minutes. |
| Monitor | Application health to BC-14. |
| Runbooks | RB-07 |

#### BC-12 Wazuh (manager, indexer, dashboard, agents)

| Field | Value |
|---|---|
| Blueprint blocks | SB-18 SB-26 SB-25 SB-23 |
| Pin | 4.14.x (4.14.7 released 2026-07-30). All three server parts and the agents must share the same version. Check whether a 5.0 release exists (K) and do not adopt it before its second patch release. |
| Status | V |
| Licence | GPL-2.0 (platform, with Apache-2.0 parts). One source lists the engine as AGPL-3.0 or later: legal review before final selection. |
| Install | RPM on AlmaLinux VMs: three indexer nodes, two manager nodes, one dashboard. Agents on Linux and Windows hosts, enrolled with group-specific keys. |
| Configuration | Agent groups per zone. File integrity monitoring on baseline paths. Vulnerability detection from an offline feed. Sigma-converted rules from Git. SCA policies for CIS level 1 on Linux. Active response limited to host-level isolation commands and gated by the hold flag. |
| Ports | 1514/tcp, 1515/tcp, 55000/tcp (manager), 9200,9300/tcp (indexer, cluster network only), 443/tcp (dashboard) |
| Data | Indexer data, manager queue |
| Backup | Indexer snapshots to BC-17 daily. VM backups. Rules and decoders are in Git. |
| Patch | Indexer one node at a time. Upgrade manager, indexer, dashboard in the documented order. |
| Recover | Rebuild indexer nodes from the golden image and restore snapshots. Target 2 hours. |
| Monitor | Cluster health and agent disconnect counts to BC-14. |
| Runbooks | RB-07 |

#### BC-13 Malcolm with Hedgehog sensors (network sensing)

| Field | Value |
|---|---|
| Blueprint blocks | SB-17 SB-03 |
| Pin | Latest Malcolm release at build time (K). Zeek and Suricata versions are fixed inside the release: record them. Suricata 8.0.8 was released 2026-10-29 (V). Zeek 9.0 LTS was released 2026-09-14 (V). |
| Status | M |
| Licence | Malcolm Apache-2.0, Zeek BSD, Suricata GPL-2.0, Arkime Apache-2.0 |
| Install | Malcolm server as containers on one large VM in Z4 (docker compose or Podman). Hedgehog sensors on dedicated hardware on mirror ports in Z3, Z4 and Z5. |
| Configuration | Sensors forward logs and PCAP to the server. ICS parsers enabled for the protocols in the register. Suricata rules loaded from the offline mirror. Retention 30 days PCAP, 1 year metadata. |
| Ports | 443/tcp (server), 5044/tcp and similar sensor forwarding ports (sensor network only) |
| Data | OpenSearch data, PCAP |
| Backup | Metadata snapshots to BC-17. PCAP is not backed up (rebuild only). |
| Patch | Update by Malcolm release, whole stack together. |
| Recover | Reinstall the sensor image. Target 30 minutes per sensor. Server restore from snapshot, 2 hours. |
| Monitor | Sensor heartbeat to BC-14. Silence alert after 5 minutes. |
| Runbooks | RB-07 |

#### BC-14 Prometheus, Alertmanager and exporters (metrics and alerting)

| Field | Value |
|---|---|
| Blueprint blocks | SB-20 SB-21 |
| Pin | Prometheus 3.13.x LTS (3.13.6 released 2026-12-03, LTS security support to 2027-07-31). Plan the move to the next LTS in mid-2027. |
| Status | V |
| Licence | Apache-2.0 |
| Install | RPM or binary from the local mirror as systemd services on two VMs in Z4 and one in Z8. Exporters: node, blackbox, chrony, certificate, postgres, ipa, pve. |
| Configuration | Federated: one Prometheus per zone cluster feeds Z4. Alert rules and SLI definitions are in Git. Alertmanager to BC-23 for triggers and to BC-29 for pages. |
| Ports | 9090, 9093, 9100 and exporter ports (monitoring network only) |
| Data | TSDB (retention 120 days) |
| Backup | TSDB snapshot weekly. Config in Git. |
| Patch | With the application ring. |
| Recover | Rebuild from Git. History is not critical. Target 20 minutes. |
| Monitor | Self-monitor from a second instance. |
| Runbooks | RB-07 |

#### BC-15 Grafana (dashboards)

| Field | Value |
|---|---|
| Blueprint blocks | SB-20 SB-43 |
| Pin | 13.3.x, latest patch at build time (13.3 has security support to 2027-07-20). 13.4.0 was released 2026-12-08: wait for its second patch release before moving. |
| Status | V |
| Licence | AGPL-3.0 |
| Install | RPM or container on one VM per zone cluster. |
| Configuration | Data sources and dashboards provisioned from Git. Anonymous access off. SSO through FreeIPA or BC-08. Unmodified upstream build only. |
| Ports | 3000/tcp via nginx 443 |
| Data | SQLite or PostgreSQL |
| Backup | Provisioning files in Git. Nothing else needed. |
| Patch | With the application ring. |
| Recover | Rebuild from Git. Target 15 minutes. |
| Monitor | Self scrape to BC-14. |
| Runbooks | RB-07 |

#### BC-16 Fluent Bit (log and event transport)

| Field | Value |
|---|---|
| Blueprint blocks | SB-19 |
| Pin | 4.x latest patch at build time (K). |
| Status | K |
| Licence | Apache-2.0 |
| Install | RPM or container on every host and VM. |
| Configuration | Ship journald, audit and application logs to the Z4 collector, then through the export relay to Z2. Disk buffering of 1 GB per host. TLS with host certificates. |
| Ports | 2020/tcp metrics (local), 24224/tcp (collector) |
| Data | Buffer |
| Backup | None (stateless). |
| Patch | With the OS ring. |
| Recover | Reinstall. Target 5 minutes. |
| Monitor | Buffer fill and drop counters to BC-14. |
| Runbooks | RB-07 |

#### BC-17 SeaweedFS (S3 object store with Object Lock) and LTO WORM tape

| Field | Value |
|---|---|
| Blueprint blocks | SB-19 SB-43 SB-29 |
| Pin | Latest 4.x release at build time (K). Object Lock behaviour must pass AT-20 in the lab before use. |
| Status | K |
| Licence | Apache-2.0 |
| Install | Dedicated pair of nodes in Z2 (master, volume, filer, S3). Written through the export relay only. |
| Configuration | Buckets in compliance-mode Object Lock. Retention 400 days. A nightly job also writes the evidence to LTO WORM cartridges for a true write-once copy. |
| Ports | 8333/tcp S3, 9333/tcp master, 8080/tcp volume, 8888/tcp filer (Z2 internal only) |
| Data | Volume data |
| Backup | Tape copy of the evidence. Config in Git. |
| Patch | Rolling pair. |
| Recover | Rebuild a node and let the cluster replicate. Target 2 hours. |
| Monitor | Ingest lag and lock status to BC-14. |
| Runbooks | RB-07 |

#### BC-18 ansible-core and Semaphore UI (automation runner)

| Field | Value |
|---|---|
| Blueprint blocks | SB-41 SB-42 SB-33 |
| Pin | ansible-core 2.21.x (2.21.7 seen on 2026-12-14; 2.22.1 was released 2026-11-30 and 2.20 is supported to 2027-05-31, so confirm the 2.21 end date). Collections pinned with hashes in requirements.yml. Semaphore latest stable at build time (K). |
| Status | V |
| Licence | GPL-3.0 (ansible-core), MIT (Semaphore) |
| Install | Execution environment container image built by the pipeline. Runner VM in Z8. Semaphore as a container for OM1 operators. |
| Configuration | Inventory generated from NetBox. Roles from the Git replica. Secrets by SOPS and age. Every playbook supports check mode. Runs are recorded and shipped to Z2. |
| Ports | 3000/tcp (Semaphore, Z8 only), outbound ssh and WinRM to managed hosts |
| Data | Git workdir, Semaphore database |
| Backup | Git is the source. Semaphore database dump nightly. |
| Patch | Upgrade the execution image through the pipeline. |
| Recover | Rebuild the VM and clone the Git replica. Target 20 minutes. |
| Monitor | Run results to BC-14. |
| Runbooks | RB-01 RB-02 RB-06 RB-07 RB-10 RB-12 RB-14 |

#### BC-19 Forgejo and Forgejo runner (source forge and CI)

| Field | Value |
|---|---|
| Blueprint blocks | SB-40 |
| Pin | 15.0.x LTS (15.0.13 released 2026-12-10, support to 2027-07-15). Quarterly feature releases (17.0 released 2026-10-15) are not used. |
| Status | V |
| Licence | GPL-3.0 or later (from v9.0) |
| Install | Podman Quadlet container in Z7 (master) and in Z8 (read-only replica). |
| Configuration | Repositories mirrored one way from Z7 to Z8 by signed bundles. Branch protection and two-person review on infrastructure repositories. Runners run only in Z7. |
| Ports | 443/tcp via nginx, 2222/tcp ssh |
| Data | Repositories, SQLite or PostgreSQL |
| Backup | Repositories mirrored to the Z8 replica, whole VM backup, and signed bundle to offline media. |
| Patch | Move to the next LTS by April 2027. |
| Recover | Clone replica to master. Target 30 minutes. |
| Monitor | Application health to BC-14. |
| Runbooks | RB-07 |

#### BC-20 Zot registry, Trivy, cosign, syft, grype (images and artefacts)

| Field | Value |
|---|---|
| Blueprint blocks | SB-31 SB-32 |
| Pin | Zot latest stable (K). Trivy, cosign, syft, grype latest stable at build time (K). |
| Status | K |
| Licence | Apache-2.0 |
| Install | Zot as a single binary in a Quadlet on one VM per zone cluster. Build tools in the Z7 pipeline. |
| Configuration | All images mirrored with skopeo from the Z3 import bundle. Pull by digest only. Scan results kept with each image. cosign signature required by a pull policy on every host (policy.json). |
| Ports | 5000/tcp via nginx 443 |
| Data | OCI store |
| Backup | Registry data by BC-02. Rebuild is possible from bundles. |
| Patch | With the application ring. |
| Recover | Rebuild and re-import the last bundle. Target 1 hour. |
| Monitor | Pull failures and scan status to BC-14. |
| Runbooks | RB-07 RB-17 |

#### BC-21 Local OS repository mirror (reposync, createrepo_c, nginx)

| Field | Value |
|---|---|
| Blueprint blocks | SB-31 SB-25 |
| Pin | Dated snapshots of the AlmaLinux 10 BaseOS, AppStream, CRB and EPEL (if used) repositories. |
| Status | D |
| Licence | GPL and others |
| Install | VM in Z3 (import) and a replica in Z4. Repositories are fetched in the lab or at the media station, signed with the local key and delivered by bundle. |
| Configuration | One directory per snapshot date. Hosts point to a ring alias (ring0, ring1, ring2) that is a symbolic link. GPG checking on. |
| Ports | 443/tcp |
| Data | Repository trees |
| Backup | Bundles on offline media. Rebuild from the last bundle. |
| Patch | New snapshot each month. |
| Recover | Restore the last snapshot from media. Target 2 hours. |
| Monitor | Disk and snapshot age to BC-14. |
| Runbooks | RB-01 RB-03 RB-07 RB-10 RB-12 RB-17 |

#### BC-22 proxmox-offline-mirror (Proxmox repositories)

| Field | Value |
|---|---|
| Blueprint blocks | SB-31 |
| Pin | Latest release from Proxmox. |
| Status | K |
| Licence | AGPL-3.0 |
| Install | Run at the media station with outside access, producing a signed offline mirror for PVE, PBS and Debian. Delivered by bundle to Z3 then Z4. |
| Configuration | Subscription keys held by the media station only. Snapshots dated like BC-21. |
| Ports | 443/tcp (via nginx) |
| Data | Mirror trees |
| Backup | Bundles on offline media. |
| Patch | Monthly. |
| Recover | Re-run from media. Target 2 hours. |
| Monitor | Snapshot age to BC-14. |
| Runbooks | RB-01 RB-07 RB-10 RB-11 |

#### BC-23 ansible-rulebook (event-driven trigger engine)

| Field | Value |
|---|---|
| Blueprint blocks | SB-21 SB-27 |
| Pin | Version that ships with the ansible-core 2.21 execution environment (K). |
| Status | K |
| Licence | Apache-2.0 |
| Install | Container in the runner VM (Z4 engine, Z8 playbooks). |
| Configuration | Sources: Wazuh webhooks, Alertmanager webhooks. Actions: set hold flag, propose level, disable account, suspend grants. Level L1 to L3 changes need a human approval step in Semaphore. |
| Ports | 5000/tcp (local) |
| Data | None |
| Backup | Rules in Git. |
| Patch | With BC-18. |
| Recover | Rebuild. Target 15 minutes. |
| Monitor | Rule fire counts to BC-14. |
| Runbooks | RB-07 RB-14 |

#### BC-24 Velociraptor (hunt and forensic collection)

| Field | Value |
|---|---|
| Blueprint blocks | SB-22 |
| Pin | Latest 0.7x release at build time (K). |
| Status | K |
| Licence | AGPL-3.0 |
| Install | Container on one VM in Z4. Offline collectors built for each OS. |
| Configuration | Collectors pre-built and stored on offline media. Server only reachable from Z8. |
| Ports | 8000/tcp (clients), 8889/tcp (GUI, Z8 only) |
| Data | Datastore |
| Backup | Datastore backup by BC-02. |
| Patch | With the application ring. |
| Recover | Rebuild. Target 30 minutes. |
| Monitor | Client count to BC-14. |
| Runbooks | RB-07 |

#### BC-25 Host hardening set (OpenSCAP, fapolicyd, AIDE, USBGuard, auditd, nftables)

| Field | Value |
|---|---|
| Blueprint blocks | SB-23 SB-24 SB-45 |
| Pin | Distribution packages at the pinned snapshot. |
| Status | D |
| Licence | LGPL, GPL |
| Install | Part of the golden image and the base Ansible role. |
| Configuration | CIS-style profile through SCAP Security Guide content. fapolicyd rules built from the image. USBGuard denies new devices by default. nftables rules per role from Git. |
| Ports | none |
| Data | none |
| Backup | Config in Git. |
| Patch | With the OS ring. |
| Recover | Part of rebuild. |
| Monitor | Scan results to BC-12 and BC-14. |
| Runbooks | RB-03 RB-07 |

#### BC-26 Squid and Unbound (egress control and resolver)

| Field | Value |
|---|---|
| Blueprint blocks | SB-37 |
| Pin | Distribution packages at the pinned snapshot. |
| Status | D |
| Licence | GPL-2.0 (Squid), BSD (Unbound) |
| Install | Two VMs in Z1. |
| Configuration | Squid explicit proxy with allow-list by domain. Unbound response policy zones. Default deny for all other egress. |
| Ports | 3128/tcp, 53/tcp+udp |
| Data | Logs |
| Backup | Config in Git. |
| Patch | With the OS ring. |
| Recover | Rebuild. Target 15 minutes. |
| Monitor | Deny counts to BC-14. |
| Runbooks | RB-07 |

#### BC-27 DFIR-IRIS (incident reporting and case management)

| Field | Value |
|---|---|
| Blueprint blocks | SB-35 |
| Pin | Latest stable at build time (K). |
| Status | K |
| Licence | LGPL-3.0 |
| Install | Containers on one VM in Z4, independent of corporate IT. |
| Configuration | Roles for reporters, handlers and managers. Reporting by any staff member through an intake form. Offline mode: printed forms. |
| Ports | 443/tcp |
| Data | PostgreSQL database |
| Backup | VM backup, dump nightly. |
| Patch | With the application ring. |
| Recover | Rebuild and restore. Target 30 minutes. |
| Monitor | Application health to BC-14. |
| Runbooks | RB-07 |

#### BC-28 MkDocs and nginx (documentation and printed packs)

| Field | Value |
|---|---|
| Blueprint blocks | SB-36 |
| Pin | Latest stable MkDocs at build time (K). Pandoc or Typst for PDF. |
| Status | K |
| Licence | BSD |
| Install | Static site built by the pipeline and served by nginx on one VM in Z4, and printed per site. |
| Configuration | Content in Git. PDF packs for run books, drawings, break-glass instructions and contacts, rebuilt on every merge. |
| Ports | 443/tcp |
| Data | Static files |
| Backup | Files in Git and printed copies. |
| Patch | With the OS ring. |
| Recover | Rebuild from Git. Target 10 minutes. |
| Monitor | Build age to BC-14. |
| Runbooks | RB-07 |

#### BC-29 Matrix Synapse and Element Web (out-of-band messaging), paging

| Field | Value |
|---|---|
| Blueprint blocks | SB-34 SB-35 |
| Pin | Latest stable at build time (K). |
| Status | K |
| Licence | AGPL-3.0 (Synapse), Apache-2.0 (Element) |
| Install | Containers on one VM in Z4 with a standby in Z8. SMS or radio paging through site hardware. |
| Configuration | Local accounts through FreeIPA. No federation. Rooms per site and per incident. |
| Ports | 8008/tcp via nginx 443 |
| Data | PostgreSQL database, media |
| Backup | Dump nightly. |
| Patch | With the application ring. |
| Recover | Rebuild and restore. Target 30 minutes. |
| Monitor | Application health to BC-14. |
| Runbooks | RB-07 |

#### BC-30 osquery (host queries)

| Field | Value |
|---|---|
| Blueprint blocks | SB-03 SB-22 |
| Pin | Latest stable at build time (K). |
| Status | K |
| Licence | Apache-2.0 or GPL-2.0 at your option |
| Install | RPM on all Linux hosts. |
| Configuration | Packs for inventory, listening ports, users and software. Results to BC-12 and BC-16. |
| Ports | none |
| Data | none |
| Backup | Config in Git. |
| Patch | With the OS ring. |
| Recover | Reinstall. |
| Monitor | Query errors to BC-14. |
| Runbooks | RB-07 |

#### BC-31 Oxidized, Batfish and OpenCanary (network config, analysis and honeytokens)

| Field | Value |
|---|---|
| Blueprint blocks | SB-05 SB-38 |
| Pin | Latest stable at build time (K). |
| Status | K |
| Licence | Apache-2.0 |
| Install | Containers in Z8 (Oxidized, Batfish) and in Z1 (OpenCanary). |
| Configuration | Oxidized writes switch configs to Git. Batfish runs reachability questions in CI. OpenCanary services emulate a file share and a database. |
| Ports | Batfish 9996/tcp (local) |
| Data | Git repo |
| Backup | Git. |
| Patch | With the application ring. |
| Recover | Rebuild. |
| Monitor | Config change events to BC-12. |
| Runbooks | RB-07 |

#### BC-32 Podman and Quadlet (container runtime on VMs)

| Field | Value |
|---|---|
| Blueprint blocks | SB-44 |
| Pin | Distribution package at the pinned snapshot (5.x line). |
| Status | D |
| Licence | Apache-2.0 |
| Install | Part of the golden image. |
| Configuration | Rootless where possible. Images only from BC-20 by digest. Auto-update off: updates arrive only through the ring. |
| Ports | none |
| Data | /var/lib/containers |
| Backup | Volumes with the VM. |
| Patch | With the OS ring. |
| Recover | Part of rebuild. |
| Monitor | Container state through node exporter. |
| Runbooks | RB-07 |

#### BC-33 Release bundle tooling (skopeo, minisign, bundle script)

| Field | Value |
|---|---|
| Blueprint blocks | SB-31 SB-32 |
| Pin | Distribution packages for skopeo. minisign latest stable (K). |
| Status | K |
| Licence | Apache-2.0, ISC |
| Install | Pipeline in Z7. Verification script in Z3 staging. |
| Configuration | A bundle is a directory of OCI layouts, RPM snapshots, a manifest of SHA-256 hashes and a minisign signature. Z3 verifies before import. |
| Ports | none |
| Data | Bundle store |
| Backup | Bundles on offline media. |
| Patch | None. |
| Recover | Rebuild from sources. |
| Monitor | Failure results to BC-14. |
| Runbooks | RB-07 RB-17 |

#### BC-34 Privileged admin workstation image (PAW)

| Field | Value |
|---|---|
| Blueprint blocks | SB-15 |
| Pin | AlmaLinux 10.3 workstation profile from the BC-03 pipeline. Kernel and packages at the pinned snapshot. |
| Status | D |
| Licence | GPL and others |
| Install | Image written to the workstation by USB (live installer with kickstart). LUKS2 with TPM2 and PIN. Rebuilt not repaired. |
| Configuration | Passkey logon through SSSD to FreeIPA. Client access to Z8 only. No mail, no browsing except the internal documentation site. USBGuard on. fapolicyd on. |
| Ports | none |
| Data | Local home only (no data kept) |
| Backup | Nothing kept locally. Rebuild. |
| Patch | Monthly with the OS ring. |
| Recover | Rewrite the image. Target 30 minutes. |
| Monitor | Wazuh agent reports to BC-12. |
| Runbooks | RB-07 |

#### BC-35 CISO Assistant Community Edition (governance and exercise tracker, optional)

| Field | Value |
|---|---|
| Blueprint blocks | SB-01 |
| Pin | Latest stable release at build time (K). Use the community edition only. |
| Status | K |
| Licence | AGPL-3.0 (community edition) |
| Install | Container on one VM in Z7 or Z1 (outside the vital estate). |
| Configuration | Risks, exceptions, exercises and decisions. Libraries and registers exported to Git weekly. |
| Ports | 443/tcp |
| Data | Database |
| Backup | Dump nightly. Export to Git weekly. |
| Patch | With the application ring. |
| Recover | Rebuild and restore. Target 30 minutes. |
| Monitor | Application health to BC-14. |
| Runbooks | RB-07 |

#### BC-36 Network switching (existing managed switches)

| Field | Value |
|---|---|
| Blueprint blocks | SB-06 |
| Pin | Vendor firmware at the version approved by the supplier. Not pinned here. |
| Status | K |
| Licence | Vendor |
| Install | Existing managed switches. Config pulled by Oxidized (BC-31). Optional white-box SONiC or Open vSwitch is a design choice outside this build. |
| Configuration | Management VLAN reachable from Z8 only. Unused ports disabled. Port security on mirror ports. Physical labels and a cable register in NetBox. |
| Ports | 22/tcp (Z8 only) |
| Data | Switch configuration |
| Backup | Config in Git through Oxidized. Firmware images kept on offline media. |
| Patch | By the supplier's schedule, tested on a spare first. |
| Recover | Restore config to a spare switch. Target 30 minutes. |
| Monitor | Syslog and SNMP traps to BC-12. |
| Runbooks | RB-07 |

#### BC-37 Vendor licence and activation services

| Field | Value |
|---|---|
| Blueprint blocks | SB-14 |
| Pin | Vendor products. Versions as supplied by the vendors. |
| Status | K |
| Licence | Vendor |
| Install | Install the vendor licence server inside Z4 (a VM from the golden image) for each product that needs one. |
| Configuration | Record every licence, host identifier and expiry in NetBox. Test with the outside route blocked (FT-02). Hardware-bound licences need a spare identifier plan. |
| Ports | Vendor-defined |
| Data | Licence files |
| Backup | Licence files kept offline and with the Z4 backup. |
| Patch | By the vendor's schedule. |
| Recover | Restore the VM and the licence file. Target 1 hour. |
| Monitor | Expiry dates to BC-14 (90 and 30 day alerts). |
| Runbooks | RB-07 |

### 16.4 Pattern One tests mapped to this build

The reference tests T01 to T31 stay in force. Where this build changes how a test is run, the build tests in section 13 provide the evidence.

| Reference test | Name | Frequency | Evidence from this build |
|---|---|---|---|
| T01 | Reconcile discovery output with a site walk-down | monthly | Diff report |
| T02 | List every remote, partner, supplier and administrative path to privileged systems in both estates | quarterly | Register extract |
| T03 | Attempt a direct route into Z3 to Z9 from corporate IT, from a supplier network and from the internet | weekly | Firewall logs, scan results |
| T04 | Remote session controls | weekly | Gateway logs, recording |
| T05 | Kill switch | quarterly | Timed run |
| T06 | Replay the block signal: a blocked privileged account on a remote-access host | twice-yearly | Exercise record, trigger-engine log |
| T07 | Send a large unusual outbound transfer from a test host in the vital estate, the DMZ and corporate IT | monthly | Alert record, firewall log |
| T08 | Rebuild one vital system on spares from the offline store, without the supplier | yearly | AT-07 AT-19 |
| T09 | Attempt to restore each legacy application as it was | yearly | AT-05 |
| T10 | Take outside systems down, including the corporate identity provider | twice-yearly | Screenshots, query output |
| T11 | Break-glass during isolation | each-exercise | AT-15 |
| T12 | Isolation exercise, one segment first, then wider | twice-yearly | AT-15 |
| T13 | Dependency test: block outbound access from a test system or replica | yearly | Test log |
| T14 | Admin-tool abuse: run a native database backup utility from a non-allowed context and in bulk; attempt a destructive action alone | monthly | AT-05 |
| T15 | Review accepted risks in aggregate and every scope-out of a perimeter control | quarterly | Register extract, board minute |
| T16 | Send a control or admin protocol across a boundary where it is not expected; switch off one sensor | monthly | Alert records |
| T17 | Change a baseline setting and a name-resolution record | monthly | Alert records |
| T18 | Review the exceptions and server-protection registers | monthly | Register extract |
| T19 | Test alarm paths with normal communications off | yearly | Test record |
| T20 | Tamper test: with the most privileged estate and corporate credentials, try to alter or delete write-once logs and offline backups | monthly | AT-05 |
| T21 | Isolation verification: enact L3 in a test segment, then re-patch a cable | quarterly | AT-15 |
| T22 | Gateway failure: stop one node, then both | twice-yearly | Exercise record |
| T23 | Corporate exfiltration simulation: bulk read of shares and a large upload from a corporate host | quarterly | Alert records, share inventory |
| T24 | Out-of-band communications and incident reporting with corporate and estate communications down; walk the wellbeing and communications plan | yearly | Exercise record |
| T25 | Enumerate every administrative and remote logon path in corporate IT | monthly | Enumeration report |
| T26 | From a corporate server and a database host, connect to an unlisted destination and attempt a bulk transfer to a listed one | monthly | Firewall and proxy logs |
| T27 | Compare the internet-facing inventory with scan results and check patch timeframes | weekly | AT-17 |
| T28 | Try to read the highest-sensitivity datasets using file-server and general admin credentials | quarterly | Access log |
| T29 | Governance check: accountable executive, resourcing, AI sign-off, exposure review, supplier terms, training, IR retainer | yearly | Document extract |
| T30 | Physical and lifecycle check: unused ports and media interfaces, media-scanning station, disposal certificates, mirror capacity on new devices | yearly | Walk-down record |
| T31 | Safety segment: attempt to change a safety system from outside the approved path | quarterly | Firewall logs, change record |

## 17. Automation interface

### 17.1 Machine-readable manifest

A companion file `build-specification.yaml` carries the pins, time budgets, runbook hooks, tests and proprietary list in YAML. It is generated from the same data as this document. The block below shows the shape with one entry of each kind.

```yaml

build_specification:
  version: '1.0'
  date: '2026-12-15'
  status_codes:
    V: web checked 2026-12-14/15
    M: mixed
    K: Please confirm at time of deployment
    D: distribution snapshot
components:
- id: BC-01
  name: Proxmox VE (hypervisor and cluster)
  blueprint:
  - SB-44
  - SB-30
  pin: 9.3.x (9.3 released 2026-11-25, Debian 13 base). Adopt each new minor after its second patch release.
  status: V
  licence: AGPL-3.0
  ports: 8006/tcp web and API, 22/tcp ssh (admin network only), 5405-5412/udp corosync (cluster network only), 60000-60050/tcp
    live migration (cluster network only)
time_budgets:
- id: TB-01
  activity: Install a bare-metal Proxmox node from power on to cluster joined
  target: 30 minutes
  test: AT-01
runbooks:
- id: RB-01
  name: Build a bare-metal Proxmox node
  inputs: node name, role, cluster, management IP, disks, answer file path
  outputs: a joined node in NetBox status active
  components:
  - BC-01
  - BC-21
  - BC-22
  - BC-18
  links:
  - TB-01
  - AT-01
tests:
- id: AT-01
  name: Bare-metal node install time
  pass: Joined within 30 minutes (TB-01)
proprietary:
- id: PR-01
  item: Proxmox VE and PBS subscription
  need: Required for production. Optional in the lab.
```

### 17.2 Repository layout

```text
p1-build/
  README.md                      this document, or a link to it
  build-specification.yaml       pins, budgets, runbook hooks, tests
  inventory/                     generated from NetBox, never edited by hand
  answer-files/                  one per hardware node, generated
  images/                        golden image build scripts and reports
  roles/                         one Ansible role per BC
  quadlets/                      container definitions by BC and digest
  firewall/                      OPNsense config.xml and isolation rule sets (L1, L2, L3)
  repos/                         snapshot lists, ring links, promotion log
  bundles/                       manifests and signatures of imported bundles
  runbooks/                      generated from hooks, reviewed by people
  tests/                         acceptance tests AT-01..AT-20 with recorded results
  evidence/                      measured times, reports, exercise records
```

### 17.3 Automation boundaries

- Automation may build, clone, back up, restore into a test target, patch ring0 and ring1, run tests and compile evidence.
- A human approves: ring2 patching, isolation level changes, restores onto production names, import of a bundle, secret unsealing, any change to firewall rule sets and any exception.
- Automation never holds OpenBao unseal shares, the offline CA root key, the tape vault keys or HN-C credentials.
- Everything automation does is logged to Z2.

## 18. Risks, limits and known issues

### 18.1 Risks of this design

| ID | Risk | Effect | Mitigation |
|---|---|---|---|
| R-01 | Proxmox has one vendor and one project community | A policy or licence change would force a platform change | Guests are standard KVM VMs and qcow2 or raw disks. Export is possible. Keep the build in Git. |
| R-02 | PBS immutability not available | A compromised primary PBS could be deleted | Isolated pull PBS, WORM tape, AT-20 |
| R-03 | One OS family | A common OS defect hits everything | Rings and snapshots. The firewall (BSD) and the hypervisor (Debian) are different families. |
| R-04 | Newer kernels on older hardware | A patch could stop a node booting | Pin kernel, test the exact model, keep previous kernel |
| R-05 | Golden image defect | All new VMs inherit it | Scan, test boot, keep the last two templates |
| R-06 | Time targets are not measured | Plans may be wrong | Section 13 tests. Replace targets with measurements |
| R-07 | K pins out of date | Wrong version built | Please confirm at time of deployment and record the version (section 4.1 rule 6) |
| R-08 | AGPL components (Proxmox, Grafana, Velociraptor, Synapse, CISO Assistant) | Obligations if modified and offered over a network | Run unmodified upstream builds. Get legal advice before modifying. |
| R-09 | Wazuh licence statements differ between sources | Unclear obligations | Legal review before final selection (BC-12) |
| R-10 | Cluster loss of quorum | Services stop | Three nodes or quorum device, two corosync links, tested in AT-10 |
| R-11 | Isolation for 90 days exhausts disk or certificates | Failures in month 3 | AT-19, certificate lifetime 400 days, retention sizing |

### 18.2 Limits of this document

- Nothing was built, timed or tested. All figures are targets.
- The Proxmox answer file keys, proxmox-boot-tool syntax, PBS tape syntax and several product versions are marked K: Please confirm at time of deployment.
- Hardware sizes are starting points.
- Windows, OT vendor products and the operator's own control systems are outside the build. Section 15 lists what to buy.
- It does not assess any organisation and it is not an ASD publication.
- Legal and licence conclusions are not legal advice.
### 18.3 Known issues found during research

| ID | Issue | Source type | Handling |
|---|---|---|---|
| KI-01 | Proxmox kernel 7.0.x reportedly crashes some older servers (an HP Gen8 example) and the 6.17 kernel needed to be pinned | Forum report | Test the exact model. Pin the kernel until the lab shows the new one is safe. |
| KI-02 | PBS 4.2 needs hardware that Debian 13 supports. An old Dell R510 with an H700 controller had install problems | Forum report | Use current hardware or test first. Use HBA pass-through. |
| KI-03 | PBS regular datastores lack true immutability | Forum report | Section 10.5 |
| KI-04 | OpenBao had a remote code execution flaw reported in October 2026 | Project report | Install the fixed patch release. Check the advisory. |
| KI-05 | Keycloak realm import does not update an existing realm | Project behaviour (K) | Use keycloak-config-cli for reconcile jobs |
| KI-06 | Only the latest Keycloak minor is supported | Project policy | Upgrade each release cycle |
| KI-07 | Some sources show different latest PostgreSQL 18 patch versions (18.6 and 18.7) | Cached pages | Take the version from the pinned distribution snapshot |
| KI-08 | AlmaLinux 10 requires x86-64-v3 CPUs for standard images | Project policy (K) | Check CPUs, or use the v2 image |

## 19. Glossary

| Term | Meaning |
|---|---|
| PVE | Proxmox Virtual Environment, the hypervisor and cluster manager. |
| PBS | Proxmox Backup Server. |
| Live restore | Starting a restored VM before all its data has been copied back. |
| Dirty bitmap | A record of changed disk blocks that lets an incremental backup skip unchanged data. |
| Quadlet | A systemd feature that runs a Podman container from a unit-like file. |
| Golden image | The signed VM template every guest is cloned from. |
| Ring | A group of hosts updated together (ring0 test, ring1 pilot, ring2 production). |
| Snapshot (repository) | A dated frozen copy of a package repository. |
| Bundle | A signed set of files carried across a boundary. |
| HA | High availability. Automatic restart of a VM on another node. |
| Corosync | The cluster messaging layer used by Proxmox. |
| ZFS | A file system with checksums, snapshots and replication. |
| WORM | Write once, read many. A medium that cannot be rewritten. |
| LTO | Linear Tape-Open, a tape format. |
| HBA | Host bus adapter, a disk controller without RAID. |
| Redfish | A standard remote hardware management API. |
| CARP | Common Address Redundancy Protocol, used for firewall failover. |
| RTO | Recovery time objective. |
| RPO | Recovery point objective. |
| OM1 to OM4 | Operating maturity levels from the blueprint: console-led, scripted, GitOps, continuous assurance. |
| SBB | Solution building block. |
| FOSS | Free and open source software. |

## 20. Sources and verification log

### 20.1 Facts checked on the web on 2026-12-14 and 2026-12-15

Searches were made through a general web search tool. Pages were not individually downloaded unless stated. Official project sites for each product are the place to confirm: proxmox.com, almalinux.org, opnsense.org, keycloak.org, opensearch.org, prometheus.io, ansible.com, podman.io, grafana.com, forgejo.org, postgresql.org, openbao.org, wazuh.com, zeek.org, suricata.io.


| Fact | Value found |
|---|---|
| Proxmox VE 9 | Released 2025-08-05 on Debian 13. 9.3 released 2026-11-25. PVE 8 ended 2026-08-31. |
| Proxmox Backup Server | 4.2 released 2026-04-29. Push and pull sync. S3 datastores introduced in 4.0. Tape and removable datastores are the air-gapped options. Forum posts say regular datastores lack true immutability. |
| AlmaLinux 10 | Released 2025-05-27. 10.3 on 2026-11-16. Active support to 2030-05-31, security to 2035-05-31. AlmaLinux 9 active support ends May 2027. |
| OPNsense | 26.7 line, 26.7.11 on 2026-12-08. January and July releases. 26.1 ended 2026-07-15. |
| Keycloak | 26.8 on 2026-10-01, 26.8.2 on 2026-11-05. Only the latest minor supported. |
| OpenSearch | 3.10.1 on 2026-11-24. 2.19.8 maintenance. |
| Prometheus | 3.13 LTS, 3.13.6 on 2026-12-03, supported to 2027-07-31. Latest 3.16.0. |
| ansible-core | 2.22.1 on 2026-11-30. 2.21.7. 2.20.12 supported to 2027-05-31. |
| Podman | 5.8 LTS, 5.8.11, security support to 2027-06-07. |
| Grafana | 13.4.0 on 2026-12-08. 13.3 security support to 2027-07-20. |
| Forgejo | 15.0 LTS, 15.0.13 on 2026-12-10, supported to 2027-07-15. 17.0 on 2026-10-15. |
| PostgreSQL | 18 (18.7 reported 2026-11-09, supported to 2030-11-14). 17.12, 16.16, 19.0 released 2026-11-19. |
| OpenBao | MPL-2.0, Linux Foundation OpenSSF project, 2.6.1 on 2026-07-22. A remote code execution flaw was reported in October 2026. |
| Wazuh | 4.14.7 on 2026-07-30. Licence statements differ between sources (GPL-2.0, and one source says AGPL-3.0 for the engine). |
| Suricata and Zeek | Suricata 8.0.8 on 2026-10-29. Zeek 8.0.9 LTS on 2026-07-06 and 9.0 LTS on 2026-09-14. |
| Guacamole | 1.6.0. |

### 20.2 Items marked K: Please confirm at time of deployment

NetBox latest 4.x version, Wazuh 5.0 status, Malcolm latest release, OpenBao release after 2.6.1, Velociraptor, Zot, Trivy, cosign, syft, grype, Fluent Bit, SeaweedFS, Semaphore, ansible-rulebook, DFIR-IRIS, MkDocs, Matrix Synapse, osquery, FreeIPA, chrony, Squid, Unbound and OpenSCAP versions on AlmaLinux 10, Proxmox answer-file keys, PBS tape commands, and every vendor product named in section 15.

### 20.3 Source documents behind the requirements

The requirements come from published guidance paraphrased in the Pattern One reference architecture: ASD *Essentials for OT* (2026), ASD *CI Fortify* (2025), and the British Library's review of its October 2023 cyber incident (8 March 2024). This document restates what it needs and does not require them to be read.

