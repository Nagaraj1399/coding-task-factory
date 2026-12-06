# Parameter Value Transformation via map_value Callbacks

## Context
Currently, Click allows custom types via ParamType subclasses or `callback` hooks. However, `callback` in Click receives `(ctx, param, value)` and is executed during parameter processing, often requiring boilerplate context handling or manual None checks just to perform simple synchronous data transformations (such as string stripping, parsing a custom string format, or mapping values via a callable). Adding a lightweight `map_value` argument to `click.Parameter` (and surfaced via `click.option` and `click.argument`) allows developers to provide a callable `Callable[[Any], Any]` (or a sequence of callables) that transforms the validated value before it is placed into context params or passed to the command callback, skipping transformation if the value is None.

## Requirements
- Extend `click.Parameter.__init__` to accept an optional `map_value` argument, which can be a single callable or an iterable of callables taking one argument (the parsed value) and returning the transformed value.
- Expose `map_value` in `@click.option` and `@click.argument` decorators forwarding to `Parameter`.
- In `Parameter.process_value` (or `Parameter.consume_value` / `type_cast_value`), after type conversion has succeeded and the value is not `None`, apply the `map_value` function(s) in sequence to produce the final value.
- If `map_value` is `None` (default), preserve standard behavior with zero transformation.
- If a callable in `map_value` raises `ValueError` or `TypeError`, convert it into a `click.BadParameter` error referencing the parameter name and original error message.
- Include `map_value` configuration information in `Parameter.to_info_dict()` for introspection.

## Acceptance Criteria
- A single function passed to `map_value` (e.g., `str.upper` or `int`) transforms the parsed CLI argument/option value before the command function executes.
- A list or tuple of callables passed to `map_value` transforms the value sequentially through each callable in order.
- When a parameter's value evaluates to `None` (e.g. an optional option not provided on the CLI and without default), `map_value` is not invoked.
- When a `map_value` callable raises `ValueError('invalid format')`, Click displays a `BadParameter` message containing `'invalid format'` and aborts with exit code 2.
- Works seamlessly across both `@click.option` and `@click.argument`.

## Public API Signatures
- `click.Parameter.__init__(..., map_value: Union[Callable[[Any], Any], Iterable[Callable[[Any], Any]], None] = None)`
- `click.option(..., map_value: Union[Callable[[Any], Any], Iterable[Callable[[Any], Any]], None] = None)`
- `click.argument(..., map_value: Union[Callable[[Any], Any], Iterable[Callable[[Any], Any]], None] = None)`

## Regression Notes
Existing parameters do not pass `map_value` (defaults to `None`), ensuring that standard `process_value` and callback order are entirely preserved. Care must be taken to apply `map_value` after `type_cast_value` but before standard `Parameter.callback` so that any existing `callback(ctx, param, value)` receives the transformed value.
