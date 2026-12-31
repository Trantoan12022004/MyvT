import React, { useMemo, useState } from 'react';
import { Crosshair, ExternalLink, Info, MapPin, Navigation } from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout, DorayakiRating } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { buildDirectionsUrl, GpsStatus } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { Spot } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface MapScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
}

const RADIUS_OPTIONS: Array<number | null> = [null, 1, 2, 3, 5, 10];

// Tạo URL Google Maps Embed chính chủ (0 đồng, không cần API key, đầy đủ tên đường & quán Việt Nam)
function buildGoogleMapsEmbedUrl(spot: Spot | null, userCoords: GeoPoint | null): string {
  if (spot) {
    const query =
      spot.lat !== null && spot.lng !== null
        ? `${spot.lat},${spot.lng}`
        : `${spot.name} ${spot.address}`.trim();
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&hl=vi&z=16&output=embed`;
  }
  if (userCoords) {
    return `https://maps.google.com/maps?q=${userCoords.lat},${userCoords.lng}&hl=vi&z=15&output=embed`;
  }
  return 'https://maps.google.com/maps?q=Vietnam&hl=vi&z=6&output=embed';
}

// 04 · Màn hình Bản đồ Google Maps chính chủ kèm bộ lọc bán kính & chỉ đường 1 chạm
export const MapScreen: React.FC<MapScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onOpenDetail,
}) => {
  const { spots } = useSpots();
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);

  const selectedSpot = useMemo(
    () => (selectedSpotId ? spots.find((s) => s.id === selectedSpotId) ?? null : null),
    [spots, selectedSpotId]
  );

  // Danh sách quán lọc theo bán kính hiện tại, xếp từ gần nhất đến xa nhất
  const rankedSpots = useMemo(() => {
    return spots
      .map((spot) => {
        const distanceKm =
          userCoords && spot.lat !== null && spot.lng !== null
            ? haversineDistanceKm(userCoords, { lat: spot.lat, lng: spot.lng })
            : null;
        return { spot, distanceKm };
      })
      .filter(({ distanceKm }) => {
        if (radiusKm === null) return true;
        return distanceKm !== null && distanceKm <= radiusKm;
      })
      .sort((a, b) => {
        const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
  }, [spots, userCoords, radiusKm]);

  const embedUrl = useMemo(
    () => buildGoogleMapsEmbedUrl(selectedSpot, userCoords),
    [selectedSpot, userCoords]
  );

  const externalMapUrl = selectedSpot
    ? buildDirectionsUrl(
        selectedSpot.lat,
        selectedSpot.lng,
        `${selectedSpot.name} ${selectedSpot.address}`.trim(),
        userCoords
      )
    : userCoords
    ? `https://www.google.com/maps/search/?api=1&query=${userCoords.lat},${userCoords.lng}`
    : 'https://www.google.com/maps';

  const handleMyLocation = () => {
    setSelectedSpotId(null);
    onLocate();
  };

  const headerNode = (
    <div className="space-y-2 py-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={DORAEMON_ASSETS.takeCopter}
            alt={STRINGS.map.title}
            className="w-9 h-9 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-base font-black text-doraemon-ink leading-tight truncate">
              {STRINGS.map.title}
            </h1>
            <p className="text-[11px] font-bold text-doraemon-muted truncate">
              {locationLabel || STRINGS.map.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleMyLocation}
          aria-label={STRINGS.map.recenterAria}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-doraemon-blue text-white text-[11px] font-extrabold shadow-sm active:scale-95 shrink-0"
        >
          <Crosshair className={`w-3.5 h-3.5 ${gpsStatus === 'locating' ? 'animate-spin' : ''}`} />
          <span>{STRINGS.map.myLocationBtn}</span>
        </button>
      </div>

      {/* Hàng chip lọc bán kính */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {RADIUS_OPTIONS.map((km) => (
          <BaseChip
            key={km === null ? 'all' : km}
            active={radiusKm === km}
            onClick={() => setRadiusKm(km)}
          >
            {km === null
              ? STRINGS.random.radiusAll
              : `${STRINGS.map.radiusFilterPrefix} ${km} ${STRINGS.random.radiusKmSuffix}`}
          </BaseChip>
        ))}
      </div>
    </div>
  );

  return (
    <BaseScreenLayout header={headerNode}>
      <div className="space-y-3 mt-1">
        {!userCoords && gpsStatus !== 'locating' && (
          <div
            onClick={handleMyLocation}
            className="cursor-pointer rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-doraemon-dorayaki"
          >
            {STRINGS.home.gpsRequiredHint}
          </div>
        )}

        {/* Khung Google Maps chính chủ (tiếng Việt, miễn phí 0 đồng, không lỗi tile) */}
        <div className="relative rounded-3xl overflow-hidden border-2 border-white shadow-card bg-doraemon-blue-soft">
          <iframe
            key={embedUrl}
            title={STRINGS.map.title}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-[42dvh] min-h-[280px] border-0"
          />

          <a
            href={externalMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-doraemon-blue text-xs font-extrabold shadow-md border border-doraemon-border"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{STRINGS.map.openGoogleMapsBtn}</span>
          </a>
        </div>

        {/* Thẻ thao tác nhanh cho quán đang chọn trên Google Maps */}
        {selectedSpot && (
          <BaseCard padding="sm" tone="blue">
            <div className="flex gap-3 items-center">
              <img
                src={resolveSpotImage(selectedSpot).src}
                alt={selectedSpot.name}
                className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-white"
              />
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-black text-doraemon-ink truncate">
                  {selectedSpot.name}
                </h2>
                <p className="text-[11px] font-semibold text-doraemon-muted truncate">
                  {selectedSpot.address || STRINGS.detail.addressEmpty}
                </p>
                <div className="flex gap-1.5 mt-2">
                  <a
                    href={buildDirectionsUrl(
                      selectedSpot.lat,
                      selectedSpot.lng,
                      `${selectedSpot.name} ${selectedSpot.address}`.trim(),
                      userCoords
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1"
                  >
                    <BaseButton
                      type="button"
                      variant="primary"
                      size="sm"
                      fullWidth
                      leftIcon={<Navigation className="w-3.5 h-3.5" />}
                    >
                      {STRINGS.map.directionsBtn}
                    </BaseButton>
                  </a>

                  {selectedSpot.tiktokUrl && (
                    <a href={selectedSpot.tiktokUrl} target="_blank" rel="noopener noreferrer">
                      <BaseButton
                        type="button"
                        variant="dark"
                        size="sm"
                        leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                      >
                        {STRINGS.map.tiktokBtn}
                      </BaseButton>
                    </a>
                  )}

                  <BaseButton
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Info className="w-3.5 h-3.5" />}
                    onClick={() => onOpenDetail(selectedSpot)}
                  >
                    {STRINGS.map.detailBtn}
                  </BaseButton>
                </div>
              </div>
            </div>
          </BaseCard>
        )}

        {/* Danh sách quán trong khu vực: bấm quán nào Google Maps ghim thẳng quán đó */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-black uppercase tracking-wide text-doraemon-muted">
              {STRINGS.map.nearbyListTitle} ({rankedSpots.length})
            </h2>
          </div>

          {rankedSpots.length === 0 ? (
            <BaseCard padding="sm" className="text-center text-xs font-bold text-doraemon-muted">
              {STRINGS.map.emptyInRadius}
            </BaseCard>
          ) : (
            <div className="space-y-2">
              {rankedSpots.map(({ spot, distanceKm }) => {
                const isSelected = selectedSpot?.id === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setSelectedSpotId(spot.id)}
                    className={`w-full text-left p-2.5 rounded-2xl border transition-all flex items-center gap-3 active:scale-[0.99] ${
                      isSelected
                        ? 'bg-doraemon-blue-soft border-doraemon-blue shadow-sm'
                        : 'bg-white border-doraemon-border'
                    }`}
                  >
                    <img
                      src={resolveSpotImage(spot).src}
                      alt={spot.name}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-doraemon-border"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-doraemon-ink truncate">
                          {spot.name}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shrink-0 ${
                            spot.status === 'visited' ? 'bg-doraemon-green' : 'bg-doraemon-pink'
                          }`}
                        >
                          {spot.status === 'visited'
                            ? STRINGS.badges.visited
                            : STRINGS.badges.wishlist}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-[11px] text-doraemon-muted truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-doraemon-blue shrink-0" />
                          <span>{spot.address || STRINGS.detail.addressEmpty}</span>
                        </p>
                        {distanceKm !== null && (
                          <span className="text-[11px] font-black text-doraemon-blue shrink-0">
                            {formatDistanceKm(distanceKm)}
                          </span>
                        )}
                      </div>
                      {spot.overallRating > 0 && (
                        <div className="mt-1">
                          <DorayakiRating value={spot.overallRating} size="sm" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </BaseScreenLayout>
  );
};
