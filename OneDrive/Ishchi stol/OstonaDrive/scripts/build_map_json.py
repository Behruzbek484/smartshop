import json
import math
from pathlib import Path

CENTER_LAT = 41.342524
CENTER_LON = 60.564641
METERS_PER_DEG_LAT = 111132.92
METERS_PER_DEG_LON = 111412.84 * math.cos(math.radians(CENTER_LAT))


def project(lat: float, lon: float):
    x = (lon - CENTER_LON) * METERS_PER_DEG_LON
    z = -(lat - CENTER_LAT) * METERS_PER_DEG_LAT  # North is -Z in Three.js
    return [round(x, 2), round(z, 2)]


def main():
    raw = json.loads(Path("src/data/ostona_osm.json").read_text(encoding="utf-8"))
    elements = raw.get("elements", [])

    roads = []
    waterways = []
    polygons = []
    poi_nodes = []

    road_widths = {
        "secondary": 11.0,
        "tertiary": 8.5,
        "unclassified": 7.0,
        "residential": 5.8,
        "service": 4.8,
        "footway": 2.4,
    }

    for el in elements:
        tags = el.get("tags", {})
        geom = el.get("geometry", [])
        if el["type"] == "way" and geom:
            pts = [project(p["lat"], p["lon"]) for p in geom]
            if "highway" in tags:
                hw = tags["highway"]
                roads.append({
                    "id": el["id"],
                    "type": hw,
                    "name": tags.get("name", ""),
                    "width": road_widths.get(hw, 5.5),
                    "pts": pts,
                })
            elif "waterway" in tags:
                waterways.append({
                    "id": el["id"],
                    "type": tags["waterway"],
                    "name": tags.get("name", "Ostona kanali"),
                    "width": 9.5,
                    "pts": pts,
                })
            elif "historic" in tags or "amenity" in tags or "landuse" in tags or "building" in tags:
                polygons.append({
                    "id": el["id"],
                    "kind": tags.get("historic") or tags.get("amenity") or tags.get("landuse") or "building",
                    "name": tags.get("name", ""),
                    "pts": pts,
                })
        elif el["type"] == "node":
            if "place" in tags or "amenity" in tags or "historic" in tags or "shop" in tags:
                x, z = project(el["lat"], el["lon"])
                poi_nodes.append({
                    "id": el["id"],
                    "kind": tags.get("place") or tags.get("amenity") or tags.get("historic") or tags.get("shop"),
                    "name": tags.get("name", ""),
                    "x": x,
                    "z": z,
                })

    # Compute overall bounds
    all_x, all_z = [], []
    for r in roads:
        for x, z in r["pts"]:
            all_x.append(x)
            all_z.append(z)

    # Pick a clean spawn point on the main secondary/tertiary road near center
    main_roads = [r for r in roads if r["type"] in ("secondary", "tertiary")]
    spawn = [0.0, 0.0]
    spawn_yaw = 0.0
    if main_roads:
        mr = main_roads[0]
        # Find vertex closest to (0,0)
        best_i = min(range(len(mr["pts"])), key=lambda i: mr["pts"][i][0]**2 + mr["pts"][i][1]**2)
        spawn = mr["pts"][best_i]
        nxt = mr["pts"][min(best_i + 1, len(mr["pts"]) - 1)]
        prv = mr["pts"][max(best_i - 1, 0)]
        dx, dz = nxt[0] - prv[0], nxt[1] - prv[1]
        spawn_yaw = math.atan2(dx, dz)

    out = {
        "meta": {
            "name": "Ostona qishlog'i",
            "district": "Yangiariq tumani",
            "region": "Xorazm viloyati",
            "centerLat": CENTER_LAT,
            "centerLon": CENTER_LON,
            "bounds": {
                "minX": round(min(all_x), 1),
                "maxX": round(max(all_x), 1),
                "minZ": round(min(all_z), 1),
                "maxZ": round(max(all_z), 1),
            },
            "spawn": {"x": spawn[0], "z": spawn[1], "yaw": round(spawn_yaw, 4)},
        },
        "roads": roads,
        "waterways": waterways,
        "polygons": polygons,
        "poiNodes": poi_nodes,
    }

    out_path = Path("src/data/ostona_map.json")
    out_path.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(f"Built {out_path}: {len(roads)} roads, {len(waterways)} waterways, {len(polygons)} polygons, {len(poi_nodes)} POIs")
    print("Bounds:", out["meta"]["bounds"])
    print("Spawn:", out["meta"]["spawn"])


if __name__ == "__main__":
    main()
