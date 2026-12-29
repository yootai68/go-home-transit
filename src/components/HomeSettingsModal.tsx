import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Check,
  Home,
  Loader2,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { SavedHomeLocation } from '../types/transit';
import { toLatLngLiteral } from '../utils/format';

interface HomeSettingsModalProps {
  isOpen: boolean;
  isRequired: boolean;
  currentHome: SavedHomeLocation | null;
  onSave: (home: Omit<SavedHomeLocation, 'savedAt'>) => void;
  onClear: () => void;
  onClose: () => void;
}

export function HomeSettingsModal({
  isOpen,
  isRequired,
  currentHome,
  onSave,
  onClear,
  onClose,
}: HomeSettingsModalProps) {
  const placesLib = useMapsLibrary('places');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [label, setLabel] = useState(currentHome?.label ?? '집');
  const [query, setQuery] = useState('');
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(query, 'ko', 'kr');

  useEffect(() => {
    if (isOpen) {
      setLabel(currentHome?.label ?? '집');
      setQuery('');
      setSelectError(null);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, currentHome?.label]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;

      const prediction = suggestion.placePrediction;
      const placeId = prediction.placeId ?? '';
      setSelectingId(placeId || prediction.text.text);
      setSelectError(null);

      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        const coords = toLatLngLiteral(place.location);
        if (!coords) {
          throw new Error('선택한 장소의 좌표를 가져오지 못했습니다.');
        }

        onSave({
          placeId: place.id || placeId,
          label: label.trim() || '집',
          displayName:
            place.displayName ||
            prediction.mainText?.text ||
            prediction.text.text,
          formattedAddress:
            place.formattedAddress || prediction.text.text,
          location: coords,
        });

        resetSession();
        setQuery('');
        onClose();
      } catch (err: unknown) {
        console.error('Place detail fetch failed:', err);
        setSelectError(
          '선택한 주소를 불러오지 못했습니다. 다른 검색 결과를 선택하거나 잠시 후 다시 시도해주세요.'
        );
      } finally {
        setSelectingId(null);
      }
    },
    [placesLib, label, onSave, resetSession, onClose]
  );

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-settings-title"
      onClick={e => {
        if (!isRequired && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-title-row">
            <span className="modal-icon-badge">
              <Home size={18} />
            </span>
            <div>
              <h2 id="home-settings-title">
                {isRequired ? '우리 집 주소를 등록하세요' : '집 위치 설정'}
              </h2>
              <p className="modal-subtitle">
                한 번 저장하면 앱을 열 때마다 자동으로 귀가 경로를 안내합니다.
              </p>
            </div>
          </div>
          {!isRequired && (
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="닫기"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {currentHome && (
          <div className="saved-home-card">
            <div className="saved-home-info">
              <span className="saved-home-tag">
                <Check size={12} /> 현재 저장됨
              </span>
              <strong>
                {currentHome.label} · {currentHome.displayName}
              </strong>
              <span>{currentHome.formattedAddress}</span>
            </div>
            <button
              type="button"
              className="text-danger-btn"
              onClick={() => {
                onClear();
                resetSession();
              }}
              aria-label="저장된 집 삭제"
            >
              <Trash2 size={15} />
              삭제
            </button>
          </div>
        )}

        <div className="modal-form">
          <label className="field-group">
            <span className="field-label">표시 이름</span>
            <input
              type="text"
              className="text-input"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="예: 집, 우리집, 자취방"
              maxLength={20}
            />
          </label>

          <label className="field-group">
            <span className="field-label">주소 또는 아파트·건물명 검색</span>
            <div className="search-input-wrap">
              <Search size={17} className="search-input-icon" />
              <input
                ref={inputRef}
                type="text"
                className="text-input search-input"
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  setSelectError(null);
                }}
                placeholder="도로명 주소, 지번, 지하철역·건물명 입력"
                autoComplete="off"
              />
              {(isLoading || selectingId) && (
                <Loader2 size={16} className="spin search-spinner" />
              )}
              {query && !isLoading && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setQuery('');
                    resetSession();
                    inputRef.current?.focus();
                  }}
                  aria-label="검색어 지우기"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </label>

          {(error || selectError) && (
            <div className="inline-alert inline-alert-error" role="alert">
              <span>
                {selectError ?? '주소 검색에 실패했습니다. Places API (New) 설정을 확인해주세요.'}
              </span>
              {error && (
                <button type="button" className="retry-link" onClick={retry}>
                  다시 시도
                </button>
              )}
            </div>
          )}

          {suggestions.length > 0 && (
            <ul className="suggestion-list" role="listbox" aria-label="주소 검색 결과">
              {suggestions.map(suggestion => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                const key = pred.placeId || pred.text.text;
                const mainText = pred.mainText?.text || pred.text.text;
                const secondaryText = pred.secondaryText?.text || '';
                const busy = selectingId === key;

                return (
                  <li key={key}>
                    <button
                      type="button"
                      className="suggestion-item"
                      disabled={selectingId !== null}
                      onClick={() => void handleSelectSuggestion(suggestion)}
                    >
                      <span className="suggestion-pin">
                        {busy ? (
                          <Loader2 size={16} className="spin" />
                        ) : (
                          <MapPin size={16} />
                        )}
                      </span>
                      <span className="suggestion-text">
                        <strong>{mainText}</strong>
                        {secondaryText && <small>{secondaryText}</small>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {!isLoading && query.trim().length >= 2 && suggestions.length === 0 && !error && (
            <p className="empty-hint">
              검색 결과가 없습니다. 도로명 주소나 건물명을 조금 더 자세히 입력해보세요.
            </p>
          )}
        </div>

        <p className="modal-legal">
          집 주소는 이 기기의 브라우저에만 저장되며, Google 지도 기능이 통합되어{' '}
          <a
            href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noreferrer"
          >
            Google 지도 최종 사용자 약관
          </a>
          {' 및 '}
          <a
            href="https://policies.google.com/privacy?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noreferrer"
          >
            개인정보처리방침
          </a>
          이 적용됩니다.
        </p>
      </div>
    </div>
  );
}
