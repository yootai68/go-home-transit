import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  DepartureTimeMode,
  LatLngPoint,
  ParsedRouteStep,
  ParsedTransitRoute,
  TransitModeFilterKey,
  TransitRoutePreferenceKey,
} from '../types/transit';
import { pickReadableTextColor, toLatLngLiteral } from '../utils/format';

interface UnknownRecord {
  [key: string]: unknown;
}

function asDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function parseStepPath(rawPath: unknown): LatLngPoint[] {
  if (!Array.isArray(rawPath)) return [];
  const points: LatLngPoint[] = [];
  for (const pt of rawPath) {
    const ll = toLatLngLiteral(pt);
    if (ll) points.push(ll);
  }
  return points;
}

function parseTransitRoute(
  route: google.maps.routes.Route,
  index: number
): ParsedTransitRoute {
  const r = route as unknown as UnknownRecord;
  const legs = Array.isArray(r.legs) ? (r.legs as UnknownRecord[]) : [];
  const firstLeg = legs[0];
  const rawSteps =
    firstLeg && Array.isArray(firstLeg.steps)
      ? (firstLeg.steps as UnknownRecord[])
      : [];

  const steps: ParsedRouteStep[] = [];
  let transitSegments = 0;
  let walkDistanceMeters = 0;
  let walkDurationMillis = 0;
  let firstDeparture: Date | null = null;
  let lastArrival: Date | null = null;

  rawSteps.forEach((step, stepIndex) => {
    const rawMode = String(step.travelMode ?? '').toUpperCase();
    const transitRaw = (step.transitDetails ?? null) as UnknownRecord | null;
    const isTransit = rawMode === 'TRANSIT' || Boolean(transitRaw);
    const isWalking = rawMode === 'WALKING' || rawMode === 'WALK';

    const distanceMeters =
      typeof step.distanceMeters === 'number' ? step.distanceMeters : 0;
    const durationMillis =
      typeof step.durationMillis === 'number'
        ? step.durationMillis
        : typeof step.staticDurationMillis === 'number'
          ? step.staticDurationMillis
          : 0;

    if (isWalking) {
      walkDistanceMeters += distanceMeters;
      walkDurationMillis += durationMillis;
    }

    let parsedTransit: ParsedRouteStep['transit'] = null;
    if (isTransit && transitRaw) {
      transitSegments += 1;
      const line = (transitRaw.transitLine ?? {}) as UnknownRecord;
      const vehicle = (line.vehicle ?? {}) as UnknownRecord;
      const agencies = Array.isArray(line.agencies)
        ? (line.agencies as UnknownRecord[])
        : [];
      const depStop = (transitRaw.departureStop ?? {}) as UnknownRecord;
      const arrStop = (transitRaw.arrivalStop ?? {}) as UnknownRecord;

      const depTime = asDate(transitRaw.departureTime);
      const arrTime = asDate(transitRaw.arrivalTime);
      if (depTime && !firstDeparture) firstDeparture = depTime;
      if (arrTime) lastArrival = arrTime;

      const rawColor =
        typeof line.color === 'string' && line.color.trim()
          ? line.color.trim()
          : '#1e56f0';
      const rawTextColor =
        typeof line.textColor === 'string' && line.textColor.trim()
          ? line.textColor.trim()
          : pickReadableTextColor(rawColor);

      const iconUrlRaw = vehicle.localIconURL ?? vehicle.iconURL ?? line.iconURL;
      const vehicleIconUrl =
        iconUrlRaw instanceof URL
          ? iconUrlRaw.toString()
          : typeof iconUrlRaw === 'string' && iconUrlRaw
            ? iconUrlRaw.startsWith('//')
              ? `https:${iconUrlRaw}`
              : iconUrlRaw
            : null;

      parsedTransit = {
        departureStopName:
          typeof depStop.name === 'string' ? depStop.name : '출발 정류장',
        departureLocation: toLatLngLiteral(depStop.location),
        arrivalStopName:
          typeof arrStop.name === 'string' ? arrStop.name : '하차 정류장',
        arrivalLocation: toLatLngLiteral(arrStop.location),
        departureTime: depTime,
        arrivalTime: arrTime,
        headsign: typeof transitRaw.headsign === 'string' ? transitRaw.headsign : '',
        stopCount: typeof transitRaw.stopCount === 'number' ? transitRaw.stopCount : 0,
        lineName: typeof line.name === 'string' ? line.name : '',
        lineShortName: typeof line.shortName === 'string' ? line.shortName : '',
        lineColor: rawColor,
        lineTextColor: rawTextColor,
        vehicleName: typeof vehicle.name === 'string' ? vehicle.name : '',
        vehicleType:
          typeof vehicle.vehicleType === 'string' ? vehicle.vehicleType : '',
        vehicleIconUrl,
        agencyName:
          agencies.length > 0 && typeof agencies[0].name === 'string'
            ? agencies[0].name
            : null,
      };
    }

    steps.push({
      id: `route-${index}-step-${stepIndex}`,
      travelMode: isTransit ? 'TRANSIT' : isWalking ? 'WALKING' : 'OTHER',
      distanceMeters,
      durationMillis,
      instructions:
        typeof step.instructions === 'string' ? step.instructions : '',
      startLocation: toLatLngLiteral(step.startLocation),
      endLocation: toLatLngLiteral(step.endLocation),
      path: parseStepPath(step.path),
      transit: parsedTransit,
    });
  });

  const localized = (r.localizedValues ?? {}) as UnknownRecord;
  const advisory = (r.travelAdvisory ?? {}) as UnknownRecord;
  const transitFare = (advisory.transitFare ?? {}) as UnknownRecord;
  const totalDurationMillis =
    typeof r.durationMillis === 'number'
      ? r.durationMillis
      : firstLeg && typeof firstLeg.durationMillis === 'number'
        ? firstLeg.durationMillis
        : steps.reduce((sum, s) => sum + s.durationMillis, 0);

  let fareText: string | null = null;
  if (typeof transitFare.units === 'string' || typeof transitFare.units === 'number') {
    const unitsNum = Number(transitFare.units);
    const currency =
      typeof transitFare.currencyCode === 'string'
        ? transitFare.currencyCode
        : 'KRW';
    if (Number.isFinite(unitsNum)) {
      fareText =
        currency === 'KRW'
          ? `${Math.round(unitsNum).toLocaleString('ko-KR')}원`
          : `${unitsNum.toLocaleString('ko-KR')} ${currency}`;
    }
  } else if (
    localized.transitFare &&
    typeof localized.transitFare === 'string'
  ) {
    fareText = localized.transitFare;
  }

  return {
    id: `route-${index}`,
    index,
    rawRoute: route,
    distanceMeters:
      typeof r.distanceMeters === 'number' ? r.distanceMeters : 0,
    durationMillis: totalDurationMillis,
    localizedDuration:
      typeof localized.duration === 'string' ? localized.duration : null,
    localizedDistance:
      typeof localized.distance === 'string' ? localized.distance : null,
    fareText,
    transferCount: Math.max(0, transitSegments - 1),
    walkDistanceMeters,
    walkDurationMillis,
    departureTime: firstDeparture,
    arrivalTime: lastArrival,
    steps,
    viewport: (route.viewport as google.maps.LatLngBounds | undefined) ?? null,
  };
}

