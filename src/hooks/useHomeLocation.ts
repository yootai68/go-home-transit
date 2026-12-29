import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { SavedHomeLocation } from '../types/transit';
import { isHomeCacheExpired, toLatLngLiteral } from '../utils/format';

const STORAGE_KEY = 'go_home_transit_saved_home_v1';

function readStoredHome(): SavedHomeLocation | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedHomeLocation>;
    if (
      typeof parsed.placeId === 'string' &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.formattedAddress === 'string' &&
      parsed.location &&
      typeof parsed.location.lat === 'number' &&
      typeof parsed.location.lng === 'number' &&
      typeof parsed.savedAt === 'string'
    ) {
      return {
        placeId: parsed.placeId,
        label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim() : '집',
        displayName: parsed.displayName,
        formattedAddress: parsed.formattedAddress,
        location: { lat: parsed.location.lat, lng: parsed.location.lng },
        savedAt: parsed.savedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredHome(home: SavedHomeLocation | null): void {
  try {
    if (!home) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(home));
    }
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

/**
 * Persists the user's saved Home destination and automatically refreshes coordinates
 * from Places API (New) if the cached lat/lng is older than 30 consecutive days
 * (Google Maps Service Specific Terms compliance).
 */
export function useHomeLocation() {
  const placesLib = useMapsLibrary('places');
  const [home, setHome] = useState<SavedHomeLocation | null>(() => readStoredHome());
  const refreshedPlaceIdRef = useRef<string | null>(null);

  const saveHome = useCallback((next: Omit<SavedHomeLocation, 'savedAt'>) => {
    const record: SavedHomeLocation = {
      ...next,
      label: next.label.trim() || '집',
      savedAt: new Date().toISOString(),
    };
    refreshedPlaceIdRef.current = record.placeId;
    writeStoredHome(record);
    setHome(record);
  }, []);

  const clearHome = useCallback(() => {
    refreshedPlaceIdRef.current = null;
    writeStoredHome(null);
    setHome(null);
  }, []);

  const placeId = home?.placeId ?? '';
  const savedAt = home?.savedAt ?? '';

  useEffect(() => {
    if (!placesLib || !placeId || !savedAt) return;
    if (!isHomeCacheExpired(savedAt)) return;
    if (refreshedPlaceIdRef.current === placeId) return;

    let cancelled = false;
    refreshedPlaceIdRef.current = placeId;

    const place = new placesLib.Place({ id: placeId });
    place
      .fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      })
      .then(() => {
        if (cancelled) return;
        const freshLocation = toLatLngLiteral(place.location);
        if (!freshLocation) return;
        setHome(prev => {
          if (!prev || prev.placeId !== placeId) return prev;
          const updated: SavedHomeLocation = {
            ...prev,
            displayName: place.displayName || prev.displayName,
            formattedAddress: place.formattedAddress || prev.formattedAddress,
            location: freshLocation,
            savedAt: new Date().toISOString(),
          };
          writeStoredHome(updated);
          return updated;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Failed to refresh expired home place coordinates:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, placeId, savedAt]);

  return {
    home,
    saveHome,
    clearHome,
  };
}
