# Add @click.confirmation_required decorator for commands

## Context
Click currently provides the `confirm` function for prompting users, but there is no built‑in decorator that automatically asks for confirmation before a command runs. Introducing a `@click.confirmation_required` decorator would let developers protect destructive commands with a single line, improving safety and consistency across CLI tools.

## Requirements
- Create a new decorator in `src/click/decorators.py` named `confirmation_required`.
- The decorator must accept optional parameters: `prompt` (default: "Are you sure you want to continue?"), `default` (default: False), and `abort` (default: True).
- When applied to a click command, the decorator should invoke `click.confirm` with the provided arguments before the command's callback is executed.
- If the user declines and `abort` is True, raise `click.Abort` to stop execution; otherwise, continue without aborting.
- The decorator must preserve the original command's metadata (name, help, params, etc.) and be composable with other click decorators.
- Add type hints and docstring following the project's style.

## Acceptance Criteria
- A command decorated with `@click.confirmation_required` prompts the user with the custom or default message before execution.
- When the user answers 'n' and `abort=True`, the command exits with a `click.Abort` exception and the original callback is not called.
- When `abort=False`, the command proceeds even if the user declines, but the callback receives a boolean flag `confirmed` indicating the user's response.
- The decorator works together with other decorators such as `@click.option` and `@click.pass_context` without altering their behavior.
- Help output (`--help`) remains unchanged and does not display the confirmation prompt.

## Public API Signatures
- `def confirmation_required(prompt: str = "Are you sure you want to continue?", default: bool = False, abort: bool = True) -> Callable[[Callable[..., Any]], Callable[..., Any]]`

## Regression Notes
The decorator modifies the command callback wrapper; ensure it calls `functools.update_wrapper` to preserve metadata, otherwise existing tools that rely on command attributes may break. Also verify that the decorator does not interfere with click's internal error handling or testing utilities.
