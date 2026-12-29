import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Home,
  Loader2,
  Maximize2,
  Navigation,
  RefreshCw,
  Settings,
  TrainFront,
  BusFront,
  AlertCircle,
} from 'lucide-react';
import { ApiKeySetup } from './components/ApiKeySetup';
import { HomeSettingsModal } from './components/HomeSettingsModal';
import { IosInstallBanner } from './components/IosInstallBanner';
import { LiveGuideBanner } from './components/LiveGuideBanner';
import { RouteCard } from './components/RouteCard';
import { RouteStepsTimeline } from './components/RouteStepsTimeline';
import { TransitMap } from './components/TransitMap';
import { useGeolocation } from './hooks/useGeolocation';
import { useHomeLocation } from './hooks/useHomeLocation';
import { useTransitRoutes } from './hooks/useTransitRoutes';
import type {
  DepartureTimeMode,
  LatLngPoint,
  TransitModeFilterKey,
  TransitRoutePreferenceKey,
} from './types/transit';
import {
  buildGoogleMapsTransitUrl,
  formatDistanceKo,
  haversineDistanceMeters,
  toDateTimeLocalValue,
} from './utils/format';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

const PREFERENCE_OPTIONS: Array<{
  key: TransitRoutePreferenceKey;
  label: string;
}> = [
  { key: 'BEST', label: '최적' },
  { key: 'FEWER_TRANSFERS', label: '최소 환승' },
  { key: 'LESS_WALKING', label: '최소 도보' },
];

const MODE_OPTIONS: Array<{
  key: TransitModeFilterKey;
  label: string;
}> = [
  { key: 'ALL', label: '전체' },
  { key: 'SUBWAY', label: '지하철' },
  { key: 'BUS', label: '버스' },
  { key: 'TRAIN', label: '철도' },
];

const ARRIVAL_THRESHOLD_METERS = 120;

type SheetSnap = 'collapsed' | 'half' | 'expanded';

