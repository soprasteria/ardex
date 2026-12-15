# Defensive Antigen Kits (Terraform IaC)

ARDEX packages platform-specific preventive and alerting controls as versioned
**Infrastructure as Code (IaC)** kits so every proposed control is reviewable,
`terraform plan`-testable, and reusable across authorized environments.

> **Authorization boundary:** Kits are inert templates. Never apply a kit
> against any infrastructure without explicit written authorization, scoped
> credentials, a reviewed `terraform plan`, and an independent human approval
> record.

## Available kits (Version 0.1)

| Kit | Platform | Defensive objective | Directory |
| --- | --- | --- | --- |
| AWS Directory Intrusion Alerting | AWS (CloudWatch) | Detect directory runbook reads, authentication failures, and invalid-token bursts | [`aws-directory-intrusion-alerting/`](aws-directory-intrusion-alerting/) |
| Azure SAS & `curl` Storage Alert | Azure (Monitor / Log Analytics) | Detect scripted `curl` access and SAS-authenticated reads on sensitive storage accounts | [`azure-sas-curl-alert/`](azure-sas-curl-alert/) |
| GCP Backup Exfiltration & Tampering Alert | GCP (Cloud Logging & Monitoring) | Detect unauthorized object reads or deletions on backup buckets by a deploy service account | [`gcp-backup-exfil-alerting/`](gcp-backup-exfil-alerting/) |

## Standard deployment workflow

1. **Review & parameterize:** Supply explicit target variables (never commit real project IDs, account names, or secrets).
2. **Plan:** Run `terraform init` and `terraform plan` to inspect every proposed resource change.
3. **Approve:** Obtain independent human release approval before `terraform apply`.
4. **Verify via self-readback:** Confirm the deployed control by querying its resource ID/ARN directly on the platform and record the receipt in your private `ardex-data` store (see [`docs/improvement-runbook.md`](../../docs/improvement-runbook.md)).
5. **Confirm business continuity:** Verify that legitimate workloads remain unaffected.

## Contributing a new kit

Community pull requests for new defensive kits are very welcome (AWS, Azure, GCP,
Kubernetes, Entra ID, Okta, Cloudflare, Linux/Windows hardening, etc.):

- Create a self-contained folder `terraform/kits/<platform>-<short-control-name>/` with `main.tf` and `README.md`.
- Use **clearly synthetic defaults** (e.g., `example-*`) or required variables without defaults — never real tenant IDs, account numbers, or credentials.
- Document the ATT&CK/CAPEC behavior mitigated, D3FEND technique mapping, mandatory post-apply readback command, and rollback procedure.
- Separate destructive or high-impact containment levers (such as credential revocation) from alerting IaC so each action keeps its own human approval gate.
