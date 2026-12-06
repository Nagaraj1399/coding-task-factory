# Support deprecated command aliases with custom deprecation warnings in Groups

## Context
Click's Group class currently allows subcommands to have names and custom commands, and individual parameters or commands can mark `deprecated=True`. However, CLI tools frequently need to rename subcommands while retaining backwards-compatible aliases that emit specific deprecation notices when invoked via the old alias name without duplicating the command object or breaking help listing.

## Requirements
- Extend `click.Group.add_command` (or provide `Group.add_alias(alias, name, deprecated=False, message=None)`) to allow registering alternative alias names that point to an existing command.
- When a registered alias is marked deprecated (`deprecated=True` or `deprecated="...custom message..."`), invoking the group with that alias must emit a deprecation warning (or print a deprecation message via `click.echo(..., err=True)` or `warnings.warn`) before or during command resolution/dispatch.
- Aliases must resolve to the target command seamlessly, setting `ctx.invoked_subcommand` to the invoked alias name while dispatching to the underlying command's callback.
- Provide an option or attribute on `Group` (`show_aliases_in_help: bool = False`) so that by default deprecated aliases do not clutter the primary subcommands list in help output, but `Group.resolve_command(ctx, args)` properly recognizes and returns them.
- Expose `Group.get_aliases()` or `Group.aliases` mapping aliases to target command names and deprecation metadata.

## Acceptance Criteria
- `group.add_alias('old-cmd', 'new-cmd', deprecated=True)` successfully resolves `group(['old-cmd'])` to `new-cmd`'s execution.
- Invoking a deprecated alias triggers a `FutureWarning` or `UserWarning` (or custom warning) containing the custom message or a default message such as `'Command "old-cmd" is deprecated; use "new-cmd" instead.'`.
- `--help` on the group only lists canonical command names by default unless `show_aliases_in_help=True` is enabled.
- Registering an alias pointing to a non-existent command name raises a `ValueError` or `KeyError`.
- All changes are non-destructive to existing `Group` commands and `list_commands`/`get_command` implementations.

## Public API Signatures
- `Group.add_alias(self, alias: str, target: str, *, deprecated: bool | str = False) -> None`
- `Group.get_aliases(self) -> dict[str, dict[str, Any]]`

## Regression Notes
['`Group.resolve_command` and `Group.get_command` are heavily used internally; aliasing must delegate cleanly without mutating canonical commands or breaking chaining groups.']
