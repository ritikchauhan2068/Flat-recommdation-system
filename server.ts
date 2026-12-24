import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');

interface PriceModel {
  intercept: number;
  numCols: string[];
  means: number[];
  stds: number[];
  numWeights: number[];
  catWeights: Record<string, number>;
  marginCr: number;
  metrics: {
    maeCr: number;
    r2Log: number;
    r2: number;
    samples: number;
  };
  options: {
    property_type: string[];
    sector: string[];
    bedRoom: number[];
    bathroom: number[];
    balcony: string[];
    agePossession: string[];
    servant_room: number[];
    store_room: number[];
    furnishing_type: string[];
    luxury_category: string[];
    floor_category: string[];
  };
}

interface AnalyticsRow {
  property_type: string;
  society: string;
  sector: string;
  price: number;
  price_per_sqft: number;
  bedRoom: number;
  bathroom: number;
  built_up_area: number;
  luxury_score: number;
  latitude: number;
  longitude: number;
}

interface WordItem {
  text: string;
  value: number;
}

interface LocationsData {
  apartments: string[];
  locations: string[];
  sentinel: number;
  distances: Record<string, Array<[number, number]>>;
}

interface RecommendationsData {
  apartments: string[];
  recommendations: Record<
    string,
    Array<{ propertyName: string; similarityScore: number }>
  >;
}

const priceModel: PriceModel = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'price_model.json'), 'utf-8')
);
const analyticsRows: AnalyticsRow[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'analytics.json'), 'utf-8')
);
const wordcloudData: WordItem[] = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'wordcloud.json'), 'utf-8')
);
const locationsData: LocationsData = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'locations.json'), 'utf-8')
);
const recommendationsData: RecommendationsData = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'recommendations.json'), 'utf-8')
);

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function buildSectorStats(rows: AnalyticsRow[]) {
  const buckets = new Map<
    string,
    {
      price: number;
      price_per_sqft: number;
      built_up_area: number;
      latitude: number;
      longitude: number;
      count: number;
    }
  >();

  for (const r of rows) {
    if (!Number.isFinite(r.latitude) || !Number.isFinite(r.longitude)) continue;
    const prev = buckets.get(r.sector);
    if (!prev) {
      buckets.set(r.sector, {
        price: r.price,
        price_per_sqft: r.price_per_sqft,
        built_up_area: r.built_up_area,
        latitude: r.latitude,
        longitude: r.longitude,
        count: 1,
      });
    } else {
      prev.price += r.price;
      prev.price_per_sqft += r.price_per_sqft;
      prev.built_up_area += r.built_up_area;
      prev.latitude += r.latitude;
      prev.longitude += r.longitude;
      prev.count += 1;
    }
  }

  return Array.from(buckets.entries())
    .map(([sector, b]) => ({
      sector,
      price: Number((b.price / b.count).toFixed(2)),
      price_per_sqft: Number((b.price_per_sqft / b.count).toFixed(0)),
      built_up_area: Number((b.built_up_area / b.count).toFixed(0)),
      latitude: b.latitude / b.count,
      longitude: b.longitude / b.count,
      count: b.count,
    }))
    .sort((a, b) => a.sector.localeCompare(b.sector));
}

function buildBoxPlotStats(rows: AnalyticsRow[]) {
  const grouped = new Map<number, number[]>();
  for (const r of rows) {
    if (r.bedRoom <= 4 && Number.isFinite(r.price)) {
      const key = Math.round(r.bedRoom);
      const list = grouped.get(key) ?? [];
      list.push(r.price);
      grouped.set(key, list);
    }
  }
  return Array.from(grouped.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bedRoom, vals]) => {
      vals.sort((a, b) => a - b);
      const q1 = quantile(vals, 0.25);
      const median = quantile(vals, 0.5);
      const q3 = quantile(vals, 0.75);
      const iqr = q3 - q1;
      const minWhisker = Math.max(vals[0], q1 - 1.5 * iqr);
      const maxWhisker = Math.min(vals[vals.length - 1], q3 + 1.5 * iqr);
      return {
        bedRoom: `${bedRoom} BHK`,
        bedRoomNum: bedRoom,
        min: Number(minWhisker.toFixed(2)),
        q1: Number(q1.toFixed(2)),
        median: Number(median.toFixed(2)),
        q3: Number(q3.toFixed(2)),
        max: Number(maxWhisker.toFixed(2)),
        rawMin: Number(vals[0].toFixed(2)),
        rawMax: Number(vals[vals.length - 1].toFixed(2)),
        count: vals.length,
      };
    });
}

function buildKdeSeries(rows: AnalyticsRow[]) {
  const housePrices = rows
    .filter((r) => r.property_type === 'house' && Number.isFinite(r.price))
    .map((r) => r.price);
  const flatPrices = rows
    .filter((r) => r.property_type === 'flat' && Number.isFinite(r.price))
    .map((r) => r.price);

  const kde = (data: number[], x: number, bw: number) => {
    let sum = 0;
    const norm = 1 / (data.length * bw * Math.sqrt(2 * Math.PI));
    for (let i = 0; i < data.length; i++) {
      const u = (x - data[i]) / bw;
      sum += Math.exp(-0.5 * u * u);
    }
    return sum * norm;
  };

  const maxX = 20;
  const steps = 80;
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * maxX;
    out.push({
      price: Number(x.toFixed(2)),
      house: Number(kde(housePrices, x, 0.9).toFixed(4)),
      flat: Number(kde(flatPrices, x, 0.55).toFixed(4)),
    });
  }
  return out;
}

