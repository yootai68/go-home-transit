import { CheckCircle2, Navigation, Square } from 'lucide-react';
import type { ParsedRouteStep, SavedHomeLocation } from '../types/transit';
import { formatDistanceKo, getStepBadgeLabel } from '../utils/format';

interface LiveGuideBannerProps {
  home: SavedHomeLocation;
  remainingMeters: number | null;
  activeStep: ParsedRouteStep | null;
  isArrived: boolean;
  onStop: () => void;
}

export function LiveGuideBanner({
  home,
  remainingMeters,
  activeStep,
  isArrived,
  onStop,
}: LiveGuideBannerProps) {
  let stepSummary = `${home.label} 방향으로 이동 중`;
  if (isArrived) {
    stepSummary = `${home.label} 근처에 도착했습니다!`;
  } else if (activeStep?.transit) {
    stepSummary = `${getStepBadgeLabel(activeStep)} 타고 ${activeStep.transit.arrivalStopName}까지 이동`;
  } else if (activeStep) {
    stepSummary = activeStep.instructions
      ? activeStep.instructions.replace(/<[^>]+>/g, '')
      : '다음 정류장까지 도보 이동';
  }

  return (
    <div
      className={`live-banner ${isArrived ? 'is-arrived' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="live-banner-icon">
        {isArrived ? <CheckCircle2 size={20} /> : <Navigation size={18} />}
      </div>
      <div className="live-banner-body">
        <div className="live-banner-top">
          <span className="live-badge">
            {isArrived ? '도착 완료' : '실시간 안내 중'}
          </span>
          {remainingMeters !== null && (
            <span className="live-distance">
              직선거리 {formatDistanceKo(remainingMeters)}
            </span>
          )}
        </div>
        <p className="live-step-text">{stepSummary}</p>
      </div>
      <button
        type="button"
        className="live-stop-btn"
        onClick={onStop}
        aria-label="안내 종료"
      >
        <Square size={12} fill="currentColor" />
        종료
      </button>
    </div>
  );
}
