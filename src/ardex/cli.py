# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import argparse
import json
import sqlite3
import sys
from pathlib import Path

from pydantic import ValidationError

from . import campaign, paperwork, ui
from .antigen_review import AntigenWindow
from .dashboard import SNAPSHOT_NAME, WEB_DIRECTORY, export_dashboard
from .errors import OfflineError
from .inputs import MAX_RECORD_BYTES, MAX_SCENARIO_BYTES, decode_json, load_scenario, parse_record, read_bounded
from .mission import MISSION_NAME, export_mission
from .models import Bindings
from .replay import replay
from .storage import RecordStore


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="ardex",
        description="Synthetic offline engineering and operator-fed paperwork. No live system access or execution.",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    paperwork.add_parser(commands)
    for name, help_text in (
        ("replay", "Replay an explicit public synthetic YAML fixture into a local store."),
        ("records", "Read synthetic records from a matching, existing local store."),
        ("dashboard", "Export a read-only synthetic browser snapshot; no server or embedded CLI."),
    ):
        command = commands.add_parser(name, help=help_text)
        command.add_argument("--scenario", required=True, type=Path)
        command.add_argument("--database", required=True, type=Path)
        if name == "dashboard":
            command.add_argument("--output-directory", required=True, type=Path)
    mission = commands.add_parser(
        "mission", help="Export a read-only projection of a synthetic ardex-data attack tree for the web UI.")
    mission.add_argument("--data-root", required=True, type=Path)
    mission.add_argument("--output-directory", required=True, type=Path)
    console = commands.add_parser(
        "campaign", help="Publish read-only ardex-data campaign branches to the web console (pinned Git reads).")
    console.add_argument("--data-repo", required=True, type=Path)
    console.add_argument("--branch", required=True, action="append", dest="branches")
    console.add_argument("--policy-branch", default="main")
    console.add_argument("--max-tlp", default=campaign.DEFAULT_MAX_TLP, choices=campaign.TLP_LABELS)
    console.add_argument("--output-directory", type=Path)
    console.add_argument("--no-publish", action="store_true")
    console.add_argument("--watch", type=float, metavar="SECONDS")
    console.add_argument("--report-directory", type=Path,
                         help="Also rewrite the standalone HTML report for every newly published commit.")
    report = commands.add_parser(
        "report", help="Write a standalone HTML report (all data embedded) for one ardex-data campaign branch.")
    report.add_argument("--data-repo", required=True, type=Path)
    report.add_argument("--branch", required=True)
    report.add_argument("--output-directory", required=True, type=Path)
    report.add_argument("--policy-branch", default="main")
    report.add_argument("--max-tlp", default=campaign.DEFAULT_MAX_TLP, choices=campaign.TLP_LABELS)
    report.add_argument("--uncompressed", action="store_true",
                        help="Embed plain JSON (about five times larger) for browsers without DecompressionStream.")
    interface = commands.add_parser(
        "ui", help="Start the local read-only web interface (loopback only) that follows ardex-data live.",
        description="Serve the ARDEX web interface on this computer and open it in the default browser. "
                    "It shows the branch checked out in ardex-data, follows checkouts and new commits live, "
                    "and is ready immediately, even before any campaign data exists.")
    interface.add_argument("--data-repo", type=Path,
                           help=f"ardex-data checkout (default: ${ui.ENVIRONMENT_VARIABLE}, then ./ardex-data or ../ardex-data).")
    interface.add_argument("--branch", action="append", dest="branches",
                           help="Show exactly these branches (repeatable) instead of the data repository's checkout.")
    interface.add_argument("--all-branches", action="store_true",
                           help="Show every campaign branch (cNNN-NN, taNNN-campaignNNN-attackNNN-main) instead of "
                                "only the branch checked out in the data repository.")
    interface.add_argument("--port", type=int, default=ui.DEFAULT_PORT,
                           help=f"Preferred port (default {ui.DEFAULT_PORT}; the next free port is used if busy; 0 = any).")
    interface.add_argument("--host", default=ui.DEFAULT_HOST, help="Loopback address only (default 127.0.0.1).")
    interface.add_argument("--interval", type=float, default=ui.DEFAULT_INTERVAL, metavar="SECONDS",
                           help=f"How often to check for new commits (default {ui.DEFAULT_INTERVAL:g}).")
    interface.add_argument("--policy-branch", default="main")
    interface.add_argument("--max-tlp", default=campaign.DEFAULT_MAX_TLP, choices=campaign.TLP_LABELS)
    interface.add_argument("--no-browser", action="store_true", help="Do not open a browser; just print the URL.")
    interface.add_argument("--assistant-config", type=Path, default=None,
                           help="Enable the read-only ARDEX assistant (decision 0021) with this configuration, "
                                "kept outside every checkout; its Ansible Vault may prompt for a password.")
    interface.add_argument("--console", choices=ui.CONSOLE_ENGINES, default="auto",
                           help="Console engine (decision 0024): the local OpenCode service, used automatically when "
                                "the opencode command is installed (auto), required (opencode) or disabled (off). "
                                "--assistant-config takes precedence.")
    validate = commands.add_parser("validate", help="Validate one supported synthetic JSON record.")
    validate.add_argument("record", type=Path)
    review = commands.add_parser("review-antigen", help="Review one public synthetic count/block observation window.")
    review.add_argument("window", type=Path)
    args = parser.parse_args(argv)
    try:
        result: dict[str, object]
        exit_code = 0
        if args.command == "paperwork":
            result = paperwork.run(args)
        elif args.command == "ui":
            result = ui.serve(
                args.data_repo, args.branches, host=args.host, port=args.port, policy_branch=args.policy_branch,
                max_tlp=args.max_tlp, interval=args.interval, launch_browser=not args.no_browser,
                follow="all" if args.all_branches else "checkout", assistant_config=args.assistant_config,
                console=args.console)
        elif args.command == "campaign":
            result = campaign.run(
                args.data_repo, args.branches, policy_branch=args.policy_branch, max_tlp=args.max_tlp,
                publish=not args.no_publish, output_directory=args.output_directory, watch=args.watch,
                report_directory=args.report_directory)
            if any(value["status"] == "error" for value in result["campaigns"].values()):
                exit_code = 1
        elif args.command == "report":
            projection = campaign.build_campaign(
                campaign.GitSource(args.data_repo), args.branch, policy_branch=args.policy_branch, max_tlp=args.max_tlp)
            path = campaign.write_report(projection, args.output_directory, compress=not args.uncompressed)
            result = {
                "status": "synthetic-only", "report": str(path), "report_bytes": path.stat().st_size,
                "campaign": projection["campaign"]["key"], "commit": projection["campaign"]["commit"]["sha"],
                "items": len(projection["items"]), "authority_verified": False,
                "embedding": "json" if args.uncompressed else "gzip+base64",
            }
        elif args.command == "mission":
            size = export_mission(args.data_root, args.output_directory)
            result = {
                "status": "synthetic-only",
                "snapshot": MISSION_NAME,
                "snapshot_bytes": size,
                "dashboard_url": (WEB_DIRECTORY / "mission.html").absolute().as_uri(),
                "authority_verified": False,
            }
        elif args.command == "validate":
            record = parse_record(read_bounded(args.record, MAX_RECORD_BYTES))
            result = {
                "status": "schema-valid-synthetic-only",
                "record_id": record.record_id,
                "authority_verified": False,
            }
        elif args.command == "review-antigen":
            data = read_bounded(args.window, MAX_SCENARIO_BYTES)
            result = AntigenWindow.model_validate(decode_json(data)).review()
            if result["review"] == "hold":
                exit_code = 1
        else:
            scenario, original = load_scenario(args.scenario)
            bindings = Bindings.model_validate(
                scenario.context.model_dump(exclude={"coordination_mode", "reference_timezone"})
            )
            generated = replay(scenario, original) if args.command == "replay" else ()
            with RecordStore(args.database, bindings, create=args.command == "replay") as store:
                inserted = store.publish(generated) if generated else 0
                records = store.read_all()
            result = {
                "status": "synthetic-only",
                "training_active": False,
                "coordination_mode": "standalone",
                "inserted": inserted,
                "record_count": len(records),
            }
            if args.command == "records":
                result["records"] = [record.model_dump(mode="json") for record in records]
            elif args.command == "dashboard":
                size = export_dashboard(
                    records, scenario.context, args.output_directory, source=(scenario, original)
                )
                result.update({
                    "snapshot": SNAPSHOT_NAME,
                    "snapshot_bytes": size,
                    "dashboard_url": (WEB_DIRECTORY / "index.html").absolute().as_uri() + "?profile=offline",
                    "authority_verified": False,
                })
        print(json.dumps(result, sort_keys=True, ensure_ascii=True))
        return exit_code
    except ValidationError as exc:
        print(json.dumps({"error": "schema-validation-failed", "issue_count": exc.error_count()}), file=sys.stderr)
    except OfflineError as exc:
        print(json.dumps({"error": str(exc)}), file=sys.stderr)
    except (OSError, sqlite3.Error):
        print(json.dumps({"error": "local-io-failed"}), file=sys.stderr)
    except KeyboardInterrupt:
        print(json.dumps({"error": "interrupted-no-session-closure-inferred"}), file=sys.stderr)
        return 130
    return 2
