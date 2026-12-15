# Kit: AWS Directory Intrusion Alerting

Versioned Terraform IaC kit for AWS native alerting (CloudWatch Logs metric
filter + CloudWatch alarm) targeting directory intrusion patterns such as
unauthorized runbook reads, authentication failures, and invalid-token bursts.

## Usage

```sh
terraform init
terraform plan \
  -var="log_group=/example/directory" \
  -var="alarm_name=ardex-directory-intrusion-alarm"
terraform apply
```

## Mandatory post-apply self-readback

After `terraform apply`, confirm the resource directly via the AWS API and
record the returned alarm ARN in your execution receipt (see
[`docs/improvement-runbook.md`](../../../docs/improvement-runbook.md)):

```sh
aws cloudwatch describe-alarms --alarm-names <alarm_name>
```

## Scope

- Metric filter on the target directory log group (`runbook.read`, `auth.failure`, `token.invalid`).
- CloudWatch alarm firing on the filtered metric.
- Application-level secret rotation / cache-TTL purge is intentionally kept as a separately approved operational procedure rather than Terraform state.
