from __future__ import annotations

from typing import Protocol

from repo_analyzer import RepoSummary


class RepoAdapter(Protocol):
    def summarize(self, repo_root: str) -> RepoSummary:
        """Analyze a target repository and return the canonical RepoSummary."""
        ...
