# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
"""Regenerate the synthetic ardex-data attack tree used by the mission dashboard.

Run from the ``ardex`` repository root: ``python examples/synthetic/mission/generate.py``.
Everything is fictitious. Addresses use documentation ranges (RFC 5737) and the
reserved ``.test`` domain. OASIS common objects under ``stix/objects/marking-definition``
and ``stix/objects/extension-definition`` are byte-for-byte copies of the pinned
``cti-stix-common-objects`` source and are never rewritten by this script.
"""

import hashlib
import json
import shutil
import uuid
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent
AGENTS = ROOT / "agents"
STIX_NAMESPACE = uuid.UUID("00abedb4-aa42-466c-9c01-fed23315a9b7")
TLP = {
    "TLP:CLEAR": "marking-definition--94868c89-83c2-464b-929b-a1a8aa3c8487",
    "TLP:GREEN": "marking-definition--bab4a63c-aed9-4cf5-a766-dfca5abac2bb",
    "TLP:AMBER": "marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421",
}
EXT = {
    "incident": "extension-definition--ef765651-680c-498d-9894-99799f2fa126",
    "event": "extension-definition--4ca6de00-5b0d-45ef-a1dc-ea7279ea910e",
    "task": "extension-definition--2074a052-8be4-4932-849e-f5e7798e0030",
    "impact": "extension-definition--7cc33dd6-f6a1-489b-98ea-522d351d71b9",
}
SCOPE = {
    "namespace_id": "6f1c2a3b-4d5e-4f60-8a71-92b3c4d5e6f7",
    "threat_actor_key": "ta001",
    "campaign_key": "ta001-campaign001",
    "attack_key": "ta001-campaign001-attack001",
    "campaign_id": "0b7c1d2e-3f40-4a51-9b62-c7d8e9f0a1b2",
    "mode": "learning",
    "customer_id": "registry/customers/synthetic-victim.yaml",
    "case_id": "cases/synthetic-case-001",
    "context_ref": "contexts/ta001-campaign001-attack001.yaml",
}
CREATED = "2025-03-04T09:00:00.000Z"


def uid(name: str) -> str:
    """Deterministic UUIDv4-shaped value so regenerated files are stable."""
    raw = bytearray(hashlib.sha256(name.encode()).digest()[:16])
    raw[6] = (raw[6] & 0x0F) | 0x40
    raw[8] = (raw[8] & 0x3F) | 0x80
    return str(uuid.UUID(bytes=bytes(raw)))


def sco_id(kind: str, contributing: dict) -> str:
    text = json.dumps(contributing, sort_keys=True, separators=(",", ":"))
    return f"{kind}--{uuid.uuid5(STIX_NAMESPACE, text)}"


def instance_id(role: str) -> str:
    """One synthetic ARDEX instance per role; detection runs on a second instance."""
    return uid("instance:" + ("ardex002" if role == "detection" else "ardex001") + ":" + role)


def metadata(role: str, record_ref: str, tlp: str = "TLP:AMBER", pap: str = "PAP:AMBER") -> dict:
    def marking(label: str) -> dict:
        return {
            "status": "known", "source_markings": [], "source_marking_absence":
            "Synthetic learning fixture; markings assigned by the fixture author.",
            "profile_ref": "policies/handling-profile.yaml", "effective_label": label,
            "effective_restriction_refs": [f"policies/handling-profile.yaml#{label}"],
            "permission_refs": ["policies/handling-profile.yaml#synthetic-learning"],
        }

    def unknown(reason: str) -> dict:
        return {
            "mapping_status": "unknown", "entries": [], "reason": reason,
            "gap_owner_ref": "registry/identities/threat-intelligence.yaml",
            "review_ref": None, "mapping_confidence": "unknown",
            "confidence_basis": "Not assessed in this synthetic record.",
        }

    return {
        "schema_version": "ardex-data.metadata/1",
        "metadata_id": uid("metadata:" + record_ref),
        "record_ref": record_ref,
        "scope": SCOPE,
        "producer": {
            "role": role, "identity_ref": f"registry/identities/{role}.yaml",
            "instance_id": instance_id(role),
            "coordination_context_ref": "contexts/ta001-campaign001-attack001.yaml",
        },
        "handling": {
            "classification": "internal", "policy_ref": "policies/handling.yaml",
            "tlp": marking(tlp), "pap": marking(pap),
            "additional_restriction_refs": [], "permitted_recipient_refs": [],
            "permitted_processing_refs": [], "retention_ref": "policies/retention.yaml",
            "legal_hold_ref": None,
        },
        "enrichment": {
            "attack": unknown("Mapping recorded on the STIX objects."),
            "capec": unknown("Mapping recorded on the STIX objects."),
            "d3fend": unknown("Mapping recorded on the STIX objects."),
        },
        "provenance": {
            "source_refs": [], "evidence_refs": [], "derived_from": [],
            "created_at": CREATED.replace(".000", ""), "time_policy_ref": "policies/time.yaml",
        },
        "lifecycle": {
            "temporary": False, "confirmation": "unconfirmed",
            "confirmation_ref": None, "supersedes": None,
        },
    }


def write(relative: str, data: bytes) -> str:
    path = AGENTS / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()


def write_yaml(relative: str, value: dict) -> str:
    return write(relative, yaml.safe_dump(value, sort_keys=False, allow_unicode=False).encode())


def write_text(relative: str, text: str) -> str:
    return write(relative, text.encode())


def companion(relative: str, digest: str, size: int, role: str, tlp: str, pap: str) -> dict:
    return {
        "schema_version": "ardex-data.artifact/1",
        "artifact_id": uid("artifact:" + relative),
        "revision": 1,
        "artifact_kind": "stix" if "/objects/" in relative else "stix-contribution",
        "format": "stix2.1",
        "media_type": "application/json",
        "location": {"kind": "git", "path": "agents/" + relative},
        "sha256": digest,
        "byte_length": size,
        "native_validation_ref": None,
        "metadata": metadata(role, "agents/" + relative, tlp, pap),
    }


# --------------------------------------------------------------------------- STIX graph
ARDEX = f"identity--{uid('identity:ardex')}"
VICTIM = f"identity--{uid('identity:victim')}"
ACTOR = f"threat-actor--{uid('actor')}"
CAMPAIGN = f"campaign--{uid('campaign')}"
INCIDENT = f"incident--{uid('incident')}"
AP_PHISH = f"attack-pattern--{uid('ap:phish')}"
AP_CLOUD = f"attack-pattern--{uid('ap:cloud')}"
AP_MAIL = f"attack-pattern--{uid('ap:mail')}"
DOMAIN = sco_id("domain-name", {"value": "login.example-synthetic.test"})
IP_SOURCE = sco_id("ipv4-addr", {"value": "198.51.100.23"})
IP_MAIL = sco_id("ipv4-addr", {"value": "192.0.2.25"})
IP_OFFICE = sco_id("ipv4-addr", {"value": "192.0.2.50"})
ACCOUNT = sco_id("user-account", {
    "account_login": "finance-analyst-01", "account_type": "ldap", "user_id": "finance-analyst-01"})
NT_LOGIN = sco_id("network-traffic", {
    "dst_port": 443, "dst_ref": IP_MAIL, "protocols": ["ipv4", "tcp", "tls"],
    "src_ref": IP_SOURCE, "start": "2025-03-03T09:00:00Z"})
