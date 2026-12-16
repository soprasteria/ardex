# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
import json
from pathlib import Path

import yaml

from .errors import OfflineError
from .models import RECORD_ADAPTER, Record, Scenario
from .paths import local_path

MAX_SCENARIO_BYTES = 64 * 1024
MAX_RECORD_BYTES = 2 * 1024 * 1024


class BoundedLoader(yaml.SafeLoader):
    def __init__(self, stream: str):
        super().__init__(stream)
        self.depth = 0

    def compose_node(self, parent: object, index: object):
        if self.check_event(yaml.AliasEvent) or self.depth >= 32:
            raise yaml.YAMLError("aliases or excessive nesting are unsupported")
        self.depth += 1
        try:
            return super().compose_node(parent, index)
        finally:
            self.depth -= 1

    def construct_mapping(self, node: yaml.MappingNode, deep: bool = False):
        if not isinstance(node, yaml.MappingNode):
            raise yaml.YAMLError("mapping node required")
        mapping = {}
        for key_node, value_node in node.value:
            key = self.construct_object(key_node, deep=deep)
            if not isinstance(key, str) or key in mapping:
                raise yaml.YAMLError("non-text or duplicate mapping key")
            mapping[key] = self.construct_object(value_node, deep=deep)
        return mapping


def read_bounded(path: Path, limit: int) -> bytes:
    with local_path(path).open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise OfflineError("input-too-large")
    return data


def load_scenario(path: Path) -> tuple[Scenario, bytes]:
    data = read_bounded(path, MAX_SCENARIO_BYTES)
    try:
        document = yaml.load(data.decode("utf-8"), Loader=BoundedLoader)
    except (yaml.YAMLError, UnicodeError, RecursionError) as exc:
        raise OfflineError("invalid-scenario-syntax") from exc
    return Scenario.model_validate(document), data


def unique_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def reject_constant(value: str):
    raise ValueError("non-finite JSON number")


def decode_json(data: str | bytes) -> object:
    try:
        return json.loads(
            data, object_pairs_hook=unique_keys, parse_constant=reject_constant
        )
    except (ValueError, UnicodeError, RecursionError) as exc:
        raise OfflineError("invalid-record-syntax") from exc


def parse_record(data: str | bytes) -> Record:
    size = len(data.encode("utf-8")) if isinstance(data, str) else len(data)
    if size > MAX_RECORD_BYTES:
        raise OfflineError("input-too-large")
    return RECORD_ADAPTER.validate_python(decode_json(data))


def canonical_json(value: object) -> str:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False
    )


def record_json(record: Record) -> str:
    return canonical_json(record.model_dump(mode="json"))
