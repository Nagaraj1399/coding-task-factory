# Command Aliases for Click Groups

## Context
CLI applications frequently require multiple alternative names (aliases or shortcuts) for subcommands, such as 'rm' for 'remove' or 'ls' for 'list'. While developers can subclass click.Group and override get_command, Click currently lacks native, declarative support for command aliases on Command/Group definitions and in help display.

## Requirements
- Extend click.Command (and by extension @click.command / @click.group) to accept an optional `aliases: collections.abc.Sequence[str] | None = None` parameter, stored as a tuple of alias names on the Command instance (`cmd.aliases`).
- Update `click.Group.get_command(ctx, cmd_name)` so that if `cmd_name` does not directly match a registered subcommand name in `self.commands`, it searches registered commands for any command whose `aliases` attribute contains `cmd_name` and returns it.
- Update `click.Group.resolve_command(ctx, args)` so that when resolving via an alias, `ctx.invoked_subcommand` reflects the canonical command name (or the alias name is mapped seamlessly to the resolved command).
- Update `click.Group.format_commands(ctx, formatter)` so that when aliases are present on a subcommand, they are shown alongside the primary command name in the subcommand listing (e.g., 'remove (rm)' or '[rm]'), or displayed in a consistent, readable format.
- Ensure `to_info_dict()` for `Command` includes an `aliases` key with the list/tuple of aliases.

## Acceptance Criteria
- Defining `@group.command(name='remove', aliases=['rm', 'del'])` allows invoking the subcommand via either `cli(['remove'])`, `cli(['rm'])`, or `cli(['del'])` with identical execution.
- If two subcommands define conflicting aliases or an alias matches an existing command name, the primary command name takes precedence.
- Running `cli(['--help'])` displays the alias list in the command help listing for subcommands that specify aliases.
- `cmd.to_info_dict()['aliases']` returns the registered aliases as a list or tuple.
- All existing tests for Click commands and groups continue to pass without changes.

## Public API Signatures
- `click.Command(name: str | None = None, context_settings: abc.MutableMapping[str, t.Any] | None = None, callback: t.Callable[..., t.Any] | None = None, params: list[Parameter] | None = None, help: str | None = None, epilog: str | None = None, short_help: str | None = None, options_metavar: str | None = None, add_help_option: bool = True, no_args_is_help: bool = False, hidden: bool = False, deprecated: bool = False, aliases: collections.abc.Sequence[str] | None = None)`
- `click.decorators.command(name: str | None = None, cls: type[Command] | None = None, aliases: collections.abc.Sequence[str] | None = None, **attrs: t.Any) -> t.Callable[[t.Callable[..., t.Any]], Command]`
- `click.Group.get_command(ctx: Context, cmd_name: str) -> Command | None`

## Regression Notes
Existing custom Group implementations overriding `get_command` or `list_commands` should remain functional; default `get_command` should only look up aliases if an exact key match in `self.commands` fails.