interface UseTransitRoutesOptions {
  origin: LatLngPoint | null;
  destination: LatLngPoint | null;
  preference: TransitRoutePreferenceKey;
  modeFilter: TransitModeFilterKey;
  timeMode: DepartureTimeMode;
  targetTimeIso: string;
  refreshNonce: number;
}

type ComputeRoutesResult = Promise<{ routes: google.maps.routes.Route[] }>;

function buildAllowedTransitModes(
  modeFilter: TransitModeFilterKey
): google.maps.TransitMode[] | undefined {
  switch (modeFilter) {
    case 'SUBWAY':
      return ['SUBWAY' as google.maps.TransitMode];
    case 'BUS':
      return ['BUS' as google.maps.TransitMode];
    case 'TRAIN':
      return ['TRAIN' as google.maps.TransitMode, 'RAIL' as google.maps.TransitMode];
    default:
      return undefined;
  }
}

/**
 * Computes public transit routes using the modern Maps JavaScript SDK
 * `Route.computeRoutes()` (zero legacy DirectionsService, zero CORS issues).
 * Uses primitive dependencies, shared in-flight promise, and error latching
 * to prevent infinite React effect loops.
 */
export function useTransitRoutes({
  origin,
  destination,
  preference,
  modeFilter,
  timeMode,
  targetTimeIso,
  refreshNonce,
}: UseTransitRoutesOptions) {
  const routesLib = useMapsLibrary('routes');
  const [routes, setRoutes] = useState<ParsedTransitRoute[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesResult;
  } | null>(null);

  const originLat = origin ? Number(origin.lat.toFixed(5)) : null;
  const originLng = origin ? Number(origin.lng.toFixed(5)) : null;
  const destLat = destination ? Number(destination.lat.toFixed(5)) : null;
  const destLng = destination ? Number(destination.lng.toFixed(5)) : null;

  useEffect(() => {
    if (
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      setRoutes([]);
      setErrorMessage(null);
      setIsLoading(false);
      return;
    }

    if (!routesLib) return;

    const requestKey = [
      `${originLat},${originLng}`,
      `${destLat},${destLng}`,
      preference,
      modeFilter,
      timeMode,
      timeMode === 'NOW' ? 'NOW' : targetTimeIso,
      String(refreshNonce),
      String(errorNonce),
    ].join('|');

    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let activePromise: ComputeRoutesResult;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      const allowedTransitModes = buildAllowedTransitModes(modeFilter);
      const transitPreference: Record<string, unknown> = {};
      if (preference === 'FEWER_TRANSFERS' || preference === 'LESS_WALKING') {
        transitPreference.routingPreference = preference;
      }
      if (allowedTransitModes) {
        transitPreference.allowedTransitModes = allowedTransitModes;
      }

      const request: Record<string, unknown> = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'TRANSIT',
        computeAlternativeRoutes: true,
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'viewport',
          'legs',
          'localizedValues',
          'travelAdvisory',
        ],
      };

      if (Object.keys(transitPreference).length > 0) {
        request.transitPreference = transitPreference;
      }

      if (timeMode === 'DEPART_AT' && targetTimeIso) {
        const dt = new Date(targetTimeIso);
        if (!Number.isNaN(dt.getTime())) request.departureTime = dt;
      } else if (timeMode === 'ARRIVE_BY' && targetTimeIso) {
        const dt = new Date(targetTimeIso);
        if (!Number.isNaN(dt.getTime())) request.arrivalTime = dt;
      } else {
        request.departureTime = new Date();
      }

      const computeFn = routesLib.Route.computeRoutes as unknown as (
        req: Record<string, unknown>
      ) => ComputeRoutesResult;
      activePromise = computeFn(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    setIsLoading(true);
    setErrorMessage(null);

    activePromise
      .then(result => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        setIsLoading(false);

        const list = result?.routes ?? [];
        if (list.length === 0) {
          setRoutes([]);
          setErrorMessage(
            '조건에 맞는 대중교통 경로를 찾지 못했습니다. 수단 필터를 "전체"로 변경하거나 Google 지도에서 확인해보세요.'
          );
          return;
        }

        const parsed = list.map((rt, idx) => parseTransitRoute(rt, idx));
        setRoutes(parsed);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Latch requestKey so failed requests never auto-retry in a loop
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        setIsLoading(false);
        setRoutes([]);
        console.error('Transit route computation failed:', err);
        setErrorMessage(
          '대중교통 경로를 불러오지 못했습니다. API 키(Routes API 활성화 여부)와 네트워크 상태를 확인해주세요.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    originLat,
    originLng,
    destLat,
    destLng,
    preference,
    modeFilter,
    timeMode,
    targetTimeIso,
    refreshNonce,
    errorNonce,
  ]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setErrorMessage(null);
    setErrorNonce(n => n + 1);
  }, []);

  return {
    routes,
    isLoading,
    errorMessage,
    retry,
  };
}
