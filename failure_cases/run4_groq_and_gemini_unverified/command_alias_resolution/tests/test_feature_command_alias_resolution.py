import click
from click.testing import CliRunner


def test_command_alias_execution():
    runner = CliRunner()

    @click.group()
    def cli():
        pass

    @cli.command(name="remove", aliases=["rm", "del"])
    @click.argument("target")
    def remove(target):
        click.echo(f"removed {target}")

    res1 = runner.invoke(cli, ["remove", "file.txt"])
    assert res1.exit_code == 0
    assert res1.output == "removed file.txt\n"

    res2 = runner.invoke(cli, ["rm", "file.txt"])
    assert res2.exit_code == 0
    assert res2.output == "removed file.txt\n"

    res3 = runner.invoke(cli, ["del", "file.txt"])
    assert res3.exit_code == 0
    assert res3.output == "removed file.txt\n"


def test_command_alias_canonical_resolution_and_precedence():
    runner = CliRunner()
    invoked = []

    @click.group()
    @click.pass_context
    def cli(ctx):
        invoked.append(ctx.invoked_subcommand)

    @cli.command(name="list", aliases=["ls"])
    def list_cmd():
        click.echo("list")

    # Primary command takes precedence over another's alias
    @cli.command(name="ls")
    def ls_cmd():
        click.echo("direct ls")

    res = runner.invoke(cli, ["ls"])
    assert res.exit_code == 0
    assert res.output == "direct ls\n"
    assert invoked[-1] == "ls"


def test_command_alias_help_formatting():
    runner = CliRunner()

    @click.group()
    def cli():
        pass

    @cli.command(name="remove", aliases=["rm", "del"], help="Remove a resource.")
    def remove():
        pass

    res = runner.invoke(cli, ["--help"])
    assert res.exit_code == 0
    assert "remove (rm, del)" in res.output
    assert "Remove a resource." in res.output


def test_command_alias_to_info_dict():
    cmd = click.Command(name="test", aliases=["t", "tst"])
    ctx = click.Context(cmd)
    info = cmd.to_info_dict(ctx)
    assert "aliases" in info
    assert list(info["aliases"]) == ["t", "tst"]

    cmd_no_alias = click.Command(name="plain")
    ctx2 = click.Context(cmd_no_alias)
    info2 = cmd_no_alias.to_info_dict(ctx2)
    assert "aliases" in info2
    assert list(info2["aliases"]) == []


def test_command_alias_invalid_subcommand():
    runner = CliRunner()

    @click.group()
    def cli():
        pass

    @cli.command(name="remove", aliases=["rm"])
    def remove():
        pass

    res = runner.invoke(cli, ["unknown"])
    assert res.exit_code != 0
    assert "No such command 'unknown'" in res.output
