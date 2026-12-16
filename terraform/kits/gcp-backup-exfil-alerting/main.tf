# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
# Kit: GCP backup exfiltration & tampering alerting (log-based metric + alert policy)

terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.0"
    }
  }
}

variable "project" {
  description = "GCP project ID"
  type        = string
}

variable "bucket" {
  description = "Backup bucket name watched by the filter"
  type        = string
}

variable "deploy_sa" {
  description = "Service account email whose unauthorized object reads/deletes are watched"
  type        = string
  default     = "example-deploy@example-gcp-project.iam.gserviceaccount.com"
}

variable "metric_id" {
  description = "Cloud Logging log-based metric ID"
  type        = string
  default     = "ardex_gcp_backup_exfil"
}

variable "policy_display_name" {
  description = "Cloud Monitoring alert policy display name"
  type        = string
  default     = "ARDEX GCP Backup Exfiltration & Tampering Alert"
}

locals {
  filter = <<-EOT
    resource.type="gcs_bucket" AND resource.labels.bucket_name="${var.bucket}"
    AND (protoPayload.methodName="storage.objects.get" OR protoPayload.methodName="storage.objects.delete")
    AND protoPayload.authenticationInfo.principalEmail="${var.deploy_sa}"
  EOT
}

resource "google_logging_metric" "backup_exfil" {
  name        = var.metric_id
  project     = var.project
  filter      = local.filter
  description = "ARDEX: object reads/deletes by the watched identity on the backup bucket"

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
    unit        = "1"
  }
}

resource "google_monitoring_alert_policy" "backup_exfil" {
  project      = var.project
  display_name = var.policy_display_name
  combiner     = "OR"

  conditions {
    display_name = "Backup exfiltration/tampering events"

    condition_threshold {
      filter          = "metric.type=\"logging.googleapis.com/user/${google_logging_metric.backup_exfil.name}\" AND resource.type=\"gcs_bucket\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0
      duration        = "60s"

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_RATE"
      }
    }
  }

  documentation {
    subject = "ARDEX: backup bucket exfiltration or tampering detected"
  }
}

output "metric_id" {
  description = "Record in the execution receipt after self-readback"
  value       = google_logging_metric.backup_exfil.name
}

output "alert_policy_id" {
  description = "Record in the execution receipt after self-readback"
  value       = google_monitoring_alert_policy.backup_exfil.id
}
