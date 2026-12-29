import { Footprints, Repeat2 } from 'lucide-react';
import type { ParsedTransitRoute } from '../types/transit';
import {
  formatDurationKo,
  formatEtaRelativeKo,
  getStepBadgeLabel,
} from '../utils/format';

interface RouteCardProps {
  route: ParsedTransitRoute;
  isSelected: boolean;
  isFastest: boolean;
  onSelect: () => void;
}

export function RouteCard({
  route,
  isSelected,
  isFastest,
  onSelect,
}: RouteCardProps) {
  const totalDuration = Math.max(route.durationMillis, 60000);
  const etaLabel = formatEtaRelativeKo(route.arrivalTime);
  const durationLabel =
    route.localizedDuration || formatDurationKo(route.durationMillis);

  const visibleSegments = route.steps.filter(s => s.durationMillis > 0);
  const walkMinutes = Math.round(route.walkDurationMillis / 60000);

  return (
    <button
      type="button"
      className={`route-card ${isSelected ? 'is-selected' : ''}`}
      onClick={onSelect}
      aria-pressed={isSelected}
    >
      <div className="route-card-top">
        <div className="route-card-duration-group">
          <span className="route-card-duration">{durationLabel}</span>
          {isFastest && <span className="badge-fastest">최단</span>}
          {route.fareText && (
            <span className="route-card-fare">{route.fareText}</span>
          )}
        </div>
        {etaLabel && <span className="route-card-eta">{etaLabel}</span>}
      </div>

      {/* Proportional mini transit timeline bar */}
      <div className="route-bar" aria-hidden="true">
        {visibleSegments.map(step => {
          const share = Math.max((step.durationMillis / totalDuration) * 100, 10);
          if (step.travelMode === 'TRANSIT' && step.transit) {
            return (
              <div
                key={step.id}
                className="route-bar-seg is-transit"
                style={{
                  flexGrow: share,
                  backgroundColor: step.transit.lineColor,
                  color: step.transit.lineTextColor,
                }}
                title={getStepBadgeLabel(step)}
              >
                <span>{getStepBadgeLabel(step)}</span>
              </div>
            );
          }
          return (
            <div
              key={step.id}
              className="route-bar-seg is-walk"
              style={{ flexGrow: Math.min(share, 18) }}
            />
          );
        })}
      </div>

      <div className="route-card-meta">
        <span>
          <Repeat2 size={13} />
          {route.transferCount === 0
            ? '환승 없음'
            : `환승 ${route.transferCount}회`}
        </span>
        <span className="meta-dot">·</span>
        <span>
          <Footprints size={13} />
          도보 {walkMinutes > 0 ? `${walkMinutes}분` : '1분 미만'}
        </span>
        {route.localizedDistance && (
          <>
            <span className="meta-dot">·</span>
            <span>{route.localizedDistance}</span>
          </>
        )}
      </div>
    </button>
  );
}
