import { RepoSummary, TaskSpec } from '../types/factory';

export const SAMPLE_REPO_SUMMARY: RepoSummary = {
  repo_root: 'sample_repo',
  package_dir: 'shelfkeeper',
  test_dir: 'tests',
  commit_sha: '9f4a21c8b7e301d52a4c',
  used_axes: [
    'basic-crud-add-item',
    'quantity-adjustment-bounds',
    'json-store-persistence',
    'cli-list-sorting',
  ],
  existing_tests: [
    'test_add_and_get_item',
    'test_adjust_quantity_rejects_negative_stock',
    'test_store_persists_across_reloads',
    'test_cli_list_sorts_by_sku',
  ],
  modules: [
    {
      path: 'shelfkeeper/__init__.py',
      classes: [],
      functions: [],
      lines: 3,
      content: `"""ShelfKeeper inventory CLI package."""\n\n__version__ = "0.1.0"\n`,
    },
    {
      path: 'shelfkeeper/models.py',
      classes: ['InventoryItem'],
      functions: ['to_dict', 'from_dict'],
      lines: 28,
      content: `from dataclasses import dataclass, asdict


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
`,
    },
    {
      path: 'shelfkeeper/store.py',
      classes: ['InventoryStore', 'StoreError'],
      functions: ['load', 'save', 'add_item', 'adjust_quantity', 'get_item', 'list_items'],
      lines: 56,
      content: `import json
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
`,
    },
    {
      path: 'shelfkeeper/cli.py',
      classes: [],
      functions: ['build_parser', 'main'],
      lines: 42,
      content: `import argparse
import sys
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="shelfkeeper")
    parser.add_argument("--db", default="inventory.json", help="Path to inventory JSON file")
    sub = parser.add_subparsers(dest="cmd", required=True)

    add_p = sub.add_parser("add")
    add_p.add_argument("--sku", required=True)
    add_p.add_argument("--name", required=True)
    add_p.add_argument("--qty", type=int, required=True)
    add_p.add_argument("--price", type=float, required=True)
    add_p.add_argument("--category", default="general")

    adj_p = sub.add_parser("adjust")
    adj_p.add_argument("--sku", required=True)
    adj_p.add_argument("--delta", type=int, required=True)

    sub.add_parser("list")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    store = InventoryStore(args.db)
    try:
        if args.cmd == "add":
            store.add_item(InventoryItem(args.sku, args.name, args.qty, args.price, args.category))
        elif args.cmd == "adjust":
            item = store.adjust_quantity(args.sku, args.delta)
            print(f"{item.sku}: {item.quantity}")
        elif args.cmd == "list":
            for item in store.list_items():
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}\\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
`,
    },
  ],
};

export interface BlueprintCandidate {
  spec: TaskSpec;
  selfHealOnFirstFail: boolean;
  oracleFailReason?: string;
  referenceFiles: Record<string, string>;
  featureTestCode: string;
}

