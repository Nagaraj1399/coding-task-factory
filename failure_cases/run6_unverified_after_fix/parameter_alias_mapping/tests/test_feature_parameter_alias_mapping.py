import click
from click.testing import CliRunner


def test_option_alias_resolution_single():
    runner = CliRunner()

    @click.command()
    @click.option("--env", aliases={"prod": "production", "dev": "development"})
    def cli(env):
        click.echo(f"env={env}")

    res = runner.invoke(cli, ["--env", "prod"])
    assert res.exit_code == 0
    assert res.output.strip() == "env=production"

    res_unaliased = runner.invoke(cli, ["--env", "staging"])
    assert res_unaliased.exit_code == 0
    assert res_unaliased.output.strip() == "env=staging"


def test_choice_validation_with_aliases():
    runner = CliRunner()

    @click.command()
    @click.option(
        "--env",
        type=click.Choice(["production", "staging"]),
        aliases={"prod": "production"},
    )
    def cli(env):
        click.echo(f"env={env}")

    res = runner.invoke(cli, ["--env", "prod"])
    assert res.exit_code == 0
    assert res.output.strip() == "env=production"

    res_invalid = runner.invoke(cli, ["--env", "dev"])
    assert res_invalid.exit_code != 0
    assert "Invalid value for '--env'" in res_invalid.output


def test_multiple_and_nargs_alias_resolution():
    runner = CliRunner()

    @click.command()
    @click.option(
        "--tag",
        multiple=True,
        aliases={"dev": "development", "prod": "production"},
    )
    @click.option(
        "--pair",
        nargs=2,
        aliases={"a": "alpha", "b": "beta"},
    )
    def cli(tag, pair):
        click.echo(f"tags={tag} pair={pair}")

    res = runner.invoke(cli, ["--tag", "dev", "--tag", "prod", "--pair", "a", "b"])
    assert res.exit_code == 0
    assert res.output.strip() == "tags=('development', 'production') pair=('alpha', 'beta')"


def test_argument_alias_resolution():
    runner = CliRunner()

    @click.command()
    @click.argument("env", aliases={"prod": "production"})
    def cli(env):
        click.echo(f"env={env}")

    res = runner.invoke(cli, ["prod"])
    assert res.exit_code == 0
    assert res.output.strip() == "env=production"


def test_parameter_to_info_dict_aliases():
    opt = click.Option(["--env"], aliases={"prod": "production"})
    info = opt.to_info_dict()
    assert info["aliases"] == {"prod": "production"}

    opt_none = click.Option(["--env"])
    assert opt_none.to_info_dict()["aliases"] is None
