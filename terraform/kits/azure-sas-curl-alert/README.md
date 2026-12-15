# Kit: Azure SAS & `curl` Storage Alerting

Versioned Terraform IaC kit for Azure native alerting (Log Analytics scheduled
query rule) detecting scripted `curl` access and SAS-authenticated reads on a
monitored storage account.

## Usage

```sh
terraform init
terraform plan \
  -var="workspace_resource_id=/subscriptions/<sub-id>/resourceGroups/<rg>/providers/Microsoft.OperationalInsights/workspaces/<ws>" \
  -var="resource_group_name=<rg>" \
  -var="storage_account_name=examplestorageacct" \
  -var="alert_name=ardex-azure-sas-and-curl-alert"
terraform apply
```

## Mandatory post-apply self-readback

Scheduled-query alert rules are not returned by every CLI listing surface. After
`terraform apply`, read the rule back by its exact **resource ID** and record
the ID in your execution receipt (see
[`docs/improvement-runbook.md`](../../../docs/improvement-runbook.md)):

```sh
az resource show --ids <alert_rule_resource_id>
# or:
az rest --method GET --url "<alert_rule_resource_id>?api-version=2023-03-15-preview"
```

## Related containment lever (separate approval)

Server-side SAS delegation revocation (`az storage account revoke-delegation-keys`)
is a separate containment operation requiring explicit human release and is
intentionally not auto-executed by this alerting kit.
