from __future__ import annotations

from ictf_config import validate_base_commit
import repo_analyzer
from repo_analyzer import RepoSummary


CLICK_REPO_NAME = "pallets/click"
CLICK_REPO_URL = "https://github.com/pallets/click"
CLICK_BASE_COMMIT = "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
CLICK_PACKAGE_DIR = "src/click"
CLICK_TEST_DIR = "tests"

# Already-covered feature areas in upstream pallets/click so ideation avoids proposing
# functionality that already exists in the codebase.
CLICK_COVERED_FEATURE_AREAS: tuple[str, ...] = (
    "basic command and group decorators (@click.command, @click.group)",
    "standard option and argument parsing (@click.option, @click.argument)",
    "built-in parameter types (INT, FLOAT, BOOL, UUID, DateTime, Choice, IntRange, FloatRange, File, Path)",
    "environment variable binding (envvar, auto_envvar_prefix)",
    "interactive prompts and confirmations (prompt, confirmation_prompt, click.confirm, hide_input)",
    "ANSI styling and terminal echo/secho/style/unstyle/pager",
    "progress bars (click.progressbar)",
    "shell tab completion (bash, zsh, fish via shell_completion)",
    "command chaining and result callbacks (chain=True, result_callback)",
    "context passing and object propagation (@click.pass_context, @click.pass_obj, make_pass_decorator)",
    "CLI test runner (click.testing.CliRunner with isolated_filesystem)",
    "custom help formatting and HelpFormatter wrapping",
    "flag options, boolean flags, counting options, multiple/nargs options",
    "version_option and help_option built-in decorators",
    "deprecated command and parameter warnings",
    "parameter source tracking (ParameterSource)",
)


class ClickAdapter:
    """Innodata Track 1 repository adapter for pallets/click."""

    repo_name: str = CLICK_REPO_NAME
    repo_url: str = CLICK_REPO_URL
    base_commit: str = CLICK_BASE_COMMIT
    package_dir: str = CLICK_PACKAGE_DIR
    test_dir: str = CLICK_TEST_DIR
    license: str = "BSD-3-Clause"
    language: str = "python"
    test_command: str = "pytest"

    def __init__(self, base_commit: str = CLICK_BASE_COMMIT) -> None:
        self.base_commit = validate_base_commit(base_commit)

    def summarize(self, repo_root: str) -> RepoSummary:
        summary = repo_analyzer.analyze_repo(
            repo_root,
            package_dir=self.package_dir,
            test_dir=self.test_dir,
            repo_name=self.repo_name,
            repo_url=self.repo_url,
            default_commit_sha=self.base_commit,
            covered_feature_areas=list(CLICK_COVERED_FEATURE_AREAS),
        )
        # Validate commit SHA if git returned a real HEAD, otherwise pin recorded base_commit
        try:
            summary.commit_sha = validate_base_commit(summary.commit_sha)
        except Exception:
            summary.commit_sha = self.base_commit
        return summary