const sectorStats = buildSectorStats(analyticsRows);
const boxPlotStats = buildBoxPlotStats(analyticsRows);
const distPlotSeries = buildKdeSeries(analyticsRows);
const sectorOptions = ['overall', ...Array.from(new Set(analyticsRows.map((r) => r.sector))).sort()];

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// 1. Price Predictor endpoints
app.get('/api/price/options', (_req, res) => {
  res.json({
    options: priceModel.options,
    metrics: priceModel.metrics,
  });
});

app.post('/api/price/predict', (req, res) => {
  const body = req.body ?? {};
  const propertyType = String(body.property_type ?? '');
  const sector = String(body.sector ?? '');
  const bedRoom = Number(body.bedRoom);
  const bathroom = Number(body.bathroom);
  const balcony = String(body.balcony ?? '');
  const agePossession = String(body.agePossession ?? '');
  const builtUpArea = Number(body.built_up_area);
  const servantRoom = Number(body.servant_room);
  const storeRoom = Number(body.store_room);
  const furnishingType = String(body.furnishing_type ?? '');
  const luxuryCategory = String(body.luxury_category ?? '');
  const floorCategory = String(body.floor_category ?? '');

  if (
    !Number.isFinite(builtUpArea) ||
    builtUpArea <= 0 ||
    !Number.isFinite(bedRoom) ||
    !Number.isFinite(bathroom) ||
    !Number.isFinite(servantRoom) ||
    !Number.isFinite(storeRoom)
  ) {
    res.status(400).json({ error: 'Please provide valid numeric inputs (built-up area must be > 0).' });
    return;
  }

  const numValues = [
    bedRoom,
    bathroom,
    builtUpArea,
    Math.log1p(Math.max(builtUpArea, 1)),
    servantRoom,
    storeRoom,
  ];

  let logPrice = priceModel.intercept;
  for (let i = 0; i < numValues.length; i++) {
    const std = priceModel.stds[i] || 1;
    const z = (numValues[i] - priceModel.means[i]) / std;
    logPrice += z * priceModel.numWeights[i];
  }

  const cats: Record<string, string> = {
    property_type: propertyType,
    sector,
    balcony,
    agePossession,
    furnishing_type: furnishingType,
    luxury_category: luxuryCategory,
    floor_category: floorCategory,
  };

  for (const [col, val] of Object.entries(cats)) {
    const weight = priceModel.catWeights[`${col}=${val}`];
    if (typeof weight === 'number') {
      logPrice += weight;
    }
  }

  const basePrice = Math.max(0.1, Math.expm1(logPrice));
  const low = Math.max(0.05, Number((basePrice - priceModel.marginCr).toFixed(2)));
  const high = Number((basePrice + priceModel.marginCr).toFixed(2));

  res.json({
    basePrice: Number(basePrice.toFixed(2)),
    low,
    high,
  });
});

// 2. Analysis App endpoint
app.get('/api/analytics', (_req, res) => {
  res.json({
    sectors: sectorStats,
    sectorOptions,
    wordcloud: wordcloudData,
    boxPlot: boxPlotStats,
    distPlot: distPlotSeries,
    properties: analyticsRows,
  });
});

// 3. Recommend Apartments endpoints
app.get('/api/recommend/meta', (_req, res) => {
  res.json({
    locations: locationsData.locations,
    apartments: recommendationsData.apartments,
  });
});

app.get('/api/recommend/nearby', (req, res) => {
  const location = String(req.query.location ?? '');
  const radius = Number(req.query.radius);

  if (!location || !locationsData.locations.includes(location)) {
    res.status(400).json({ error: 'Invalid location selected.' });
    return;
  }
  if (!Number.isFinite(radius) || radius < 0) {
    res.status(400).json({ error: 'Please provide a valid radius in km.' });
    return;
  }

  const thresholdMeters = radius * 1000;
  const entries = locationsData.distances[location] ?? [];
  const results: Array<{
    propertyName: string;
    distanceMeters: number;
    distanceKm: number;
  }> = [];
  const seen = new Set<number>();

  for (const [aptIdx, distMeters] of entries) {
    if (distMeters < thresholdMeters) {
      seen.add(aptIdx);
      results.push({
        propertyName: locationsData.apartments[aptIdx],
        distanceMeters: distMeters,
        distanceKm: Math.round(distMeters / 1000),
      });
    }
  }

  if (locationsData.sentinel < thresholdMeters) {
    for (let i = 0; i < locationsData.apartments.length; i++) {
      if (!seen.has(i)) {
        results.push({
          propertyName: locationsData.apartments[i],
          distanceMeters: locationsData.sentinel,
          distanceKm: Math.round(locationsData.sentinel / 1000),
        });
      }
    }
  }

  results.sort((a, b) => a.distanceMeters - b.distanceMeters);
  res.json({ results });
});

app.get('/api/recommend/similar', (req, res) => {
  const apartment = String(req.query.apartment ?? '');
  const topN = Math.min(15, Math.max(1, Number(req.query.topN ?? 5) || 5));

  const list = recommendationsData.recommendations[apartment];
  if (!list) {
    res.status(400).json({ error: 'Invalid apartment selected.' });
    return;
  }

  res.json({ recommendations: list.slice(0, topN) });
});

// Serve Vite in dev or built static bundle in production
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gurgaon Real Estate Analytics App listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
