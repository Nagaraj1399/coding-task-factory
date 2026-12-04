from __future__ import annotations

import repo_analyzer
from repo_analyzer import RepoSummary


class ShelfKeeperAdapter:
    """Offline test fixture adapter only (not permitted as a hackathon submission target)."""

    is_offline_fixture: bool = True

    def summarize(self, repo_root: str) -> RepoSummary:
        return repo_analyzer.analyze_repo(
            repo_root,
            package_dir="shelfkeeper",
            test_dir="tests",
            repo_name="shelfkeeper_demo",
        )
