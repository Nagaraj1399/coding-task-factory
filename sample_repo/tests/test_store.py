from pathlib import Path
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def test_add_and_get_item(tmp_path: Path):
    store = InventoryStore(tmp_path / "inv.json")
    store.add_item(InventoryItem("SKU-1", "Tape", 4, 3.25))
    assert store.get_item("SKU-1").name == "Tape"


def test_adjust_quantity_rejects_negative_stock(tmp_path: Path):
    store = InventoryStore(tmp_path / "inv.json")
    store.add_item(InventoryItem("SKU-1", "Tape", 2, 3.25))
    try:
        store.adjust_quantity("SKU-1", -5)
        assert False, "Expected StoreError"
    except StoreError:
        pass


def test_store_persists_across_reloads(tmp_path: Path):
    db = tmp_path / "inv.json"
    InventoryStore(db).add_item(InventoryItem("SKU-1", "Tape", 2, 3.25))
    assert InventoryStore(db).get_item("SKU-1").quantity == 2


def test_cli_list_sorts_by_sku(tmp_path: Path):
    db = tmp_path / "inv.json"
    store = InventoryStore(db)
    store.add_item(InventoryItem("SKU-B", "Bolt", 5, 1.0))
    store.add_item(InventoryItem("SKU-A", "Nut", 5, 0.5))
    assert [i.sku for i in store.list_items()] == ["SKU-A", "SKU-B"]
