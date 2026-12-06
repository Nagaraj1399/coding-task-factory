# Mutually Exclusive Options Enforcement

## Context
CLI applications frequently require flags or options that cannot be used simultaneously (e.g., `--json` and `--yaml`, or `--quiet` and `--verbose`). Currently, Click users must manually write validation callbacks or custom option classes to detect mutual exclusivity across parsed options. Adding native `mutually_exclusive` support to Option allows declaring conflicting options cleanly and emits a clear UsageError when conflicting options are provided together.

## Requirements
- Extend click.Option to accept an optional `mutually_exclusive` parameter, accepting a sequence of option names or attribute names that conflict with this option.
- During parameter parsing or context processing in Option.process_value or Command.parse_args / Command.invoke, verify that if an option was supplied by the user (ParameterSource is not DEFAULT), none of the options listed in its `mutually_exclusive` set were also supplied.
- If two or more mutually exclusive options are provided in the same invocation, raise a click.BadOptionUsage (or click.UsageError) indicating the conflicting options.
- Reflect the `mutually_exclusive` configuration in `Option.to_info_dict()` for introspection.
- Ensure `mutually_exclusive` works seamlessly with standard options, flag options, and defaults without triggering false positives when one of the options only has its default value applied.

## Acceptance Criteria
- Instantiating `click.Option(['--json'], mutually_exclusive=['yaml', 'xml'])` stores `mutually_exclusive` as a tuple/set of names.
- `@click.option('--json', is_flag=True, mutually_exclusive=['yaml'])` and `@click.option('--yaml', is_flag=True)` will execute normally when only one flag is passed.
- When both `--json` and `--yaml` are supplied on the command line, the runner produces exit code != 0 and the error output names the mutually exclusive conflict.
- When an option has a default value and is not explicitly specified on the command line, it does not trigger a mutual exclusivity error against another option that was explicitly passed.
- `Option.to_info_dict()` contains the `mutually_exclusive` key matching the configured sequence.

## Public API Signatures
- `click.Option.__init__(..., mutually_exclusive: Sequence[str] | None = None)`
- `click.Option.mutually_exclusive: tuple[str, ...]`

## Regression Notes
Existing options without mutually_exclusive set should experience zero overhead or behavior change. Ensure parameter resolution ordering does not falsely trigger errors based on parameter evaluation order.
