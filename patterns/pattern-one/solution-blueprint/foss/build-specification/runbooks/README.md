# Pattern One, Variant A: runbooks

Operating runbooks for SRE, platform, network, identity and security teams. They are the level below the Pattern One Variant A **build specification** and turn each of its runbook hooks into step by step procedures that are fast, simple and safe to follow under pressure. They cover building and rebuilding nodes and VMs, backup and restore, patching, firewall replacement, isolation, secrets, time, bundle import and the exercises that prove they work. They are written so that people and automation can use them without any other document, and so that a printed copy can be used when every system is down.

> **Status.** Unofficial, independent. Not endorsed by ASD, the British Library or any project or vendor named. Not an assessment of anyone. Product choices, commands, times and rules are the author's judgement and are **not** ASD requirements. **Nothing here has been run.** Commands are the intended actions for the pinned versions in the build specification. Items marked *confirm at time of deployment* depend on exact versions: Please confirm at time of deployment. Time figures are targets until the acceptance tests produce measured values. Test every runbook in the lab before relying on it.

## Contents

1. [At a glance](#1-at-a-glance)
2. [Scope, sources and conventions](#2-scope-sources-and-conventions)
3. [Roles, approvals and escalation](#3-roles-approvals-and-escalation)
4. [Before you need them](#4-before-you-need-them)
5. [Rules for every runbook](#5-rules-for-every-runbook)
6. [Runbook index](#6-runbook-index)
7. [Runbooks](#7-runbooks)
8. [Emergency procedures](#8-emergency-procedures)
9. [Exercise and test calendar](#9-exercise-and-test-calendar)
10. [Evidence and records](#10-evidence-and-records)
11. [Automation interface](#11-automation-interface)
12. [Troubleshooting quick reference](#12-troubleshooting-quick-reference)
13. [Limits](#13-limits)
14. [Glossary](#14-glossary)
15. [Sources and verification log](#15-sources-and-verification-log)

## 1. At a glance

**What this level is called.** Level 4 of the Pattern One document stack.

| Level | Name | Contents |
|---|---|---|
| 1 | Reference architecture | Requirements, zones, components, flows, tests. Technology neutral. |
| 2 | Solution blueprint | Products per building block and operating mode by maturity. |
| 3 | Build specification | Pinned versions, hardware and OS standards, build pipeline, time budgets, acceptance tests, runbook hooks. |
| 4 | **Runbooks** (this document) | Step by step procedures, approvals, checks, back-out and evidence for 18 operations, plus emergency procedures, exercises and records. |

**The design in one paragraph.** The estate is Proxmox VE clusters running AlmaLinux 10 virtual machines cloned from one signed golden image, backed up by Proxmox Backup Server (PBS) with an isolated pull-only second PBS and LTO tape, patched in rings from dated repository snapshots, and configured by Ansible from Git. Every runbook here follows one shape: **when to use it, who runs it, who approves, what must be true first, numbered steps each with a check, how to back out, and what evidence to keep.**

**The runbooks.**

| Group | Runbooks |
|---|---|
| Build | RB-01 node, RB-02 VM, RB-03 golden image |
| Backup and recovery | RB-04 backup, RB-05 restore one VM, RB-06 restore Class A, RB-07 full rebuild, RB-08 tape restore, RB-18 monthly restore test |
| Patching | RB-10 ring patching, RB-11 Proxmox nodes, RB-12 emergency patch, RB-17 bundle import |
| Protection and identity | RB-09 identity rebuild, RB-13 firewall replacement, RB-14 isolation, RB-15 OpenBao unseal, RB-16 time |

**How to use this under pressure.** (1) Find the runbook in section 6. (2) Read *when to use it* and *stop conditions*. (3) Do the preconditions. (4) Follow the steps in order and do each check before the next step. (5) If a check fails, use the back-out. Never skip a check to save time: the checks are where the time is saved later.

## 2. Scope, sources and conventions

**Scope.** Operating the technology that Pattern One places in zones Z2, Z3, Z4, Z7, Z8 and the firewalls between them. Zones Z5 (operations), Z6 (safety) and Z9 (legacy enclave) hold the operator's own OT equipment: their runbooks are the operator's. These runbooks only monitor, back up and isolate them.

**Pattern One in brief** (so this document needs no other). Pattern One keeps a minimum viable service running while cut off from every other network for months, and rebuilds it completely from offline known-good material. Zones: Z0 outside, Z1 corporate IT, Z2 evidence (write-once logs), Z3 OT DMZ (gateway and staging), Z4 vital services (identity, registers, detection, monitoring, backup), Z5 operations, Z6 safety, Z7 test and development, Z8 privileged management, Z9 legacy enclave. Flows between zones are default deny. Recovery is ordered in tiers R0 (hardware, network, firewalls), R1 (time, secrets, identity), R2 (registers, registry, repositories, backup), R3 (gateway, detection, monitoring, automation), R4 (everything else). Services are in classes A (identity, time, naming, registers, secrets, gateway, backups, firewalls, collector), B (detection, monitoring, evidence, automation, sensors), C (dashboards, documentation, case management, chat, test) and D (the whole estate from bare metal).

**Conventions.**


| Item | Meaning |
|---|---|
| `<angle brackets>` | A value you must replace. |
| Step and check | Each step has a check. Do not go on until the check passes. |
| Target | A planned time, not a guarantee. Acceptance tests measure it. |
| Confirm at time of deployment | The exact command or option depends on the version: Please confirm at time of deployment. |
| Approver | The person who must say yes before the step starts. Record the name. |
| BC-nn, RB-nn, AT-nn, TB-nn | Component, runbook, acceptance test, time budget identifiers from the build specification. |
| Hold flag | A switch in the automation that stops all ordinary changes while an incident or isolation is in effect. |

**Command style.** Commands run from the automation host in Z8 unless a step names another host. They are shown in backticks. Where a step uses a playbook, the playbook is in the `playbooks/` directory of the build repository (section 11.2) and takes the same inputs as the step lists.

## 3. Roles, approvals and escalation

| Role | Does | Can approve | Must not |
|---|---|---|---|
| Incident lead | Owns decisions during an incident, sets isolation level, chooses restore date | Isolation changes, restore to production names, bundle import during incident | Run steps themselves while leading |
| Platform owner | Owns hypervisors, backups, patching | Ring1 and ring2 patching, node joins, restores of production VMs | Approve their own changes |
| Security lead | Owns images, bundles, keys, exceptions | Image release, bundle import, re-keying, emergency patches | Hold unseal shares |
| Network lead | Owns firewalls and switches | Rule set changes, firewall replacement | Change rules by hand outside Git |
| Identity lead | Owns FreeIPA and certificates | Identity rebuild, CA re-issue | Hold the offline root key alone |
| Operations lead | Owns plant operations | Isolation timing against operations, return to normal | Accept risk on the incident lead's behalf |
| Platform engineer, network engineer, identity engineer | Run the runbooks | Nothing outside their runbook | Skip a check |
| Key custodians (five) | Each holds one OpenBao unseal share | Unseal with two others (three of five) | Share their share, write it down or photograph it |
| Scribe | Keeps the record with times and decisions | Nothing | Run steps |
| Executive sponsor | Accountable for the service | Full rebuild (RB-07), release of isolation after L3 | Direct technical steps |

**Two-person rule.** These actions need two people present, one acting and one watching and signing: ring2 patching, L3 isolation and its release, unseal, tape retrieval, bundle import, firewall rule changes in production, and a full rebuild.

**Escalation.** If a step has no approver available within 15 minutes, escalate to the next on the list: platform owner, then security lead, then operations lead, then executive sponsor. Record each attempt. The contact table for your site is part of the break-glass pack (section 4) and is **not** held in this document.

## 4. Before you need them

### 4.1 Break-glass pack

Each site keeps **two printed copies** in different places, in a form that does not depend on any system being recovered. Check the pack every quarter.


| Item | Notes |
|---|---|
| These runbooks, printed | Latest version, with the revision date on every page. |
| Build specification extracts | Hardware and VM inventory, addressing plan, restore order, time budgets. |
| Network and cable drawings | Including labelled isolation points and cable register. |
| Break-glass credentials | In sealed, numbered envelopes: BMC accounts, firewall console, local administrator, PBS keys. Log each opening. |
| OpenBao unseal shares | One envelope per custodian, held separately. Second set at the second site. |
| Contacts | Staff, suppliers, regulators and emergency services, with alternative channels (radio, telephone, messaging) and who to call first. |
| Answer files and firewall `config.xml` | On offline media, with checksums. |
| PBS encryption key | Offline copy, sealed. |
| Tape index | Cartridge labels, media sets, dates and locations. |
| Offline tools media | Installer ISOs, signed golden image, minimum package snapshot. |
| Blank forms | Change record, evidence sheet, cartridge log, custody log. |

### 4.2 Access

- Admin workstations (PAW) in Z8 are the only place these runbooks are run from. Logon uses passkeys (FreeIPA through SSSD). If identity is down, use the break-glass credentials and log it.
- The automation host runs Ansible and Semaphore. If it is down, the printed commands can be run by hand from a PAW.
- Console access to every node through its BMC is by the Z8 management network only.

### 4.3 Readiness checklist (monthly)

1. Break-glass pack present, sealed, in date.
2. Last restore test passed (RB-18).
3. Isolated PBS pull is less than 4 hours old.
4. Tape for last week exists in the safe and is logged.
5. All custodians known and reachable.
6. Spare firewall appliance and spare node parts counted.
7. Golden image newer than 40 days.
8. No open exception older than its review date.

## 5. Rules for every runbook

1. **Change record first.** Open a record (ticket) with the runbook ID, reason, approver and start time. Close it with the result. The record is evidence.
2. **Backup before change.** If the runbook changes a production host, confirm a verified backup from the last 24 hours (RB-04) first.
3. **One thing at a time.** Pairs and clusters change one member at a time. Never two members of a quorum together.
4. **Check after every step.** If a check fails, stop. Use the back-out. Do not improvise.
5. **Stop conditions are absolute.** If a runbook names a stop condition and it occurs, stop and escalate.
6. **No shortcuts out of Git.** Firewall rules, configuration and images come from Git. Hand changes are recorded and then put into Git within one working day.
7. **Hold flag.** During isolation or an incident, set the hold flag so that no routine automation runs.
8. **Evidence.** Save logs, outputs and times to `evidence/` and ship them to Z2. A runbook that left no evidence did not happen.
9. **Compromise is assumed in doubt.** If compromise is suspected, restore to new names with the network down, test, then switch. Use the isolated PBS, not the primary.
10. **Times.** Write real times in the record. Targets are replaced by measured values after each test.
11. **Never share secrets.** Shares, passwords and keys are never written in tickets or chat.
12. **Communicate.** Tell operations at the start and end of any planned change, and every 30 minutes during an incident. Use the out-of-band channel if systems are degraded.

## 6. Runbook index

| ID | Runbook | Use when | Run by | Approver | Time target | Test |
|---|---|---|---|---|---|---|
| RB-01 | Build a bare-metal Proxmox node | A new, replaced or rebuilt hardware node must join a Proxmox cluster. | Platform engineer | Platform owner (production clusters). None for the lab and test clusters. | 30 minutes (install a bare-metal proxmox node from power on to cluster joined) | AT-01 |
| RB-02 | Create a VM from the golden template | A new virtual machine is needed, or a service VM is being rebuilt. | Platform engineer or automation | None for Z7 test. Platform owner for production zones. | 5 minutes to login, 10 minutes to service ready (create a new vm from the golden template) | AT-02 |
| RB-03 | Rebuild the golden image | Monthly after the new repository snapshot is imported, and on demand after an emergency patch. | Platform engineer | Security lead signs the image release. | 60 minutes (rebuild golden image) | AT-03 |
| RB-04 | Start a backup job and verify | Before a risky change, when a new VM is added, to check a failed backup, or at scheduled times. | Platform engineer or automation | None. | 15 minutes (full backup of a 100 gb vm, first run) | AT-04 |
| RB-05 | Restore one VM | A VM is lost, corrupted or must be returned to an earlier state. | Platform engineer | Platform owner for production VMs. If compromise is suspected, the incident lead as well. | Under 5 minutes to running, 20 minutes to complete (restore a 100 gb vm and start it) | AT-05 |
| RB-06 | Restore Class A | A cluster, host or storage failure has taken out several Class A VMs. | Platform engineer, with a second engineer | Incident lead. | Under 1 hour to running (restore the full class a set (about 14 vms)) | AT-06 |
| RB-07 | Full estate rebuild | The estate (or a whole site) must be rebuilt from bare metal. | Platform team with a second pair of hands; incident lead in charge | Incident lead and executive sponsor. | Under 24 hours (restore the whole estate (about 40 vms) onto rebuilt hardware) | AT-07 |
| RB-08 | Tape restore | The isolated PBS and primary PBS are lost, or a tape copy must be read (annual test or evidence retrieval). | Platform engineer and backup custodian | Platform owner. Incident lead if live incident. | About 360 MB/s native (K): 1 TB in about 50 minutes after the cartridge is loaded (restore from lto tape) | AT-08 |
| RB-09 | Rebuild identity | One or more FreeIPA servers are lost or corrupt, or the domain must be rebuilt. | Identity engineer | Identity lead and incident lead. | 2 hours (rebuild identity (all freeipa replicas lost)) | AT-14 |
| RB-10 | Patch a ring | Monthly patch cycle, or any planned ring-by-ring update. | Platform engineer (automation runs the steps); second engineer for ring2 | Platform owner for ring1 and ring2. Change record for ring2. | Under 15 minutes including backup (patch one vm through a ring); Under 4 hours (patch the whole production ring) | AT-09 AT-11 |
| RB-11 | Patch a Proxmox node | Applying updates to Proxmox VE and PBS nodes. | Platform engineer | Platform owner. | 20 minutes per node (patch a proxmox node) | AT-10 |
| RB-12 | Emergency patch | A critical vulnerability must be fixed outside the monthly cycle. | Platform engineer and security lead | Security lead and platform owner. | Applied within 72 hours of the package being available (critical cve emergency patch) | AT-12 |
| RB-13 | Replace a firewall | A firewall unit has failed, is being upgraded, or the configuration must be restored. | Network engineer | Network lead. Security lead for rule changes. | 30 minutes (rebuild a firewall from config) | AT-13 |
| RB-14 | Enact isolation level | Threat or incident requires cutting network paths into or out of the vital estate. | Network engineer (enacts); incident lead (decides) | Incident lead. Two people for L3. Notify the operations lead. | Not timed (done as needed) | AT-15 |
| RB-15 | Unseal OpenBao | OpenBao has sealed, been restored from a snapshot, or must be rebuilt. | Two key custodians and a platform engineer | Security lead. | Not timed (done as needed) | AT-16 |
| RB-16 | Rotate time source | Time source fails, is replaced, or drift alarms fire. | Platform engineer | None for checks. Platform owner to change sources. | Not timed (done as needed) | AT-17 |
| RB-17 | Import a release bundle | New software, images, firmware or repository snapshots must enter the vital estate. | Release engineer (Z7 and media station) and import operator (Z3) | Security lead approves every bundle. Platform owner for production import. | Not timed (done as needed) | AT-18 |
| RB-18 | Restore test (monthly) | Monthly, to prove that restores still work. | Platform engineer on rota | None. The result goes to the platform owner. | Not timed (done as needed) | AT-05 |

## 7. Runbooks

### RB-01 Build a bare-metal Proxmox node

| Field | Value |
|---|---|
| Use when | A new, replaced or rebuilt hardware node must join a Proxmox cluster. |
| Run by | Platform engineer |
| Approver | Platform owner (production clusters). None for the lab and test clusters. |
| Inputs | node name, role, cluster, management IP, disks, answer file path |
| Outputs | a joined node in NetBox status active |
| Components | BC-01 Proxmox VE (hypervisor and cluster), BC-21 Local OS repository mirror (reposync, createrepo_c, nginx), BC-22 proxmox-offline-mirror (Proxmox repositories), BC-18 ansible-core and Semaphore UI (automation runner) |
| Time target | 30 minutes (install a bare-metal proxmox node from power on to cluster joined) |
| Linked tests | AT-01 |

**Before you start**

- The node exists in NetBox with status *planned*: serial number, BMC address, role, cluster, management address, disk list.
- The BMC credentials are in OpenBao (or in the sealed break-glass envelope).
- The installer ISO and the offline repository snapshot (BC-22) are on the build station in Z8.
- The cluster has enough spare capacity to lose one node (N+1) after this node joins, or this is a replacement for a failed node.
- You know the cluster name, the two corosync addresses and the storage layout from the build specification.

**Stop conditions**

- Quorum is lost on the cluster at any point: stop and follow section 8.1 (quorum loss) only after a second engineer joins.
- The node has a different CPU family to the rest of the cluster and live migration is refused: stop and ask the platform owner.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Generate the answer file from NetBox: `ansible-playbook playbooks/answer-file.yml -e node=<node>`. | A file `answer-files/<node>.toml` exists, is committed to Git, and the installer's validation command accepts it. |
| 2 | Prepare the BIOS through the BMC (Redfish): `ansible-playbook playbooks/bmc-prepare.yml -e node=<node>`. | The report shows UEFI boot, Secure Boot on, TPM 2.0 present, virtualization on, disks in pass-through (host bus adapter) mode. |
| 3 | Mount the installer ISO as virtual media (or PXE boot) and boot once: `ansible-playbook playbooks/bmc-boot.yml -e node=<node>`. | The BMC console shows the automated installer running with no prompts. |
| 4 | Wait for the install and the first-boot hook. Do not interrupt. Typical time is 10 to 15 minutes. | `ssh <node>` works with your SSH-CA certificate on the management address. |
| 5 | Run the bootstrap role: `ansible-playbook site.yml --limit <node> --tags bootstrap`. | `chronyc tracking` shows sync to the local time servers. `dnf`/`apt` sources point only at the local snapshot. The Wazuh agent, node exporter and Fluent Bit are active. |
| 6 | Create or join the cluster. New cluster: `pvecm create <cluster> --link0 <addr0> --link1 <addr1>`. Existing cluster: `pvecm add <existing-node> --link0 <addr0> --link1 <addr1>`. | `pvecm status` shows *Quorate: Yes* and the expected number of votes and two active links. |
| 7 | Create the ZFS guest pool and add the storage definition, then create replication jobs for Class A guests that should land here: `pvesr create-local-job <vmid>-<n> <target-node> --schedule '*/5'`. | `pvesr status` shows jobs with no errors. `zpool status` is healthy. |
| 8 | Add the node to HA groups and anti-affinity rules for its role. | `ha-manager status` lists the node as active. |
| 9 | Set the node to *active* in NetBox, add it to the backup configuration export, and run a small live migration of a test VM to and from the node. | Migration completes both ways. NetBox shows *active*. |
| 10 | Record the elapsed time from step 2 to step 6 as evidence for acceptance test AT-01. | The time is stored in `evidence/`. Target 30 minutes. |

**Back out.** If the node fails to join or fails a check: power it off through the BMC, set NetBox to *failed*, and if it half-joined run `pvecm delnode <node>` from a healthy node. Wipe the disks from the BMC before retrying. Do not leave a half-joined node in the cluster.

**Evidence to keep.** Answer file in Git, bootstrap run log, `pvecm status` output, replication status, elapsed time, NetBox change record.

### RB-02 Create a VM from the golden template

| Field | Value |
|---|---|
| Use when | A new virtual machine is needed, or a service VM is being rebuilt. |
| Run by | Platform engineer or automation |
| Approver | None for Z7 test. Platform owner for production zones. |
| Inputs | vm name, zone, class, cpu, ram, disk, roles |
| Outputs | running VM registered in NetBox and backup job |
| Components | BC-03 AlmaLinux (guest and bare-metal operating system), BC-18 ansible-core and Semaphore UI (automation runner), BC-02 Proxmox Backup Server (backup engine) |
| Time target | 5 minutes to login, 10 minutes to service ready (create a new vm from the golden template) |
| Linked tests | AT-02 |

**Before you start**

- The VM exists in NetBox with name, zone, class (A, B, C), CPU, memory, disk, address and roles.
- The current golden template ID is recorded in `images/current` (see RB-03).
- The target cluster has the memory and storage space.
- Firewall rules for the new address are in Git and applied (only for zones that have a rule set per host).

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Pick the template and the target node: the least loaded node in the cluster that does not already hold the VM's pair partner. | `pvesh get /cluster/resources --type vm` shows no partner VM on the chosen node. |
| 2 | Clone: `qm clone <template-id> <vmid> --name <name> --full 1 --storage vmpool --target <node>`. | `qm status <vmid>` shows *stopped*. The disk exists. |
| 3 | Set resources and identity: `qm set <vmid> --cores <n> --memory <mb> --ciuser admin --ipconfig0 ip=<addr>/24,gw=<gw> --nameserver <ipa-dns> --sshkeys <ssh-ca-pub-or-break-glass>`; then `qm resize <vmid> scsi0 <size>`. | `qm config <vmid>` shows the values. |
| 4 | Add the VM to HA if Class A or B: `ha-manager add vm:<vmid> --group <group> --state started`. For Class A, create a replication job to a second node. | `ha-manager status` shows the VM. `pvesr status` shows the job. |
| 5 | Start and wait for SSH: `qm start <vmid>`. | `ssh <name>` works within 5 minutes. |
| 6 | Run the roles for this VM: `ansible-playbook site.yml --limit <name>`. | The run ends with no failed tasks. `systemctl --failed` is empty on the VM. |
| 7 | Enrol with FreeIPA, Wazuh and Prometheus (part of the base role). Add the VM to the backup job for its class (RB-04). | `ipa host-show <name>` succeeds. Wazuh shows the agent active. Prometheus target is up. |
| 8 | Run the first backup now and confirm it. | A snapshot appears in the primary PBS datastore. |
| 9 | Set NetBox status to *active*. | NetBox shows *active* with the Proxmox VM ID. |

**Back out.** Stop the VM, remove it from HA and backup jobs, destroy it with `qm destroy <vmid> --purge`, set NetBox to *decommissioned*. A new VM is cheap: rebuild rather than repair.

**Evidence to keep.** Ansible run log, `qm config` output, first backup ID, NetBox record, clone time (for AT-02).

### RB-03 Rebuild the golden image

| Field | Value |
|---|---|
| Use when | Monthly after the new repository snapshot is imported, and on demand after an emergency patch. |
| Run by | Platform engineer |
| Approver | Security lead signs the image release. |
| Inputs | snapshot date |
| Outputs | new template ID and scan report |
| Components | BC-03 AlmaLinux (guest and bare-metal operating system), BC-25 Host hardening set (OpenSCAP, fapolicyd, AIDE, USBGuard, auditd, nftables), BC-21 Local OS repository mirror (reposync, createrepo_c, nginx) |
| Time target | 60 minutes (rebuild golden image) |
| Linked tests | AT-03 |

**Before you start**

- The new dated repository snapshot is imported and signed (RB-17).
- The build VM in Z7 can reach only the local snapshot.
- The official AlmaLinux 10 GenericCloud image and its checksum and signature are on the media station bundle.

**Stop conditions**

- Any high or critical finding in the scan: stop and ask the security lead for an exception or a fix.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Check the signature and checksum of the base image: `sha256sum -c` and the signature check on the checksum file. | Both pass. If either fails, stop. |
| 2 | Copy the base image, then boot it in the build VM with the snapshot as the only repository (`ansible-playbook images/build.yml -e snapshot=<date>`). | The VM boots and cloud-init completes. |
| 3 | Apply the hardening role: SELinux enforcing, security profile from SCAP Security Guide, auditd rules, nftables default deny, sshd certificates only, chrony to local servers, Podman and Quadlet, node exporter, Fluent Bit, Wazuh agent (not enrolled), guest agent. | The play ends with no failed tasks. |
| 4 | Remove machine identity: truncate `/etc/machine-id`, delete SSH host keys and cloud-init state (`cloud-init clean --logs`), clear logs and shell history. | `/etc/machine-id` is empty. No host keys exist. |
| 5 | Scan: run the OpenSCAP profile and a vulnerability scan against the snapshot package list. | No high or critical findings. The report is saved. |
| 6 | Shut down and convert to qcow2 (`qemu-img convert -O qcow2 -c`), compute SHA-256 and sign the checksum with the pipeline key. | Signature verifies with the public key. |
| 7 | Test boot a clone in Z7 and run the smoke test (boot, cloud-init, SSH, enrolment, one Quadlet container). | Smoke test passes. |
| 8 | Import to every cluster as a template (`qm importdisk`, `qm template`). Keep the previous two templates. Write the new ID to `images/current` in Git. | Each cluster lists the new template. Git shows the change. |
| 9 | Record the build time as evidence for AT-03. | Target 60 minutes. |

**Back out.** Do not publish `images/current`. Keep using the previous template. Destroy the failed build VM.

**Evidence to keep.** Build log, OpenSCAP report, vulnerability report, checksum and signature, smoke test result, template IDs.

### RB-04 Start a backup job and verify

| Field | Value |
|---|---|
| Use when | Before a risky change, when a new VM is added, to check a failed backup, or at scheduled times. |
| Run by | Platform engineer or automation |
| Approver | None. |
| Inputs | vm id or group, namespace |
| Outputs | backup ID and verify result |
| Components | BC-02 Proxmox Backup Server (backup engine) |
| Time target | 15 minutes (full backup of a 100 gb vm, first run) |
| Linked tests | AT-04 |

**Before you start**

- The PBS primary datastore has free space (more than 20 per cent).
- The backup network is up.
- The VM or group is in the backup configuration.

**Stop conditions**

- The datastore is more than 90 per cent full: stop new jobs, free space by running prune and garbage collection per policy, and ask the platform owner.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Start the job: `vzdump <vmid> --storage pbs-primary --mode snapshot` (or select the group in the web interface). | The job ends with *OK*. For a running VM the guest agent freezes the file system briefly. |
| 2 | List the new snapshot: `proxmox-backup-client snapshot list --repository <user>@pbs!<token>@<pbs>:<store>`. | The snapshot time is within the last minutes. |
| 3 | Verify it: run a verify job on the datastore or on the namespace (`proxmox-backup-manager verify <store>`). | Verify state is *ok* for the snapshot. |
| 4 | Check the sync to the isolated PBS on the next pull (the isolated PBS pulls; you do not push). | On the isolated PBS the snapshot appears at the next pull. Alert if the pull is older than 4 hours. |
| 5 | Record the backup duration and size for the capacity report. | Values are in `evidence/backup/`. |

**Back out.** A failed backup is not rolled back. Fix the cause (space, network, guest agent), then run again. If a backup repeatedly fails for one VM, take a VM snapshot as a stop-gap and raise a ticket.

**Evidence to keep.** Job log, snapshot ID, verify result, duration and size (for AT-04).

### RB-05 Restore one VM

| Field | Value |
|---|---|
| Use when | A VM is lost, corrupted or must be returned to an earlier state. |
| Run by | Platform engineer |
| Approver | Platform owner for production VMs. If compromise is suspected, the incident lead as well. |
| Inputs | vm id, backup time, target node, live restore yes or no |
| Outputs | running VM and a test result |
| Components | BC-02 Proxmox Backup Server (backup engine) |
| Time target | Under 5 minutes to running, 20 minutes to complete (restore a 100 gb vm and start it) |
| Linked tests | AT-05 |

**Before you start**

- You know the VM ID, the backup time to use and whether to restore under a new name (always do this if compromise is suspected).
- The target node has space.
- If the VM is Class A, check the replica on the second node first: a replica may be quicker (start it with `ha-manager`).

**Stop conditions**

- Restore reads from the primary PBS and the primary PBS is suspect: use the isolated PBS (HN-C) or tape (RB-08) instead.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Find the snapshot: `proxmox-backup-client snapshot list` for the VM, or the PBS web interface. | You can see the time and the verify state *ok*. Choose the latest verified snapshot before the incident. |
| 2 | Restore with live restore: `qmrestore pbs-primary:backup/vm/<vmid>/<time> <newvmid> --live-restore 1 --storage vmpool`. For a suspected compromise, add `--unique 1` and keep the network disconnected (`qm set <newvmid> --net0 ...,link_down=1`). | The VM starts within 5 minutes. Data streams in the background. |
| 3 | Wait for the live restore to finish. | The task ends with *OK*. For a 100 GB VM expect about 20 minutes. |
| 4 | Check the application: service health, a test login, a data sample, log lines with no errors. | The application checks in the component page (build specification section 16.3) pass. |
| 5 | If the VM is a database server, check consistency with the application's own tool. | No errors. Do not use live restore for databases that time out on slow first reads: restore fully first. |
| 6 | Reconnect the network or switch the name and address to the restored VM; stop and remove the old VM only when the restored one is confirmed. | Clients work. Prometheus and Wazuh show the restored VM. |
| 7 | Add the restored VM to HA, replication and backup jobs. | `ha-manager status` lists it. First backup is verified. |
| 8 | Record the restore time for AT-05. | Target 5 minutes to running. |

**Back out.** If the restored VM is wrong, destroy it and restore an earlier snapshot. The old VM is untouched until step 6.

**Evidence to keep.** Restore task log, snapshot time used, application check results, times.

### RB-06 Restore Class A

| Field | Value |
|---|---|
| Use when | A cluster, host or storage failure has taken out several Class A VMs. |
| Run by | Platform engineer, with a second engineer |
| Approver | Incident lead. |
| Inputs | site, backup time |
| Outputs | all Class A VMs running |
| Components | BC-02 Proxmox Backup Server (backup engine), BC-18 ansible-core and Semaphore UI (automation runner) |
| Time target | Under 1 hour to running (restore the full class a set (about 14 vms)) |
| Linked tests | AT-06 |

**Before you start**

- The cluster hardware is healthy, or has been rebuilt (RB-01).
- The isolated PBS or primary PBS is reachable.
- NetBox, or its printed export, is available to read the dependency order.
- The incident lead has said whether compromise is suspected (decides the backup source and the network state).

**Stop conditions**

- More than one engineer is not available: do not start the parallel restores. Do identity and time first and wait.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Declare the restore: open the record, note the time, assign a scribe. | Record exists. |
| 2 | List Class A VMs and their order from NetBox: `ansible-inventory --graph class_a` (or the printed export). | You have the order: time and identity first, then secrets, registers, registry, gateway, collectors. |
| 3 | Restore time services: the chrony servers are hardware or small VMs. Check them (`chronyc tracking`). Restore if needed with RB-05. | Offset under 1 ms with a good source. |
| 4 | Restore identity and secrets with RB-09 and RB-15, in that order if both are lost. | FreeIPA answers; OpenBao is unsealed. |
| 5 | Restore the rest of Class A in parallel groups of at most four with RB-05, using live restore. | Each VM passes its application check. |
| 6 | Check HA and replication are active for all restored VMs. | `ha-manager status` and `pvesr status` clean. |
| 7 | Check monitoring and evidence: Prometheus targets up, Wazuh agents connected, evidence ingestion lag under 60 seconds. | Alerts clear. |
| 8 | Hand over to RB-07 for Class B and C, or close the record. | Record updated with times. |

**Back out.** Each VM restore is independent; see RB-05 back-out. Do not restore a VM onto a node that failed until it is rebuilt.

**Evidence to keep.** Restore order list, per-VM times, application checks, total time (for AT-06). Target under 1 hour to running.

### RB-07 Full estate rebuild

| Field | Value |
|---|---|
| Use when | The estate (or a whole site) must be rebuilt from bare metal. |
| Run by | Platform team with a second pair of hands; incident lead in charge |
| Approver | Incident lead and executive sponsor. |
| Inputs | site, backup source (isolated PBS or tape) |
| Outputs | estate running per recovery tier |
| Components | All components |
| Time target | Under 24 hours (restore the whole estate (about 40 vms) onto rebuilt hardware) |
| Linked tests | AT-07 |

**Before you start**

- The break-glass pack for the site is on hand: printed runbooks, drawings, contacts, addresses, answer files, firewall `config.xml`, unseal shares (custodians present), PBS keys.
- Hardware is present, powered and cabled.
- Isolation level and network state are decided by the incident lead.
- The backup source is chosen: isolated PBS first, tape only if the isolated PBS is lost.

**Stop conditions**

- Compromise is suspected and the backup date is uncertain: do not restore beyond R1 until the incident lead has chosen a known-good snapshot date.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Open the record and start the clock. Assign roles: incident lead, platform lead, network lead, identity lead, scribe. | Roles named in the record. |
| 2 | R0: rebuild the firewalls (RB-13) and confirm the switch configuration. | Zone traffic is controlled. Default deny is in place. |
| 3 | R0: rebuild hardware nodes in parallel with RB-01 (several engineers, one node each). Rebuild PBS primary first if it is lost. | All nodes joined. PBS reachable. |
| 4 | R0: bring the isolated PBS (HN-C) online as a read source on its separate network. If lost, load tape (RB-08). | Datastore readable. |
| 5 | R1: restore time (RB-16 check), secrets (RB-15) and identity (RB-09). | Time, vault and identity healthy. |
| 6 | R2: restore NetBox, the registry, the repository server and the backup tooling with RB-05. | Registers readable. Registry serves images. |
| 7 | R3: restore the gateway, detection, monitoring and automation with RB-06 style batches. | Wazuh, Prometheus and the runner work. |
| 8 | R4: restore Class B then C. | Services pass their checks. |
| 9 | Check isolation: confirm the firewall rule set matches the level the incident lead set (RB-14 check). | Flow test shows the permitted flows only. |
| 10 | Run the post-rebuild checks (acceptance tests AT-06, AT-19 smoke) and sign off tier by tier. | All tiers signed. |
| 11 | Record total time for AT-07. Target under 24 hours. | Time recorded. |

**Back out.** Each tier is gated. If a tier fails its checks, stay in that tier. Never restore a higher tier on a failed lower one.

**Evidence to keep.** Per-tier start and end times, restore logs, checks, who signed, decisions and exceptions.

### RB-08 Tape restore

| Field | Value |
|---|---|
| Use when | The isolated PBS and primary PBS are lost, or a tape copy must be read (annual test or evidence retrieval). |
| Run by | Platform engineer and backup custodian |
| Approver | Platform owner. Incident lead if live incident. |
| Inputs | cartridge label, datastore, snapshot |
| Outputs | datastore populated |
| Components | BC-02 Proxmox Backup Server (backup engine) |
| Time target | About 360 MB/s native (K): 1 TB in about 50 minutes after the cartridge is loaded (restore from lto tape) |
| Linked tests | AT-08 |

**Before you start**

- The cartridge label and media set are known from the tape inventory (NetBox and the printed index).
- A working tape drive and a PBS host (HN-C or a rebuilt PBS) are available.
- The datastore to restore into exists and has enough space.
- The tape encryption key is available from the sealed envelope or OpenBao.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Retrieve the cartridges from the safe: two people sign the log. | Labels match the index. |
| 2 | Load the first cartridge: `proxmox-tape load-media <label>` (or use the library controls in the web interface). | The drive reports the correct label. |
| 3 | Restore the media set into the datastore: `proxmox-tape restore <media-set-uuid> <store>` (confirm syntax at time of deployment). | The task runs and requests further cartridges as needed. |
| 4 | Load further cartridges when asked. | Task continues with no errors. |
| 5 | Run a verify job on the restored data. | Verify *ok*. |
| 6 | Restore one VM from the result as a test (RB-05 with a new VM ID). | The VM starts and passes its check. |
| 7 | Return cartridges to the safe. Log the return. | Log signed. |

**Back out.** Tape is read-only for restore. If a cartridge fails to read, load the next copy (there should be two sets). Do not erase or overwrite any cartridge during an incident.

**Evidence to keep.** Cartridge log with signatures, restore task log, verify result, test restore, read speed (for AT-08).

### RB-09 Rebuild identity

| Field | Value |
|---|---|
| Use when | One or more FreeIPA servers are lost or corrupt, or the domain must be rebuilt. |
| Run by | Identity engineer |
| Approver | Identity lead and incident lead. |
| Inputs | which replicas are lost |
| Outputs | a healthy domain |
| Components | BC-05 FreeIPA (directory, Kerberos, DNS, certificate authority), BC-07 OpenBao (secrets, SSH CA, break-glass), BC-06 chrony with GNSS and holdover (time service) |
| Time target | 2 hours (rebuild identity (all freeipa replicas lost)) |
| Linked tests | AT-14 |

**Before you start**

- You know which of the replicas still exist: two per site plus one in the isolated enclave.
- The latest `ipa-backup` files are in the PBS or restic repository.
- Time is correct (RB-16).
- The offline root CA key is available if the intermediate CA must be re-issued.

**Stop conditions**

- Replication is half-broken and two replicas disagree: stop and choose the replica with the newest verified state.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Check what is left: `ipa-replica-manage list` on a surviving server, or `ipactl status` on each. | You know the healthy replicas. |
| 2 | If at least one healthy replica exists: remove failed servers with `ipa server-del <fqdn> --force`, create a new VM (RB-02) and run `ipa-replica-install --setup-dns --setup-ca` (join as a replica). | `ipa-replica-manage list` shows the new replica and replication is active. |
| 3 | Check replication: `ipa-healthcheck` and compare `ipa user-find --sizelimit=0` counts between servers. | Counts match. Healthcheck has no errors. |
| 4 | If no healthy replica exists: promote the isolated-enclave replica if it is intact (rebuild others from it). Otherwise restore the last `ipa-backup` onto a fresh VM with `ipa-restore`. | `ipactl status` shows all services running. |
| 5 | If the CA must be rebuilt: sign a new intermediate with the offline root, install it (`ipa-cacert-manage install` and renew) and reissue host certificates. | Certificates validate. Wazuh and Prometheus connect. |
| 6 | Re-enrol hosts that lost trust (`ipa-client-install --force-join` through the automation). | Hosts can log in with a Kerberos ticket. |
| 7 | Test login with a passkey user and a break-glass user. | Both succeed. |
| 8 | Record the time for AT-14. | Target 2 hours. |

**Back out.** Do not delete the surviving replica until the new one is healthy. If the restore is wrong, destroy the new VM and start from the last intact replica.

**Evidence to keep.** Replica list before and after, healthcheck output, certificate list, login tests.

### RB-10 Patch a ring

| Field | Value |
|---|---|
| Use when | Monthly patch cycle, or any planned ring-by-ring update. |
| Run by | Platform engineer (automation runs the steps); second engineer for ring2 |
| Approver | Platform owner for ring1 and ring2. Change record for ring2. |
| Inputs | ring, snapshot date |
| Outputs | patched hosts and report |
| Components | BC-21 Local OS repository mirror (reposync, createrepo_c, nginx), BC-22 proxmox-offline-mirror (Proxmox repositories), BC-18 ansible-core and Semaphore UI (automation runner), BC-02 Proxmox Backup Server (backup engine) |
| Time target | Under 15 minutes including backup (patch one vm through a ring); Under 4 hours (patch the whole production ring) |
| Linked tests | AT-09 AT-11 |

**Before you start**

- The snapshot for this cycle is imported, signed and listed (RB-17).
- The golden image for this snapshot is built (RB-03) and passed ring0 tests.
- A backup of every host in the ring was taken in the last 24 hours and verified (RB-04).
- No incident is in progress and no isolation level above L0 is set.
- A maintenance notice is sent to operations.

**Stop conditions**

- Two members of the same pair fail to come back: stop the ring. Do not continue until one is healthy.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Select the ring and the snapshot: edit `repos/rings.yml` with the dated directory for the ring. | The link for the ring points to the snapshot (`ls -l repos/ring<n>`). |
| 2 | Take a fresh backup of each host in the ring (RB-04) and wait for it. | Each host has a verified snapshot from the last hour. |
| 3 | Patch pairs and clusters one member at a time: `ansible-playbook patch.yml -e ring=<n> --forks <limit>`. The play runs `dnf -y update`, restarts services as needed and reboots when `needs-restarting -r` says so. | No failed tasks. Each member returns before the next starts. |
| 4 | Run the post-patch checks: snapshot date on every host, service health, backups and verify, time offset, FreeIPA replication, OpenBao unsealed, Wazuh agents, evidence lag. | All checks pass. Prometheus shows no new critical alert for 30 minutes. |
| 5 | Soak: ring0 one working day, ring1 three working days before promoting. Watch alerts and logs. | No regressions. |
| 6 | Promote: move the next ring's link to the same snapshot and repeat. Production nodes follow RB-11. | Next ring starts. |
| 7 | When ring2 is done, write the report: hosts patched, exceptions, time taken. | Report in `evidence/patching/`. Target under 4 hours for ring2 (AT-11). |

**Back out.** Roll back with the backup or VM snapshot: restore the host (RB-05) and move the ring link back to the previous snapshot. Hold the cycle and ask the platform owner.

**Evidence to keep.** Ring link history, patch run logs, check results, exceptions register entries, time.

### RB-11 Patch a Proxmox node

| Field | Value |
|---|---|
| Use when | Applying updates to Proxmox VE and PBS nodes. |
| Run by | Platform engineer |
| Approver | Platform owner. |
| Inputs | node |
| Outputs | patched node |
| Components | BC-01 Proxmox VE (hypervisor and cluster), BC-22 proxmox-offline-mirror (Proxmox repositories) |
| Time target | 20 minutes per node (patch a proxmox node) |
| Linked tests | AT-10 |

**Before you start**

- The cluster is quorate with all nodes up.
- A verified backup of every Class A and B guest exists.
- The Proxmox mirror snapshot for this cycle is imported (RB-17) and the node's repository points at it.
- Spare capacity exists to run all guests on N-1 nodes.

**Stop conditions**

- Quorum is lost or a second node fails during the cycle: stop all patching and call the platform owner. Follow section 8.1 (quorum loss).

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Choose the first node (the isolated PBS first for a PBS cycle, then PBS primary). | Chosen. No other node is in maintenance. |
| 2 | Put the node in maintenance and move guests: `ha-manager crm-command node-maintenance enable <node>`; check migration. | All guests run on other nodes. For non-HA guests use `qm migrate <vmid> <target> --online`. |
| 3 | Update: `apt update && apt full-upgrade` against the local mirror. | No errors. Note any kernel change. |
| 4 | Reboot if the kernel or core packages changed. | The node returns within about 5 minutes and rejoins the cluster. |
| 5 | Check: `pvecm status` quorate, `zpool status` healthy, `pvesr status` clean, `systemctl --failed` empty. | All clean. |
| 6 | Leave maintenance: `ha-manager crm-command node-maintenance disable <node>` and allow guests to return. | Guests are balanced again. |
| 7 | Wait 10 minutes, then repeat for the next node. | One node at a time. About 20 minutes per node. |
| 8 | For PBS: confirm no backup or verify job is running before updating, update, reboot, and run a test backup afterwards. | Test backup verifies. |

**Back out.** If a node fails to boot the new kernel, select the previous kernel from the boot menu and pin it with `proxmox-boot-tool kernel pin <version>` (confirm at time of deployment). Stop the cycle and report.

**Evidence to keep.** Per-node times, kernel versions, check outputs.

### RB-12 Emergency patch

| Field | Value |
|---|---|
| Use when | A critical vulnerability must be fixed outside the monthly cycle. |
| Run by | Platform engineer and security lead |
| Approver | Security lead and platform owner. |
| Inputs | CVE ID, affected packages |
| Outputs | patched hosts |
| Components | BC-21 Local OS repository mirror (reposync, createrepo_c, nginx), BC-18 ansible-core and Semaphore UI (automation runner) |
| Time target | Applied within 72 hours of the package being available (critical cve emergency patch) |
| Linked tests | AT-12 |

**Before you start**

- The advisory, affected package and fixed version are recorded.
- The fixed package is available on the media station (outside access) or in an imported bundle.
- A decision is recorded on whether any mitigation can apply first (for example, a firewall rule).

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Record the advisory (ID, severity, affected hosts from the package inventory in Wazuh or `dnf list --installed`). | Affected hosts listed. |
| 2 | Apply a temporary mitigation if one exists (firewall rule, service stop, configuration change) through Git. | Mitigation active and tested. |
| 3 | Fetch the fixed package at the media station, make an emergency snapshot, scan and sign it (use steps 1 and 2 of RB-17). | A signed bundle exists. |
| 4 | Import to staging (RB-17) and create an emergency snapshot directory named `<date>-emergency`. | Snapshot listed and signed. |
| 5 | Run ring0 and ring1 in one go with RB-10 (soak shortened to 2 hours with checks). | Checks pass. |
| 6 | Run ring2 with RB-10 (rolling). | Checks pass. |
| 7 | Rebuild the golden image with the emergency snapshot (RB-03) so new VMs are fixed. | New template listed. |
| 8 | Close the record and record the elapsed time for AT-12. Target 72 hours from package availability. | Evidence stored. |

**Back out.** Same as RB-10. Remove the temporary mitigation only after the fix is confirmed.

**Evidence to keep.** Advisory, mitigation, bundle manifest, patch logs, vulnerability scan after the fix, times.

### RB-13 Replace a firewall

| Field | Value |
|---|---|
| Use when | A firewall unit has failed, is being upgraded, or the configuration must be restored. |
| Run by | Network engineer |
| Approver | Network lead. Security lead for rule changes. |
| Inputs | boundary, which unit |
| Outputs | restored pair |
| Components | BC-04 OPNsense (zone firewall pairs) |
| Time target | 30 minutes (rebuild a firewall from config) |
| Linked tests | AT-13 |

**Before you start**

- The failed unit is identified. The other unit of the pair is carrying traffic (or traffic is already down).
- The latest `config.xml` for that boundary is in Git and on the backup.
- A pre-staged spare appliance with the same interface count is available.
- Console cable and BMC or serial access are available.

**Stop conditions**

- Both units of a boundary are down: that boundary is open or closed depending on cabling. Do not bypass the firewall. Declare the incident and apply isolation (RB-14).

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Confirm the surviving unit's state: CARP shows MASTER and traffic flows. | Traffic passes (or you know the extent of the outage). |
| 2 | Install the pinned OPNsense version on the spare from USB or the local mirror and set the management address. | Spare boots and answers on the management network. |
| 3 | Restore the configuration: upload `config.xml` from Git (web interface *System, Configuration, Backups*, or the automation role). | Interfaces, rules, CARP and certificates load. |
| 4 | Check interface mapping against the cable register in NetBox. Correct port names if hardware differs. | Every interface shows link and the right address. |
| 5 | Join the pair: set CARP to backup, synchronise state, then check `pfctl` rules count matches the master. | Pair shows MASTER and BACKUP and sync is OK. |
| 6 | Test: planned flows pass, default deny works (one blocked test), management access from Z8 only. | Flow test report is clean. |
| 7 | Fail over to the new unit and back once in a window (or do this on the spare before the real swap for an upgrade). | Failover completes within seconds with no session loss that matters. |
| 8 | Record the time and update the asset record. | Target 30 minutes for AT-13. |

**Back out.** If the new unit misbehaves, leave the surviving unit as master and do not fail over. Re-image the spare.

**Evidence to keep.** Config version, interface mapping, flow test report, failover test, time.

### RB-14 Enact isolation level

| Field | Value |
|---|---|
| Use when | Threat or incident requires cutting network paths into or out of the vital estate. |
| Run by | Network engineer (enacts); incident lead (decides) |
| Approver | Incident lead. Two people for L3. Notify the operations lead. |
| Inputs | L1, L2 or L3, reason, approvers |
| Outputs | rule set enabled, test results |
| Components | BC-04 OPNsense (zone firewall pairs), BC-18 ansible-core and Semaphore UI (automation runner), BC-23 ansible-rulebook (event-driven trigger engine) |
| Time target | Not timed (done as needed) |
| Linked tests | AT-15 |

**Before you start**

- The isolation level, reason and expiry review time are recorded.
- The decision is made by the person with decision authority named in the escalation table (section 3).
- The rule sets for L1, L2 and L3 exist in Git, disabled, and were tested in the last quarter.
- The hold flag in the automation is set so that no ordinary changes run during isolation.

**Stop conditions**

- The isolation point cannot be changed from Z8 only, or a path remains that was not on the register: record it and treat it as a finding, then close it before relying on the isolation.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Record the decision: level, reason, time, approvers. Set the hold flag: `ansible-playbook playbooks/hold.yml -e state=on`. | The hold flag is shown on the dashboard. |
| 2 | L1 (target 5 minutes): enable the L1 rule set to cut remote access and third-party paths. `ansible-playbook playbooks/isolate.yml -e level=L1`. Suspend all time-bound access grants and disconnect active sessions on the gateway. | No remote gateway sessions. Third-party paths show no traffic. |
| 3 | L2 (target 30 minutes): add the L2 rule set to cut corporate IT paths and the supply-chain import path. `-e level=L2`. | Corporate paths and import path closed. Only the one-way evidence path remains outward. |
| 4 | L3 (target 60 minutes): add the L3 rule set to cut everything except local operation and the one-way evidence path. Disconnect physical links where the plan requires (labelled cables). `-e level=L3`. | Flow test shows only local flows. |
| 5 | Check from both sides of each boundary: run the flow test `ansible-playbook tests/flows.yml -e level=<level>` and read the sensor boundary counters. | No unexpected flows. Results saved. |
| 6 | Confirm the isolation points can be changed only from Z8 (try a change from outside as a test). | The test change is refused. |
| 7 | Switch the operators to degraded procedures (printed packs, radio or telephone). Confirm local services work: time, identity, registers, logging, backups. | Local services pass their health checks. |
| 8 | Start the review timer. Set the review time for the incident lead. | Timer on dashboard. |

**Back out.** To release: do the reverse in order L3, L2, L1 only after threat hunting says it is safe, with the incident lead's written approval, two people, flow tests after each step. Never release by editing a rule by hand.

**Evidence to keep.** Decision record, rule set versions, flow test results, timestamps of each level (for AT-15), release record.

### RB-15 Unseal OpenBao

| Field | Value |
|---|---|
| Use when | OpenBao has sealed, been restored from a snapshot, or must be rebuilt. |
| Run by | Two key custodians and a platform engineer |
| Approver | Security lead. |
| Inputs | custodians, share count |
| Outputs | unsealed cluster |
| Components | BC-07 OpenBao (secrets, SSH CA, break-glass) |
| Time target | Not timed (done as needed) |
| Linked tests | AT-16 |

**Before you start**

- At least three of the five key custodians are present with their shares.
- You know whether this is an unseal of existing members or a restore onto a new cluster.
- Time is correct (RB-16).
- The sealed envelopes are intact and recorded.

**Stop conditions**

- A share is lost or damaged: record it. The security lead decides whether to re-key.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Check the state of each member: `bao status`. | You know which members are sealed and which is leader. |
| 2 | Unseal each member in turn: each custodian enters their share with `bao operator unseal` (the share is never written down or spoken aloud). Repeat for all members. | `bao status` shows *Sealed: false* on each. |
| 3 | Check the cluster: `bao operator raft list-peers`. | Three voters, one leader. |
| 4 | If the data is lost, create a new cluster, initialise (`bao operator init -key-shares=5 -key-threshold=3`), restore the snapshot (`bao operator raft snapshot restore -force <file>`) and unseal with the original shares. | The cluster reads existing secrets and the SSH CA signs a test certificate. |
| 5 | Check SSH CA signing and PKI: sign a test certificate and log in with it. | Login works. |
| 6 | Check audit logging reaches Z4 and Z2. | Entries visible. |
| 7 | Return shares to envelopes. Seal envelopes. Log custodians and time. | Log signed. |

**Back out.** If three shares do not work, stop. Use the second set held at the other site. Do not re-initialise a cluster that still has data unless the security lead says so in writing.

**Evidence to keep.** Custodian log, member status, peer list, test certificate, time (AT-16 target 30 minutes).

### RB-16 Rotate time source

| Field | Value |
|---|---|
| Use when | Time source fails, is replaced, or drift alarms fire. |
| Run by | Platform engineer |
| Approver | None for checks. Platform owner to change sources. |
| Inputs | new source |
| Outputs | time check results |
| Components | BC-06 chrony with GNSS and holdover (time service) |
| Time target | Not timed (done as needed) |
| Linked tests | AT-17 |

**Before you start**

- You know whether the GNSS signal, the receiver, the server or the network is at fault.
- Both time servers are known and their status is visible.
- Do not step the clocks of all hosts at once.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Check the servers: `chronyc tracking` and `chronyc sources -v` on each time server and on two client hosts. | You see reference, stratum and offset. |
| 2 | Check the receiver: signal, PPS and antenna status on the receiver interface. | Know if the GNSS is the fault. |
| 3 | If GNSS is lost: let the servers run in holdover. Confirm holdover drift is inside budget and record start time. | Offset stays within 1 ms of the peer server. |
| 4 | If a source must be replaced: add the new source in the chrony configuration in Git (`server <ip> iburst` or the PPS refclock), deploy, and check `chronyc sources`. | New source selected (marked with `*`). |
| 5 | Step clients only if offset is above 1 second: `chronyc makestep` on one host at a time, starting with identity servers. | Kerberos logins still work. |
| 6 | Confirm certificates, logs and Kerberos remain valid after the change. | No time-related alarms. |
| 7 | Record outcome and time (AT-17). | Evidence stored. |

**Back out.** Remove the new source from Git and redeploy. Do not step clocks backwards on hosts that hold databases without a plan.

**Evidence to keep.** Source list before and after, offset readings, holdover start and end.

### RB-17 Import a release bundle

| Field | Value |
|---|---|
| Use when | New software, images, firmware or repository snapshots must enter the vital estate. |
| Run by | Release engineer (Z7 and media station) and import operator (Z3) |
| Approver | Security lead approves every bundle. Platform owner for production import. |
| Inputs | bundle path |
| Outputs | verified, imported content |
| Components | BC-33 Release bundle tooling (skopeo, minisign, bundle script), BC-20 Zot registry, Trivy, cosign, syft, grype (images and artefacts), BC-21 Local OS repository mirror (reposync, createrepo_c, nginx) |
| Time target | Not timed (done as needed) |
| Linked tests | AT-18 |

**Before you start**

- The bundle was made at the media station or in Z7 and carries a manifest of SHA-256 hashes, an SBOM and a signature.
- Removable media is new or wiped and write-protected for the import.
- The import host in Z3 has no route outward and a current copy of the signing public key.
- The change record names the reason and the approver.

**Stop conditions**

- A hash or signature fails: stop. Treat as a possible compromise of the media path and tell the security lead.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | At the media station: fetch from the vendors or mirrors, scan with Trivy and grype, create the manifest and sign with minisign (`minisign -Sm manifest`). | The bundle contains manifest, signature and SBOM. |
| 2 | Copy to write-protected media. Carry to Z3. Log the media serial number. | Media log signed. |
| 3 | On the import host, verify the signature and every hash: `minisign -Vm manifest -p <pubkey>` then `sha256sum -c manifest`. | Both pass. Any failure stops the import. |
| 4 | Scan the contents again on the import host (virus scan and vulnerability scan with the local feeds). | No findings above policy. |
| 5 | Import: container images with `skopeo copy` to the local registry by digest; repositories into a dated directory; firmware to the offline store. | Registry lists images by digest. Repository metadata present. |
| 6 | Check the cosign signatures of the images against the pipeline key. | All verified. |
| 7 | Update the inventory and SBOM records in NetBox and Git. | Records updated. |
| 8 | Wipe the media and log the wipe. | Media log complete. |

**Back out.** If anything fails, delete the staging directory, keep the media in a bag, and tell the security lead. Never import a partly verified bundle.

**Evidence to keep.** Manifest, signature check output, scan results, media log, import log (AT-18 tests refusal on corruption).

### RB-18 Restore test (monthly)

| Field | Value |
|---|---|
| Use when | Monthly, to prove that restores still work. |
| Run by | Platform engineer on rota |
| Approver | None. The result goes to the platform owner. |
| Inputs | random VM, target |
| Outputs | restore time and checksum result |
| Components | BC-02 Proxmox Backup Server (backup engine) |
| Time target | Not timed (done as needed) |
| Linked tests | AT-05 |

**Before you start**

- The monthly rota names the engineer.
- The restore target is an isolated test network or Z7.

**Steps**

| # | Do | Check |
|---|---|---|
| 1 | Pick a VM at random: `shuf -n1 inventory/vms.txt` per class (one A, one B, one C each month). | VM chosen. Record it. |
| 2 | Restore with RB-05 onto a new VM ID with the network down, from the isolated PBS (alternate month: primary PBS). | The VM runs. |
| 3 | Check content: compare a checksum list or a data sample with the live system, and run the application check. | Matches. |
| 4 | Clean up: destroy the test VM. | Gone. |
| 5 | Record the restore time, size and result. Raise a ticket for any failure. | Result in `evidence/restore-tests/`. |

**Back out.** None needed. The live system is not changed.

**Evidence to keep.** Restore time, checksum result, VM and backup used (acceptance test AT-05 style).

## 8. Emergency procedures

These short procedures cover situations that are not a single runbook. Each ends by naming the runbook to use next.

### 8.1 Quorum loss on a Proxmox cluster

**Sign:** the web interface shows the cluster without quorum, `/etc/pve` is read-only, guests cannot start or migrate.

1. **Do not force quorum yet.** Check the network first: `pvecm status`, the corosync links, switches and cables. Most quorum loss is a network fault.
2. If nodes are only unreachable, fix the network. Quorum returns by itself.
3. If the other nodes are truly lost (power, fire, destroyed), and a second engineer and the platform owner agree in writing, run `pvecm expected 1` **on one surviving node only**.
4. Start the critical guests from backup replicas or local disks. Do not start guests on two nodes that both hold copies.
5. Rebuild lost nodes with RB-01 under new names. **Never bring a lost node back on its old disks** after quorum was forced: it holds an old cluster state.
6. Restore the expected vote count when the cluster has full strength (`pvecm expected <n>`).

### 8.2 Primary PBS lost

1. Do not touch the isolated PBS (HN-C) except as a read source.
2. For urgent VM restores, with the incident lead's approval, connect one hypervisor temporarily to the isolated backup network, restore with RB-05 using the isolated PBS as the source, then disconnect and log it.
3. Rebuild the primary PBS (install per the build specification, then RB-11 patching later) and create a pull job on it from the isolated PBS using a **read-only token**, with a temporary controlled route. Run the job. When it finishes, remove the token and the route and confirm the isolated PBS has no inbound path again.
4. Switch backup jobs back to the new primary and run RB-04.

### 8.3 Hypervisor or backup server compromise suspected

1. Incident lead declares it. Set isolation to L3 with RB-14 and set the hold flag.
2. Do not log in with normal credentials from a normal workstation. Use a clean PAW and break-glass credentials.
3. Preserve evidence: ZFS snapshots of the node's pools, copies of logs to Z2, and any memory or disk images the incident lead requests (Velociraptor collectors from offline media).
4. **Rebuild, do not repair:** rebuild the nodes with RB-01 from the answer files. Restore guests with RB-05 or RB-06 onto new names, from the isolated PBS at a date before the earliest sign of compromise, with the network down. Test, then switch.
5. Rotate secrets: re-issue SSH CA, reset break-glass credentials, rotate PBS tokens and keys, re-key OpenBao if the security lead decides.
6. Release isolation only through the release procedure in RB-14.

### 8.4 Site power failure and restart order

1. Wait for the power to be stable. Check the UPS and generator state.
2. Start in this order, checking each group before the next: (a) switches, firewalls (RB-13 if any failed); (b) time servers (RB-16 check); (c) PBS isolated and primary, and Z2 evidence nodes; (d) hypervisor nodes (cluster forms, quorum returns); (e) FreeIPA, OpenBao (RB-15 unseal), NetBox, registry; (f) the rest of Class A, then B, then C.
3. If a node does not return, treat it as failed and use RB-01. Do not repair in place under time pressure.
4. Run the post-patch checks list from RB-10 step 4 as the health test.

## 9. Exercise and test calendar

Untested runbooks fail. This calendar proves them. Record each result against the acceptance test ID in the build specification and keep the measured time.


| How often | Exercise | Runbooks | Test |
|---|---|---|---|
| Daily | Read the dashboards: backups, replication, time, evidence lag, alerts | - | - |
| Weekly | Check PBS verify results, isolated PBS pull age, tape written, free space | RB-04 | AT-04 |
| Monthly | Patch cycle (import, golden image, ring0, ring1, ring2, Proxmox nodes) | RB-17 RB-03 RB-10 RB-11 | AT-03 AT-09 AT-10 AT-11 AT-18 |
| Monthly | Random restore test (one VM from each of Class A, B, C) | RB-18 RB-05 | AT-05 |
| Monthly | Readiness checklist (section 4.3) and time source check | RB-16 | AT-17 |
| Quarterly | Class A restore in the lab | RB-06 | AT-06 |
| Quarterly | Isolation exercise, L1 and L2 (L3 at least yearly) | RB-14 | AT-15 |
| Quarterly | Immutability test: try to delete a snapshot on the isolated PBS and an object in the evidence store with production credentials | - | AT-20 |
| Quarterly | Break-glass pack check and custodian roll call | - | - |
| Six-monthly | Firewall replacement and failover; OPNsense upgrade | RB-13 | AT-13 |
| Six-monthly | Seal and unseal OpenBao with three custodians | RB-15 | AT-16 |
| Six-monthly | Identity rebuild in the lab | RB-09 | AT-14 |
| Yearly | Whole-estate rebuild from the isolated PBS in the lab or an agreed window | RB-07 RB-01 RB-02 | AT-07 AT-01 AT-02 |
| Yearly | Tape restore on a different drive | RB-08 | AT-08 |
| Yearly | Long isolation test with no outside route (7 days real, 90 days simulated by clock) | RB-14 | AT-19 |
| On release of a new Proxmox, PBS or AlmaLinux minor | Run the whole lab acceptance set before adoption | All | AT-01 to AT-20 |

## 10. Evidence and records

### 10.1 Run record

Every runbook execution produces one record, stored as YAML in `evidence/runs/` and shipped to Z2.

```yaml
run_id: 2026-12-15-RB-05-0001
runbook: RB-05
started: 2026-12-15T02:10:00Z
ended: 2026-12-15T02:24:00Z
run_by: <name>
approved_by: <name>
change_record: <ticket>
inputs:
  vm_id: 104
  backup_time: 2026-12-15T01:00:00Z
  live_restore: true
steps:
  - n: 1
    result: pass
    note: ""
  - n: 2
    result: pass
    note: "restored as VM 504"
measured:
  time_to_running_minutes: 4
  time_to_complete_minutes: 14
outcome: success        # success, partial, failed, rolled_back
exceptions: []
evidence_files:
  - evidence/runs/2026-12-15-RB-05-0001.log
```

### 10.2 What to keep and for how long

| Record | Where | Keep |
|---|---|---|
| Run records and logs | Git (`evidence/`) and Z2 write-once store | At least 400 days (the evidence retention in the build specification) |
| Isolation decisions and flow tests | Z2 and printed in the incident file | As the regulator or policy requires |
| Custody and cartridge logs | Paper and scanned copy in Z2 | Life of the media plus 1 year |
| Exercise results | Git and the governance tracker | Until two later results exist |

## 11. Automation interface

### 11.1 Machine-readable runbooks

The companion file `runbooks.yaml` holds every runbook (use when, roles, approver, inputs, outputs, components, time target, tests, preconditions, stop conditions, numbered steps with checks, back-out, evidence). It is generated from the same data as this document. Shape of one entry (shortened):

```yaml

runbooks:
- id: RB-05
  name: Restore one VM
  approver: Platform owner for production VMs. If compromise is suspected, the incident lead as well.
  inputs: vm id, backup time, target node, live restore yes or no
  time_target: Under 5 minutes to running, 20 minutes to complete (restore a 100 gb vm and start it)
  tests:
  - AT-05
  steps:
  - n: 1
    do: 'Find the snapshot: `proxmox-backup-client snapshot list` for the VM, or the PBS web interface.'
    check: You can see the time and the verify state *ok*. Choose the latest verified snapshot before the incident.
```

### 11.2 Repository layout

```text
p1-runbooks/
  README.md                     this document
  runbooks.yaml                 all runbooks as data
  playbooks/                    Ansible playbooks named in the steps (answer-file, bmc-prepare, bmc-boot, site, patch, isolate, hold, tests)
  evidence/runs/                run records (section 10.1)
  evidence/restore-tests/       monthly restore tests
  evidence/patching/            patch reports
  forms/                        printable blank forms
  break-glass/                  index of the pack (contents only, never secrets)
```

### 11.3 What automation may and may not do

- May: run read-only checks, create records, prepare answer files, run RB-02, RB-03, RB-04, RB-17 steps that verify, ring0 and ring1 of RB-10, RB-18, and compile evidence.
- Needs a human approval step recorded in the tool: RB-01 on production clusters, RB-05 onto production names, ring2 of RB-10, RB-11, RB-12, RB-14, RB-13, RB-17 import, RB-07, RB-09.
- Must never: hold unseal shares, hold HN-C credentials, change isolation without the approvals above, or run while the hold flag is set (except the isolation playbooks and read-only checks).
- Every step result must be written to the run record. A step with no recorded check result counts as failed.

## 12. Troubleshooting quick reference

| Symptom | Likely cause | First action | Runbook |
|---|---|---|---|
| VM will not start after restore | Disk still streaming, or a storage name differs | Check task log. Wait for live restore. Check the storage ID. | RB-05 |
| Backup older than twice its schedule | PBS full, network down, guest agent hung | Check space and network, run a manual backup | RB-04 |
| Cluster shows no quorum | Corosync link or switch fault | Check links first. Do not force quorum. | 8.1 |
| Node will not boot after update | New kernel not supported by hardware | Boot the previous kernel and pin it | RB-11 |
| Logins fail everywhere | FreeIPA down or time wrong | Check time, then identity | RB-16, RB-09 |
| Vault sealed after reboot | Normal after restart | Unseal with three custodians | RB-15 |
| Certificates rejected | Time error or expired CA | Check time, check expiry | RB-16, RB-09 |
| Import refused | Hash or signature failure | Treat as possible compromise. Stop. | RB-17 |
| Isolation level did not apply | Rule set not enabled or hold flag set | Re-run the playbook. Check firewall state. | RB-14 |
| Patch run stops on one host | Host will not return from reboot | Use the console. Do not continue the ring. | RB-10 |
| Replication lag alert | Network, load or failed job | Check `pvesr status`, rerun job | RB-01 |
| Evidence ingestion lag | Relay or store problem | Check the relay and Z2 store health | - |

## 13. Limits

- Nothing has been run. Commands and times must be tested in the lab.
- Some commands depend on exact versions (tape, installer validation, node maintenance, kernel pinning). Please confirm at time of deployment.
- Playbooks named here are part of the build repository and must be written and tested by your team. They are described by their inputs and checks, not supplied.
- Isolation level definitions in RB-14 are working definitions for this document (L1 cuts remote access and third-party paths, L2 also corporate and supply-chain paths, L3 everything except local operation and the one-way evidence path). Align them to your own isolation plan.
- Windows hosts, OT vendor products and the operator's Z5, Z6 and Z9 systems need their own runbooks.
- Legal, regulatory and safety decisions belong to people named in section 3. This document is not legal advice.

## 14. Glossary

| Term | Meaning |
|---|---|
| PBS | Proxmox Backup Server. |
| PVE | Proxmox Virtual Environment (the hypervisor). |
| Live restore | Starting a restored VM while its data is still copying back. |
| Quorum | The majority of cluster nodes that must agree for the cluster to make changes. |
| Golden image | The signed VM template every guest is cloned from. |
| Ring | A group of hosts updated together: ring0 test, ring1 pilot, ring2 production. |
| Snapshot (repository) | A dated frozen copy of a package repository. |
| Bundle | A signed set of files carried across a boundary. |
| Isolation level | L1, L2 or L3: how many network paths are cut. |
| Hold flag | Switch that stops routine automation. |
| Break-glass | Emergency access held on paper and sealed. |
| Shamir share | One part of the OpenBao unseal key. Three of five unseal. |
| CARP | Firewall failover protocol. |
| WORM | Write once, read many media. |
| PAW | Privileged admin workstation. |
| BMC | Baseboard management controller (remote console and power). |
| RTO and RPO | Recovery time and recovery point objectives. |

## 15. Sources and verification log

These runbooks are derived from the Pattern One Variant A build specification (runbook hooks RB-01 to RB-18, time budgets TB-01 to TB-15, acceptance tests AT-01 to AT-20) and from the behaviour of the products it pins: Proxmox VE 9, Proxmox Backup Server 4, AlmaLinux 10, OPNsense 26.7, FreeIPA, OpenBao, chrony, Ansible. The requirements trace to ASD's *Essentials for OT* (2026) and *CI Fortify* (2025), and to lessons from the British Library's March 2024 review of its October 2023 ransomware attack, as paraphrased in the Pattern One reference architecture. This document restates what it needs.

**Verification.** No web research was done for this document, and no commands were executed. Everything marked *confirm at time of deployment* and every command syntax: Please confirm at time of deployment against the documentation for the pinned release. Product facts already checked on the web are listed in the build specification.

