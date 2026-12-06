import pytest
import click
from click.testing import CliRunner


def test_mutually_exclusive_instantiation_and_info_dict():
    opt = click.Option(["--json"], mutually_exclusive=["yaml", "xml"])
    assert opt.mutually_exclusive == ("yaml", "xml")
    
    ctx = click.Context(click.Command("test"))
    info = opt.to_info_dict()
    assert info.get("mutually_exclusive") == ("yaml", "xml")

    # Default when not provided
    opt_empty = click.Option(["--plain"])
    assert opt_empty.mutually_exclusive == ()
    assert "mutually_exclusive" not in opt_empty.to_info_dict()


def test_mutually_exclusive_flags_execution():
    @click.command()
    @click.option("--json", is_flag=True, mutually_exclusive=["yaml"])
    @click.option("--yaml", is_flag=True)
    def cmd(json, yaml):
        if json:
            click.echo("json")
        elif yaml:
            click.echo("yaml")
        else:
            click.echo("none")

    runner = CliRunner()
    res1 = runner.invoke(cmd, ["--json"])
    assert res1.exit_code == 0
    assert res1.output.strip() == "json"

    res2 = runner.invoke(cmd, ["--yaml"])
    assert res2.exit_code == 0
    assert res2.output.strip() == "yaml"

    res_both = runner.invoke(cmd, ["--json", "--yaml"])
    assert res_both.exit_code != 0
    assert "mutually exclusive" in res_both.output.lower()
    assert "--yaml" in res_both.output or "yaml" in res_both.output


def test_mutually_exclusive_with_defaults_no_false_positive():
    @click.command()
    @click.option("--output", default="table", mutually_exclusive=["raw"])
    @click.option("--raw", is_flag=True)
    def cmd(output, raw):
        click.echo(f"output={output}, raw={raw}")

    runner = CliRunner()
    # Using --raw should not conflict with --output default
    res = runner.invoke(cmd, ["--raw"])
    assert res.exit_code == 0
    assert "output=table, raw=True" in res.output

    # Explicitly providing both must fail
    res_conflict = runner.invoke(cmd, ["--output", "json", "--raw"])
    assert res_conflict.exit_code != 0
    assert "mutually exclusive" in res_conflict.output.lower()


def test_mutually_exclusive_named_with_option_flag_syntax():
    @click.command()
    @click.option("--quiet", is_flag=True, mutually_exclusive=["--verbose"])
    @click.option("--verbose", "-v", is_flag=True)
    def cmd(quiet, verbose):
        click.echo(f"quiet={quiet}, verbose={verbose}")

    runner = CliRunner()
    res = runner.invoke(cmd, ["--quiet", "-v"])
    assert res.exit_code != 0
    assert "mutually exclusive" in res.output.lower()
