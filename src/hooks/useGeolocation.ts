import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { apiClient } from '@/services/apiClient';
import { GeoPoint } from '@/utils/radiusRandomizer';

export type GpsStatus = 'locating' | 'ready' | 'denied' | 'error';

const LAST_GPS_STORAGE_KEY = 'myvt_last_real_gps_v1';

// Tạo đường dẫn mở chỉ đường trực tiếp trong Google Maps (từ vị trí thật hiện tại -> quán)
export function buildDirectionsUrl(
  lat: number | null,
  lng: number | null,
  fallbackQuery: string,
  origin?: GeoPoint | null
): string {
  const destination =
    lat !== null && lng !== null ? `${lat},${lng}` : fallbackQuery;

  const params = new URLSearchParams({
    api: '1',
    destination,
    travelmode: 'driving',
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function readCachedRealGps(): { coords: GeoPoint; label: string } | null {
  try {
    const raw = window.localStorage.getItem(LAST_GPS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { coords?: GeoPoint; label?: string };
    if (
      parsed.coords &&
      Number.isFinite(parsed.coords.lat) &&
      Number.isFinite(parsed.coords.lng)
    ) {
      return { coords: parsed.coords, label: parsed.label ?? '' };
    }
  } catch {
    // Bỏ qua nếu không đọc được cache
  }
  return null;
}

function writeCachedRealGps(coords: GeoPoint, label: string) {
  try {
    window.localStorage.setItem(LAST_GPS_STORAGE_KEY, JSON.stringify({ coords, label }));
  } catch {
    // Bỏ qua lỗi quota
  }
}

// Lấy vị trí GPS thật theo 2 tầng (GPS chính xác cao -> Định vị Wi-Fi/mạng) cho cả Android APK & Web/iOS
async function fetchDevicePosition(): Promise<GeoPoint> {
  if (Capacitor.isNativePlatform()) {
    const perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        throw new Error('PERMISSION_DENIED');
      }
    }

    try {
      const highAcc = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30_000,
      });
      return { lat: highAcc.coords.latitude, lng: highAcc.coords.longitude };
    } catch {
      const lowAcc = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60_000,
      });
      return { lat: lowAcc.coords.latitude, lng: lowAcc.coords.longitude };
    }
  }

  const getBrowserPos = (enableHighAccuracy: boolean) =>
    new Promise<GeoPoint>((resolve, reject) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        reject(new Error('UNSUPPORTED'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => reject(err),
        { enableHighAccuracy, timeout: 10000, maximumAge: 30_000 }
      );
    });

  try {
    return await getBrowserPos(true);
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as GeolocationPositionError).code === 1
    ) {
      throw new Error('PERMISSION_DENIED');
    }
    return await getBrowserPos(false);
  }
}

// Hook quản lý GPS thật của thiết bị (không giả Q.1 khi chưa định vị được)
export function useGeolocation(roomKey?: string) {
  const cached = readCachedRealGps();
  const [coords, setCoords] = useState<GeoPoint | null>(() => cached?.coords ?? null);
  const [locationLabel, setLocationLabel] = useState<string>(() => cached?.label ?? '');
  const [status, setStatus] = useState<GpsStatus>(() => (cached ? 'ready' : 'locating'));

  const locate = useCallback(async () => {
    setStatus('locating');
    try {
      const nextCoords = await fetchDevicePosition();
      setCoords(nextCoords);
      setStatus('ready');

      let label = `${nextCoords.lat.toFixed(4)}, ${nextCoords.lng.toFixed(4)}`;
      if (roomKey) {
        try {
          const res = await apiClient.reverseGeocode(roomKey, nextCoords.lat, nextCoords.lng);
          if (res.label) {
            label = res.label;
          }
        } catch {
          // Giữ tọa độ gọn nếu reverse geocode tạm lỗi
        }
      }
      setLocationLabel(label);
      writeCachedRealGps(nextCoords, label);
    } catch (err) {
      const isDenied =
        (err instanceof Error && err.message === 'PERMISSION_DENIED') ||
        (typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as GeolocationPositionError).code === 1);
      setStatus(isDenied ? 'denied' : 'error');
    }
  }, [roomKey]);

  useEffect(() => {
    void locate();
  }, [locate]);

  return {
    coords,
    locationLabel,
    status,
    isLocating: status === 'locating',
    locate,
  };
}
