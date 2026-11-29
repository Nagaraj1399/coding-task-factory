from __future__ import annotations

import repo_analyzer
from repo_analyzer import RepoSummary


class ShelfKeeperAdapter:
    def summarize(self, repo_root: str) -> RepoSummary:
        return repo_analyzer.analyze_repo(
            repo_root,
            package_dir="shelfkeeper",
            test_dir="tests",
        )
