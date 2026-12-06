# Add allowed_extensions constraint to click.Path

## Context
The `click.Path` parameter type validates various file system attributes like file/dir existence, readability, and writeability, but does not provide declarative validation for filename extensions. CLI applications frequently need to restrict inputs to specific extensions (e.g. `['.json', '.yaml']`). Users currently have to write custom ParamType subclasses or perform manual verification inside command functions.

## Requirements
- Extend `click.Path` and `click.types.Path` constructor with an optional `allowed_extensions: Sequence[str] | None = None` parameter.
- During `Path.convert(value, param, ctx)`, if `allowed_extensions` is provided and value is not empty, check whether the path filename ends with one of the allowed extensions.
- Extension matching must be case-insensitive by default or normalize leading dots (e.g., both `'json'` and `'.json'` should match `data.json` and `DATA.JSON`).
- If the file extension does not match `allowed_extensions`, raise `click.BadParameter` indicating the expected extensions and the received extension.
- Include `allowed_extensions` in `Path.to_info_dict()` for parameter introspection if applicable.
- Ensure `allowed_extensions` works seamlessly with both `path_type=str` (default) and `path_type=pathlib.Path`.

## Acceptance Criteria
- Passing a path with a valid extension (e.g. `'input.yaml'` when `allowed_extensions=['.yaml', '.yml']`) succeeds and returns the path (as string or Path object depending on `path_type`).
- Passing a path with an invalid extension (e.g. `'input.txt'` when `allowed_extensions=['.json']`) raises `BadParameter` with a clear message mentioning the allowed extensions.
- Extensions specified without a leading dot (e.g., `allowed_extensions=['json', 'csv']`) are normalized so that `.json` and `.csv` files pass validation.
- Extension validation is case-insensitive (e.g. `file.JSON` matches `allowed_extensions=['.json']`).
- When `allowed_extensions=None` (default), existing `click.Path` behavior is completely unchanged.

## Public API Signatures
- `click.Path(exists: bool = False, file_okay: bool = True, dir_okay: bool = True, writable: bool = False, readable: bool = True, resolve_path: bool = False, allow_dash: bool = False, path_type: type[Any] | None = None, executable: bool = False, allowed_extensions: collections.abc.Sequence[str] | None = None)`

## Regression Notes
Existing usages of `click.Path` with positional or default keyword arguments must not be disrupted. Extension checks must only run when `allowed_extensions` is explicitly provided and non-None.
