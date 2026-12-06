import pytest
import click
from click.testing import CliRunner


def test_alias_resolution_and_execution():
    @click.group()
    def cli():
        pass

    @cli.command()
    def new_cmd():
        click.echo("new command executed")

    cli.add_alias("old-cmd", "new-cmd")
    assert "old-cmd" in cli.get_aliases()
    assert cli.get_aliases()["old-cmd"]["target"] == "new-cmd"

    runner = CliRunner()
    result = runner.invoke(cli, ["old-cmd"])
    assert result.exit_code == 0
    assert "new command executed" in result.output


def test_deprecated_alias_warning_default_and_custom():
    @click.group()
    def cli():
        pass

    @cli.command()
    def serve():
        click.echo("serving")

    cli.add_alias("runserver", "serve", deprecated=True)
    cli.add_alias("start", "serve", deprecated="Use serve directly!")

    runner = CliRunner()
    with pytest.warns(FutureWarning) as record:
        result = runner.invoke(cli, ["runserver"])
        assert result.exit_code == 0
        assert "serving" in result.output
    assert any('Command "runserver" is deprecated; use "serve" instead.' in str(w.message) for w in record)

    with pytest.warns(FutureWarning) as record2:
        result2 = runner.invoke(cli, ["start"])
        assert result2.exit_code == 0
        assert "serving" in result2.output
    assert any("Use serve directly!" in str(w.message) for w in record2)


def test_alias_help_visibility():
    @click.group()
    def cli():
        pass

    @cli.command()
    def canonical():
        """Canonical command."""
        click.echo("canonical")

    cli.add_alias("legacy", "canonical", deprecated=True)

    runner = CliRunner()
    res_default = runner.invoke(cli, ["--help"])
    assert "canonical" in res_default.output
    assert "legacy" not in res_default.output

    cli.show_aliases_in_help = True
    res_shown = runner.invoke(cli, ["--help"])
    assert "canonical" in res_shown.output
    assert "legacy" in res_shown.output


def test_add_alias_non_existent_target():
    @click.group()
    def cli():
        pass

    with pytest.raises((ValueError, KeyError)):
        cli.add_alias("alias-cmd", "missing-target")