function GoHomeWorkspace() {
  const geo = useGeolocation();
  const { home, saveHome, clearHome } = useHomeLocation();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [preference, setPreference] =
    useState<TransitRoutePreferenceKey>('BEST');
  const [modeFilter, setModeFilter] = useState<TransitModeFilterKey>('ALL');
  const [timeMode, setTimeMode] = useState<DepartureTimeMode>('NOW');
  const [targetTimeLocal, setTargetTimeLocal] = useState<string>(() =>
    toDateTimeLocalValue(new Date(Date.now() + 15 * 60 * 1000))
  );
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half');
  const [isGuiding, setIsGuiding] = useState(false);
  const [focusPoint, setFocusPoint] = useState<LatLngPoint | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [fitNonce, setFitNonce] = useState(0);

  const arrivedVibratedRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playArrivalChime = useCallback(() => {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = audioCtxRef.current ?? new AudioCtor();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.36);
      });
    } catch {
      // Ignore audio errors if blocked by device mute/policy
    }
  }, []);

  // If no Home is saved yet on launch, open onboarding modal automatically
  useEffect(() => {
    if (!home) {
      setIsSettingsOpen(true);
    }
  }, [home]);

  const targetTimeIso = useMemo(() => {
    if (timeMode === 'NOW') return '';
    const parsed = new Date(targetTimeLocal);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
  }, [timeMode, targetTimeLocal]);

  const {
    routes,
    isLoading: routesLoading,
    errorMessage: routeError,
    retry: retryRoutes,
  } = useTransitRoutes({
    origin: geo.position,
    destination: home?.location ?? null,
    preference,
    modeFilter,
    timeMode,
    targetTimeIso,
    refreshNonce,
  });

  // Reset selected route when a fresh route set arrives
  useEffect(() => {
    setSelectedRouteIndex(0);
  }, [routes]);

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  const fastestDuration = useMemo(() => {
    if (routes.length === 0) return Infinity;
    return Math.min(...routes.map(r => r.durationMillis));
  }, [routes]);

  const remainingHomeMeters = useMemo(() => {
    if (!geo.position || !home) return null;
    return haversineDistanceMeters(geo.position, home.location);
  }, [geo.position, home]);

  const isArrived =
    remainingHomeMeters !== null &&
    remainingHomeMeters <= ARRIVAL_THRESHOLD_METERS;

  // Estimate current active step while live guiding by picking closest step start/end
  const activeStepIndex = useMemo(() => {
    if (!isGuiding || !geo.position || !selectedRoute) return null;
    let bestIdx = 0;
    let bestDist = Infinity;
    selectedRoute.steps.forEach((step, idx) => {
      const anchor = step.startLocation ?? step.transit?.departureLocation;
      if (!anchor) return;
      const d = haversineDistanceMeters(geo.position!, anchor);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [isGuiding, geo.position, selectedRoute]);

  const activeStep =
    activeStepIndex !== null && selectedRoute
      ? selectedRoute.steps[activeStepIndex] ?? null
      : null;

  useEffect(() => {
    if (isGuiding && isArrived && !arrivedVibratedRef.current) {
      arrivedVibratedRef.current = true;
      if ('vibrate' in navigator) {
        navigator.vibrate([180, 90, 180]);
      }
      playArrivalChime();
    }
    if (!isGuiding || !isArrived) {
      arrivedVibratedRef.current = false;
    }
  }, [isGuiding, isArrived, playArrivalChime]);

  const handleToggleGuide = useCallback(() => {
    if (isGuiding) {
      setIsGuiding(false);
      geo.stopWatching();
    } else {
      // Unlock Web Audio on explicit user tap for iPhone arrival chime
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtor && !audioCtxRef.current) {
          audioCtxRef.current = new AudioCtor();
        }
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
      } catch {
        // Ignore audio unlock errors
      }
      setIsGuiding(true);
      geo.startWatching();
      if (geo.position) {
        setFocusPoint(geo.position);
        setFocusNonce(n => n + 1);
      }
    }
  }, [isGuiding, geo]);

  const handleRefreshAll = useCallback(() => {
    geo.requestCurrentLocation();
    setRefreshNonce(n => n + 1);
  }, [geo]);

  const handleCenterOnMe = useCallback(() => {
    if (geo.position) {
      setFocusPoint(geo.position);
      setFocusNonce(n => n + 1);
    } else {
      geo.requestCurrentLocation();
    }
  }, [geo]);

  const handleFocusLocation = useCallback((pt: LatLngPoint) => {
    setFocusPoint(pt);
    setFocusNonce(n => n + 1);
  }, []);

  const handleCycleSheet = useCallback(() => {
    setSheetSnap(prev =>
      prev === 'collapsed' ? 'half' : prev === 'half' ? 'expanded' : 'half'
    );
  }, []);

  const handleSheetTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  }, []);

  const handleSheetTouchEnd = useCallback((e: React.TouchEvent) => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null) return;
    const endY = e.changedTouches[0]?.clientY ?? startY;
    const deltaY = endY - startY;
    if (deltaY < -36) {
      setSheetSnap(prev => (prev === 'collapsed' ? 'half' : 'expanded'));
    } else if (deltaY > 36) {
      setSheetSnap(prev => (prev === 'expanded' ? 'half' : 'collapsed'));
    }
  }, []);

  const externalMapsUrl =
    geo.position && home
      ? buildGoogleMapsTransitUrl(geo.position, home.location, home.placeId)
      : null;

  const headerSubtitle = home
    ? geo.status === 'locating'
      ? '현재 GPS 위치 확인 중...'
      : remainingHomeMeters !== null
        ? `${home.displayName} · 직선 ${formatDistanceKo(remainingHomeMeters)}`
        : home.formattedAddress
    : '집 주소를 먼저 등록해주세요';

  const snapClass =
    sheetSnap === 'collapsed'
      ? 'is-collapsed'
      : sheetSnap === 'expanded'
        ? 'is-expanded'
        : '';

  return (
    <div className="app-shell">
      {/* Fullscreen Map */}
      <div className="map-layer">
        <TransitMap
          currentLocation={geo.position}
          home={home}
          selectedRoute={selectedRoute}
          focusPoint={focusPoint}
          focusNonce={focusNonce}
          fitNonce={fitNonce}
        />
      </div>

      {/* Top Floating Commute Bar */}
      <header className="top-floating-bar">
        <div className="route-header-chip">
          <button
            type="button"
            className="brand-dot-btn"
            onClick={() => setFitNonce(n => n + 1)}
            aria-label="전체 경로 보기"
            title="전체 경로 보기"
          >
            <Home size={18} strokeWidth={2.4} />
          </button>
          <div className="route-header-copy">
            <h1 className="route-header-title">
              현재 위치 → {home ? home.label : '집'}
            </h1>
            <p className="route-header-sub">{headerSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          className="floating-icon-btn"
          onClick={handleRefreshAll}
          disabled={geo.status === 'locating' || routesLoading}
          aria-label="현재 위치 및 경로 새로고침"
          title="새로고침"
        >
          <RefreshCw
            size={18}
            className={
              geo.status === 'locating' || routesLoading ? 'spin' : undefined
            }
          />
        </button>

        <button
          type="button"
          className="floating-icon-btn"
          onClick={() => setIsSettingsOpen(true)}
          aria-label="집 주소 설정"
          title="집 주소 설정"
        >
          <Settings size={18} />
        </button>
      </header>

      {/* Right-side Quick Map Controls */}
      <div className={`map-quick-controls ${snapClass}`}>
        {selectedRoute && (
          <button
            type="button"
            className="floating-icon-btn"
            onClick={() => setFitNonce(n => n + 1)}
            aria-label="전체 경로 맞추기"
            title="전체 경로 맞추기"
          >
            <Maximize2 size={17} />
          </button>
        )}
        <button
          type="button"
          className="floating-icon-btn"
          onClick={handleCenterOnMe}
          aria-label="내 위치로 이동"
          title="내 위치로 이동"
        >
          <Crosshair size={18} />
        </button>
      </div>

      {/* Responsive Bottom Sheet (Mobile) / Sidebar Card (Desktop) */}
      <section
        className={`commute-panel ${snapClass}`}
        aria-label="대중교통 귀가 경로 안내"
      >
        <button
          type="button"
          className="sheet-handle-btn"
          onClick={handleCycleSheet}
          onTouchStart={handleSheetTouchStart}
          onTouchEnd={handleSheetTouchEnd}
          aria-label={sheetSnap === 'expanded' ? '패널 줄이기' : '패널 펼치기'}
        >
          <span className="sheet-grab-bar" />
          {sheetSnap === 'expanded' ? (
            <ChevronDown size={15} color="#94a3b8" />
          ) : (
            <ChevronUp size={15} color="#94a3b8" />
          )}
        </button>

        {isGuiding && home && (
          <LiveGuideBanner
            home={home}
            remainingMeters={remainingHomeMeters}
            activeStep={activeStep}
            isArrived={isArrived}
            onStop={handleToggleGuide}
          />
        )}

        <div className="panel-scroll-area">
          <IosInstallBanner />

          {/* Primary Action Row */}
          {home && selectedRoute && (
            <div className="primary-action-bar">
              <button
                type="button"
                className="start-guide-btn"
                onClick={handleToggleGuide}
              >
                <Navigation size={16} fill="currentColor" />
                {isGuiding ? '실시간 추적 종료' : '실시간 귀가 안내 시작'}
              </button>
              {externalMapsUrl && (
                <a
                  href={externalMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="external-map-btn"
                  title="Google 지도 앱/웹에서 이어서 보기"
                >
                  Google 지도
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          )}

          {/* Filters */}
          {home && (
            <div className="filters-stack">
              <div className="pill-strip" role="group" aria-label="경로 정렬 기준">
                {PREFERENCE_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`filter-pill ${preference === opt.key ? 'is-active' : ''}`}
                    onClick={() => setPreference(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="pill-strip" role="group" aria-label="대중교통 수단 필터">
                {MODE_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`filter-pill is-mode ${modeFilter === opt.key ? 'is-active' : ''}`}
                    onClick={() => setModeFilter(opt.key)}
                  >
                    {opt.key === 'SUBWAY' && <TrainFront size={12} />}
                    {opt.key === 'BUS' && <BusFront size={12} />}
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="time-controls-row">
                <select
                  className="time-select"
                  value={timeMode}
                  onChange={e =>
                    setTimeMode(e.target.value as DepartureTimeMode)
                  }
                  aria-label="출발 또는 도착 시간 옵션"
                >
                  <option value="NOW">지금 출발</option>
                  <option value="DEPART_AT">출발 시간 지정</option>
                  <option value="ARRIVE_BY">도착 시간 지정</option>
                </select>
                {timeMode !== 'NOW' && (
                  <input
                    type="datetime-local"
                    className="time-input"
                    value={targetTimeLocal}
                    onChange={e => setTargetTimeLocal(e.target.value)}
                    aria-label="날짜 및 시간 선택"
                  />
                )}
              </div>
            </div>
          )}

          {/* Missing Home state */}
          {!home && (
            <div className="state-card">
              <Home size={24} color="#1e56f0" />
              <p>
                <strong>집 주소가 아직 등록되지 않았습니다.</strong>
                <br />
                주소를 한 번만 저장하면 앱을 켤 때마다 자동으로 귀가 대중교통 경로를 안내합니다.
              </p>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setIsSettingsOpen(true)}
              >
                집 주소 등록하기
              </button>
            </div>
          )}

          {/* Geolocation error */}
          {(geo.status === 'denied' || geo.status === 'error') &&
            !geo.position && (
              <div className="state-card is-warning" role="alert">
                <AlertCircle size={20} />
                <p>{geo.errorMessage}</p>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={geo.requestCurrentLocation}
                >
                  <Crosshair size={14} />
                  위치 다시 확인
                </button>
              </div>
            )}

          {/* Loading state */}
          {home &&
            (geo.status === 'locating' || routesLoading) &&
            routes.length === 0 && (
              <div className="state-card" role="status">
                <Loader2 size={22} className="spin" color="#1e56f0" />
                <p>
                  {geo.status === 'locating'
                    ? '현재 GPS 위치를 찾고 있습니다...'
                    : `${home.label}까지 가는 대중교통 경로를 계산하고 있습니다...`}
                </p>
              </div>
            )}

          {/* Route Error */}
          {routeError && (
            <div className="state-card is-error" role="alert">
              <AlertCircle size={20} />
              <p>{routeError}</p>
              <button
                type="button"
                className="secondary-btn"
                onClick={retryRoutes}
              >
                <RefreshCw size={14} />
                다시 탐색
              </button>
              {externalMapsUrl && (
                <a
                  href={externalMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="external-map-btn"
                >
                  Google 지도에서 경로 보기
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          )}

          {/* Route Alternatives */}
          {routes.length > 0 && (
            <div className="routes-list" role="list" aria-label="추천 대중교통 경로">
              {routes.map(route => (
                <RouteCard
                  key={route.id}
                  route={route}
                  isSelected={route.index === selectedRoute?.index}
                  isFastest={route.durationMillis === fastestDuration}
                  onSelect={() => {
                    setSelectedRouteIndex(route.index);
                    setFitNonce(n => n + 1);
                  }}
                />
              ))}
            </div>
          )}

          {/* Step-by-Step Detailed Guide */}
          {home && selectedRoute && (
            <div className="steps-section">
              <h2 className="section-heading">
                <span>상세 이동 안내</span>
                <span>각 구간을 눌러 지도에서 보기</span>
              </h2>
              <RouteStepsTimeline
                route={selectedRoute}
                home={home}
                activeStepIndex={activeStepIndex}
                onFocusLocation={handleFocusLocation}
              />
            </div>
          )}
        </div>
      </section>

      {/* Home Registration / Settings Modal */}
      <HomeSettingsModal
        isOpen={isSettingsOpen}
        isRequired={!home}
        currentHome={home}
        onSave={saveHome}
        onClear={clearHome}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}

export default function App() {
  if (!API_KEY) {
    return <ApiKeySetup />;
  }

  return (
    <APIProvider
      apiKey={API_KEY}
      libraries={['places', 'routes', 'marker']}
      language="ko"
      region="KR"
    >
      <GoHomeWorkspace />
    </APIProvider>
  );
}
