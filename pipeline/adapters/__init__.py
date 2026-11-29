from __future__ import annotations

from adapters.base import RepoAdapter
from adapters.shelfkeeper_demo import ShelfKeeperAdapter

# TODO(spike): implement once Innodata's task-interface spec is released — see STRATEGY.md
_ADAPTER_REGISTRY: dict[str, type[RepoAdapter]] = {
    "shelfkeeper_demo": ShelfKeeperAdapter,
}


def get_adapter(name: str) -> RepoAdapter:
    cls = _ADAPTER_REGISTRY.get(name)
    if cls is None:
        available = ", ".join(sorted(_ADAPTER_REGISTRY))
        raise ValueError(f"Unknown adapter '{name}'. Available adapters: {available}")
    return cls()
