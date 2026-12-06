import click
from click.testing import CliRunner
import pytest

@click.command()
@click.confirmation_required()
def greet():
    click.echo("Hello")

@click.command()
@click.confirmation_required(abort=False)
def status(confirmed: bool):
    click.echo(f"confirmed={confirmed}")

@click.command()
@click.confirmation_required(prompt="Proceed?", default=True)
def custom():
    click.echo("Done")

def test_default_abort_yes():
    runner = CliRunner()
    result = runner.invoke(greet, input="y\n")
    assert result.exit_code == 0
    assert "Hello" in result.output

def test_default_abort_no_raises_abort():
    runner = CliRunner()
    result = runner.invoke(greet, input="n\n")
    # click.Abort results in exit code 1 and no output from command
    assert result.exit_code != 0
    assert "Hello" not in result.output
    assert isinstance(result.exception, click.Abort)

def test_abort_false_passes_flag():
    runner = CliRunner()
    result = runner.invoke(status, input="n\n")
    assert result.exit_code == 0
    assert "confirmed=False" in result.output

def test_custom_prompt_and_default():
    runner = CliRunner()
    # Press Enter to accept default True
    result = runner.invoke(custom, input="\n")
    assert result.exit_code == 0
    assert "Done" in result.output

def test_help_output_unchanged():
    runner = CliRunner()
    result = runner.invoke(greet, "--help")
    assert result.exit_code == 0
    # Ensure the confirmation prompt text does not appear in help
    assert "Are you sure you want to continue?" not in result.output
