import json
import math
import os
from pathlib import Path
from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static"),
)


def _load_json(filename: str):
    with open(DATA_DIR / filename, "r", encoding="utf-8") as f:
        return json.load(f)


price_model = _load_json("price_model.json")
analytics_rows = _load_json("analytics.json")
wordcloud_data = _load_json("wordcloud.json")
locations_data = _load_json("locations.json")
recommendations_data = _load_json("recommendations.json")


def _quantile(sorted_vals: list[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    base = int(math.floor(pos))
    rest = pos - base
    if base + 1 < len(sorted_vals):
        return sorted_vals[base] + rest * (sorted_vals[base + 1] - sorted_vals[base])
    return sorted_vals[base]


def _build_sector_stats(rows: list[dict]) -> list[dict]:
    buckets: dict[str, dict] = {}
    for r in rows:
        lat = r.get("latitude")
        lon = r.get("longitude")
        if not (isinstance(lat, (int, float)) and isinstance(lon, (int, float)) and math.isfinite(lat) and math.isfinite(lon)):
            continue
        sec = r["sector"]
        b = buckets.get(sec)
        if b is None:
            buckets[sec] = {
                "price": r["price"],
                "price_per_sqft": r["price_per_sqft"],
                "built_up_area": r["built_up_area"],
                "latitude": lat,
                "longitude": lon,
                "count": 1,
            }
        else:
            b["price"] += r["price"]
            b["price_per_sqft"] += r["price_per_sqft"]
            b["built_up_area"] += r["built_up_area"]
            b["latitude"] += lat
            b["longitude"] += lon
            b["count"] += 1

    result = []
    for sec, b in buckets.items():
        c = b["count"]
        result.append(
            {
                "sector": sec,
                "price": round(b["price"] / c, 2),
                "price_per_sqft": round(b["price_per_sqft"] / c),
                "built_up_area": round(b["built_up_area"] / c),
                "latitude": b["latitude"] / c,
                "longitude": b["longitude"] / c,
                "count": c,
            }
        )
    result.sort(key=lambda x: x["sector"])
    return result


def _build_box_plot_stats(rows: list[dict]) -> list[dict]:
    grouped: dict[int, list[float]] = {}
    for r in rows:
        price = r.get("price")
        if r["bedRoom"] <= 4 and isinstance(price, (int, float)) and math.isfinite(price):
            key = int(round(r["bedRoom"]))
            grouped.setdefault(key, []).append(float(price))

    out = []
    for bed_room in sorted(grouped.keys()):
        vals = sorted(grouped[bed_room])
        q1 = _quantile(vals, 0.25)
        median = _quantile(vals, 0.5)
        q3 = _quantile(vals, 0.75)
        iqr = q3 - q1
        min_w = max(vals[0], q1 - 1.5 * iqr)
        max_w = min(vals[-1], q3 + 1.5 * iqr)
        out.append(
            {
                "bedRoom": f"{bed_room} BHK",
                "bedRoomNum": bed_room,
                "min": round(min_w, 2),
                "q1": round(q1, 2),
                "median": round(median, 2),
                "q3": round(q3, 2),
                "max": round(max_w, 2),
                "rawMin": round(vals[0], 2),
                "rawMax": round(vals[-1], 2),
                "count": len(vals),
            }
        )
    return out


def _build_kde_series(rows: list[dict]) -> list[dict]:
    house_prices = [
        float(r["price"])
        for r in rows
        if r["property_type"] == "house" and isinstance(r.get("price"), (int, float)) and math.isfinite(r["price"])
    ]
    flat_prices = [
        float(r["price"])
        for r in rows
        if r["property_type"] == "flat" and isinstance(r.get("price"), (int, float)) and math.isfinite(r["price"])
    ]

    def kde(data: list[float], x: float, bw: float) -> float:
        if not data:
            return 0.0
        norm = 1.0 / (len(data) * bw * math.sqrt(2.0 * math.pi))
        total = 0.0
        for val in data:
            u = (x - val) / bw
            total += math.exp(-0.5 * u * u)
        return total * norm

    max_x = 20.0
    steps = 80
    out = []
    for i in range(steps + 1):
        x = (i / steps) * max_x
        out.append(
            {
                "price": round(x, 2),
                "house": round(kde(house_prices, x, 0.9), 4),
                "flat": round(kde(flat_prices, x, 0.55), 4),
            }
        )
    return out


sector_stats = _build_sector_stats(analytics_rows)
box_plot_stats = _build_box_plot_stats(analytics_rows)
dist_plot_series = _build_kde_series(analytics_rows)
sector_options = ["overall"] + sorted({r["sector"] for r in analytics_rows})


def predict_price(payload: dict) -> dict:
    property_type = str(payload.get("property_type", ""))
    sector = str(payload.get("sector", ""))
    balcony = str(payload.get("balcony", ""))
    age_possession = str(payload.get("agePossession", ""))
    furnishing_type = str(payload.get("furnishing_type", ""))
    luxury_category = str(payload.get("luxury_category", ""))
    floor_category = str(payload.get("floor_category", ""))

    bed_room = float(payload.get("bedRoom"))
    bathroom = float(payload.get("bathroom"))
    built_up_area = float(payload.get("built_up_area"))
    servant_room = float(payload.get("servant_room"))
    store_room = float(payload.get("store_room"))

    if not all(math.isfinite(v) for v in (bed_room, bathroom, built_up_area, servant_room, store_room)) or built_up_area <= 0:
        raise ValueError("Please provide valid numeric inputs (built-up area must be > 0).")

    num_values = [
        bed_room,
        bathroom,
        built_up_area,
        math.log1p(max(built_up_area, 1.0)),
        servant_room,
        store_room,
    ]

    log_price = float(price_model["intercept"])
    for i, val in enumerate(num_values):
        std = price_model["stds"][i] or 1.0
        z = (val - price_model["means"][i]) / std
        log_price += z * price_model["numWeights"][i]

    cats = {
        "property_type": property_type,
        "sector": sector,
        "balcony": balcony,
        "agePossession": age_possession,
        "furnishing_type": furnishing_type,
        "luxury_category": luxury_category,
        "floor_category": floor_category,
    }
    cat_weights = price_model["catWeights"]
    for col, val in cats.items():
        weight = cat_weights.get(f"{col}={val}")
        if isinstance(weight, (int, float)):
            log_price += weight

    base_price = max(0.1, math.expm1(log_price))
    margin = float(price_model["marginCr"])
    low = max(0.05, round(base_price - margin, 2))
    high = round(base_price + margin, 2)
    return {
        "basePrice": round(base_price, 2),
        "low": low,
        "high": high,
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/health")
def health():
    return jsonify({"ok": True})


@app.route("/api/price/options")
def price_options():
    return jsonify(
        {
            "options": price_model["options"],
            "metrics": price_model["metrics"],
        }
    )


@app.route("/api/price/predict", methods=["POST"])
def price_predict():
    body = request.get_json(silent=True) or {}
    try:
        result = predict_price(body)
        return jsonify(result)
    except (TypeError, ValueError):
        return jsonify({"error": "Please provide valid numeric inputs (built-up area must be > 0)."}), 400


@app.route("/api/analytics")
def analytics():
    return jsonify(
        {
            "sectors": sector_stats,
            "sectorOptions": sector_options,
            "wordcloud": wordcloud_data,
            "boxPlot": box_plot_stats,
            "distPlot": dist_plot_series,
            "properties": analytics_rows,
        }
    )


@app.route("/api/recommend/meta")
def recommend_meta():
    return jsonify(
        {
            "locations": locations_data["locations"],
            "apartments": recommendations_data["apartments"],
        }
    )


@app.route("/api/recommend/nearby")
def recommend_nearby():
    location = request.args.get("location", "")
    radius_raw = request.args.get("radius", "")

    if not location or location not in locations_data["locations"]:
        return jsonify({"error": "Invalid location selected."}), 400
    try:
        radius = float(radius_raw)
        if not math.isfinite(radius) or radius < 0:
            raise ValueError()
    except ValueError:
        return jsonify({"error": "Please provide a valid radius in km."}), 400

    threshold_meters = radius * 1000.0
    entries = locations_data["distances"].get(location, [])
    apartments = locations_data["apartments"]
    sentinel = locations_data["sentinel"]

    results = []
    seen = set()
    for apt_idx, dist_meters in entries:
        if dist_meters < threshold_meters:
            seen.add(apt_idx)
            results.append(
                {
                    "propertyName": apartments[apt_idx],
                    "distanceMeters": dist_meters,
                    "distanceKm": int(round(dist_meters / 1000.0)),
                }
            )

    if sentinel < threshold_meters:
        for i, apt_name in enumerate(apartments):
            if i not in seen:
                results.append(
                    {
                        "propertyName": apt_name,
                        "distanceMeters": sentinel,
                        "distanceKm": int(round(sentinel / 1000.0)),
                    }
                )

    results.sort(key=lambda x: x["distanceMeters"])
    return jsonify({"results": results})


@app.route("/api/recommend/similar")
def recommend_similar():
    apartment = request.args.get("apartment", "")
    try:
        top_n = int(request.args.get("topN", "5"))
    except ValueError:
        top_n = 5
    top_n = min(15, max(1, top_n))

    rec_list = recommendations_data["recommendations"].get(apartment)
    if rec_list is None:
        return jsonify({"error": "Invalid apartment selected."}), 400

    return jsonify({"recommendations": rec_list[:top_n]})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
