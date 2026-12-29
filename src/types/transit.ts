export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SavedHomeLocation {
  placeId: string;
  label: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  savedAt: string;
}

export type TransitRoutePreferenceKey =
  | 'BEST'
  | 'FEWER_TRANSFERS'
  | 'LESS_WALKING';

export type TransitModeFilterKey = 'ALL' | 'SUBWAY' | 'BUS' | 'TRAIN';

export type DepartureTimeMode = 'NOW' | 'DEPART_AT' | 'ARRIVE_BY';

export interface ParsedTransitDetails {
  departureStopName: string;
  departureLocation: LatLngPoint | null;
  arrivalStopName: string;
  arrivalLocation: LatLngPoint | null;
  departureTime: Date | null;
  arrivalTime: Date | null;
  headsign: string;
  stopCount: number;
  lineName: string;
  lineShortName: string;
  lineColor: string;
  lineTextColor: string;
  vehicleName: string;
  vehicleType: string;
  vehicleIconUrl: string | null;
  agencyName: string | null;
}

export interface ParsedRouteStep {
  id: string;
  travelMode: 'WALKING' | 'TRANSIT' | 'OTHER';
  distanceMeters: number;
  durationMillis: number;
  instructions: string;
  startLocation: LatLngPoint | null;
  endLocation: LatLngPoint | null;
  path: LatLngPoint[];
  transit: ParsedTransitDetails | null;
}

export interface ParsedTransitRoute {
  id: string;
  index: number;
  rawRoute: google.maps.routes.Route;
  distanceMeters: number;
  durationMillis: number;
  localizedDuration: string | null;
  localizedDistance: string | null;
  fareText: string | null;
  transferCount: number;
  walkDistanceMeters: number;
  walkDurationMillis: number;
  departureTime: Date | null;
  arrivalTime: Date | null;
  steps: ParsedRouteStep[];
  viewport: google.maps.LatLngBounds | null;
}

export interface GeolocationState {
  position: LatLngPoint | null;
  accuracy: number | null;
  timestamp: number | null;
  status: 'idle' | 'locating' | 'ready' | 'denied' | 'error';
  errorMessage: string | null;
  isWatching: boolean;
}