NT_OFFICE = sco_id("network-traffic", {
    "dst_port": 443, "dst_ref": IP_MAIL, "protocols": ["ipv4", "tcp", "tls"],
    "src_ref": IP_OFFICE, "start": "2025-03-03T07:55:00Z"})
OD_LEGIT = f"observed-data--{uid('od:legit')}"
OD_CLICK = f"observed-data--{uid('od:click')}"
OD_LOGIN = f"observed-data--{uid('od:login')}"
OD_MAIL = f"observed-data--{uid('od:mail')}"
INFRA_TENANT = f"infrastructure--{uid('infra:tenant')}"
INFRA_OFFICE = f"infrastructure--{uid('infra:office')}"
INFRA_PHISH = f"infrastructure--{uid('infra:phish')}"
IND_DOMAIN = f"indicator--{uid('ind:domain')}"
IND_LOGIN = f"indicator--{uid('ind:login')}"
SIGHTING = f"sighting--{uid('sighting:login')}"
SIGHTING_PHISH = f"sighting--{uid('sighting:phish')}"
EV_CLICK = f"event--{uid('event:click')}"
EV_LOGIN = f"event--{uid('event:login')}"
EV_MAIL = f"event--{uid('event:mail')}"
IMPACT = f"impact--{uid('impact:mail')}"
NOTE_ACCOUNT = f"note--{uid('note:account')}"
NOTE_LEGIT = f"note--{uid('note:legit')}"
NOTE_CLICK = f"note--{uid('note:click')}"
COA_SESSION = f"course-of-action--{uid('coa:session')}"
COA_DNS = f"course-of-action--{uid('coa:dns')}"
COA_ANTIGEN = f"course-of-action--{uid('coa:antigen')}"
DNA_GROUP = f"grouping--{uid('grouping:dna')}"
KIT_GROUP = f"grouping--{uid('grouping:kit')}"
HUNT_TASK = f"task--{uid('task:hunt')}"
TEST_TASK = f"task--{uid('task:test')}"
REL = {}


def sdo(kind: str, identifier: str, tlp: str = "TLP:AMBER", **properties) -> dict:
    value = {"type": kind, "spec_version": "2.1", "id": identifier, "created_by_ref": ARDEX,
             "created": CREATED, "modified": properties.pop("modified", CREATED)}
    value.update(properties)
    value["object_marking_refs"] = [TLP[tlp]]
    return value


def sco(kind: str, identifier: str, tlp: str = "TLP:AMBER", **properties) -> dict:
    value = {"type": kind, "spec_version": "2.1", "id": identifier}
    value.update(properties)
    value["object_marking_refs"] = [TLP[tlp]]
    return value


def relationship(name: str, source: str, kind: str, target: str, **properties) -> dict:
    identifier = f"relationship--{uid('rel:' + name)}"
    REL[name] = identifier
    return sdo("relationship", identifier, relationship_type=kind, source_ref=source,
               target_ref=target, **properties)


def attack(technique: str, name: str, url: str, phases: list[str], capec: tuple | None) -> list:
    references = [{"source_name": "mitre-attack", "external_id": technique, "url": url}]
    if capec:
        references.append({"source_name": "capec", "external_id": capec[0], "url": capec[1]})
    return references, [{"kill_chain_name": "mitre-attack", "phase_name": phase} for phase in phases]


def d3fend(technique_id: str, name: str) -> list:
    return [{"source_name": "d3fend", "external_id": technique_id,
             "url": f"https://d3fend.mitre.org/technique/d3f:{name}/"}]


phish_refs, phish_phases = attack("T1566.002", "Spearphishing Link",
                                  "https://attack.mitre.org/techniques/T1566/002", ["initial-access"],
                                  ("CAPEC-163", "https://capec.mitre.org/data/definitions/163.html"))
cloud_refs, cloud_phases = attack("T1078.004", "Cloud Accounts",
                                  "https://attack.mitre.org/techniques/T1078/004",
                                  ["initial-access", "persistence"],
                                  ("CAPEC-560", "https://capec.mitre.org/data/definitions/560.html"))
mail_refs, mail_phases = attack("T1114.002", "Remote Email Collection",
                                "https://attack.mitre.org/techniques/T1114/002", ["collection"], None)

