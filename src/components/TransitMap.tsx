import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import { Home } from 'lucide-react';
import type {
  LatLngPoint,
  ParsedTransitRoute,
  SavedHomeLocation,
} from '../types/transit';

interface TransitMapProps {
  currentLocation: LatLngPoint | null;
  home: SavedHomeLocation | null;
  selectedRoute: ParsedTransitRoute | null;
  focusPoint: LatLngPoint | null;
  focusNonce: number;
  fitNonce: number;
}

const DEFAULT_FALLBACK_CENTER: LatLngPoint = { lat: 37.5665, lng: 126.978 };

/**
 * Renders color-coded transit polylines (official transit line colors for bus/subway,
 * dashed slate lines for walking) inside useRef to avoid React state/re-render leaks.
 */
function RoutePolylineLayer({
  route,
  fitNonce,
}: {
  route: ParsedTransitRoute | null;
  fitNonce: number;
}) {
  const map = useMap();
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !route) return;

    const created: google.maps.Polyline[] = [];
    const stepsWithPaths = route.steps.filter(s => s.path.length >= 2);

    if (stepsWithPaths.length > 0) {
      for (const step of stepsWithPaths) {
        if (step.travelMode === 'TRANSIT' && step.transit) {
          const lineColor = step.transit.lineColor || '#1e56f0';
          const outline = new google.maps.Polyline({
            path: step.path,
            strokeColor: '#ffffff',
            strokeOpacity: 0.9,
            strokeWeight: 9,
            zIndex: 2,
            map,
          });
          const stroke = new google.maps.Polyline({
            path: step.path,
            strokeColor: lineColor,
            strokeOpacity: 0.96,
            strokeWeight: 5.5,
            zIndex: 3,
            map,
          });
          created.push(outline, stroke);
        } else {
          const walkLine = new google.maps.Polyline({
            path: step.path,
            strokeOpacity: 0,
            icons: [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: 0.9,
                  strokeColor: '#475569',
                  scale: 3,
                },
                offset: '0',
                repeat: '11px',
              },
            ],
            zIndex: 1,
            map,
          });
          created.push(walkLine);
        }
      }
    } else if (typeof route.rawRoute?.createPolylines === 'function') {
      const nativeLines = route.rawRoute.createPolylines();
      nativeLines.forEach((line: google.maps.Polyline) => {
        line.setOptions({
          strokeColor: '#1e56f0',
          strokeOpacity: 0.95,
          strokeWeight: 6,
          zIndex: 2,
        });
        line.setMap(map);
        created.push(line);
      });
    }

    polylinesRef.current = created;

    if (route.viewport) {
      const isMobile = window.innerWidth < 900;
      map.fitBounds(route.viewport, {
        top: 96,
        right: 36,
        bottom: isMobile ? Math.round(window.innerHeight * 0.48) : 64,
        left: isMobile ? 36 : 420,
      });
    }

    return () => {
      polylinesRef.current.forEach(p => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, route, fitNonce]);

  return null;
}

function MapCameraController({
  currentLocation,
  homeLocation,
  focusPoint,
  focusNonce,
  hasRoute,
}: {
  currentLocation: LatLngPoint | null;
  homeLocation: LatLngPoint | null;
  focusPoint: LatLngPoint | null;
  focusNonce: number;
  hasRoute: boolean;
}) {
  const map = useMap();
  const initialCenteredRef = useRef(false);

  const curLat = currentLocation?.lat ?? null;
  const curLng = currentLocation?.lng ?? null;
  const homeLat = homeLocation?.lat ?? null;
  const homeLng = homeLocation?.lng ?? null;
  const focusLat = focusPoint?.lat ?? null;
  const focusLng = focusPoint?.lng ?? null;

  useEffect(() => {
    if (!map || hasRoute || initialCenteredRef.current) return;
    if (curLat !== null && curLng !== null && homeLat !== null && homeLng !== null) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend({ lat: curLat, lng: curLng });
      bounds.extend({ lat: homeLat, lng: homeLng });
      map.fitBounds(bounds, { top: 96, right: 48, bottom: 260, left: 48 });
      initialCenteredRef.current = true;
    } else if (curLat !== null && curLng !== null) {
      map.panTo({ lat: curLat, lng: curLng });
      map.setZoom(15);
      initialCenteredRef.current = true;
    } else if (homeLat !== null && homeLng !== null) {
      map.panTo({ lat: homeLat, lng: homeLng });
      map.setZoom(15);
      initialCenteredRef.current = true;
    }
  }, [map, curLat, curLng, homeLat, homeLng, hasRoute]);

  useEffect(() => {
    if (!map || focusNonce === 0 || focusLat === null || focusLng === null) return;
    map.panTo({ lat: focusLat, lng: focusLng });
    const currentZoom = map.getZoom() ?? 14;
    if (currentZoom < 15) map.setZoom(15);
  }, [map, focusLat, focusLng, focusNonce]);

  return null;
}

export function TransitMap({
  currentLocation,
  home,
  selectedRoute,
  focusPoint,
  focusNonce,
  fitNonce,
}: TransitMapProps) {
  const defaultCenter =
    currentLocation ?? home?.location ?? DEFAULT_FALLBACK_CENTER;

  const stopMarkers =
    selectedRoute?.steps.filter(s => s.travelMode === 'TRANSIT' && s.transit) ??
    [];

  return (
    <div className="map-canvas">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={defaultCenter}
        defaultZoom={13}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        internalUsageAttributionIds={['gmp_git_agentskills_v1']}
      >
        <RoutePolylineLayer route={selectedRoute} fitNonce={fitNonce} />
        <MapCameraController
          currentLocation={currentLocation}
          homeLocation={home?.location ?? null}
          focusPoint={focusPoint}
          focusNonce={focusNonce}
          hasRoute={Boolean(selectedRoute)}
        />

        {currentLocation && (
          <AdvancedMarker
            position={currentLocation}
            title="현재 위치"
            zIndex={40}
          >
            <div className="marker-current" aria-label="현재 위치">
              <span className="marker-current-pulse" />
              <span className="marker-current-dot" />
            </div>
          </AdvancedMarker>
        )}

        {stopMarkers.map(step => {
          const t = step.transit!;
          return (
            <span key={step.id}>
              {t.departureLocation && (
                <AdvancedMarker
                  position={t.departureLocation}
                  title={`${t.departureStopName} 승차`}
                  zIndex={20}
                >
                  <div
                    className="marker-stop"
                    style={{ borderColor: t.lineColor }}
                    title={t.departureStopName}
                  >
                    <span
                      className="marker-stop-label"
                      style={{
                        backgroundColor: t.lineColor,
                        color: t.lineTextColor,
                      }}
                    >
                      {t.lineShortName || t.lineName || '승차'}
                    </span>
                  </div>
                </AdvancedMarker>
              )}
              {t.arrivalLocation && (
                <AdvancedMarker
                  position={t.arrivalLocation}
                  title={`${t.arrivalStopName} 하차`}
                  zIndex={18}
                >
                  <div
                    className="marker-transfer-dot"
                    style={{ borderColor: t.lineColor }}
                  />
                </AdvancedMarker>
              )}
            </span>
          );
        })}

        {home && (
          <AdvancedMarker
            position={home.location}
            title={`${home.label}: ${home.displayName}`}
            zIndex={50}
          >
            <div className="marker-home" aria-label={home.label}>
              <div className="marker-home-badge">
                <Home size={15} strokeWidth={2.5} />
                <span>{home.label}</span>
              </div>
              <div className="marker-home-tail" />
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
}
