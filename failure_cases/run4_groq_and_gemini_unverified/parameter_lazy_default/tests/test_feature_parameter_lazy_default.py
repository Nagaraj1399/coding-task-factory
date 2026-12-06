import click
from click.testing import CliRunner
import pytest

runner = CliRunner()


def test_option_lazy_default_called_once():
    call_count = {'cnt': 0}
    def compute():
        call_count['cnt'] += 1
        return 'value'
    @click.command()
    @click.option('--opt', default=compute)
    def cli(opt):
        click.echo(opt)
    result = runner.invoke(cli, [])
    assert result.exit_code == 0
    assert result.output.strip() == 'value'
    assert call_count['cnt'] == 1


def test_argument_lazy_default_called_once():
    call_count = {'cnt': 0}
    def compute():
        call_count['cnt'] += 1
        return 'argval'
    @click.command()
    @click.argument('arg', default=compute)
    def cli(arg):
        click.echo(arg)
    result = runner.invoke(cli, [])
    assert result.exit_code == 0
    assert result.output.strip() == 'argval'
    assert call_count['cnt'] == 1


def test_lazy_default_none_behaves_as_missing():
    @click.command()
    @click.option('--opt', required=True, default=lambda: None)
    def cli(opt):
        click.echo(opt)
    result = runner.invoke(cli, [])
    assert result.exit_code != 0
    assert 'Missing option' in result.output


def test_lazy_default_exception_propagates_as_clickexception():
    def bad():
        raise ValueError('bad thing')
    @click.command()
    @click.option('--opt', default=bad)
    def cli(opt):
        click.echo(opt)
    result = runner.invoke(cli, [])
    assert result.exit_code != 0
    assert 'bad thing' in result.output


def test_help_shows_evaluated_default():
    def compute():
        return 42
    @click.command()
    @click.option('--opt', default=compute, show_default=True)
    def cli(opt):
        pass
    result = runner.invoke(cli, ['--help'])
    assert result.exit_code == 0
    assert '(default: 42)' in result.output
