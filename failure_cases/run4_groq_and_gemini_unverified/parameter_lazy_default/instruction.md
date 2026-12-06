# Support lazy evaluation of default values for parameters

## Context
Click currently requires default values for options and arguments to be concrete objects. In many scenarios a default may be expensive to compute or depend on runtime state (e.g., reading a config file, generating a timestamp). Introducing a lazy default mechanism allows the default to be specified as a zero‑argument callable that is evaluated only when the parameter value is needed, without altering existing behaviour for static defaults.

## Requirements
- Add support for a callable default in Option and Argument classes.
- Callable defaults must be evaluated exactly once per command invocation, after context creation but before the command callback is invoked.
- If the callable raises an exception, it should be wrapped in a ClickException with a clear error message.
- Maintain backward compatibility: existing static defaults continue to work unchanged.
- Document the new behaviour in the click documentation strings.

## Acceptance Criteria
- When an Option is defined with default=lambda: compute_value(), the compute_value function is called at most once per command execution.
- When an Argument is defined with default=lambda: compute_value(), the same lazy evaluation semantics apply.
- If the callable returns None, the parameter behaves as if no default was provided (i.e., required flag is respected).
- If the callable raises an exception, the CLI exits with a ClickException displaying the exception message.
- Static defaults (e.g., default=5) continue to behave as before.
- Help output shows the evaluated default value when the command is invoked with --help.

## Public API Signatures
- `click.Option(..., default: Union[Any, Callable[[], Any]])`
- `click.Argument(..., default: Union[Any, Callable[[], Any]])`

## Regression Notes
Changing the handling of the default attribute may affect code that introspects defaults (e.g., custom help formatters). Ensure that the default attribute still returns the original callable for introspection, while the evaluated value is used internally. Add a private attribute (e.g., _evaluated_default) to store the computed value to avoid repeated evaluation.
