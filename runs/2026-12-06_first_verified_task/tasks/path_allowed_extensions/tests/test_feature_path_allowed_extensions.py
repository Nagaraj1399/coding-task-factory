import pathlib
import click
from click.testing import CliRunner


def test_path_allowed_extensions_success_str():
    @click.command()
    @click.argument("infile", type=click.Path(allowed_extensions=[".yaml", ".yml"]))
    def cli(infile):
        click.echo(f"File: {infile}")

    runner = CliRunner()
    result = runner.invoke(cli, ["config.YAML"])
    assert result.exit_code == 0
    assert "File: config.YAML" in result.output


def test_path_allowed_extensions_invalid():
    @click.command()
    @click.argument("infile", type=click.Path(allowed_extensions=[".json", ".csv"]))
    def cli(infile):
        click.echo(f"File: {infile}")

    runner = CliRunner()
    result = runner.invoke(cli, ["data.txt"])
    assert result.exit_code != 0
    assert "does not have an allowed extension" in result.output
    assert "'.json'" in result.output
    assert "'.csv'" in result.output


def test_path_allowed_extensions_dot_normalization():
    @click.command()
    @click.argument("infile", type=click.Path(allowed_extensions=["tar.gz", "zip"]))
    def cli(infile):
        click.echo(f"Archive: {infile}")

    runner = CliRunner()
    result = runner.invoke(cli, ["package.ZIP"])
    assert result.exit_code == 0
    assert "Archive: package.ZIP" in result.output


def test_path_allowed_extensions_pathlib():
    @click.command()
    @click.argument(
        "infile",
        type=click.Path(path_type=pathlib.Path, allowed_extensions=[".md", ".markdown"]),
    )
    def cli(infile):
        assert isinstance(infile, pathlib.Path)
        click.echo(f"Filename: {infile.name}")

    runner = CliRunner()
    result = runner.invoke(cli, ["README.MD"])
    assert result.exit_code == 0
    assert "Filename: README.MD" in result.output


def test_path_allowed_extensions_info_dict():
    p_none = click.Path()
    assert "allowed_extensions" not in p_none.to_info_dict()

    p_ext = click.Path(allowed_extensions=["json", ".yaml"])
    info = p_ext.to_info_dict()
    assert info["allowed_extensions"] == [".json", ".yaml"]
