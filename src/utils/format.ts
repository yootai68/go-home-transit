import type { LatLngPoint, ParsedRouteStep } from '../types/transit';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function formatDurationKo(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) return '1분 미만';
  const totalMinutes = Math.round(durationMillis / 60000);
  if (totalMinutes < 1) return '1분 미만';
  if (totalMinutes < 60) return `${totalMinutes}분`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}시간 ${mins}분` : `${hours}시간`;
}

export function formatDistanceKo(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0m';
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export function formatClockKo(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatEtaRelativeKo(arrival: Date | null): string {
  if (!arrival || Number.isNaN(arrival.getTime())) return '';
  return `${formatClockKo(arrival)} 도착`;
}

export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toLatLngLiteral(value: unknown): LatLngPoint | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as {
    lat?: number | (() => number);
    lng?: number | (() => number);
    location?: unknown;
  };
  if (candidate.location) {
    return toLatLngLiteral(candidate.location);
  }
  const lat =
    typeof candidate.lat === 'function' ? candidate.lat() : candidate.lat;
  const lng =
    typeof candidate.lng === 'function' ? candidate.lng() : candidate.lng;
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return { lat, lng };
  }
  return null;
}

export function haversineDistanceMeters(
  a: LatLngPoint,
  b: LatLngPoint
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function isHomeCacheExpired(savedAtIso: string): boolean {
  const parsed = Date.parse(savedAtIso);
  if (Number.isNaN(parsed)) return true;
  return Date.now() - parsed > THIRTY_DAYS_MS;
}

export function buildGoogleMapsTransitUrl(
  origin: LatLngPoint,
  destination: LatLngPoint,
  destinationPlaceId?: string
): string {
  const params = new URLSearchParams({
    api: '1',
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    travelmode: 'transit',
  });
  if (destinationPlaceId) {
    params.set('destination_place_id', destinationPlaceId);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function pickReadableTextColor(bgHex: string): string {
  const clean = bgHex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111827' : '#ffffff';
}

export function getStepBadgeLabel(step: ParsedRouteStep): string {
  if (!step.transit) return '도보';
  return (
    step.transit.lineShortName ||
    step.transit.lineName ||
    step.transit.vehicleName ||
    '대중교통'
  );
}

export function getVehicleKindLabel(vehicleType: string): string {
  const upper = vehicleType.toUpperCase();
  if (upper.includes('SUBWAY') || upper === 'METRO_RAIL') return '지하철';
  if (upper.includes('HEAVY_RAIL') || upper === 'COMMUTER_TRAIN' || upper === 'TRAIN' || upper === 'HIGH_SPEED_TRAIN') {
    return '열차';
  }
  if (upper.includes('BUS') || upper.includes('TROLLEY')) return '버스';
  if (upper.includes('LIGHT_RAIL') || upper.includes('TRAM')) return '경전철';
  if (upper.includes('FERRY')) return '페리';
  return '대중교통';
}
