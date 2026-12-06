# Add @click.deprecated_command decorator with custom deprecation messages

## Context
Click currently provides a generic @click.deprecated decorator for options and parameters, but there is no built‑in way to deprecate an entire command with a custom warning message. Introducing a decorator that marks a command as deprecated will help library users communicate upcoming removals without altering the command's implementation logic.

## Requirements
- Create a new decorator function `deprecated_command(message: str | None = None)` in `src/click/decorators.py`.
- When applied to a `click.Command` (or subclass) it should wrap the command's callback to emit a `click.ClickException` warning the first time the command is invoked.
- If `message` is provided, include it in the warning; otherwise use a default message: "Command '{name}' is deprecated and will be removed in a future version."
- The warning should be printed to stderr using `click.secho` with `fg='yellow'` and `bold=True`.
- The decorator must preserve the original command's metadata (name, help, params, etc.) and should be composable with other decorators such as @click.command.
- Add a module‑level constant `DEPRECATED_COMMANDS` (a `set`) to track which commands have already emitted a warning, ensuring the warning is shown only once per process.

## Acceptance Criteria
- Applying `@click.deprecated_command()` to a command causes a yellow, bold warning on the first invocation and no warning on subsequent invocations within the same process.
- Providing a custom message overrides the default warning text while still including the command name.
- The command continues to execute normally after the warning is emitted.
- The decorator works when placed before or after `@click.command` and does not interfere with other decorators.
- The command's help output (`--help`) remains unchanged and does not display the deprecation warning.

## Public API Signatures
- `def deprecated_command(message: str | None = None) -> Callable[[Callable[..., Any]], Callable[..., Any]]`

## Regression Notes
The change only adds a new decorator and a small runtime set; it does not modify existing command execution paths. The only risk is accidental double‑wrapping of callbacks, which is mitigated by checking for an existing attribute on the wrapped function. No existing tests should be affected.
