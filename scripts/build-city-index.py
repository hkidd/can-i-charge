"""Build the city/ZIP index from the Census 2020 national ZCTA-to-place file."""
import csv
import io
import json
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import urlencode

source = "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_place20_natl.txt"
places = {}
with urlopen(source, timeout=60) as response:
    for row in csv.DictReader(io.TextIOWrapper(response, encoding="utf-8-sig"), delimiter="|"):
        place_id = row["GEOID_PLACE_20"]
        if not place_id:
            continue
        place = places.setdefault(place_id, {
            "name": row["NAMELSAD_PLACE_20"],
            "layer": 5 if row["CLASSFP_PLACE_20"].startswith("U") else 4,
            "zips": [],
        })
        if row["GEOID_ZCTA5_20"] and int(row["AREALAND_PART"]) > 0:
            place["zips"].append(row["GEOID_ZCTA5_20"])
# Use official base names so places with unusual legal suffixes are searchable.
service = "https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer"
official = {}
for layer in [4, 5]:
    offset = 0
    while True:
        query = urlencode(dict(where="1=1", outFields="GEOID,BASENAME,NAME",
                               returnGeometry="false", orderByFields="OBJECTID", f="json",
                               resultOffset=offset, resultRecordCount=1000))
        with urlopen(f"{service}/{layer}/query?{query}", timeout=60) as response:
            page = json.load(response)
        features = page["features"]
        if not features:
            break
        for feature in features:
            row = feature["attributes"]
            place_id = row["GEOID"]
            official[place_id] = dict(name=row["NAME"], base=row["BASENAME"], layer=layer,
                                      zips=sorted(places.get(place_id, {}).get("zips", [])))
        offset += len(features)
places = official
target = Path(__file__).resolve().parents[1] / "data/census-places-2020.json"
target.write_text(json.dumps(places, sort_keys=True, separators=(",", ":")) + "\n")
