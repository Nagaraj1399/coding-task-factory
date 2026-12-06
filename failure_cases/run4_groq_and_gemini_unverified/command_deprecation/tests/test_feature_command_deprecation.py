import pytest
import click
from click.testing import CliRunner
from click import deprecated_command

runner = CliRunner()

def test_default_deprecation_message_shown_once():
    @click.command()
    @deprecated_command()
    def hello():
        click.echo('hello')

    # First invocation should show warning
    result1 = runner.invoke(hello, [])
    assert result1.exit_code == 0
    assert "Command 'hello' is deprecated" in result1.stderr
    assert 'hello' in result1.output

    # Second invocation should not show warning
    result2 = runner.invoke(hello, [])
    assert result2.exit_code == 0
    assert "Command 'hello' is deprecated" not in result2.stderr
    assert 'hello' in result2.output

def test_custom_deprecation_message():
    custom_msg = "'goodbye' will disappear soon!"

    @click.command()
    @deprecated_command(custom_msg)
    def goodbye():
        click.echo('bye')

    result = runner.invoke(goodbye, [])
    assert result.exit_code == 0
    assert custom_msg in result.stderr
    assert 'bye' in result.output

def test_decorator_before_command():
    @deprecated_command()
    @click.command()
    def early():
        click.echo('early')

    result = runner.invoke(early, [])
    assert result.exit_code == 0
    assert "Command 'early' is deprecated" in result.stderr
    assert 'early' in result.output

def test_help_output_unchanged():
    @click.command(help='does something')
    @deprecated_command()
    def task():
        click.echo('task')

    result = runner.invoke(task, ['--help'])
    assert result.exit_code == 0
    # Help should contain the custom help text but not the deprecation warning
    assert 'does something' in result.output
    assert "Command 'task' is deprecated" not in result.stderr
    assert "Command 'task' is deprecated" not in result.output
