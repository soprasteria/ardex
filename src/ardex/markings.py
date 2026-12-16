# Copyright © 2026, Sopra Steria, https://www.soprasteria.com
# SPDX-License-Identifier: AGPL-3.0-only
from collections.abc import Iterable, Mapping
from typing import Literal, get_args

from .errors import OfflineError

TLPLabel = Literal["TLP:CLEAR", "TLP:GREEN", "TLP:AMBER", "TLP:AMBER+STRICT", "TLP:RED"]
PAPLabel = Literal["PAP:CLEAR", "PAP:WHITE", "PAP:GREEN", "PAP:AMBER", "PAP:RED"]
TLP_LABELS = get_args(TLPLabel)
PAP_LABELS = get_args(PAPLabel)


def label_summary(markings: Iterable[Mapping[str, str]]) -> dict[str, str]:
    """Summarize displayed labels, never recipient eligibility or action authority."""
    values = tuple(markings)
    if not values:
        raise OfflineError("data-markings-required")
    result = {}
    for protocol, labels, ranks in (
        ("tlp", TLP_LABELS, (0, 1, 2, 3, 4)),
        ("pap", PAP_LABELS, (0, 0, 1, 2, 3)),
    ):
        received: set[str] = set()
        for value in values:
            label = value.get(protocol)
            if label is None or label not in labels:
                raise OfflineError("unsupported-data-marking")
            received.add(label)
        # CLEAR and WHITE have the same PAP rank; retain WHITE when it is the only spelling.
        result[protocol] = min(received, key=lambda label: (-ranks[labels.index(label)], label))
    return result
