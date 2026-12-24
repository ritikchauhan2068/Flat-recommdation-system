export interface PriceOptions {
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
}

export interface PricePrediction {
  basePrice: number;
  low: number;
  high: number;
}

export interface SectorStat {
  sector: string;
  price: number;
  price_per_sqft: number;
  built_up_area: number;
  latitude: number;
  longitude: number;
  count: number;
}

export interface WordItem {
  text: string;
  value: number;
}

export interface BoxPlotItem {
  bedRoom: string;
  bedRoomNum: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  rawMin: number;
  rawMax: number;
  count: number;
}

export interface DistPlotItem {
  price: number;
  house: number;
  flat: number;
}

export interface AnalyticsProperty {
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

export interface AnalyticsPayload {
  sectors: SectorStat[];
  sectorOptions: string[];
  wordcloud: WordItem[];
  boxPlot: BoxPlotItem[];
  distPlot: DistPlotItem[];
  properties: AnalyticsProperty[];
}

export interface NearbyResult {
  propertyName: string;
  distanceMeters: number;
  distanceKm: number;
}

export interface SimilarApartment {
  propertyName: string;
  similarityScore: number;
}
