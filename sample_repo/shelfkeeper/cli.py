import argparse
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
                print(f"{item.sku}\t{item.name}\t{item.quantity}\t{item.unit_price:.2f}")
        return 0
    except StoreError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
