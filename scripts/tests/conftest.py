import pytest

# test_vocab_check.py is a script that exits on import; test_vocab_check_script.py runs it.
collect_ignore = ["test_vocab_check.py"]


def part(names: list[str], shard: str) -> set[str]:
    """The i-th of n parts of the tests, for shard "i/n". They are dealt in turn by name, so that
    the slow neighbours of one file land in different parts."""
    i, n = map(int, shard.split("/"))
    if not 1 <= i <= n:
        raise ValueError(f"no part {shard}")
    return set(sorted(names)[i - 1 :: n])


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption("--shard", default="1/1", help="i/n: run only the i-th of n parts (CI)")


def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    mine = part([item.nodeid for item in items], config.getoption("--shard"))
    items[:] = [item for item in items if item.nodeid in mine]
