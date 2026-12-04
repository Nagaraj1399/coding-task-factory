import { RepoSummary, TaskSpec } from '../types/factory';

export const CLICK_BASE_COMMIT = 'cf19179e8e2fd54c601378cec9e0d21bb12b6fb1';
export const CLICK_REPO_URL = 'https://github.com/pallets/click';

export const CLICK_REPO_SUMMARY: RepoSummary = {
  repo_name: 'pallets/click',
  repo_url: CLICK_REPO_URL,
  repo_root: 'repos/click',
  package_dir: 'src/click',
  test_dir: 'tests',
  commit_sha: CLICK_BASE_COMMIT,
  used_axes: [
    'basic-command-group-decorators',
    'standard-option-argument-parsing',
    'builtin-param-types',
    'envvar-binding',
  ],
  covered_feature_areas: [
    'basic command and group decorators (@click.command, @click.group)',
    'standard option and argument parsing (@click.option, @click.argument)',
    'built-in parameter types (INT, FLOAT, BOOL, UUID, DateTime, Choice, IntRange, FloatRange, File, Path)',
    'environment variable binding (envvar, auto_envvar_prefix)',
    'interactive prompts and confirmations (prompt, confirmation_prompt, click.confirm, hide_input)',
    'ANSI styling and terminal echo/secho/style/unstyle/pager',
    'progress bars (click.progressbar)',
    'shell tab completion (bash, zsh, fish via shell_completion)',
    'command chaining and result callbacks (chain=True, result_callback)',
    'context passing and object propagation (@click.pass_context, @click.pass_obj, make_pass_decorator)',
    'CLI test runner (click.testing.CliRunner with isolated_filesystem)',
    'custom help formatting and HelpFormatter wrapping',
    'flag options, boolean flags, counting options, multiple/nargs options',
    'version_option and help_option built-in decorators',
    'deprecated command and parameter warnings',
    'parameter source tracking (ParameterSource)',
  ],
  existing_tests: [
    'tests.test_basic::test_basic_functionality',
    'tests.test_options::test_prefixes',
    'tests.test_options::test_flag[True]',
    'tests.test_commands::test_other_command_invoke_with_defaults',
    'tests.test_formatting::test_basic_functionality',
    'tests.test_context::test_ensure_object',
    'tests.test_testing::test_runner',
    'tests.test_shell_completion::test_command',
  ],
  modules: [
    {
      path: 'src/click/core.py',
      classes: ['Context', 'Command', 'Group', 'Parameter', 'Option', 'Argument', 'ParameterSource'],
      functions: ['augment_usage_errors', 'iter_params_for_processing', 'batch'],
      lines: 2980,
      content: `# src/click/core.py (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
# Core command, group, context, parameter, option, and argument abstractions.

class Context:
    """The context holds state for a single command invocation."""
    def __init__(self, command, parent=None, info_name=None, obj=None, ...): ...
    def invoke(self, callback, *args, **kwargs): ...
    def get_parameter_source(self, name: str) -> ParameterSource | None: ...

class Command:
    """Commands are the basic building block of command line interfaces in Click."""
    def parse_args(self, ctx: Context, args: list[str]) -> list[str]: ...
    def invoke(self, ctx: Context) -> t.Any: ...
    def format_options(self, ctx: Context, formatter: HelpFormatter) -> None: ...

class Group(Command):
    """A group allows a command to have subcommands attached."""
    def add_command(self, cmd: Command, name: str | None = None) -> None: ...
    def get_command(self, ctx: Context, cmd_name: str) -> Command | None: ...
    def list_commands(self, ctx: Context) -> list[str]: ...
    def resolve_command(self, ctx: Context, args: list[str]) -> tuple[str | None, Command | None, list[str]]: ...

class Option(Parameter):
    """Options are usually optional values on the command line."""
    def process_value(self, ctx: Context, value: t.Any) -> t.Any: ...
`,
    },
    {
      path: 'src/click/decorators.py',
      classes: [],
      functions: ['command', 'group', 'option', 'argument', 'pass_context', 'pass_obj', 'version_option', 'help_option'],
      lines: 560,
      content: `# src/click/decorators.py (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
# Public decorator factories attaching Command, Group, Option, and Argument metadata.

def command(name=None, cls=None, **attrs): ...
def group(name=None, cls=None, **attrs): ...
def option(*param_decls, cls=None, **attrs): ...
def argument(*param_decls, cls=None, **attrs): ...
def pass_context(f): ...
def pass_obj(f): ...
`,
    },
    {
      path: 'src/click/types.py',
      classes: ['ParamType', 'CompositeParamType', 'Choice', 'DateTime', 'IntRange', 'FloatRange', 'Path', 'File', 'Tuple'],
      functions: ['convert_type'],
      lines: 1120,
      content: `# src/click/types.py (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
# Parameter conversion types and validation hooks.

class ParamType:
    name: str
    def convert(self, value, param, ctx): ...
    def fail(self, message, param=None, ctx=None): ...
    def shell_complete(self, ctx, param, incomplete): ...
`,
    },
    {
      path: 'src/click/formatting.py',
      classes: ['HelpFormatter'],
      functions: ['measure_table', 'iter_rows', 'wrap_text', 'join_options'],
      lines: 345,
      content: `# src/click/formatting.py (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
# Deterministic terminal help layout and definition list formatting.

class HelpFormatter:
    def write_usage(self, prog: str, args: str = "", prefix: str | None = None) -> None: ...
    def write_heading(self, heading: str) -> None: ...
    def write_dl(self, rows, col_max: int = 30, col_spacing: int = 2) -> None: ...
    def getvalue(self) -> str: ...
`,
    },
    {
      path: 'src/click/testing.py',
      classes: ['Result', 'CliRunner'],
      functions: [],
      lines: 520,
      content: `# src/click/testing.py (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
# Offline in-process CLI invocation harness for pytest suites.

class CliRunner:
    def invoke(self, cli, args=None, input=None, env=None, catch_exceptions=True, **extra) -> Result: ...
    def isolated_filesystem(self, temp_dir=None): ...
`,
    },
  ],
};

