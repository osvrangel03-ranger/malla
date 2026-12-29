export type LatLng = [number, number];

export type VerificationStatus = 'unverified' | 'partial' | 'verified' | 'outdated';

export type DataQuality = {
  geometry: string;
  stops: string;
  schedule: string;
  fare: string;
};

/** Cambio de recorrido publicado en prensa. */
export type RouteNotice = { text: string; date: string; url: string };

export type RouteIndexEntry = {
  id: string;
  sourceId: string;
  shortName: string;
  longName: string;
  sourceSlug: string;
  type: string;
  color: string | null;
  file: string;
  pathPoints: number;
  stopCount: number;
  lengthMeters: number;
  verification: VerificationStatus;
  dataQuality: DataQuality;
  featured: boolean;
  notice?: RouteNotice;
  preview?: LatLng[];
};

export type Zone = {
  id: string;
  name: string;
  cities: string[];
  center: LatLng;
};

export type SourceInfo = {
  name: string;
  url: string;
  citySlug?: string;
  retrievedAt: string;
  note?: string;
};

export type RouteIndex = {
  zone: Zone;
  source: SourceInfo;
  updatedAt: string;
  stats: {
    routes: number;
    withStops: number;
    withSchedule: number;
    withFare: number;
    totalPathPoints: number;
  };
  routes: RouteIndexEntry[];
};

export type StopKind = 'corner' | 'landmark' | 'formal' | 'terminal';

export type Stop = {
  name: string;
  kind?: StopKind;
  lat: number;
  lng: number;
};

export type Trip = {
  headsign: string;
  stops: Stop[];
};

export type VerificationInfo = {
  status: VerificationStatus;
  date: string | null;
  by: string | null;
  notes: string | null;
};

export type RouteDetail = Omit<RouteIndexEntry, 'verification'> & {
  path: LatLng[];
  bounds: [number, number, number, number];
  stops: Stop[];
  trips: Trip[];
  boardingNotes: string | null;
  operator: string | null;
  fare: number | null;
  schedule: string | null;
  frequency: string | null;
  zone: string;
  direction: string;
  source: SourceInfo;
  verification: VerificationInfo;
  updatedAt: string;
};