OBJECTS = [
    sdo("identity", ARDEX, "TLP:GREEN", name="ARDEX synthetic deployment", identity_class="system"),
    sdo("identity", VICTIM, name="Example Synthetic Org", identity_class="organization",
        sectors=["financial-services"]),
    sdo("threat-actor", ACTOR, name="TA001 (synthetic)", threat_actor_types=["unknown"],
        description="Synthetic tracked adversary. Attribution is not asserted."),
    sdo("campaign", CAMPAIGN, name="TA001 campaign 001", first_seen="2025-03-03T07:50:00Z",
        last_seen="2025-03-03T11:10:00Z", description="Reported campaign window (aggregate boundary)."),
    sdo("incident", INCIDENT, name="Attack 001: phishing to mailbox collection",
        description="Synthetic attack used to exercise the mission dashboard.",
        extensions={EXT["incident"]: {
            "extension_type": "property-extension", "determination": "confirmed",
            "investigation_status": "open", "event_refs": [EV_CLICK, EV_LOGIN, EV_MAIL],
            "impact_refs": [IMPACT], "task_refs": [HUNT_TASK, TEST_TASK]}}),
    sdo("attack-pattern", AP_PHISH, name="Spearphishing Link", external_references=phish_refs,
        kill_chain_phases=phish_phases),
    sdo("attack-pattern", AP_CLOUD, name="Cloud Accounts", external_references=cloud_refs,
        kill_chain_phases=cloud_phases),
    sdo("attack-pattern", AP_MAIL, name="Remote Email Collection", external_references=mail_refs,
        kill_chain_phases=mail_phases),
    sco("domain-name", DOMAIN, value="login.example-synthetic.test"),
    sco("ipv4-addr", IP_SOURCE, value="198.51.100.23"),
    sco("ipv4-addr", IP_MAIL, value="192.0.2.25"),
    sco("ipv4-addr", IP_OFFICE, value="192.0.2.50"),
    sco("user-account", ACCOUNT, account_login="finance-analyst-01", account_type="ldap",
        user_id="finance-analyst-01", display_name="Finance analyst role account"),
    sco("network-traffic", NT_LOGIN, start="2025-03-03T09:00:00Z", src_ref=IP_SOURCE,
        dst_ref=IP_MAIL, dst_port=443, protocols=["ipv4", "tcp", "tls"]),
    sco("network-traffic", NT_OFFICE, start="2025-03-03T07:55:00Z", src_ref=IP_OFFICE,
        dst_ref=IP_MAIL, dst_port=443, protocols=["ipv4", "tcp", "tls"]),
    sdo("observed-data", OD_LEGIT, first_observed="2025-03-03T07:55:00Z",
        last_observed="2025-03-03T07:58:00Z", number_observed=2,
        object_refs=[IP_OFFICE, ACCOUNT, NT_OFFICE]),
    sdo("observed-data", OD_CLICK, first_observed="2025-03-03T08:12:00Z",
        last_observed="2025-03-03T08:12:00Z", number_observed=1, object_refs=[DOMAIN, ACCOUNT]),
    sdo("observed-data", OD_LOGIN, first_observed="2025-03-03T09:00:00Z",
        last_observed="2025-03-03T09:40:00Z", number_observed=4,
        object_refs=[IP_SOURCE, ACCOUNT, NT_LOGIN]),
    sdo("observed-data", OD_MAIL, first_observed="2025-03-03T10:05:00Z",
        last_observed="2025-03-03T10:30:00Z", number_observed=12,
        object_refs=[ACCOUNT, NT_LOGIN, IP_MAIL]),
    sdo("infrastructure", INFRA_TENANT, name="Synthetic mail tenant (victim)",
        infrastructure_types=["hosting-target-lists"],
        description="Victim mail service. Membership of 192.0.2.25 is declared by the victim profile."),
    sdo("infrastructure", INFRA_OFFICE, name="Head-office network (victim)",
        infrastructure_types=["workstation"]),
    sdo("infrastructure", INFRA_PHISH, name="Credential phishing site", infrastructure_types=["phishing"],
        description="Hosting of the phishing page. Owner and hosting provider unknown."),
    sdo("indicator", IND_DOMAIN, name="Phishing domain login.example-synthetic.test",
        description="Credential-harvesting domain from the synthetic lure.", indicator_types=["malicious-activity"], pattern_type="stix",
        pattern="[domain-name:value = 'login.example-synthetic.test']", valid_from="2025-03-03T12:00:00Z"),
    sdo("indicator", IND_LOGIN, name="Finance role login from unmanaged network",
        description="Detection content deployed by the detection role.", indicator_types=["anomalous-activity"], pattern_type="sigma",
        pattern="title: finance role login from unmanaged network\nlogsource: {product: synthetic-idp}\n"
                "detection: {selection: {role: finance, network: unmanaged}, condition: selection}",
        valid_from="2025-03-03T08:00:00Z"),
    sdo("sighting", SIGHTING, sighting_of_ref=IND_LOGIN, first_seen="2025-03-03T09:00:00Z",
        last_seen="2025-03-03T09:40:00Z", count=4, observed_data_refs=[OD_LOGIN],
        where_sighted_refs=[VICTIM]),
    sdo("sighting", SIGHTING_PHISH, sighting_of_ref=IND_DOMAIN, first_seen="2025-03-03T08:12:00Z",
        last_seen="2025-03-03T08:12:00Z", count=1, observed_data_refs=[OD_CLICK],
        where_sighted_refs=[VICTIM], description="Retro-hunt: the click predates the indicator."),
    sdo("event", EV_CLICK, name="Phishing link opened", status="occurred",
        event_types=["dissemination-phishing-emails"], start_time="2025-03-03T08:12:00Z",
        end_time="2025-03-03T08:12:00Z", sighting_refs=[SIGHTING_PHISH], next_event_refs=[EV_LOGIN],
        extensions={EXT["event"]: {"extension_type": "new-sdo"}}),
    sdo("event", EV_LOGIN, name="Cloud login with the finance role account", status="occurred",
        event_types=["theft-access-credentials"], start_time="2025-03-03T09:00:00Z",
        end_time="2025-03-03T09:40:00Z", sighting_refs=[SIGHTING], next_event_refs=[EV_MAIL],
        extensions={EXT["event"]: {"extension_type": "new-sdo"}}),
    sdo("event", EV_MAIL, name="Mailbox items read remotely", status="occurred",
        event_types=["unauthorized-access-information"], start_time="2025-03-03T10:05:00Z",
        end_time="2025-03-03T10:30:00Z", extensions={EXT["event"]: {"extension_type": "new-sdo"}}),
    sdo("impact", IMPACT, impact_category="confidentiality",
        description="Suspected loss: mailbox items were read; transfer to the attacker is not established.",
        start_time="2025-03-03T10:05:00Z", end_time="2025-03-03T10:30:00Z", impacted_refs=[ACCOUNT],
        extensions={EXT["impact"]: {"extension_type": "new-sdo"},
                    "confidentiality-ext": {"loss_type": "suspected-loss"}}),
    sdo("note", NOTE_ACCOUNT, abstract="compromised: attacker used finance-analyst-01",
        content="Logins from 198.51.100.23 outside the legitimate-activity baseline, followed by "
                "remote mailbox reads. See analysis.md.", authors=["investigation"],
        object_refs=[ACCOUNT], labels=["qualification:compromised"]),
    sdo("note", NOTE_LEGIT, abstract="legitimate: head-office login matches baseline",
        content="Matches the finance morning-login baseline.", authors=["investigation"],
        object_refs=[OD_LEGIT], labels=["qualification:legitimate"]),
    sdo("note", NOTE_CLICK, abstract="suspicious: phishing link opened, credential capture unproven",
        content="The link was opened. Whether credentials were typed is not observed.",
        authors=["investigation"], object_refs=[OD_CLICK], labels=["qualification:suspicious"]),
    sdo("course-of-action", COA_SESSION, name="Terminate sessions and rotate finance-analyst-01",
        description="Posture item: response plan to evict the attacker from the account.",
        external_references=d3fend("D3-ST", "SessionTermination") + d3fend("D3-CRO", "CredentialRotation"),
        labels=["posture-status:deployed"]),
    sdo("course-of-action", COA_DNS, name="Denylist the phishing domain at resolvers",
        external_references=d3fend("D3-DNSDL", "DNSDenylisting"),
        labels=["posture-status:tested", "test-outcome:passed-within-scope"]),
    sdo("course-of-action", COA_ANTIGEN, name="Antigen: break credential replay from unmanaged networks",
        description="Kill-chain antigen: require phishing-resistant MFA and geolocation logon analysis.",
        external_references=d3fend("D3-MFA", "Multi-factorAuthentication")
        + d3fend("D3-UGLPA", "UserGeolocationLogonPatternAnalysis"),
        labels=["kill-chain-antigen", "posture-status:designed"]),
    sdo("task", HUNT_TASK, name="Hunt DNA credential-phish-to-mail on all tenants",
        task_types=["investigation"], outcome="successful", start_time="2025-03-03T12:30:00Z",
        end_time="2025-03-03T13:10:00Z", extensions={EXT["task"]: {"extension_type": "new-sdo"}}),
    sdo("task", TEST_TASK, name="Test phishing domain denylist", task_types=["implemented-control"],
        outcome="successful", start_time="2025-03-03T14:00:00Z", end_time="2025-03-03T14:20:00Z",
        extensions={EXT["task"]: {"extension_type": "new-sdo"}}),
    relationship("attributed", CAMPAIGN, "attributed-to", ACTOR, confidence=30),
    relationship("incident-campaign", INCIDENT, "related-to", CAMPAIGN),
    relationship("uses-phish", CAMPAIGN, "uses", AP_PHISH),
    relationship("uses-cloud", CAMPAIGN, "uses", AP_CLOUD),
    relationship("uses-mail", CAMPAIGN, "uses", AP_MAIL),
    relationship("targets-victim", CAMPAIGN, "targets", VICTIM),
    relationship("phish-targets", AP_PHISH, "targets", ACCOUNT),
    relationship("cloud-targets", AP_CLOUD, "targets", INFRA_TENANT),
    relationship("mail-targets", AP_MAIL, "targets", INFRA_TENANT),
    relationship("tenant-mail", INFRA_TENANT, "consists-of", IP_MAIL),
    relationship("office-ip", INFRA_OFFICE, "consists-of", IP_OFFICE),
    relationship("phish-domain", INFRA_PHISH, "consists-of", DOMAIN),
    relationship("ind-domain", IND_DOMAIN, "indicates", AP_PHISH),
    relationship("ind-login", IND_LOGIN, "indicates", AP_CLOUD),
    relationship("mail-evidence", OD_MAIL, "related-to", AP_MAIL,
                 description="Investigation maps these mailbox reads to T1114.002."),
    relationship("event-impact", EV_MAIL, "causes", IMPACT),
    relationship("dna-precedes", AP_PHISH, "precedes", AP_CLOUD),
    relationship("dna-enables", AP_CLOUD, "enables", AP_MAIL),
    relationship("coa-session", COA_SESSION, "mitigates", AP_CLOUD),
    relationship("coa-dns", COA_DNS, "mitigates", AP_PHISH),
    relationship("coa-antigen", COA_ANTIGEN, "mitigates", AP_CLOUD),
    relationship("test-uses", TEST_TASK, "uses", COA_DNS),
    relationship("test-blocks", TEST_TASK, "blocks", EV_CLICK),
]
OBJECTS.append(sdo("grouping", DNA_GROUP, name="Attack Path DNA: credential phish to mailbox collection",
                   context="suspicious-activity", labels=["attack-path-dna"],
                   object_refs=[AP_PHISH, AP_CLOUD, AP_MAIL, REL["dna-precedes"], REL["dna-enables"]]))
