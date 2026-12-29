import {
  BusFront,
  Footprints,
  Home,
  Navigation,
  TrainFront,
} from 'lucide-react';
import type {
  LatLngPoint,
  ParsedRouteStep,
  ParsedTransitRoute,
  SavedHomeLocation,
} from '../types/transit';
import {
  formatClockKo,
  formatDistanceKo,
  formatDurationKo,
  getStepBadgeLabel,
  getVehicleKindLabel,
} from '../utils/format';

interface RouteStepsTimelineProps {
  route: ParsedTransitRoute;
  home: SavedHomeLocation;
  activeStepIndex: number | null;
  onFocusLocation: (location: LatLngPoint) => void;
}

function renderTransitIcon(vehicleType: string) {
  const upper = vehicleType.toUpperCase();
  if (upper.includes('BUS') || upper.includes('TROLLEY')) {
    return <BusFront size={14} />;
  }
  return <TrainFront size={14} />;
}

function cleanWalkInstruction(step: ParsedRouteStep): string {
  const text = step.instructions?.trim();
  if (!text) return '도보 이동';
  return text.replace(/<[^>]+>/g, '');
}

export function RouteStepsTimeline({
  route,
  home,
  activeStepIndex,
  onFocusLocation,
}: RouteStepsTimelineProps) {
  return (
    <ol className="steps-timeline">
      {/* Start node */}
      <li className="timeline-row is-endpoint">
        <div className="timeline-axis">
          <span className="axis-dot is-origin">
            <Navigation size={11} />
          </span>
          <span className="axis-line is-walk" />
        </div>
        <div className="timeline-content">
          <div className="endpoint-title">
            <strong>현재 위치 출발</strong>
            {route.departureTime && (
              <span className="time-chip">
                {formatClockKo(route.departureTime)}
              </span>
            )}
          </div>
        </div>
      </li>

      {route.steps.map((step, index) => {
        const isActive = activeStepIndex === index;
        const isTransit = step.travelMode === 'TRANSIT' && step.transit;
        const t = step.transit;

        return (
          <li
            key={step.id}
            className={`timeline-row ${isActive ? 'is-active-step' : ''}`}
          >
            <div className="timeline-axis">
              {isTransit && t ? (
                <span
                  className="axis-dot is-transit"
                  style={{
                    backgroundColor: t.lineColor,
                    color: t.lineTextColor,
                  }}
                >
                  {renderTransitIcon(t.vehicleType)}
                </span>
              ) : (
                <span className="axis-dot is-walk">
                  <Footprints size={12} />
                </span>
              )}
              <span
                className={`axis-line ${isTransit ? 'is-solid' : 'is-walk'}`}
                style={isTransit && t ? { backgroundColor: t.lineColor } : undefined}
              />
            </div>

            {isTransit && t ? (
              <button
                type="button"
                className="timeline-content is-clickable"
                onClick={() => {
                  const pt = t.departureLocation ?? step.startLocation;
                  if (pt) onFocusLocation(pt);
                }}
              >
                <div className="transit-step-header">
                  <span
                    className="line-pill"
                    style={{
                      backgroundColor: t.lineColor,
                      color: t.lineTextColor,
                    }}
                  >
                    {getStepBadgeLabel(step)}
                  </span>
                  <span className="transit-kind">
                    {t.vehicleName || getVehicleKindLabel(t.vehicleType)}
                  </span>
                  {t.departureTime && (
                    <span className="time-chip">
                      {formatClockKo(t.departureTime)} 승차
                    </span>
                  )}
                </div>

                <div className="transit-stops">
                  <strong>{t.departureStopName}</strong>
                  <span className="stop-arrow">→</span>
                  <strong>{t.arrivalStopName}</strong>
                </div>

                <div className="transit-submeta">
                  {t.headsign && <span>{t.headsign} 방면</span>}
                  {t.stopCount > 0 && (
                    <span>{t.stopCount}개 정거장 이동</span>
                  )}
                  <span>{formatDurationKo(step.durationMillis)}</span>
                  {t.arrivalTime && (
                    <span>{formatClockKo(t.arrivalTime)} 하차</span>
                  )}
                </div>
              </button>
            ) : (
              <button
                type="button"
                className="timeline-content is-clickable is-walk-content"
                onClick={() => {
                  if (step.startLocation) onFocusLocation(step.startLocation);
                }}
              >
                <div className="walk-step-title">
                  <strong>{cleanWalkInstruction(step)}</strong>
                  <span>
                    {formatDurationKo(step.durationMillis)}
                    {step.distanceMeters > 0
                      ? ` · ${formatDistanceKo(step.distanceMeters)}`
                      : ''}
                  </span>
                </div>
              </button>
            )}
          </li>
        );
      })}

      {/* Destination node */}
      <li className="timeline-row is-endpoint">
        <div className="timeline-axis">
          <span className="axis-dot is-home">
            <Home size={12} />
          </span>
        </div>
        <button
          type="button"
          className="timeline-content is-clickable"
          onClick={() => onFocusLocation(home.location)}
        >
          <div className="endpoint-title">
            <strong>
              {home.label} · {home.displayName} 도착
            </strong>
            {route.arrivalTime && (
              <span className="time-chip is-home-eta">
                {formatClockKo(route.arrivalTime)}
              </span>
            )}
          </div>
          <p className="endpoint-addr">{home.formattedAddress}</p>
        </button>
      </li>
    </ol>
  );
}
