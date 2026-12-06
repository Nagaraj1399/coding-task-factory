import pytest
import click
from click.testing import CliRunner
from click.exceptions import BadOptionUsage

def test_option_required_together_success():
    runner = CliRunner()

    @click.command()
    @click.option("--username", required_together=["--password"])
    @click.option("--password")
    def cli(username, password):
        click.echo(f"{username}:{password}")

    result = runner.invoke(cli, ["--username", "alice", "--password", "secret"])
    assert result.exit_code == 0
    assert result.output.strip() == "alice:secret"

def test_option_required_together_missing_fails():
    runner = CliRunner()

    @click.command()
    @click.option("--username", required_together=["--password"])
    @click.option("--password")
    def cli(username, password):
        click.echo(f"{username}:{password}")

    result = runner.invoke(cli, ["--username", "alice"])
    assert result.exit_code != 0
    assert "requires the following option(s)" in result.output
    assert "--password" in result.output

def test_option_required_together_omitted_is_ok():
    runner = CliRunner()

    @click.command()
    @click.option("--username", required_together=["--password"])
    @click.option("--password")
    def cli(username, password):
        click.echo(f"user={username}, pass={password}")

    # Providing neither is valid
    result = runner.invoke(cli, [])
    assert result.exit_code == 0
    assert result.output.strip() == "user=None, pass=None"

    # Providing only password when username has required_together is valid (unidirectional)
    result = runner.invoke(cli, ["--password", "secret"])
    assert result.exit_code == 0
    assert result.output.strip() == "user=None, pass=secret"

def test_option_required_together_multiple_and_destination_name():
    runner = CliRunner()

    @click.command()
    @click.option("--token", required_together=["tenant", "region"])
    @click.option("--tenant")
    @click.option("--region")
    def cli(token, tenant, region):
        click.echo(f"{token}-{tenant}-{region}")

    # Missing both
    result = runner.invoke(cli, ["--token", "tok123"])
    assert result.exit_code != 0
    assert "tenant" in result.output
    assert "region" in result.output

    # Missing one
    result = runner.invoke(cli, ["--token", "tok123", "--tenant", "t1"])
    assert result.exit_code != 0
    assert "region" in result.output

    # Providing both
    result = runner.invoke(cli, ["--token", "tok123", "--tenant", "t1", "--region", "us-west"])
    assert result.exit_code == 0
    assert result.output.strip() == "tok123-t1-us-west"

def test_option_required_together_info_dict():
    opt_with = click.Option(["--user"], required_together=["--pass"])
    opt_without = click.Option(["--pass"])

    info_with = opt_with.to_info_dict()
    info_without = opt_without.to_info_dict()

    assert info_with.get("required_together") == ["--pass"]
    assert "required_together" not in info_without or info_without.get("required_together") is None
