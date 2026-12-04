from __future__ import annotations

from adapters.base import RepoAdapter
from adapters.click_adapter import ClickAdapter
from adapters.shelfkeeper_demo import ShelfKeeperAdapter

DEFAULT_ADAPTER = "click"

_ADAPTER_REGISTRY: dict[str, type[RepoAdapter]] = {
    "click": ClickAdapter,
    # Offline test fixture only — not a Track 1 submission target.
    "shelfkeeper_demo": ShelfKeeperAdapter,
}


def get_adapter(name: str = DEFAULT_ADAPTER) -> RepoAdapter:
    cls = _ADAPTER_REGISTRY.get(name)
    if cls is None:
        available = ", ".join(sorted(_ADAPTER_REGISTRY))
        raise ValueError(f"Unknown adapter '{name}'. Available adapters: {available}")
    return cls()