OBJECTS.append(sdo("grouping", KIT_GROUP, name="Security kit: mail tenant / identity provider",
                   context="unspecified", labels=["security-kit", "posture-status:developed"],
                   object_refs=[COA_SESSION, COA_ANTIGEN, INFRA_TENANT]))

CONTRIBUTION_ID = uid("contribution:late-login")
LATE_IP = sco_id("ipv4-addr", {"value": "198.51.100.77"})
LATE_OD = f"observed-data--{uid('od:late')}"
LATE_SIGHTING = f"sighting--{uid('sighting:late')}"
CONTRIBUTION = [
    sco("ipv4-addr", LATE_IP, value="198.51.100.77"),
    sdo("observed-data", LATE_OD, first_observed="2025-03-03T11:02:00Z",
        last_observed="2025-03-03T11:02:00Z", number_observed=1, object_refs=[LATE_IP, ACCOUNT]),
    sdo("sighting", LATE_SIGHTING, sighting_of_ref=IND_LOGIN, first_seen="2025-03-03T11:02:00Z",
        last_seen="2025-03-03T11:02:00Z", count=1, observed_data_refs=[LATE_OD],
        where_sighted_refs=[VICTIM]),
]


def bundle(name: str, objects: list) -> bytes:
    value = {"type": "bundle", "id": f"bundle--{uid('bundle:' + name)}", "objects": objects}
    return (json.dumps(value, indent=2) + "\n").encode()