export const TASK_BLUEPRINTS: BlueprintCandidate[] = [
  {
    spec: {
      feature_id: 'feat_csv_valuation_export',
      title: 'CSV Export with Inventory Valuation Totals',
      varies_axis: 'export-formats-csv',
      requirements: [
        'Add InventoryStore.export_csv(output_path, category=None) writing RFC-4180 CSV with header sku,name,category,quantity,unit_price,line_value.',
        'Compute line_value as quantity * unit_price formatted to 2 decimal places.',
        'Add CLI subcommand `export-csv --out PATH [--category CAT]` returning exit code 0.',
      ],
      acceptance_criteria: [
        'Exports deterministic SKU-sorted rows with accurate 2-decimal line_value totals.',
        'Optional category filter includes only matching items while preserving header.',
        'Existing add/adjust/list behavior remains unchanged.',
      ],
      feature_test_ideas: [
        'Verify header columns and line_value math across multiple items.',
        'Verify category filtering excludes non-matching categories.',
      ],
      regression_risk_notes: 'Do not mutate InventoryStore.load() ordering or CLI subparser defaults.',
    },
    selfHealOnFirstFail: false,
    referenceFiles: {
      'shelfkeeper/store.py': `import csv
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

    def export_csv(self, output_path: str | Path, category: str | None = None) -> int:
        items = self.list_items()
        if category is not None:
            items = [i for i in items if i.category == category]
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh)
            writer.writerow(["sku", "name", "category", "quantity", "unit_price", "line_value"])
            for item in items:
                line_value = item.quantity * item.unit_price
                writer.writerow([
                    item.sku,
                    item.name,
                    item.category,
                    item.quantity,
                    f"{item.unit_price:.2f}",
                    f"{line_value:.2f}",
                ])
        return len(items)
`,
      'shelfkeeper/cli.py': `import argparse
import sys
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="shelfkeeper")
    parser.add_argument("--db", default="inventory.json", help="Path to inventory JSON file")
    sub = parser.add_subparsers(dest="cmd", required=True)

    add_p = sub.add_parser("add")
    add_p.add_argument("--sku", required=True)
    add_p.add_argument("--name", required=True)
    add_p.add_argument("--qty", type=int, required=True)
    add_p.add_argument("--price", type=float, required=True)
    add_p.add_argument("--category", default="general")

    adj_p = sub.add_parser("adjust")
    adj_p.add_argument("--sku", required=True)
    adj_p.add_argument("--delta", type=int, required=True)

    exp_p = sub.add_parser("export-csv")
    exp_p.add_argument("--out", required=True)
    exp_p.add_argument("--category", default=None)

    sub.add_parser("list")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    store = InventoryStore(args.db)
    try:
        if args.cmd == "add":
            store.add_item(InventoryItem(args.sku, args.name, args.qty, args.price, args.category))
        elif args.cmd == "adjust":
            item = store.adjust_quantity(args.sku, args.delta)
            print(f"{item.sku}: {item.quantity}")
        elif args.cmd == "export-csv":
            count = store.export_csv(args.out, category=args.category)
            print(f"Exported {count} rows to {args.out}")
        elif args.cmd == "list":
            for item in store.list_items():
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}\\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
`,
    },
    featureTestCode: `import csv
from pathlib import Path
from shelfkeeper.cli import main
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore


def test_export_csv_writes_valuation_and_filters_category(tmp_path: Path):
    db = tmp_path / "inv.json"
    store = InventoryStore(db)
    store.add_item(InventoryItem("SKU-2", "Bolt", 10, 1.5, "hardware"))
    store.add_item(InventoryItem("SKU-1", "Tape", 4, 3.25, "office"))

    out_all = tmp_path / "all.csv"
    assert main(["--db", str(db), "export-csv", "--out", str(out_all)]) == 0
    rows = list(csv.DictReader(out_all.open(encoding="utf-8")))
    assert [r["sku"] for r in rows] == ["SKU-1", "SKU-2"]
    assert rows[0]["line_value"] == "13.00"
    assert rows[1]["line_value"] == "15.00"

    out_hw = tmp_path / "hw.csv"
    assert main(["--db", str(db), "export-csv", "--out", str(out_hw), "--category", "hardware"]) == 0
    hw_rows = list(csv.DictReader(out_hw.open(encoding="utf-8")))
    assert len(hw_rows) == 1
    assert hw_rows[0]["sku"] == "SKU-2"
`,
  },
  {
    spec: {
      feature_id: 'feat_low_stock_threshold_alerts',
      title: 'Low-Stock Threshold Alerts & Restock Report',
      varies_axis: 'threshold-alerting',
      requirements: [
        'Add InventoryStore.low_stock_items(threshold: int) returning items with quantity <= threshold sorted by quantity ascending, then SKU.',
        'Reject negative threshold values with StoreError("Threshold cannot be negative").',
        'Add CLI subcommand `alerts --threshold N` printing matching items or exit code 0 with empty stdout when none qualify.',
      ],
      acceptance_criteria: [
        'Includes boundary items where quantity == threshold.',
        'Negative threshold raises StoreError in store and returns exit code 1 in CLI.',
      ],
      feature_test_ideas: [
        'Boundary equality test quantity == threshold.',
        'Sorting tie-breaker by SKU when quantities match.',
      ],
      regression_risk_notes: 'Must not alter adjust_quantity negative-stock error messages.',
    },
    selfHealOnFirstFail: true,
    oracleFailReason: "AssertionError: assert ['SKU-B', 'SKU-A'] == ['SKU-A', 'SKU-B'] (Attempt 1 sorted by sku only, forgot (item.quantity, item.sku) tie-breaker)",
    referenceFiles: {
      'shelfkeeper/store.py': `import json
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

    def low_stock_items(self, threshold: int) -> list[InventoryItem]:
        if threshold < 0:
            raise StoreError("Threshold cannot be negative")
        matches = [item for item in self.load().values() if item.quantity <= threshold]
        return sorted(matches, key=lambda i: (i.quantity, i.sku))
`,
      'shelfkeeper/cli.py': `import argparse
import sys
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="shelfkeeper")
    parser.add_argument("--db", default="inventory.json", help="Path to inventory JSON file")
    sub = parser.add_subparsers(dest="cmd", required=True)

    add_p = sub.add_parser("add")
    add_p.add_argument("--sku", required=True)
    add_p.add_argument("--name", required=True)
    add_p.add_argument("--qty", type=int, required=True)
    add_p.add_argument("--price", type=float, required=True)
    add_p.add_argument("--category", default="general")

    adj_p = sub.add_parser("adjust")
    adj_p.add_argument("--sku", required=True)
    adj_p.add_argument("--delta", type=int, required=True)

    alerts_p = sub.add_parser("alerts")
    alerts_p.add_argument("--threshold", type=int, required=True)

    sub.add_parser("list")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    store = InventoryStore(args.db)
    try:
        if args.cmd == "add":
            store.add_item(InventoryItem(args.sku, args.name, args.qty, args.price, args.category))
        elif args.cmd == "adjust":
            item = store.adjust_quantity(args.sku, args.delta)
            print(f"{item.sku}: {item.quantity}")
        elif args.cmd == "alerts":
            for item in store.low_stock_items(args.threshold):
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}")
        elif args.cmd == "list":
            for item in store.list_items():
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}\\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
`,
    },
    featureTestCode: `from pathlib import Path
import pytest
from shelfkeeper.cli import main
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def test_low_stock_items_boundary_and_sort_order(tmp_path: Path, capsys):
    db = tmp_path / "inv.json"
    store = InventoryStore(db)
    store.add_item(InventoryItem("SKU-B", "Nut", 5, 0.5))
    store.add_item(InventoryItem("SKU-A", "Washer", 5, 0.2))
    store.add_item(InventoryItem("SKU-C", "Bolt", 2, 1.0))
    store.add_item(InventoryItem("SKU-D", "Cable", 12, 4.0))

    low = store.low_stock_items(5)
    assert [i.sku for i in low] == ["SKU-C", "SKU-A", "SKU-B"]

    with pytest.raises(StoreError, match="Threshold cannot be negative"):
        store.low_stock_items(-1)

    assert main(["--db", str(db), "alerts", "--threshold", "5"]) == 0
    lines = capsys.readouterr().out.strip().splitlines()
    assert len(lines) == 3
`,
  },
  {
    spec: {
      feature_id: 'feat_batch_json_import',
      title: 'Atomic Batch JSON Import with Rollback',
      varies_axis: 'bulk-ingestion-atomicity',
      requirements: [
        'Add InventoryStore.import_json(source_path, skip_existing=False) loading a JSON array of items.',
        'If any entry is invalid or duplicates an existing SKU (when skip_existing=False), abort without writing partial changes.',
        'Add CLI subcommand `import-json --in PATH [--skip-existing]`.',
      ],
      acceptance_criteria: [
        'Transactional rollback preserves prior inventory on invalid payload.',
        'skip_existing=True imports only new SKUs and reports imported count.',
      ],
      feature_test_ideas: [
        'Mid-batch failure leaves store identical to pre-import state.',
        'skip_existing flag imports non-conflicting SKUs.',
      ],
      regression_risk_notes: 'Ensure JSON file encoding stays UTF-8 and existing load() behavior is preserved.',
    },
    selfHealOnFirstFail: false,
    referenceFiles: {
      'shelfkeeper/store.py': `import json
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

    def import_json(self, source_path: str | Path, skip_existing: bool = False) -> int:
        payload = json.loads(Path(source_path).read_text(encoding="utf-8"))
        if not isinstance(payload, list):
            raise StoreError("Import payload must be a JSON array")
        items = self.load()
        imported = 0
        staged = dict(items)
        for raw_entry in payload:
            item = InventoryItem.from_dict(raw_entry)
            if item.quantity < 0:
                raise StoreError(f"Negative quantity for SKU {item.sku}")
            if item.sku in staged:
                if skip_existing:
                    continue
                raise StoreError(f"Duplicate SKU in import: {item.sku}")
            staged[item.sku] = item
            imported += 1
        self.save(staged)
        return imported
`,
      'shelfkeeper/cli.py': `import argparse
import sys
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="shelfkeeper")
    parser.add_argument("--db", default="inventory.json", help="Path to inventory JSON file")
    sub = parser.add_subparsers(dest="cmd", required=True)

    add_p = sub.add_parser("add")
    add_p.add_argument("--sku", required=True)
    add_p.add_argument("--name", required=True)
    add_p.add_argument("--qty", type=int, required=True)
    add_p.add_argument("--price", type=float, required=True)
    add_p.add_argument("--category", default="general")

    adj_p = sub.add_parser("adjust")
    adj_p.add_argument("--sku", required=True)
    adj_p.add_argument("--delta", type=int, required=True)

    imp_p = sub.add_parser("import-json")
    imp_p.add_argument("--in", dest="in_path", required=True)
    imp_p.add_argument("--skip-existing", action="store_true")

    sub.add_parser("list")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    store = InventoryStore(args.db)
    try:
        if args.cmd == "add":
            store.add_item(InventoryItem(args.sku, args.name, args.qty, args.price, args.category))
        elif args.cmd == "adjust":
            item = store.adjust_quantity(args.sku, args.delta)
            print(f"{item.sku}: {item.quantity}")
        elif args.cmd == "import-json":
            count = store.import_json(args.in_path, skip_existing=args.skip_existing)
            print(f"Imported {count} items")
        elif args.cmd == "list":
            for item in store.list_items():
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}\\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
`,
    },
    featureTestCode: `import json
from pathlib import Path
import pytest
from shelfkeeper.cli import main
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def test_import_json_atomic_rollback_and_skip_existing(tmp_path: Path):
    db = tmp_path / "inv.json"
    store = InventoryStore(db)
    store.add_item(InventoryItem("SKU-1", "Tape", 4, 3.0))

    bad_batch = tmp_path / "bad.json"
    bad_batch.write_text(json.dumps([
        {"sku": "SKU-2", "name": "Bolt", "quantity": 10, "unit_price": 1.0},
        {"sku": "SKU-3", "name": "Invalid", "quantity": -2, "unit_price": 1.0},
    ]))
    with pytest.raises(StoreError):
        store.import_json(bad_batch)
    assert [i.sku for i in store.list_items()] == ["SKU-1"]

    ok_batch = tmp_path / "ok.json"
    ok_batch.write_text(json.dumps([
        {"sku": "SKU-1", "name": "Tape", "quantity": 99, "unit_price": 3.0},
        {"sku": "SKU-2", "name": "Bolt", "quantity": 10, "unit_price": 1.0},
    ]))
    assert main(["--db", str(db), "import-json", "--in", str(ok_batch), "--skip-existing"]) == 0
    assert store.get_item("SKU-1").quantity == 4
    assert store.get_item("SKU-2").quantity == 10
`,
  },
  {
    spec: {
      feature_id: 'feat_sku_rename_migration',
      title: 'SKU Rename with Reference Integrity',
      varies_axis: 'identifier-migration',
      requirements: [
        'Add InventoryStore.rename_sku(old_sku, new_sku) validating old exists and new does not collide.',
        'Reject empty or whitespace-only new_sku with StoreError.',
        'Add CLI subcommand `rename --old OLD --new NEW`.',
      ],
      acceptance_criteria: [
        'Preserves quantity, price, name, and category under the new SKU.',
        'Deletes old SKU key atomically in the JSON store.',
      ],
      feature_test_ideas: [
        'Rename valid SKU and verify old SKU raises StoreError.',
        'Collision with existing SKU raises StoreError.',
      ],
      regression_risk_notes: 'Keep StoreError contract consistent with get_item.',
    },
    selfHealOnFirstFail: true,
    oracleFailReason: "StoreError: Resulting SKU mismatch — Attempt 1 forgot to pop old_sku from dictionary before save()",
    referenceFiles: {
      'shelfkeeper/store.py': `import json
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

    def rename_sku(self, old_sku: str, new_sku: str) -> InventoryItem:
        cleaned = new_sku.strip()
        if not cleaned:
            raise StoreError("New SKU cannot be empty")
        items = self.load()
        if old_sku not in items:
            raise StoreError(f"Unknown SKU: {old_sku}")
        if cleaned in items:
            raise StoreError(f"Duplicate SKU: {cleaned}")
        item = items.pop(old_sku)
        item.sku = cleaned
        items[cleaned] = item
        self.save(items)
        return item
`,
      'shelfkeeper/cli.py': `import argparse
import sys
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="shelfkeeper")
    parser.add_argument("--db", default="inventory.json", help="Path to inventory JSON file")
    sub = parser.add_subparsers(dest="cmd", required=True)

    add_p = sub.add_parser("add")
    add_p.add_argument("--sku", required=True)
    add_p.add_argument("--name", required=True)
    add_p.add_argument("--qty", type=int, required=True)
    add_p.add_argument("--price", type=float, required=True)
    add_p.add_argument("--category", default="general")

    adj_p = sub.add_parser("adjust")
    adj_p.add_argument("--sku", required=True)
    adj_p.add_argument("--delta", type=int, required=True)

    ren_p = sub.add_parser("rename")
    ren_p.add_argument("--old", required=True)
    ren_p.add_argument("--new", required=True)

    sub.add_parser("list")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    store = InventoryStore(args.db)
    try:
        if args.cmd == "add":
            store.add_item(InventoryItem(args.sku, args.name, args.qty, args.price, args.category))
        elif args.cmd == "adjust":
            item = store.adjust_quantity(args.sku, args.delta)
            print(f"{item.sku}: {item.quantity}")
        elif args.cmd == "rename":
            item = store.rename_sku(args.old, args.new)
            print(f"Renamed to {item.sku}")
        elif args.cmd == "list":
            for item in store.list_items():
                print(f"{item.sku}\\t{item.name}\\t{item.quantity}\\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
`,
    },
    featureTestCode: `from pathlib import Path
import pytest
from shelfkeeper.cli import main
from shelfkeeper.models import InventoryItem
from shelfkeeper.store import InventoryStore, StoreError


def test_rename_sku_preserves_fields_and_blocks_collisions(tmp_path: Path):
    db = tmp_path / "inv.json"
    store = InventoryStore(db)
    store.add_item(InventoryItem("OLD-1", "Tape", 4, 3.0, "office"))
    store.add_item(InventoryItem("TAKEN", "Pin", 2, 1.0, "office"))

    with pytest.raises(StoreError, match="Duplicate SKU"):
        store.rename_sku("OLD-1", "TAKEN")

    assert main(["--db", str(db), "rename", "--old", "OLD-1", "--new", "NEW-1"]) == 0
    assert store.get_item("NEW-1").name == "Tape"
    with pytest.raises(StoreError):
        store.get_item("OLD-1")
`,
  },
];
