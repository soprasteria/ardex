# Kit: GCP Backup Exfiltration & Tampering Alerting

Versioned Terraform IaC kit for GCP native alerting (Cloud Logging log-based
metric + Cloud Monitoring alert policy) detecting unauthorized object reads or
deletions on a backup bucket by a designated deployment service account.

## Usage

```sh
terraform init
terraform plan \
  -var="project=example-gcp-project" \
  -var="bucket=example-backup-bucket" \
  -var="deploy_sa=example-deploy@example-gcp-project.iam.gserviceaccount.com"
terraform apply
```

## Mandatory post-apply self-readback

Verify both the log-based metric and the monitoring policy after `terraform apply`
and record both IDs in your execution receipt (see
[`docs/improvement-runbook.md`](../../../docs/improvement-runbook.md)):

```sh
gcloud logging metrics describe <metric_id>
gcloud monitoring policies describe <alert_policy_id>
```

## Related containment levers (separate approval)

Containment levers — such as disabling a compromised service-account key or
removing a bucket IAM binding — should be scoped at authorization time and
executed only under explicit human approval, separately from this alerting kit.
