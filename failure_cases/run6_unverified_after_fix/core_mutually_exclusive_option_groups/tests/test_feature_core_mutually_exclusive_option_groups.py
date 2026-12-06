import pytest
import click
from click.testing import CliRunner


def test_mutually_exclusive_single_option_succeeds():
    @click.command()
    @click.option("--json", "is_json", is_flag=True, mutually_exclusive=["--xml"])
    @click.option("--xml", is_flag=True, mutually_exclusive=["--json"])
    def cli(is_json, xml):
        if is_json:
            click.echo("json")
        elif xml:
            click.echo("xml")
        else:
            click.echo("none")

    runner = CliRunner()
    res1 = runner.invoke(cli, ["--json"])
    assert res1.exit_code == 0
    assert res1.output.strip() == "json"

    res2 = runner.invoke(cli, ["--xml"])
    assert res2.exit_code == 0
    assert res2.output.strip() == "xml"

    res3 = runner.invoke(cli, [])
    assert res3.exit_code == 0
    assert res3.output.strip() == "none"


def test_mutually_exclusive_both_supplied_raises_bad_option_usage():
    @click.command()
    @click.option("--apple", is_flag=True, mutually_exclusive=["--banana"])
    @click.option("--banana", is_flag=True, mutually_exclusive=["--apple"])
    def cli(apple, banana):
        pass

    runner = CliRunner()
    res = runner.invoke(cli, ["--apple", "--banana"])
    assert res.exit_code != 0
    assert "mutually exclusive" in res.output.lower()


def test_mutually_exclusive_by_param_name():
    @click.command()
    @click.option("--name", mutually_exclusive=["anonymous"])
    @click.option("--anonymous", is_flag=True, mutually_exclusive=["name"])
    def cli(name, anonymous):
        click.echo(f"{name}:{anonymous}")

    runner = CliRunner()
    res = runner.invoke(cli, ["--name", "Alice"])
    assert res.exit_code == 0
    assert res.output.strip() == "Alice:False"

    res_both = runner.invoke(cli, ["--name", "Alice", "--anonymous"])
    assert res_both.exit_code != 0
    assert "mutually exclusive" in res_both.output.lower()


def test_mutually_exclusive_defaults_do_not_conflict():
    @click.command()
    @click.option("--format", default="json", mutually_exclusive=["--raw"])
    @click.option("--raw", is_flag=True, default=False, mutually_exclusive=["--format"])
    def cli(format, raw):
        click.echo(f"{format}:{raw}")

    runner = CliRunner()
    # Passing --raw explicitly should not conflict with --format's default
    res = runner.invoke(cli, ["--raw"])
    assert res.exit_code == 0
    assert res.output.strip() == "json:True"


def test_mutually_exclusive_to_info_dict():
    opt_with = click.Option(["--foo"], mutually_exclusive=["--bar", "--baz"])
    opt_without = click.Option(["--bar"])

    info_with = opt_with.to_info_dict()
    assert info_with.get("mutually_exclusive") == ["--bar", "--baz"]

    info_without = opt_without.to_info_dict()
    assert info_without.get("mutually_exclusive") is None
