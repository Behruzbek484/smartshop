import json
import urllib.parse
import urllib.request
from pathlib import Path

# Bounding box centered around EXACT Ostona village coordinates
# Center: 41.342524 N, 60.564641 E (~2.2 km x 2.2 km)
SOUTH, WEST, NORTH, EAST = 41.332, 60.550, 41.354, 60.579

OVERPASS_QUERY = f"""
[out:json][timeout:30];
(
  way({SOUTH},{WEST},{NORTH},{EAST})["highway"];
  way({SOUTH},{WEST},{NORTH},{EAST})["waterway"];
  way({SOUTH},{WEST},{NORTH},{EAST})["building"];
  way({SOUTH},{WEST},{NORTH},{EAST})["natural"="water"];
  way({SOUTH},{WEST},{NORTH},{EAST})["landuse"];
  node({SOUTH},{WEST},{NORTH},{EAST})["amenity"];
  node({SOUTH},{WEST},{NORTH},{EAST})["historic"];
  node({SOUTH},{WEST},{NORTH},{EAST})["place"];
  node({SOUTH},{WEST},{NORTH},{EAST})["shop"];
  way({SOUTH},{WEST},{NORTH},{EAST})["amenity"];
  way({SOUTH},{WEST},{NORTH},{EAST})["historic"];
);
out geom;
""".strip()


def main():
    url = "https://overpass-api.de/api/interpreter?data=" + urllib.parse.quote(OVERPASS_QUERY)
    req = urllib.request.Request(url, headers={"User-Agent": "OstonaDrive/1.0"})
    print("Fetching Overpass data for Ostona, Yangiariq, Xorazm...")
    with urllib.request.urlopen(req, timeout=35) as resp:
        raw = resp.read()
    data = json.loads(raw.decode("utf-8"))
    out_path = Path("src/data/ostona_osm.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(raw)
    elems = data.get("elements", [])
    counts = {}
    for el in elems:
        tags = el.get("tags", {})
        for k in ("highway", "waterway", "building", "amenity", "historic", "natural", "landuse", "place", "shop"):
            if k in tags:
                counts[k] = counts.get(k, 0) + 1
    print(f"Saved {len(elems)} elements to {out_path}")
    print("Summary:", json.dumps(counts, indent=2))


if __name__ == "__main__":
    main()
