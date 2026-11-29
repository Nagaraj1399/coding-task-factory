from dataclasses import dataclass, asdict


@dataclass
class InventoryItem:
    sku: str
    name: str
    quantity: int
    unit_price: float
    category: str = "general"

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict) -> "InventoryItem":
        return cls(
            sku=str(data["sku"]),
            name=str(data["name"]),
            quantity=int(data["quantity"]),
            unit_price=float(data["unit_price"]),
            category=str(data.get("category", "general")),
        )