// Backwards-compatible alias for any callers importing SAMPLE_REPO_SUMMARY
export const SAMPLE_REPO_SUMMARY = CLICK_REPO_SUMMARY;

export interface BlueprintCandidate {
  spec: TaskSpec;
  clickArea: string;
  touchedModules: string[];
  demoMutationScore: { caught: number; total: number };
  selfHealOnFirstFail: boolean;
  oracleFailReason?: string;
  referenceFiles: Record<string, string>;
  solutionPatch: string;
  featureTestCode: string;
}

export const CLICK_AREAS = [
  'Option & Constraint Parsing',
  'Group Command Dispatch',
  'Error UX & Fuzzy Resolution',
  'Custom Parameter Types',
  'Help Formatting & Panels',
] as const;

export const TASK_BLUEPRINTS: BlueprintCandidate[] = [
  {
    clickArea: 'Option & Constraint Parsing',
    touchedModules: ['src/click/core.py'],
    demoMutationScore: { caught: 7, total: 8 },
    spec: {
      feature_id: 'mutually_exclusive_option_groups',
      title: 'Mutually Exclusive Option Groups for Click Commands',
      context:
        'Click currently requires users to subclass click.Option or write custom callbacks to prevent conflicting flags from being passed together. Add first-class mutually exclusive option group support directly to click.Option and click.Command.',
      varies_axis: 'option-exclusivity-constraints',
      requirements: [
        'Add optional `exclusive_group: str | None = None` parameter to `click.Option` (propagated via `@click.option`).',
        'During `Command.parse_args`, if two or more options in the same `exclusive_group` are explicitly provided on the command line (ParameterSource.COMMANDLINE), raise `click.UsageError` naming the conflicting option flags.',
        'Options sharing an `exclusive_group` that are not supplied on the command line (using defaults) must not trigger a conflict.',
        'Annotate options belonging to an exclusive group in `--help` output with `[exclusive: <group>]`.',
      ],
      acceptance_criteria: [
        'Passing zero or one option from an exclusive group succeeds with exit code 0.',
        'Passing two options from the same exclusive group exits with code 2 and a clear UsageError message.',
        'Default values on non-passed options in the same group do not raise conflicts.',
        'Existing click option parsing and help formatting tests continue to pass.',
      ],
      public_api_signatures: [
        'click.Option(..., exclusive_group: str | None = None)',
        '@click.option("--json", "fmt_json", is_flag=True, exclusive_group="output")',
      ],
      feature_test_ideas: [
        'Invoke command via CliRunner with conflicting flags and verify exit_code == 2.',
        'Verify single flag and default-only invocations succeed.',
        'Verify --help includes exclusive group annotation.',
      ],
      regression_risk_notes:
        'Preserve all existing Option.__init__ keyword defaults and help formatting when exclusive_group is None.',
    },
    selfHealOnFirstFail: false,
    referenceFiles: {
      'src/click/core.py': '# Unified diff in solution/solution.patch adds exclusive_group to Option and conflict check in Command.parse_args',
    },
    solutionPatch: `diff --git a/src/click/core.py b/src/click/core.py
--- a/src/click/core.py
+++ b/src/click/core.py
@@ -1195,6 +1195,21 @@ class Command:
         for param in iter_params_for_processing(param_order, self.get_params(ctx)):
             value, args = param.handle_parse_result(ctx, opts, args)
 
+        exclusive_seen: dict[str, list[str]] = {}
+        for param in self.get_params(ctx):
+            group_name = getattr(param, "exclusive_group", None)
+            if not group_name:
+                continue
+            if ctx.get_parameter_source(param.name) == ParameterSource.COMMANDLINE:
+                flag_label = param.opts[0] if param.opts else str(param.name)
+                exclusive_seen.setdefault(group_name, []).append(flag_label)
+
+        for group_name, flags in exclusive_seen.items():
+            if len(flags) > 1:
+                joined = ", ".join(flags)
+                raise UsageError(
+                    f"Illegal usage: options {joined} are mutually exclusive (group '{group_name}').",
+                    ctx=ctx,
+                )
         return args
@@ -2510,6 +2525,7 @@ class Option(Parameter):
         show_envvar: bool = False,
         deprecated: bool | str = False,
+        exclusive_group: str | None = None,
         **attrs: t.Any,
     ) -> None:
         super().__init__(param_decls, type=type, multiple=multiple, **attrs)
+        self.exclusive_group = exclusive_group
@@ -2760,6 +2776,8 @@ class Option(Parameter):
         if self.required:
             extra.append(_("required"))
+        if self.exclusive_group:
+            extra.append(f"exclusive: {self.exclusive_group}")
         if extra:
             help = f"{help}  [{'; '.join(extra)}]"
`,
    featureTestCode: `import click
from click.testing import CliRunner


def test_mutually_exclusive_group_allows_single_option_and_rejects_conflict():
    @click.command()
    @click.option("--json", "as_json", is_flag=True, exclusive_group="format")
    @click.option("--yaml", "as_yaml", is_flag=True, exclusive_group="format")
    def export(as_json: bool, as_yaml: bool) -> None:
        click.echo(f"json={as_json} yaml={as_yaml}")

    runner = CliRunner()
    res_none = runner.invoke(export, [])
    assert res_none.exit_code == 0

    res_single = runner.invoke(export, ["--json"])
    assert res_single.exit_code == 0
    assert "json=True yaml=False" in res_single.output

    res_conflict = runner.invoke(export, ["--json", "--yaml"])
    assert res_conflict.exit_code == 2
    assert "mutually exclusive" in res_conflict.output
    assert "--json" in res_conflict.output and "--yaml" in res_conflict.output


def test_mutually_exclusive_group_shown_in_help():
    @click.command()
    @click.option("--fast", is_flag=True, exclusive_group="mode", help="Fast mode.")
    @click.option("--thorough", is_flag=True, exclusive_group="mode", help="Thorough mode.")
    def run(fast: bool, thorough: bool) -> None:
        pass

    runner = CliRunner()
    help_res = runner.invoke(run, ["--help"])
    assert help_res.exit_code == 0
    assert "exclusive: mode" in help_res.output
`,
  },
  {
    clickArea: 'Group Command Dispatch',
    touchedModules: ['src/click/core.py'],
    demoMutationScore: { caught: 8, total: 9 },
    spec: {
      feature_id: 'group_command_aliases',
      title: 'Subcommand Alias Registration and Resolution on click.Group',
      context:
        'Large CLIs built with Click frequently expose short aliases (such as `co` for `checkout` or `ls` for `list`) without duplicating command definitions. Add native alias support to `click.Group`.',
      varies_axis: 'group-subcommand-aliasing',
      requirements: [
        'Extend `Group.add_command(cmd, name=None, aliases=None)` and `@group.command(..., aliases=...)` to accept an optional sequence of string aliases.',
        'Resolve registered aliases transparently in `Group.get_command(ctx, cmd_name)` to the target `Command` instance.',
        'Prevent duplicate or colliding alias registrations by raising `ValueError` if an alias collides with an existing command name or alias.',
        'Display aliases inline alongside canonical command names in `Group.format_commands` help output (e.g. `checkout (co, chk)`).',
      ],
      acceptance_criteria: [
        'Invoking a subcommand by any registered alias executes the canonical command with identical arguments and options.',
        'Help output lists each canonical command once with its aliases in parentheses rather than duplicating rows.',
        'Registering a conflicting alias raises ValueError.',
      ],
      public_api_signatures: [
        'Group.add_command(self, cmd: Command, name: str | None = None, aliases: cabc.Sequence[str] | None = None) -> None',
        '@group.command(name=..., aliases=[...])',
      ],
      feature_test_ideas: [
        'Invoke subcommand via canonical name and multiple aliases.',
        'Verify help output renders canonical name with parenthesized aliases.',
        'Verify colliding alias raises ValueError.',
      ],
      regression_risk_notes:
        'Keep Group.list_commands() returning canonical command names only so completion and help ordering remain backwards compatible.',
    },
    selfHealOnFirstFail: true,
    oracleFailReason:
      "AssertionError: assert 'ls' not in help_rows (Attempt 1 added aliases into self.commands directly instead of a separate self._aliases map, duplicating rows in --help)",
    referenceFiles: {
      'src/click/core.py': '# Unified diff in solution/solution.patch adds _aliases map and alias formatting to Group',
    },
    solutionPatch: `diff --git a/src/click/core.py b/src/click/core.py
--- a/src/click/core.py
+++ b/src/click/core.py
@@ -1620,6 +1620,8 @@ class Group(Command):
         super().__init__(name=name, **attrs)
         self.commands: dict[str, Command] = {}
+        self._aliases: dict[str, str] = {}
+        self._command_aliases: dict[str, list[str]] = {}
@@ -1648,13 +1650,27 @@ class Group(Command):
-    def add_command(self, cmd: Command, name: str | None = None) -> None:
+    def add_command(
+        self,
+        cmd: Command,
+        name: str | None = None,
+        aliases: cabc.Sequence[str] | None = None,
+    ) -> None:
         name = name or cmd.name
         if name is None:
             raise TypeError("Command has no name.")
+        if name in self._aliases:
+            raise ValueError(f"Command name '{name}' collides with an existing alias.")
         self.commands[name] = cmd
+        alias_list = list(aliases or getattr(cmd, "aliases", ()) or ())
+        for alias in alias_list:
+            if alias in self.commands or alias in self._aliases:
+                raise ValueError(f"Alias '{alias}' collides with an existing command or alias.")
+            self._aliases[alias] = name
+        if alias_list:
+            self._command_aliases[name] = alias_list
@@ -1710,7 +1726,8 @@ class Group(Command):
     def get_command(self, ctx: Context, cmd_name: str) -> Command | None:
-        return self.commands.get(cmd_name)
+        canonical = self._aliases.get(cmd_name, cmd_name)
+        return self.commands.get(canonical)
@@ -1768,7 +1785,10 @@ class Group(Command):
         rows = []
         for subcommand, cmd in commands:
             help = cmd.get_short_help_str(limit)
-            rows.append((subcommand, help))
+            alias_list = self._command_aliases.get(subcommand)
+            label = f"{subcommand} ({', '.join(alias_list)})" if alias_list else subcommand
+            rows.append((label, help))
`,
    featureTestCode: `import pytest
import click
from click.testing import CliRunner


def test_group_command_aliases_dispatch_and_help():
    @click.group()
    def cli() -> None:
        pass

    @click.command()
    @click.argument("branch")
    def checkout(branch: str) -> None:
        click.echo(f"switched:{branch}")

    cli.add_command(checkout, aliases=["co", "chk"])

    runner = CliRunner()
    for cmd in ("checkout", "co", "chk"):
        res = runner.invoke(cli, [cmd, "main"])
        assert res.exit_code == 0
        assert res.output.strip() == "switched:main"

    help_res = runner.invoke(cli, ["--help"])
    assert help_res.exit_code == 0
    assert "checkout (co, chk)" in help_res.output


def test_group_command_alias_collision_raises_value_error():
    @click.group()
    def cli() -> None:
        pass

    @click.command()
    def status() -> None:
        pass

    @click.command()
    def stats() -> None:
        pass

    cli.add_command(status, aliases=["st"])
    with pytest.raises(ValueError, match="collides"):
        cli.add_command(stats, aliases=["st"])
`,
  },
  {
    clickArea: 'Error UX & Fuzzy Resolution',
    touchedModules: ['src/click/core.py'],
    demoMutationScore: { caught: 6, total: 7 },
    spec: {
      feature_id: 'command_did_you_mean_suggestions',
      title: 'Fuzzy "Did You Mean" Subcommand Suggestions in click.Group',
      context:
        'When users mistype a subcommand name on a Click Group, Click currently prints only "No such command". Add opt-in or default fuzzy suggestion matching using stdlib difflib.',
      varies_axis: 'error-ux-fuzzy-suggestions',
      requirements: [
        'Add `suggest_commands: bool = True` and `suggestion_cutoff: float = 0.6` attributes to `click.Group`.',
        'When `Group.resolve_command` fails to find a subcommand and `suggest_commands` is True, compute up to 3 close matches from `list_commands(ctx)` using `difflib.get_close_matches`.',
        'Include a deterministic `Did you mean: <match1>, <match2>?` hint in the `NoSuchCommand` / `UsageError` message when matches exist.',
        'When `suggest_commands=False` or no commands meet the cutoff, emit the original error message unchanged.',
      ],
      acceptance_criteria: [
        'Mistyping a subcommand name produces exit code 2 and suggests close matches.',
        'Disabling `suggest_commands=False` suppresses the suggestion line.',
        'Completely unrelated typos do not emit spurious suggestions.',
      ],
      public_api_signatures: [
        'click.Group(..., suggest_commands: bool = True, suggestion_cutoff: float = 0.6)',
      ],
      feature_test_ideas: [
        'Test close typo like "deploi" suggests "deploy".',
        'Test suggest_commands=False preserves original message.',
        'Test distant typo "zzzzz" omits suggestion.',
      ],
      regression_risk_notes:
        'Do not change exit codes or alter error behavior when a command is found.',
    },
    selfHealOnFirstFail: false,
    referenceFiles: {
      'src/click/core.py': '# Unified diff in solution/solution.patch adds difflib close-match hints in Group.resolve_command',
    },
    solutionPatch: `diff --git a/src/click/core.py b/src/click/core.py
--- a/src/click/core.py
+++ b/src/click/core.py
@@ -12,6 +12,7 @@ from collections import abc as cabc
 from contextlib import contextmanager
 from contextlib import ExitStack
+import difflib
 from functools import update_wrapper
@@ -1618,6 +1619,8 @@ class Group(Command):
         chain: bool = False,
         subcommand_metavar: str | None = None,
+        suggest_commands: bool = True,
+        suggestion_cutoff: float = 0.6,
         **attrs: t.Any,
     ) -> None:
         super().__init__(name=name, **attrs)
+        self.suggest_commands = suggest_commands
+        self.suggestion_cutoff = suggestion_cutoff
@@ -1742,7 +1745,14 @@ class Group(Command):
         if cmd is None and not ctx.resilient_parsing:
             if _split_opt(cmd_name)[0]:
                 self.parse_args(ctx, ctx.args)
-            ctx.fail(_("No such command {name!r}.").format(name=cmd_name))
+            msg = _("No such command {name!r}.").format(name=cmd_name)
+            if self.suggest_commands:
+                matches = difflib.get_close_matches(
+                    cmd_name, self.list_commands(ctx), n=3, cutoff=self.suggestion_cutoff
+                )
+                if matches:
+                    msg = f"{msg} Did you mean: {', '.join(matches)}?"
+            ctx.fail(msg)
`,
    featureTestCode: `import click
from click.testing import CliRunner


def test_group_suggests_close_subcommand_matches():
    @click.group()
    def cli() -> None:
        pass

    @cli.command()
    def deploy() -> None:
        click.echo("deployed")

    @cli.command()
    def destroy() -> None:
        click.echo("destroyed")

    runner = CliRunner()
    res = runner.invoke(cli, ["deploi"])
    assert res.exit_code == 2
    assert "No such command 'deploi'." in res.output
    assert "Did you mean: deploy?" in res.output

    far = runner.invoke(cli, ["zzzzzz"])
    assert far.exit_code == 2
    assert "Did you mean" not in far.output


def test_group_suggest_commands_can_be_disabled():
    @click.group(suggest_commands=False)
    def cli() -> None:
        pass

    @cli.command()
    def deploy() -> None:
        pass

    runner = CliRunner()
    res = runner.invoke(cli, ["deploi"])
    assert res.exit_code == 2
    assert "Did you mean" not in res.output
`,
  },
  {
    clickArea: 'Custom Parameter Types',
    touchedModules: ['src/click/types.py', 'src/click/__init__.py'],
    demoMutationScore: { caught: 9, total: 10 },
    spec: {
      feature_id: 'key_value_param_type',
      title: 'Structured KeyValueParamType for KEY=VALUE CLI Options',
      context:
        'CLIs frequently accept repeated `--tag env=prod --tag team=core` options. Add a reusable `click.KeyValueParamType` (and `click.KEY_VALUE` singleton) that parses `KEY=VALUE` pairs with validation and optional key/value sub-types.',
      varies_axis: 'custom-structured-param-type',
      requirements: [
        'Add `KeyValueParamType(separator="=", key_type=None, value_type=None)` in `click.types` and export `KeyValueParamType` and `KEY_VALUE` from `click`.',
        'Convert `"key=value"` strings into a `(converted_key, converted_value)` 2-tuple splitting on the first occurrence of `separator`.',
        'Call `self.fail(...)` when the separator is missing or the key portion is empty after stripping.',
        'Preserve already-converted 2-tuple inputs idempotently.',
      ],
      acceptance_criteria: [
        'Works with both single `--meta a=1` and `multiple=True` options.',
        'Supports values containing `=` (e.g. `token=abc=def` -> `("token", "abc=def")`).',
        'Applies `key_type` and `value_type` conversions when provided (e.g. `value_type=click.INT`).',
      ],
      public_api_signatures: [
        'class click.KeyValueParamType(ParamType): def __init__(self, separator: str = "=", key_type: ParamType | type | None = None, value_type: ParamType | type | None = None)',
        'click.KEY_VALUE: KeyValueParamType',
      ],
      feature_test_ideas: [
        'Parse single and multiple KEY=VALUE options with CliRunner.',
        'Verify typed values (e.g. value_type=int) convert or fail cleanly.',
        'Verify missing separator or empty key fails with exit code 2.',
      ],
      regression_risk_notes:
        'Do not modify existing Tuple or Choice conversion semantics in click.types.',
    },
    selfHealOnFirstFail: true,
    oracleFailReason:
      "AssertionError: assert ('expr', 'a=b') == ... (Attempt 1 used value.split(self.separator) without maxsplit=1, breaking values containing '=')",
    referenceFiles: {
      'src/click/types.py': '# Unified diff in solution/solution.patch adds KeyValueParamType and KEY_VALUE',
      'src/click/__init__.py': '# Unified diff exports KeyValueParamType and KEY_VALUE',
    },
    solutionPatch: `diff --git a/src/click/types.py b/src/click/types.py
--- a/src/click/types.py
+++ b/src/click/types.py
@@ -1095,6 +1095,43 @@ class Tuple(CompositeParamType):
         return tuple(self.types[i].convert(x, param, ctx) for i, x in enumerate(value))
 
 
+class KeyValueParamType(ParamType):
+    """Parse KEY=VALUE strings into a (key, value) 2-tuple."""
+
+    name = "key=value"
+
+    def __init__(
+        self,
+        separator: str = "=",
+        key_type: ParamType | type[t.Any] | None = None,
+        value_type: ParamType | type[t.Any] | None = None,
+    ) -> None:
+        self.separator = separator
+        self.key_type = convert_type(key_type) if key_type is not None else STRING
+        self.value_type = convert_type(value_type) if value_type is not None else STRING
+
+    def convert(
+        self, value: t.Any, param: Parameter | None, ctx: Context | None
+    ) -> tuple[t.Any, t.Any]:
+        if isinstance(value, tuple) and len(value) == 2:
+            raw_key, raw_val = value
+        else:
+            text = str(value)
+            if self.separator not in text:
+                self.fail(
+                    f"{value!r} must be in KEY{self.separator}VALUE format.",
+                    param,
+                    ctx,
+                )
+            raw_key, raw_val = text.split(self.separator, 1)
+            if not raw_key.strip():
+                self.fail(f"Key cannot be empty in {value!r}.", param, ctx)
+
+        return (
+            self.key_type.convert(raw_key, param, ctx),
+            self.value_type.convert(raw_val, param, ctx),
+        )
+
+
+KEY_VALUE = KeyValueParamType()
+
diff --git a/src/click/__init__.py b/src/click/__init__.py
--- a/src/click/__init__.py
+++ b/src/click/__init__.py
@@ -56,6 +56,8 @@ from .types import FloatRange as FloatRange
 from .types import INT as INT
 from .types import IntRange as IntRange
+from .types import KEY_VALUE as KEY_VALUE
+from .types import KeyValueParamType as KeyValueParamType
 from .types import ParamType as ParamType
`,
    featureTestCode: `import click
from click.testing import CliRunner


def test_key_value_param_type_parses_pairs_and_preserves_embedded_equals():
    @click.command()
    @click.option("--tag", type=click.KEY_VALUE, multiple=True)
    def label(tag: tuple[tuple[str, str], ...]) -> None:
        click.echo(repr(list(tag)))

    runner = CliRunner()
    res = runner.invoke(label, ["--tag", "env=prod", "--tag", "expr=a=b"])
    assert res.exit_code == 0
    assert "[('env', 'prod'), ('expr', 'a=b')]" in res.output

    bad = runner.invoke(label, ["--tag", "missing_sep"])
    assert bad.exit_code == 2

    empty_key = runner.invoke(label, ["--tag", "=value"])
    assert empty_key.exit_code == 2


def test_key_value_param_type_typed_values():
    @click.command()
    @click.option("--limit", type=click.KeyValueParamType(value_type=int))
    def configure(limit: tuple[str, int]) -> None:
        click.echo(f"{limit[0]}:{limit[1] + 1}")

    runner = CliRunner()
    ok = runner.invoke(configure, ["--limit", "retries=3"])
    assert ok.exit_code == 0
    assert ok.output.strip() == "retries:4"

    bad_int = runner.invoke(configure, ["--limit", "retries=abc"])
    assert bad_int.exit_code == 2
`,
  },
  {
    clickArea: 'Help Formatting & Panels',
    touchedModules: ['src/click/core.py', 'src/click/formatting.py'],
    demoMutationScore: { caught: 6, total: 6 },
    spec: {
      feature_id: 'command_help_section_grouping',
      title: 'Named Option Help Panels via Option.help_section',
      context:
        'Commands with many options become hard to scan when every option renders under a single flat "Options:" heading. Add a `help_section` parameter to `click.Option` so `Command.format_options` groups options into named panels.',
      varies_axis: 'help-formatter-option-panels',
      requirements: [
        'Add optional `help_section: str | None = None` parameter to `click.Option`.',
        'In `Command.format_options`, render options with `help_section=None` under the default `Options` section, and render options with a named `help_section` under their own formatted section headings in first-seen order.',
        'Preserve existing help layout identically when no option defines `help_section`.',
      ],
      acceptance_criteria: [
        'Options with `help_section="Output"` appear under an `Output:` heading in `--help`.',
        'Multiple custom sections appear in declaration order after default `Options:`.',
        'Commands without `help_section` emit byte-identical `--help` output.',
      ],
      public_api_signatures: [
        'click.Option(..., help_section: str | None = None)',
        '@click.option("--format", help_section="Output")',
      ],
      feature_test_ideas: [
        'Verify default options render under Options: and grouped options under named section headers.',
        'Verify section ordering follows option declaration order.',
      ],
      regression_risk_notes:
        'Keep HelpFormatter.section and Command.format_options backwards compatible for subclasses overriding format_options.',
    },
    selfHealOnFirstFail: false,
    referenceFiles: {
      'src/click/core.py': '# Unified diff in solution/solution.patch adds help_section grouping in Option and Command.format_options',
    },
    solutionPatch: `diff --git a/src/click/core.py b/src/click/core.py
--- a/src/click/core.py
+++ b/src/click/core.py
@@ -1120,14 +1120,25 @@ class Command:
     def format_options(self, ctx: Context, formatter: HelpFormatter) -> None:
-        opts = []
+        default_opts: list[tuple[str, str]] = []
+        sectioned_opts: dict[str, list[tuple[str, str]]] = {}
         for param in self.get_params(ctx):
             rv = param.get_help_record(ctx)
             if rv is not None:
-                opts.append(rv)
+                section_name = getattr(param, "help_section", None)
+                if section_name:
+                    sectioned_opts.setdefault(section_name, []).append(rv)
+                else:
+                    default_opts.append(rv)
 
-        if opts:
+        if default_opts:
             with formatter.section(_("Options")):
-                formatter.write_dl(opts)
+                formatter.write_dl(default_opts)
+
+        for section_name, rows in sectioned_opts.items():
+            with formatter.section(section_name):
+                formatter.write_dl(rows)
@@ -2510,6 +2521,7 @@ class Option(Parameter):
         show_envvar: bool = False,
         deprecated: bool | str = False,
+        help_section: str | None = None,
         **attrs: t.Any,
     ) -> None:
         super().__init__(param_decls, type=type, multiple=multiple, **attrs)
+        self.help_section = help_section
`,
    featureTestCode: `import click
from click.testing import CliRunner


def test_option_help_section_groups_options_into_named_panels():
    @click.command()
    @click.option("--verbose", is_flag=True, help="Enable verbose logging.")
    @click.option("--format", "fmt", default="text", help_section="Output", help="Output format.")
    @click.option("--color/--no-color", default=True, help_section="Output", help="Toggle color.")
    @click.option("--timeout", type=int, default=30, help_section="Execution", help="Timeout seconds.")
    def run(verbose: bool, fmt: str, color: bool, timeout: int) -> None:
        pass

    runner = CliRunner()
    res = runner.invoke(run, ["--help"])
    assert res.exit_code == 0
    out = res.output
    assert "Options:" in out
    assert "Output:" in out
    assert "Execution:" in out
    assert out.index("Options:") < out.index("Output:") < out.index("Execution:")
`,
  },
];
