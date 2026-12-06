# Mutually Exclusive Option Groups

## Context
Click supports complex parameter parsing, but enforcing that at most one option from a set of mutually exclusive options is supplied currently requires manual boilerplate in command callbacks or custom Option subclasses. Introducing a declarative `mutually_exclusive` parameter or grouping identifier on `click.Option` (and via `@click.option(mutually_exclusive=[...])`) allows Click's parameter validation phase to automatically detect when multiple conflicting options are passed and raise a standard `click.BadOptionUsage`.

## Requirements
- Extend `click.Option` to accept an optional `mutually_exclusive: typing.Sequence[str] | None = None` parameter specifying the parameter names or option flags that cannot be used concurrently with this option.
- Expose `mutually_exclusive` on `click.decorators.option` forwarding to `Option`.
- During parameter processing in `click.core.Context.invoke` or `Option.handle_parse_result`, verify that if an option with `mutually_exclusive` specified was explicitly provided by the user (i.e. parameter source is not default or parameter is present in parsed options), none of the conflicting options were also provided.
- Raise `click.BadOptionUsage` with a clear message indicating the mutually exclusive conflict when two or more conflicting options are supplied.
- Include the `mutually_exclusive` list in `Option.to_info_dict()` serialization.

## Acceptance Criteria
- Supplying only one option among a mutually exclusive set succeeds without error.
- Supplying two or more options from a mutually exclusive set causes invocation to raise `click.BadOptionUsage` explaining that the options are mutually exclusive.
- Default values for mutually exclusive options that were not explicitly provided on the CLI do not trigger mutual exclusion errors against explicitly provided options.
- The `to_info_dict()` output for an `Option` with `mutually_exclusive` includes `'mutually_exclusive': [...]` with the configured names/flags, or `None` if not configured.

## Public API Signatures
- `click.Option.__init__(self, param_decls=None, show_default=None, prompt=False, confirmation_prompt=False, prompt_required=True, hide_input=False, is_flag=None, flag_value=None, multiple=False, count=False, allow_from_autoenv=True, type=None, help=None, hidden=False, show_choices=True, show_envvar=False, mutually_exclusive: Sequence[str] | None = None, **attrs: Any)`
- `click.option(*param_decls: Any, mutually_exclusive: Sequence[str] | None = None, **attrs: Any) -> Callable[[FC], FC]`

## Regression Notes
Existing options without `mutually_exclusive` (default None) must bypass any extra validation overhead. Parameter resolution order and existing parameter validation callbacks must remain unchanged when `mutually_exclusive` is not used.
