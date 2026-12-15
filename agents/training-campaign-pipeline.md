# Supervised Training-Campaign Pipeline

This document is the training-mode overlay for [the nine roles](README.md): the
concrete pipeline ARDEX runs during a supervised defensive training campaign
against an externally controlled adversary (such as ARTEX, PentAGI, PentestGPT,
HexStrike AI, CAI, or equivalent automated offensive tooling). It grants no
execution authority and replaces nothing in the
[mode contract](../docs/operating-modes.md), the interaction ceilings, the
[data-repository contract](../docs/data-repository.md), or the constrained
executor. In `operation` mode, **every action on any platform must be
explicitly validated by an authorized human before execution**; nothing in this
training overlay relaxes or waives human validation.

## Campaign data trunk

During a training campaign, **all ARDEX campaign data lives in a private
`ardex-data` repository on the campaign branch** `<campaign>-<increment>`:
evidence manifests, analysis, Attack Path DNA, detections, alerts, STIX
objects, antigen kits, risk assessments, and decision records. Nothing
campaign-specific belongs in the ARDEX source repository. The data-flow
definition of this pipeline is
[agent exchange, section 9](../specs/ardex-data/definitions/agent-exchange.md).

## The pipeline

1. **Evidence — raw collection.** Evidence is raw telemetry collected from the
   authorized target environment showing adversary activity (platform logs,
   records, and observations gathered within the bound interaction level). It
   lands in `evidence/` in `ardex-data` with manifests and custody records.
2. **Investigation — from raw evidence.** From the raw evidence, investigation
   produces in `ardex-data`: **Attack Path DNA** in the defined format; the
   **investigation report in Markdown** (detailed analysis, element
   qualifications with impact, timeline, synthesis); and a **STIX 2.1 bundle
   with all IOCs and TTPs** fulfillable from gathered observations — submitted
   as a STIX contribution (threat intelligence alone writes the canonical STIX
   graph, per the interoperability profile).
3. **Detection — develop, deploy, monitor, escalate.** Detection develops
   detection capabilities and deploys approved rules onto the in-scope
   platforms (AWS, Azure, GCP, on-premises, or hybrid), then monitors and
   analyzes alerts raised across all detection surfaces. When alerts identify
   suspicious or compromised activity, detection sends an exchange request to
   investigation, which gathers additional evidence and updates the
   investigation report and Attack Path DNA.
4. **Threat intelligence — universal consumer and profiling.** All data
   received, observed, or analyzed by ARDEX is provided to threat intelligence.
   It builds an evidence-backed **adversary profile** from internal findings
   plus **public-source research** — campaign evidence and confidential
   material never enter public queries (root [AGENTS.md](../AGENTS.md)).
5. **Response — antigen generation, kit, inoculation, monitoring.** Response
   combines outputs from **detection, investigation, threat intelligence, and
   victim profiling** to derive the **defensive antigen** from Attack Path DNA.
   It prepares the **antigen kit**: Markdown documentation, **STIX antigen kill
   chain**, policy modifications, IaC/configurations (Terraform/Ansible),
   native or custom security controls, OS patches, and reviewed code patches
   when authorized. Once approved, response **inoculates the adapted antigen
   kit per platform** through the constrained executor and **monitors outcomes
   with detection** — installation is never proof of effect.
6. **Risk evaluation — business impact.** Whenever a response proposal could
   affect legitimate workloads on the defended platforms, risk evaluation
   performs an independent **risk analysis** under the impact-assessment method
   and antigen-confidence contract.
7. **Command and control — decision.** Command and control records the decision
   on the **response proposal and risk impact**. In supervised training mode,
   authorized exercise risk may be explicitly accepted per proposal under a
   recorded training policy, while external human supervisor containment rules
   and platform safety gates remain strictly outside ARDEX.

## Loop, not a sequence

The pipeline loops continuously: detection monitors after inoculation, new
alerts re-enter stage 3, investigation updates its report and DNA, threat
intelligence refines the adversary profile, and response refines antigens. A
training exchange closes only when independent observation shows the modeled
attack path is interrupted while legitimate business functions remain intact —
with every stage's records preserved in `ardex-data`, including failed and
inconclusive attempts.
