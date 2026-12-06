# Add parameter value alias mapping with auto-resolution

## Context
CLI parameters often need to accept historical or shorthand value synonyms (e.g., mapping 'prod' to 'production', or 'dev' to 'development') without duplicating enum/choice variants or writing repetitive callback functions in user applications. Adding an `aliases` mapping dictionary to `Parameter` (and exposed via `@click.option` and `@click.argument`) allows values to be resolved to their canonical values before type conversion and validation, and enables canonical values to appear in help text alongside accepted aliases.

## Requirements
- Extend `click.core.Parameter` (and its subclasses `Option` and `Argument`) to accept an optional `aliases: dict[str, Any] | None = None` mapping parameter.
- During `Parameter.process_value` (or `Parameter.type_cast_value`), resolve any input string that matches a key in `aliases` to its mapped replacement value before running standard type conversion.
- Ensure the feature works seamlessly with composite or repeated parameters: when `multiple=True` or `nargs > 1`, alias resolution must be applied element-wise across each provided value item.
- Expose `aliases` in `Parameter.to_info_dict()` under an `'aliases'` key so introspection tools and help formatters can inspect configured value aliases.
- Expose the `aliases` keyword argument in `@click.option` and `@click.argument` decorator functions in `click/decorators.py`.

## Acceptance Criteria
- Supplying an alias string mapped in `aliases={'prod': 'production'}` causes the command callback to receive `'production'` when the option or argument is passed as `'prod'`.
- If an input value is not present in `aliases`, it passes through unchanged to normal type casting.
- With `type=click.Choice(['production', 'staging'])` and `aliases={'prod': 'production'}`, passing `--env prod` successfully resolves to `'production'` and passes choice validation without raising a `BadParameter` error.
- With `multiple=True` and `aliases={'dev': 'development', 'prod': 'production'}`, passing `--env dev --env prod` yields `('development', 'production')`.
- `parameter.to_info_dict()['aliases']` returns the exact dictionary passed at creation, or `None` if not provided.

## Public API Signatures
- `click.core.Parameter(..., aliases: dict[str, Any] | None = None)`
- `click.decorators.option(..., aliases: dict[str, Any] | None = None)`
- `click.decorators.argument(..., aliases: dict[str, Any] | None = None)`
- `click.core.Parameter.to_info_dict() -> dict[str, Any]`

## Regression Notes
When `aliases` is `None` (the default), `process_value` must take an immediate fast-path to prevent performance overhead on standard argument and option parsing. Type casting order must strictly apply alias substitution before `type.convert` is invoked.
