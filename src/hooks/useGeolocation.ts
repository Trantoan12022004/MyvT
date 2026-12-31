import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/services/apiClient';
import { GeoPoint } from '@/utils/radiusRandomizer';

export type GpsStatus = 'locating' | 'ready' | 'denied' | 'error';

const LAST_GPS_STORAGE_KEY = 'myvt_last_real_gps_v1';

// Chỉ gửi Tên quán + Địa chỉ quán sang Google Maps để tìm đường (KHÔNG gửi kèm định vị hiện tại)
export function buildDirectionsUrl(spotName: string, address: string): string {
  const destination = [spotName.trim(), address.trim()].filter(Boolean).join(', ');
  const params = new URLSearchParams({
    api: '1',
    destination: destination || 'Vietnam',
  });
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

// Lấy vị trí GPS thật theo 2 tầng (GPS chính xác cao -> Định vị Wi-Fi/mạng) cho trình duyệt/PWA
async function fetchDevicePosition(): Promise<GeoPoint> {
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

// Hook quản lý GPS thật của trình duyệt/PWA (dùng tính khoảng cách km & bán kính Random)
export function useGeolocation() {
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
      try {
        const res = await apiClient.reverseGeocode(nextCoords.lat, nextCoords.lng);
        if (res.label) {
          label = res.label;
        }
      } catch {
        // Giữ tọa độ gọn nếu reverse geocode tạm lỗi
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
  }, []);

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