def main() -> None:
    for folder in ("threat-intelligence/stix/companions", "investigation", "detection", "response",
                   "victim-profiler"):
        shutil.rmtree(AGENTS / folder, ignore_errors=True)
    for path in (AGENTS / "threat-intelligence/stix/objects").glob("*"):
        if path.name not in ("marking-definition", "extension-definition"):
            shutil.rmtree(path)
    shutil.rmtree(AGENTS / "threat-intelligence/activity", ignore_errors=True)
    shutil.rmtree(AGENTS / "threat-intelligence/stix/curation", ignore_errors=True)

    pap = {ARDEX: "PAP:GREEN"}
    for value in OBJECTS:
        relative = f"threat-intelligence/stix/objects/{value['type']}/{value['id']}.json"
        data = bundle(value["id"], [value])
        digest = write(relative, data)
        tlp = next(label for label, ref in TLP.items() if ref in value["object_marking_refs"])
        write_yaml(f"threat-intelligence/stix/companions/{value['type']}/{value['id']}.yaml",
                   companion(relative, digest, len(data), "threat-intelligence", tlp,
                             pap.get(value["id"], "PAP:AMBER")))
    relative = f"detection/stix-contributions/{CONTRIBUTION_ID}.json"
    data = bundle("contribution", CONTRIBUTION)
    digest = write(relative, data)
    write_yaml(f"detection/stix-contributions/{CONTRIBUTION_ID}.yaml",
               companion(relative, digest, len(data), "detection", "TLP:AMBER", "PAP:AMBER"))

    # ------------------------------------------------------------------ victim profile
    vp = "victim-profiler/profile"
    write_text(f"{vp}/organization.md", "# Example Synthetic Org\n\nFictitious mid-size financial "
               "services company. Finance operations run from the head office; mail is a hosted "
               "tenant. Roles are listed instead of individuals.\n")
    write_yaml(f"{vp}/business-activities/month-end-close/activity.yaml", {
        "record_type": "business-activity", "activity_key": "month-end-close",
        "owner_role": "finance-operations-lead", "processes": ["invoice approval", "supplier payments"],
        "criticality": "high", "critical_periods": ["last 3 business days of each month"],
        "tolerated_disruption": "4 hours", "recovery_needs": "same business day",
        "security_needs": {"availability": "high", "confidentiality": "high", "integrity": "high",
                           "traceability": "medium"},
        "owner_confirmation_ref": None, "infrastructure_keys": ["mail-tenant", "head-office"],
        "platform_keys": ["identity-provider", "mail"],
        "metadata": metadata("victim-profiler", f"agents/{vp}/business-activities/month-end-close/activity.yaml")})
    for key, name, kind, hosting, platforms, stix in (
        ("mail-tenant", "Synthetic mail tenant", "cloud-tenant", "saas", ["mail", "identity-provider"], INFRA_TENANT),
        ("head-office", "Head-office network", "network", "on-premises", ["endpoint-fleet"], INFRA_OFFICE),
    ):
        write_yaml(f"{vp}/infrastructures/{key}/infrastructure.yaml", {
            "record_type": "victim-infrastructure", "infrastructure_key": key, "name": name,
            "infrastructure_type": kind, "hosting": hosting, "platform_keys": platforms,
            "stix_infrastructure_ref": stix, "declared_vs_observed": [],
            "metadata": metadata("victim-profiler", f"agents/{vp}/infrastructures/{key}/infrastructure.yaml")})
    for key, infra, kind, telemetry in (
        ("mail", "mail-tenant", "mail", ["mailbox audit log"]),
        ("identity-provider", "mail-tenant", "identity-provider", ["sign-in log"]),
        ("endpoint-fleet", "head-office", "endpoint-fleet", ["EDR telemetry"]),
    ):
        write_yaml(f"{vp}/platforms/{key}/platform.yaml", {
            "record_type": "victim-platform", "platform_key": key, "infrastructure_key": infra,
            "platform_type": kind, "business_activity_refs": ["month-end-close"], "components": [],
            "identities_and_roles": ["finance analyst", "mail administrator"], "trust_boundaries": [],
            "dependencies": [], "telemetry_sources": telemetry, "existing_controls": ["password + SMS OTP"],
            "declared_vs_observed": [], "stix_infrastructure_ref": None, "unknowns": [],
            "updated_at": "2025-03-03T07:00:00Z",
            "metadata": metadata("victim-profiler", f"agents/{vp}/platforms/{key}/platform.yaml")})
    write_yaml(f"{vp}/legitimate-activity/finance-morning-login/baseline.yaml", {
        "record_type": "legitimate-activity-baseline", "baseline_key": "finance-morning-login",
        "platform_keys": ["identity-provider", "mail"], "business_activity_refs": ["month-end-close"],
        "observation_window": {"start": "2025-01-06T00:00:00Z", "end": "2025-02-28T23:59:59Z"},
        "source_refs": ["evidence/manifests/synthetic-signin-baseline.yaml"],
        "patterns": [{"who_role": "finance analyst", "action": "interactive login",
                      "from_where": "head-office network 192.0.2.0/26", "when": "07:30-09:00 UTC weekdays",
                      "frequency": "1-3 per day", "through": "managed laptop"}],
        "known_exceptions": ["travel weeks declared by the finance lead"], "owner_confirmation_ref": None,
        "limitations": ["no data for weekends"],
        "metadata": metadata("victim-profiler", f"agents/{vp}/legitimate-activity/finance-morning-login/baseline.yaml")})

    # ------------------------------------------------------------------ investigation
    inv = "investigation/analysis"
    write_text(f"{inv}/story/{uid('story')}.md", "# Attack 001 story\n\nA phishing link was opened at "
               "08:12 UTC. From 09:00 the finance role account logged in from 198.51.100.23, outside "
               "its baseline, then read mailbox items remotely between 10:05 and 10:30.\n")
    write_yaml(f"{inv}/evidence-review/synthetic-signin-2025-03-03.yaml", {
        "record_type": "evidence-review", "manifest_ref": "evidence/manifests/synthetic-signin-2025-03-03.yaml",
        "state": "analysed", "reason": "All sign-in rows reviewed.",
        "produced_element_refs": [ACCOUNT, OD_LOGIN, OD_LEGIT], "deadline": None,
        "metadata": metadata("investigation", f"agents/{inv}/evidence-review/synthetic-signin-2025-03-03.yaml")})
    qualifications = [
        ("user-account", ACCOUNT, "compromised", "Attacker logged in with finance-analyst-01 and read mail.",
         {"status": "assessed", "local_vector": "SSG-STIX-IMPACT/2.1/AV:NI/TR:PA/IN:N/CF:SL",
          "scale_ref": "ardex/docs/reference/stix_impact_scales.md", "stix_impact_refs": [IMPACT],
          "unknowns": [], "export_blockers": []}, [AP_CLOUD, AP_MAIL, IP_SOURCE], NOTE_ACCOUNT, "high"),
        ("observed-data", OD_LEGIT, "legitimate", "Head-office login matches the finance baseline.",
         {"status": "assessed", "local_vector": "SSG-STIX-IMPACT/2.1/AV:NI/TR:-/IN:N/CF:N",
          "scale_ref": "ardex/docs/reference/stix_impact_scales.md", "stix_impact_refs": [],
          "unknowns": [], "export_blockers": []}, [], NOTE_LEGIT, "high"),
        ("observed-data", OD_CLICK, "suspicious", "Phishing link opened; credential capture unproven.",
         {"status": "unknown", "local_vector": "SSG-STIX-IMPACT/2.1/AV:NS/TR:UA/IN:U/CF:U",
          "scale_ref": "ardex/docs/reference/stix_impact_scales.md", "stix_impact_refs": [],
          "unknowns": ["credential entry not observed"], "export_blockers": ["IN:U", "TR:UA"]},
         [AP_PHISH, DOMAIN], NOTE_CLICK, "medium"),
    ]
    for kind, subject, verdict, summary, impact, attacker, note, confidence in qualifications:
        folder = f"{inv}/elements/{kind}/{subject}"
        write_text(f"{folder}/analysis.md", f"# Analysis of {subject}\n\nVerdict: **{verdict}**.\n\n{summary}\n")
        qualification_id = uid("qualification:" + subject)
        write_yaml(f"{folder}/qualification--{qualification_id}.yaml", {
            "schema_version": "ardex-data.qualification/1", "qualification_id": qualification_id,
            "revision": 1, "supersedes": None, "decision_kind": "element-qualification",
            "subject_refs": [subject], "verdict": verdict, "summary": summary,
            "rationale_ref": f"agents/{folder}/analysis.md", "evidence_refs": [
                "evidence/manifests/synthetic-signin-2025-03-03.yaml"],
            "alternative_explanations": ["traveling employee"] if verdict != "legitimate" else [],
            "attacker_element_refs": attacker,
            "legitimate_activity_refs": ["agents/victim-profiler/profile/legitimate-activity/finance-morning-login/baseline.yaml"],
            "correlation_refs": [],
            "open_questions": [{"question": "Were credentials typed into the phishing page?",
                                "deciding_observation": "proxy POST to login.example-synthetic.test",
                                "owner_role": "investigation", "due_at": "2025-03-05T12:00:00Z"}]
            if verdict == "suspicious" else [],
            "impact": impact, "confidence": confidence, "stix_note_ref": note,
            "decided_at": "2025-03-03T12:00:00Z",
            "metadata": metadata("investigation", f"agents/{folder}/qualification--{qualification_id}.yaml")})
    dna_revision = uid("dna-revision")
    dna = f"investigation/dna/credential-phish-to-mail/{dna_revision}"
    write_yaml(f"{dna}/dna.yaml", {
        "record_type": "attack-path-dna", "owner_role": "investigation", "dna_key": "credential-phish-to-mail",
        "revision_id": dna_revision, "supersedes": None, "artifact_manifest_ref": None,
        "behavioral_objective": "Read a finance mailbox using a phished cloud identity.",
        "nodes": [
            {"node_id": "lure", "semantic_action": "deliver credential lure link", "actor_role": "attacker",
             "resource_role": "user mailbox", "prerequisites": [], "outcomes": ["successful"],
             "attack_refs": ["T1566.002"], "capec_refs": ["CAPEC-163"], "observed_instances": [
                 {"infra_key": "mail-tenant", "platform_key": "mail", "element_refs": [OD_CLICK], "evidence_refs": []}]},
            {"node_id": "replay", "semantic_action": "log in with captured credentials from unmanaged network",
             "actor_role": "attacker", "resource_role": "identity provider", "prerequisites": ["lure"],
             "outcomes": ["successful"], "attack_refs": ["T1078.004"], "capec_refs": ["CAPEC-560"],
             "observed_instances": [{"infra_key": "mail-tenant", "platform_key": "identity-provider",
                                     "element_refs": [OD_LOGIN], "evidence_refs": []}]},
            {"node_id": "collect", "semantic_action": "read mailbox items remotely", "actor_role": "attacker",
             "resource_role": "mailbox", "prerequisites": ["replay"], "outcomes": ["successful"],
             "attack_refs": ["T1114.002"], "capec_refs": [], "observed_instances": [
                 {"infra_key": "mail-tenant", "platform_key": "mail", "element_refs": [OD_MAIL], "evidence_refs": []}]},
        ],
        "typed_edges": [
            {"from": "lure", "to": "replay", "type": "precedes", "required": False, "status": "inferred", "evidence_refs": []},
            {"from": "replay", "to": "collect", "type": "enables", "required": True, "status": "observed", "evidence_refs": []},
        ],
        "invariants": ["credential use from a network outside the role baseline precedes mailbox access"],
        "variants": ["lure by SMS instead of mail"],
        "cross_platform_coverage": [{"infra_key": "head-office", "platform_key": "endpoint-fleet",
                                     "node_refs_observed": [], "node_refs_unobserved": ["lure"],
                                     "reason": "no browser telemetry in scope"}],
        "supporting_evidence_refs": [], "contradicting_evidence_refs": [], "alternative_explanations": [],
        "refutation_conditions": ["login source proven to be a declared travel location"],
        "variable_infrastructure_refs": [IP_SOURCE, DOMAIN], "context_lock_ref": f"agents/{dna}/context/context.lock.yaml",
        "stix_contribution_ref": DNA_GROUP, "unknowns": ["CAPEC mapping for remote email collection"],
        "coverage_limits": [],
        "metadata": metadata("investigation", f"agents/{dna}/dna.yaml")})
    write_text(f"{dna}/dna.md", "# Attack Path DNA: credential phish to mailbox collection\n\n"
               "```mermaid\nflowchart LR\n  lure -->|precedes| replay -->|enables| collect\n```\n")

    # ------------------------------------------------------------------ detection
    det = "detection"
    lifecycle_base = {"schema_version": "ardex-data.lifecycle-item/1", "previous_sha256": None,
                      "dna_revision_refs": [f"agents/{dna}/dna.yaml"], "antigen_refs": [],
                      "posture_item_refs": [], "targets": []}

    def lifecycle(role: str, path: str, **values) -> None:
        values.setdefault("artifacts", [])
        values.setdefault("deployment", {"proposal_refs": [], "release_refs": [], "execution_refs": []})
        values.setdefault("test", {"expected_attacker_behavior": None, "legitimate_activity_refs": [],
                                   "outcome": "not-tested", "test_refs": []})
        if values["revision"] > 1:
            # Stand-in digest of the replaced revision (history is not part of the fixture).
            values.setdefault("previous_sha256", hashlib.sha256(f"{path}#{values['revision'] - 1}".encode()).hexdigest())
        for artifact, text in artifact_files.pop(path, {}).items():
            write_text(artifact.removeprefix("agents/"), text)
            values.setdefault("artifacts", []).append(artifact)
        write_yaml(path, {**lifecycle_base, **values, "metadata": metadata(role, "agents/" + path)})

    artifact_files = {
        f"{det}/detections/finance-unmanaged-login/detection.yaml": {
            f"agents/{det}/detections/finance-unmanaged-login/artifacts/rule.md":
                "# Rule (synthetic)\n\nSign-ins by finance roles where the source network is not a managed range.\n"},
        f"response/posture/evict-finance-session/item.yaml": {
            "agents/response/posture/evict-finance-session/artifacts/plan.md":
                "# Response plan (synthetic)\n\n1. Revoke refresh tokens.\n2. Reset the credential.\n"
                "3. Confirm with the business owner that month-end close is unaffected.\n"},
        f"response/posture/denylist-phishing-domain/item.yaml": {
            "agents/response/posture/denylist-phishing-domain/artifacts/resolver-denylist.md":
                "# Resolver denylist (synthetic)\n\n`login.example-synthetic.test` -> refuse. Rollback: remove entry.\n"},
    }

    lifecycle(det, f"{det}/detections/finance-unmanaged-login/detection.yaml",
              item_id=uid("item:detection"), item_key="finance-unmanaged-login", item_kind="detection",
              revision=3, name="Finance role login from unmanaged network",
              description_ref="agents/detection/detections/finance-unmanaged-login/detection.md",
              status="deployed", category=None,
              mitigates={"stix_refs": [AP_CLOUD], "dna_node_refs": ["replay"]},
              infrastructure_keys=["mail-tenant"], platform_keys=["identity-provider"],
              deployment={"proposal_refs": ["actions/proposals/det-001.yaml"],
                          "release_refs": ["actions/releases/det-001.yaml"],
                          "execution_refs": ["actions/executions/det-001.yaml"]},
              test={"expected_attacker_behavior": "Replay of finance credentials from an unmanaged network alerts.",
                    "legitimate_activity_refs": ["finance-morning-login"], "outcome": "not-tested", "test_refs": []},
              stix_refs=[IND_LOGIN], updated_at="2025-03-03T08:00:00Z")
    write_text(f"{det}/detections/finance-unmanaged-login/detection.md",
               "# Finance role login from unmanaged network\n\nExpected true positive: credential replay.\n"
               "Expected false positive: declared travel.\n")
    alert_id = uid("alert:1")
    write_yaml(f"{det}/alerts/2025-03-03/{alert_id}.yaml", {
        "record_type": "alert", "alert_id": alert_id, "detection_ref": "finance-unmanaged-login",
        "source_alert_id": "SYN-ALERT-0001", "source_clock_time": "2025-03-03T09:41:00Z",
        "received_at": "2025-03-03T09:41:30Z", "evidence_manifest_ref": "evidence/manifests/alert-0001.yaml",
        "infrastructure_key": "mail-tenant", "platform_key": "identity-provider",
        "observed_element_refs": [ACCOUNT, IP_SOURCE], "stix_sighting_ref": SIGHTING, "triage_state": "correlated",
        "metadata": metadata(det, f"agents/{det}/alerts/2025-03-03/{alert_id}.yaml")})
    track = f"{det}/tracking/finance-account-takeover"
    write_text(f"{track}/track.md", "# Live track: finance account takeover\n\n- 09:41 alert on "
               "finance-analyst-01 from 198.51.100.23.\n- 10:05 mailbox reads begin.\n- 11:02 second "
               "source 198.51.100.77 (uncurated contribution).\n")
    correlation_id = uid("correlation:1")
    write_yaml(f"{track}/correlations/{correlation_id}.yaml", {
        "record_type": "tracking-correlation", "correlation_id": correlation_id,
        "track_ref": "finance-account-takeover", "linked_refs": [alert_id, OD_MAIL, "replay"],
        "link_reason": "Same account; mailbox reads follow the alerted login session.",
        "link_strength": "strong", "contradicting_refs": [], "correlated_at": "2025-03-03T10:40:00Z",
        "metadata": metadata(det, f"agents/{track}/correlations/{correlation_id}.yaml")})
    decision_id = uid("decision:1")
    write_yaml(f"{track}/decisions/{decision_id}.yaml", {
        "schema_version": "ardex-data.qualification/1", "qualification_id": decision_id, "revision": 1,
        "supersedes": None, "decision_kind": "tracking-decision", "subject_refs": [ACCOUNT, IP_SOURCE],
        "verdict": "compromised", "summary": "Live tracking: the attacker controls finance-analyst-01.",
        "rationale_ref": f"agents/{track}/decisions/{decision_id}.md", "evidence_refs": [],
        "alternative_explanations": ["declared travel (refuted: no travel declared)"],
        "attacker_element_refs": [IP_SOURCE, AP_CLOUD], "legitimate_activity_refs": [],
        "correlation_refs": [correlation_id], "open_questions": [],
        "impact": {"status": "partially-assessed", "local_vector": "SSG-STIX-IMPACT/2.1/AV:NI/TR:PA/IN:U/CF:SL",
                   "scale_ref": "ardex/docs/reference/stix_impact_scales.md", "stix_impact_refs": [IMPACT],
                   "unknowns": ["integrity of mailbox rules"], "export_blockers": ["IN:U"]},
        "confidence": "high", "stix_note_ref": None, "decided_at": "2025-03-03T10:45:00Z",
        "metadata": metadata(det, f"agents/{track}/decisions/{decision_id}.yaml")})
    write_text(f"{track}/decisions/{decision_id}.md", "# Why compromised\n\nThe alerted login and the "
               "following mailbox reads share one session; no travel was declared.\n")
    write_yaml(f"{det}/hunts/dna-credential-phish/hunt.yaml", {
        "record_type": "hunt", "hunt_key": "dna-credential-phish", "dna_revision_ref": f"agents/{dna}/dna.yaml",
        "hypothesis": "Other tenants show replay followed by mailbox reads.",
        "infrastructure_keys": ["mail-tenant", "head-office"], "platform_keys": ["identity-provider", "mail"],
        "period": {"start": "2025-02-01T00:00:00Z", "end": "2025-03-03T12:00:00Z"}, "query_refs": [],
        "stix_task_ref": HUNT_TASK, "status": "completed",
        "metadata": metadata(det, f"agents/{det}/hunts/dna-credential-phish/hunt.yaml")})
    run_id = uid("hunt-run:1")
    write_yaml(f"{det}/hunts/dna-credential-phish/runs/{run_id}/result.yaml", {
        "record_type": "hunt-result", "run_id": run_id, "hunt_ref": "dna-credential-phish",
        "dna_revision_ref": f"agents/{dna}/dna.yaml",
        "executed_queries": [{"platform_key": "identity-provider", "query_ref": "queries/identity-provider/replay.kql",
                              "data_window": "2025-02-01/2025-03-03", "record_count": 18234}],
        "matched_nodes": ["replay", "collect"], "partial_nodes": ["lure"], "contradicted_nodes": [],
        "benign_explanations": [], "new_element_refs": [LATE_OD], "coverage_limits": ["no endpoint browser logs"],
        "result": "partial",
        "metadata": metadata(det, f"agents/{det}/hunts/dna-credential-phish/runs/{run_id}/result.yaml")})

    # ------------------------------------------------------------------ response
    rsp = "response"
    lifecycle(rsp, f"{rsp}/posture/evict-finance-session/item.yaml",
              item_id=uid("item:evict"), item_key="evict-finance-session", item_kind="posture-item", revision=2,
              name="Terminate sessions and rotate finance-analyst-01",
              description_ref="agents/response/posture/evict-finance-session/item.md", status="deployed",
              category="response-plan", mitigates={"stix_refs": [AP_CLOUD, IP_SOURCE], "dna_node_refs": ["replay"]},
              infrastructure_keys=["mail-tenant"], platform_keys=["identity-provider"],
              deployment={"proposal_refs": ["actions/proposals/rsp-001.yaml"],
                          "release_refs": ["actions/releases/rsp-001.yaml"],
                          "execution_refs": ["actions/executions/rsp-001.yaml"]},
              test={"expected_attacker_behavior": "Stolen session tokens for finance-analyst-01 stop working.",
                    "legitimate_activity_refs": ["finance-morning-login"], "outcome": "not-tested", "test_refs": []},
              stix_refs=[COA_SESSION], updated_at="2025-03-03T11:30:00Z")
    write_text(f"{rsp}/posture/evict-finance-session/item.md", "# Evict finance session\n\nTerminate "
               "sessions, rotate the credential, keep month-end close working (business owner informed).\n")
    lifecycle(rsp, f"{rsp}/posture/denylist-phishing-domain/item.yaml",
              item_id=uid("item:dns"), item_key="denylist-phishing-domain", item_kind="posture-item", revision=4,
              name="Denylist the phishing domain at resolvers",
              description_ref="agents/response/posture/denylist-phishing-domain/item.md", status="tested",
              category="configuration", mitigates={"stix_refs": [AP_PHISH, DOMAIN], "dna_node_refs": ["lure"]},
              infrastructure_keys=["head-office"], platform_keys=["endpoint-fleet"],
              deployment={"proposal_refs": ["actions/proposals/rsp-002.yaml"],
                          "release_refs": ["actions/releases/rsp-002.yaml"],
                          "execution_refs": ["actions/executions/rsp-002.yaml"]},
              test={"expected_attacker_behavior": "Resolution of login.example-synthetic.test is refused.",
                    "legitimate_activity_refs": ["finance-morning-login"], "outcome": "passed-within-scope",
                    "test_refs": [f"agents/{rsp}/posture/denylist-phishing-domain/tests/{uid('test:dns')}.yaml"]},
              stix_refs=[COA_DNS], updated_at="2025-03-03T14:30:00Z")
    write_text(f"{rsp}/posture/denylist-phishing-domain/item.md", "# Denylist phishing domain\n\n"
               "Resolver denylist entry with rollback.\n")
    write_yaml(f"{rsp}/posture/denylist-phishing-domain/tests/{uid('test:dns')}.yaml", {
        "record_type": "defense-test", "test_id": uid("test:dns"), "item_ref": "denylist-phishing-domain",
        "validation_result_refs": ["actions/validations/val-001.yaml"], "validator_role": "independent-validator",
        "expected_attacker_behavior": "Resolution of login.example-synthetic.test is refused.",
        "observed": "Refused on 3 of 3 managed resolvers.", "legitimate_activity_check": "finance logins unaffected",
        "outcome": "passed-within-scope", "tested_at": "2025-03-03T14:20:00Z", "limitations": ["DoH clients not covered"],
        "metadata": metadata(rsp, f"agents/{rsp}/posture/denylist-phishing-domain/tests/{uid('test:dns')}.yaml")})
    write_yaml(f"{rsp}/posture/evict-finance-session/transitions/{uid('transition:evict')}.yaml", {
        "record_type": "lifecycle-transition", "transition_id": uid("transition:evict"),
        "item_ref": "evict-finance-session", "from_status": "developed", "to_status": "deployed",
        "reason": "Release and execution receipts referenced.", "evidence_refs": ["actions/executions/rsp-001.yaml"],
        "transitioned_at": "2025-03-03T11:30:00Z",
        "metadata": metadata(rsp, f"agents/{rsp}/posture/evict-finance-session/transitions/{uid('transition:evict')}.yaml")})
    lifecycle(rsp, f"{rsp}/antigens/unmanaged-credential-replay/item.yaml",
              item_id=uid("item:antigen"), item_key="unmanaged-credential-replay", item_kind="kill-chain-antigen",
              revision=1, name="Break credential replay from unmanaged networks",
              description_ref="agents/response/antigens/unmanaged-credential-replay/antigen.md", status="designed",
              category=None, mitigates={"stix_refs": [AP_CLOUD], "dna_node_refs": ["replay", "collect"]},
              posture_item_refs=["evict-finance-session"], infrastructure_keys=[], platform_keys=[],
              test={"expected_attacker_behavior": "Replay from an unmanaged network is refused or challenged.",
                    "legitimate_activity_refs": ["finance-morning-login"], "outcome": "not-tested", "test_refs": []},
              stix_refs=[COA_ANTIGEN], updated_at="2025-03-03T13:00:00Z")
    antigen_revision = uid("antigen-revision")
    write_yaml(f"{rsp}/antigens/unmanaged-credential-replay/{antigen_revision}/antigen.yaml", {
        "record_type": "kill-chain-antigen-design", "antigen_key": "unmanaged-credential-replay",
        "revision_id": antigen_revision, "dna_revision_ref": f"agents/{dna}/dna.yaml",
        "interrupted_nodes": ["replay", "collect"],
        "d3fend_techniques": [{"node_ref": "replay", "d3fend_id": "D3-MFA", "name": "Multi-factor Authentication"},
                              {"node_ref": "replay", "d3fend_id": "D3-UGLPA",
                               "name": "User Geolocation Logon Pattern Analysis"}],
        "required_effect": "deny or challenge replayed credentials", "business_constraints": ["no lockout during month-end close"],
        "posture_item_refs": ["evict-finance-session"],
        "metadata": metadata(rsp, f"agents/{rsp}/antigens/unmanaged-credential-replay/{antigen_revision}/antigen.yaml")})
    write_text(f"{rsp}/antigens/unmanaged-credential-replay/{antigen_revision}/antigen.md",
               "# Antigen\n\nMFA breaks the replay node; geolocation analysis detects residual replay.\n")
    lifecycle(rsp, f"{rsp}/kits/mail-tenant/identity-provider/replay-kit/kit.yaml",
              item_id=uid("item:kit"), item_key="replay-kit", item_kind="security-kit", revision=1,
              name="Security kit: mail tenant identity provider",
              description_ref="agents/response/kits/mail-tenant/identity-provider/replay-kit/kit.md", status="developed",
              category=None, mitigates={"stix_refs": [AP_CLOUD], "dna_node_refs": ["replay"]},
              antigen_refs=["unmanaged-credential-replay"], posture_item_refs=["evict-finance-session"],
              infrastructure_keys=["mail-tenant"], platform_keys=["identity-provider"],
              targets=[{"target_ref": INFRA_TENANT, "status": "developed", "test_outcome": "not-tested",
                        "execution_refs": [], "test_refs": []}],
              test={"expected_attacker_behavior": "Replay against the mail tenant identity provider is challenged.",
                    "legitimate_activity_refs": ["finance-morning-login"], "outcome": "not-tested", "test_refs": []},
              stix_refs=[KIT_GROUP], updated_at="2025-03-03T15:00:00Z")
    write_text(f"{rsp}/kits/mail-tenant/identity-provider/replay-kit/kit.md",
               "# Replay kit\n\nInstall order: conditional access policy, then sign-in analytics.\n")

    # ------------------------------------------------------------------ activity
    activity = [
        ("victim-profiler", "2025-03-03T07:00:00Z", "produced", "Published platform and baseline profiles.",
         "understand-victim", [], ["agents/victim-profiler/profile/legitimate-activity/finance-morning-login/baseline.yaml"], None),
        ("detection", "2025-03-03T08:00:00Z", "updated", "Detection finance-unmanaged-login deployed.",
         "detect-and-track", [], ["agents/detection/detections/finance-unmanaged-login/detection.yaml"], None),
        ("detection", "2025-03-03T09:41:30Z", "produced", "Alert SYN-ALERT-0001 normalized and linked.",
         "detect-and-track", [], [f"agents/detection/alerts/2025-03-03/{alert_id}.yaml"], None),
        ("detection", "2025-03-03T10:45:00Z", "decided", "Tracking decision: finance-analyst-01 compromised.",
         "detect-and-track", [SIGHTING], [f"agents/{track}/decisions/{decision_id}.yaml"], None),
        ("investigation", "2025-03-03T10:50:00Z", "consumed", "Consumed tracking decision and sign-in evidence.",
         "analyse-and-qualify", [f"agents/{track}/decisions/{decision_id}.yaml"], [], None),
        ("investigation", "2025-03-03T12:00:00Z", "decided", "Qualified 3 elements (1 compromised, 1 suspicious, 1 legitimate).",
         "analyse-and-qualify", [], [ACCOUNT, OD_CLICK, OD_LEGIT], None),
        ("investigation", "2025-03-03T12:20:00Z", "produced", "Attack Path DNA credential-phish-to-mail revision 1.",
         "build-attack-path-dna", [], [f"agents/{dna}/dna.yaml"], None),
        ("threat-intelligence", "2025-03-03T12:25:00Z", "updated", "Curated STIX graph: DNA grouping, notes and impact.",
         "maintain-stix-graph", [], [DNA_GROUP, NOTE_ACCOUNT, IMPACT], None),
        ("detection", "2025-03-03T13:10:00Z", "completed", "Hunt dna-credential-phish run: partial match.",
         "hunt", [f"agents/{dna}/dna.yaml"], [f"agents/{det}/hunts/dna-credential-phish/runs/{run_id}/result.yaml"], None),
        ("response", "2025-03-03T11:30:00Z", "updated", "Posture item evict-finance-session deployed.",
         "defend-and-test", [], ["agents/response/posture/evict-finance-session/item.yaml"], None),
        ("response", "2025-03-03T13:00:00Z", "produced", "Antigen unmanaged-credential-replay designed (D3-MFA, D3-UGLPA).",
         "design-antigen", [f"agents/{dna}/dna.yaml"], ["agents/response/antigens/unmanaged-credential-replay/item.yaml"], None),
        ("response", "2025-03-03T15:00:00Z", "blocked", "Kit replay-kit waiting for independent approval.",
         "build-security-kit", [], [], "approval not yet granted by the approval service"),
        ("risk-evaluation", "2025-03-03T13:30:00Z", "started", "Started business impact review of the replay kit.",
         "assess-risk", [], [], None),
    ]
    for role, at, action, summary, goal, inputs, outputs, blocker in activity:
        event_id = uid(f"activity:{role}:{at}")
        stamp = at.replace("-", "").replace(":", "").replace("Z", "000Z")
        relative = f"{role}/activity/{at[:10]}/{stamp}--{event_id}.yaml"
        write_yaml(relative, {
            "schema_version": "ardex-data.activity-event/1", "event_id": event_id, "occurred_at": at,
            "action": action, "summary": summary, "goal": goal, "input_refs": inputs, "output_refs": outputs,
            "blocker": blocker, "metadata": metadata(role, "agents/" + relative)})
    write_yaml(f"threat-intelligence/stix/curation/{CONTRIBUTION_ID}.yaml", {
        "record_type": "stix-curation", "contribution_ref": f"agents/detection/stix-contributions/{CONTRIBUTION_ID}.json",
        "outcome": "deferred", "canonical_refs": [], "reason": "Waiting for evidence manifest of the 11:02 login.",
        "decided_at": "2025-03-03T13:20:00Z",
        "metadata": metadata("threat-intelligence", f"agents/threat-intelligence/stix/curation/{CONTRIBUTION_ID}.yaml")})


if __name__ == "__main__":
    main()
