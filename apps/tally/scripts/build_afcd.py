#!/usr/bin/env python3
"""Build Tally's generic food list from the Australian Food Composition Database.

Source: AFCD Release 3, Food Standards Australia New Zealand (FSANZ).
Licence: CC BY 4.0. Attribution: (c) Food Standards Australia New Zealand.
https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files

Usage:
    python3 scripts/build_afcd.py [download_dir]

Downloads the Nutrient profiles workbook into download_dir (default: a temp
folder) if it is not already there, then writes src/data/afcd-foods.json.
Requires openpyxl (pip install openpyxl).
"""
import json
import sys
import tempfile
import urllib.request
from pathlib import Path

import openpyxl

URL = (
    "https://www.foodstandards.gov.au/sites/default/files/2025-12/"
    "AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx"
)
SHEET = "All solids & liquids per 100 g"
HEADER_ROW = 3
OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "afcd-foods.json"

# Column header prefix -> output field. Matched on the text before the unit.
COLUMNS = {
    "Public Food Key": "id",
    "Food Name": "name",
    "Energy with dietary fibre, equated": "kj",
    "Protein": "protein",
    "Fat, total": "fat",
    "Total saturated fatty acids, equated \n(g)": "satFat",
    "Available carbohydrate, without sugar alcohols": "carbs",
    "Total sugars": "sugars",
    "Total dietary fibre": "fibre",
    "Sodium (Na)": "sodium",
}
# Order of values in each output row (keeps the file small).
FIELDS = ["id", "name", "kj", "protein", "fat", "satFat", "carbs", "sugars", "fibre", "sodium"]


def locate_columns(header):
    found = {}
    for idx, cell in enumerate(header):
        if cell is None:
            continue
        text = str(cell)
        for prefix, field in COLUMNS.items():
            if field in found:
                continue
            if "\n" in prefix:
                if text.strip() == prefix.strip():
                    found[field] = idx
            elif text.split("\n")[0].strip().startswith(prefix) and "%T" not in text:
                found[field] = idx
    missing = [f for f in FIELDS if f not in found]
    if missing:
        raise SystemExit(f"Could not find columns: {missing}")
    return found


def number(value, digits):
    if value is None or value == "":
        return None
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return int(round(n)) if digits == 0 else round(n, digits)


def main():
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp())
    folder.mkdir(parents=True, exist_ok=True)
    xlsx = folder / "Nutrient_profiles.xlsx"
    if not xlsx.exists():
        print(f"Downloading {URL}")
        urllib.request.urlretrieve(URL, xlsx)

    wb = openpyxl.load_workbook(xlsx, read_only=True)
    rows = wb[SHEET].iter_rows(min_row=HEADER_ROW, values_only=True)
    cols = locate_columns(next(rows))

    foods = []
    for row in rows:
        food_id = row[cols["id"]]
        name = row[cols["name"]]
        if not food_id or not name:
            continue
        kj = number(row[cols["kj"]], 0)
        if kj is None:
            continue
        foods.append([
            str(food_id).strip(),
            " ".join(str(name).split()),
            kj,
            number(row[cols["protein"]], 1) or 0,
            number(row[cols["fat"]], 1) or 0,
            number(row[cols["satFat"]], 1),
            number(row[cols["carbs"]], 1) or 0,
            number(row[cols["sugars"]], 1),
            number(row[cols["fibre"]], 1),
            number(row[cols["sodium"]], 0),
        ])

    foods.sort(key=lambda f: f[1].lower())
    payload = {
        "source": "Australian Food Composition Database Release 3",
        "attribution": "© Food Standards Australia New Zealand. CC BY 4.0.",
        "per": "100 g",
        "fields": FIELDS,
        "foods": foods,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    print(f"Wrote {len(foods)} foods to {OUT}")


if __name__ == "__main__":
    main()
