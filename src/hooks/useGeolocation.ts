import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeolocationState } from '../types/transit';

function mapGeolocationError(error: GeolocationPositionError): {
  status: 'denied' | 'error';
  message: string;
} {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        status: 'denied',
        message:
          '위치 권한이 허용되지 않았습니다. iPhone의 [설정 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트]에서 위치 권한을 허용해주세요.',
      };
    case error.POSITION_UNAVAILABLE:
      return {
        status: 'error',
        message: '현재 GPS 위치 정보를 가져올 수 없습니다. 실외나 Wi-Fi 환경에서 다시 시도해주세요.',
      };
    case error.TIMEOUT:
      return {
        status: 'error',
        message: '위치 확인 시간이 초과되었습니다. 다시 시도해주세요.',
      };
    default:
      return {
        status: 'error',
        message: '위치 확인 중 오류가 발생했습니다.',
      };
  }
}

/**
 * Manages explicit, revocable browser geolocation.
 * Requests current position once on mount and supports toggling live watchPosition tracking.
 */
export function useGeolocation() {
  const watchIdRef = useRef<number | null>(null);
  const [state, setState] = useState<GeolocationState>({
    position: null,
    accuracy: null,
    timestamp: null,
    status: 'idle',
    errorMessage: null,
    isWatching: false,
  });

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setState(prev => (prev.isWatching ? { ...prev, isWatching: false } : prev));
  }, []);

  const requestCurrentLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: '이 브라우저는 위치 서비스(GPS)를 지원하지 않습니다.',
      }));
      return;
    }

    setState(prev => ({
      ...prev,
      status: 'locating',
      errorMessage: null,
    }));

    navigator.geolocation.getCurrentPosition(
      pos => {
        setState(prev => ({
          ...prev,
          position: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
          status: 'ready',
          errorMessage: null,
        }));
      },
      err => {
        const mapped = mapGeolocationError(err);
        setState(prev => ({
          ...prev,
          status: mapped.status,
          errorMessage: mapped.message,
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 15000,
      }
    );
  }, []);

  const startWatching = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: '이 브라우저는 실시간 위치 추적을 지원하지 않습니다.',
      }));
      return;
    }

    if (watchIdRef.current !== null) return;

    setState(prev => ({
      ...prev,
      isWatching: true,
      errorMessage: null,
    }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      pos => {
        setState(prev => ({
          ...prev,
          position: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
          status: 'ready',
          errorMessage: null,
          isWatching: true,
        }));
      },
      err => {
        const mapped = mapGeolocationError(err);
        setState(prev => ({
          ...prev,
          status: mapped.status,
          errorMessage: mapped.message,
          isWatching: false,
        }));
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
    );
  }, []);

  useEffect(() => {
    requestCurrentLocation();
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [requestCurrentLocation]);

  return {
    ...state,
    requestCurrentLocation,
    startWatching,
    stopWatching,
  };
}
