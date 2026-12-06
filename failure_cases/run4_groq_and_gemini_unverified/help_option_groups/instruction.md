# Add Option Grouping for Help Output

## Context
Click's help formatter currently lists all options in a flat list. Users with many options benefit from logical grouping (e.g., "Authentication Options", "Output Options") with headings in the help text. This feature introduces a lightweight way to assign options to named groups and have the HelpFormatter render them under separate headings.

## Requirements
- Add a new parameter `option_group` to `click.Option` constructor (default None).
- Update `HelpFormatter` to collect options by their group name and render a heading for each non‑empty group.
- Maintain backward compatibility: options without a group appear under the existing "Options" heading.
- Document the new parameter in the click documentation strings.
- Provide a simple API to disable grouping for a command via `command.disable_option_groups = True` if needed.

## Acceptance Criteria
- When an option is created with `option_group='Auth'`, its help entry appears under an "Auth Options" heading.
- Multiple options sharing the same group are listed together under the same heading.
- Commands with no grouped options still display a single "Options" section as before.
- Setting `command.disable_option_groups = True` reverts to the original flat options list.
- The new `option_group` argument does not affect option parsing or runtime behavior.

## Public API Signatures
- `class click.Option(..., option_group: str | None = None, ...)`
- `click.Command.disable_option_groups: bool`

## Regression Notes
Modifying HelpFormatter may affect existing custom formatters that subclass it. The implementation should only add grouping logic when the base formatter is used, and respect any overridden methods. Ensure that the default ordering of options is preserved within each group.
