import pytest
import click
from click.testing import CliRunner

@click.command()
@click.option('--user', option_group='Auth', help='User name')
@click.option('--password', option_group='Auth', help='Password')
@click.option('--verbose', is_flag=True, help='Verbose output')
def cli(user, password, verbose):
    click.echo(f'user={user}, password={password}, verbose={verbose}')

def test_option_group_attribute():
    # Retrieve the option objects from the command
    opts = {p.name: p for p in cli.params if isinstance(p, click.Option)}
    assert opts['user'].option_group == 'Auth'
    assert opts['password'].option_group == 'Auth'
    assert getattr(opts['verbose'], 'option_group', None) is None

def test_disable_option_groups_flag():
    # Ensure the flag exists and defaults to False
    assert getattr(cli, 'disable_option_groups', None) is False
    # Set the flag and verify it changes
    cli.disable_option_groups = True
    assert cli.disable_option_groups is True

def test_cli_execution():
    runner = CliRunner()
    result = runner.invoke(cli, ['--user', 'alice', '--password', 'secret', '--verbose'])
    assert result.exit_code == 0
    assert 'user=alice, password=secret, verbose=True' in result.output

def test_help_contains_group_heading_when_not_disabled(runner: CliRunner = CliRunner()):
    result = runner.invoke(cli, ['--help'])
    assert result.exit_code == 0
    # The help should contain a heading for Auth Options
    assert 'Auth Options' in result.output
    # And the regular Options heading for the ungrouped option
    assert 'Options' in result.output

def test_help_flat_when_disabled(runner: CliRunner = CliRunner()):
    # Disable grouping for this command instance
    cli.disable_option_groups = True
    result = runner.invoke(cli, ['--help'])
    assert result.exit_code == 0
    # Should not contain the custom group heading
    assert 'Auth Options' not in result.output
    # All options should appear under the generic Options heading
    assert result.output.count('Options') == 1
