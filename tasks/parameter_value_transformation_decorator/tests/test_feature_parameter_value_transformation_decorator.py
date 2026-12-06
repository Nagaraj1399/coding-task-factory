import pytest
import click
from click.testing import CliRunner


def test_map_value_single_callable_option():
    @click.command()
    @click.option("--name", map_value=str.upper)
    def cli(name):
        click.echo(f"Name: {name}")

    runner = CliRunner()
    result = runner.invoke(cli, ["--name", "alice"])
    assert result.exit_code == 0
    assert "Name: ALICE" in result.output


def test_map_value_sequence_callables_argument():
    @click.command()
    @click.argument("val", map_value=[str.strip, int, lambda x: x * 2])
    def cli(val):
        click.echo(f"Val: {val} (type={type(val).__name__})")

    runner = CliRunner()
    result = runner.invoke(cli, [" 21 "])
    assert result.exit_code == 0
    assert "Val: 42 (type=int)" in result.output


def test_map_value_none_skipped():
    called = []

    def transform(val):
        called.append(val)
        return val

    @click.command()
    @click.option("--opt", default=None, map_value=transform)
    def cli(opt):
        click.echo(f"Opt: {opt}")

    runner = CliRunner()
    result = runner.invoke(cli, [])
    assert result.exit_code == 0
    assert "Opt: None" in result.output
    assert len(called) == 0


def test_map_value_raises_bad_parameter():
    def parse_even(val):
        val = int(val)
        if val % 2 != 0:
            raise ValueError("must be even")
        return val

    @click.command()
    @click.option("--num", map_value=parse_even)
    def cli(num):
        click.echo(f"Num: {num}")

    runner = CliRunner()
    result = runner.invoke(cli, ["--num", "3"])
    assert result.exit_code == 2
    assert "must be even" in result.output


def test_map_value_to_info_dict():
    opt = click.Option(["--test"], map_value=str.lower)
    info = opt.to_info_dict()
    assert "map_value" in info

    opt_none = click.Option(["--default"])
    assert "map_value" not in opt_none.to_info_dict()
