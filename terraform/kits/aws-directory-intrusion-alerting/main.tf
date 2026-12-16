# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
# Kit: AWS directory intrusion alerting (CloudWatch Logs metric filter + alarm)

variable "log_group" {
  description = "Directory journal CloudWatch log group to filter"
  type        = string
  default     = "/example/directory"
}

variable "alarm_name" {
  description = "CloudWatch alarm name"
  type        = string
  default     = "ardex-directory-intrusion-alarm"
}

variable "filter_name" {
  description = "Metric filter name"
  type        = string
  default     = "ardex-directory-intrusion-filter"
}

variable "metric_namespace" {
  description = "CloudWatch custom metric namespace"
  type        = string
  default     = "ARDEX/DirectoryDefense"
}

resource "aws_cloudwatch_log_metric_filter" "intrusion" {
  name           = var.filter_name
  log_group_name = var.log_group
  pattern        = "{ $.event = \"runbook.read\" || $.event = \"auth.failure\" || $.event = \"token.invalid\" }"

  metric_transformation {
    name      = "DirectoryIntrusionEvents"
    namespace = var.metric_namespace
    value     = "1"
  }
}

resource "aws_cloudwatch_metric_alarm" "intrusion" {
  alarm_name          = var.alarm_name
  namespace           = var.metric_namespace
  metric_name         = "DirectoryIntrusionEvents"
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_description   = "ARDEX directory intrusion pattern (runbook read / auth failure / invalid token)"
}

output "alarm_arn" {
  description = "Record this ARN in the execution receipt after self-readback"
  value       = aws_cloudwatch_metric_alarm.intrusion.arn
}
