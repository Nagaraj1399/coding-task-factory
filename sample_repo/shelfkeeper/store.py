import json
from pathlib import Path
from shelfkeeper.models import InventoryItem


class StoreError(Exception):
    pass


class InventoryStore:
    def __init__(self, db_path: str | Path):
        self.db_path = Path(db_path)

    def load(self) -> dict[str, InventoryItem]:
        if not self.db_path.exists():
            return {}
        raw = json.loads(self.db_path.read_text(encoding="utf-8"))
        return {sku: InventoryItem.from_dict(item) for sku, item in raw.items()}

    def save(self, items: dict[str, InventoryItem]) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {sku: item.to_dict() for sku, item in items.items()}
        self.db_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def add_item(self, item: InventoryItem) -> None:
        items = self.load()
        if item.sku in items:
            raise StoreError(f"Duplicate SKU: {item.sku}")
        if item.quantity < 0:
            raise StoreError("Quantity cannot be negative")
        items[item.sku] = item
        self.save(items)

    def adjust_quantity(self, sku: str, delta: int) -> InventoryItem:
        items = self.load()
        if sku not in items:
            raise StoreError(f"Unknown SKU: {sku}")
        new_qty = items[sku].quantity + delta
        if new_qty < 0:
            raise StoreError("Resulting quantity cannot be negative")
        items[sku].quantity = new_qty
        self.save(items)
        return items[sku]

    def get_item(self, sku: str) -> InventoryItem:
        items = self.load()
        if sku not in items:
            raise StoreError(f"Unknown SKU: {sku}")
        return items[sku]

    def list_items(self) -> list[InventoryItem]:
        return sorted(self.load().values(), key=lambda i: i.sku)
