# Option co-requirement / required-together validation

## Context
Click supports marking options as required, but CLI applications frequently have options that are conditionally required together (e.g., specifying `--username` requires `--password`, or `--auth-token` requires `--auth-tenant`). Currently, developers must manually write validation inside callbacks or command functions. Adding a `required_together` parameter to `click.Option` enables declarative co-dependency enforcement directly during context parameter processing.

## Requirements
- Extend `click.Option` (and the `@click.option` decorator) to accept an optional parameter `required_together: typing.Sequence[str] | None = None` representing the names (or parameter destinations) of other options that must also be provided if this option is supplied.
- During `Option.process_value` or context parameter processing (`Context.invoke` / parameter consumption in `Command.parse_args`), verify that if an option with `required_together` is provided (i.e. parameter source is not `DEFAULT`), all options listed in `required_together` have also been explicitly provided.
- Raise `click.BadOptionUsage` with an informative error message if any co-required option is missing.
- Include `required_together` in `Option.to_info_dict()` for documentation and introspection inspection.
- Ensure `required_together` works symmetrically or unidirectionally as configured without breaking default values or non-provided options.

## Acceptance Criteria
- `click.Option(..., required_together=["other_opt"])` stores the co-requisite option names as a list or tuple of strings.
- Passing an option that defines `required_together` without the required co-options causes command execution to fail with `click.BadOptionUsage` detailing the missing option(s).
- Passing both the option and all its co-required options allows command execution to succeed normally.
- If the option defining `required_together` is omitted by the user, no validation error is raised regardless of whether the co-required options are passed.
- `Option.to_info_dict()` contains the `'required_together'` key with the configured list or `None`.

## Public API Signatures
- `click.Option.__init__(..., required_together: typing.Sequence[str] | None = None)`
- `click.decorators.option(..., required_together: typing.Sequence[str] | None = None)`

## Regression Notes
Existing options without `required_together` must default to `None` and have zero performance or behavioral overhead. Parameter resolution order in `Command.invoke` must ensure all options have been parsed into `ctx.params` before evaluating co-dependencies.
