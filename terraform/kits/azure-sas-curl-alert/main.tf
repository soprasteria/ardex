# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
# Kit: Azure SAS-and-curl scheduled query alert
# Post-apply self-readback by resource ID is mandatory because scheduled-query
# rules are not returned by every CLI listing surface.

terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = ">= 3.0"
    }
  }
}

variable "alert_name" {
  description = "Scheduled query rule (alert) name"
  type        = string
  default     = "ardex-azure-sas-and-curl-alert"
}

variable "workspace_resource_id" {
  description = "Log Analytics workspace resource ID to query"
  type        = string
}

variable "resource_group_name" {
  description = "Resource group for the alert rule"
  type        = string
}

variable "location" {
  description = "Azure region"
  type        = string
  default     = "France Central"
}

variable "storage_account_name" {
  description = "Storage account name watched by the query"
  type        = string
  default     = "examplestorageacct"
}

locals {
  query = <<-KQL
    StorageBlobLogs
    | where AccountName == "${var.storage_account_name}"
    | where (CallerIpAddress != "" and UserAgentHeader startswith "curl/")
       or (AuthenticationType == "SAS" and StatusCode == 200)
    | summarize EventCount = count() by bin(TimeGenerated, 5m)
  KQL
}

resource "azurerm_monitor_scheduled_query_rules_alert" "sas_and_curl" {
  name                = var.alert_name
  location            = var.location
  resource_group_name = var.resource_group_name

  data_source_id = var.workspace_resource_id
  description    = "ARDEX: curl usage or SAS-authenticated reads on the monitored storage account"

  query                   = local.query
  frequency               = 5
  time_window             = 5
  severity                = 1
  auto_mitigation_enabled = true

  trigger {
    operator  = "GreaterThan"
    threshold = 0
  }

  action {
    action_group = []
  }
}

output "alert_rule_resource_id" {
  description = "Record this ID in the execution receipt after self-readback"
  value       = azurerm_monitor_scheduled_query_rules_alert.sas_and_curl.id
}
