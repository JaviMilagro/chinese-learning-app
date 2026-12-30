import pytest
from conftest import part


def test_the_parts_of_ci_hold_every_test_once() -> None:
    names = [f"test_{i}" for i in range(11)]
    parts = [part(names, f"{i}/3") for i in (1, 2, 3)]
    assert sorted(name for one in parts for name in one) == sorted(names)
    assert max(map(len, parts)) - min(map(len, parts)) <= 1
    assert part(names, "1/1") == set(names)


@pytest.mark.parametrize("shard", ["0/3", "4/3", "3"])
def test_a_part_that_is_not_there_is_refused(shard: str) -> None:
    with pytest.raises(ValueError):
        part(["test_a"], shard)
