import React, { useMemo, useState } from 'react';
import {
  Bike,
  Clock,
  Crosshair,
  ExternalLink,
  MapPin,
  Navigation,
  Sparkles,
} from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout, DorayakiRating } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { buildDirectionsUrl, GpsStatus } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { getSpotDomain, Spot, SpotCategory, SpotDomain } from '@/types/models';
import { formatDistanceKm, GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { getCategoryMeta } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface MapScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
}

type TimeMoodKey = 'all' | 'morning' | 'lunch' | 'afternoon' | 'evening';

interface MoodConfig {
  key: TimeMoodKey;
  label: string;
  categories: SpotCategory[];
}

const TIME_MOODS: MoodConfig[] = [
  { key: 'all', label: STRINGS.map.moodAll, categories: [] },
  { key: 'morning', label: STRINGS.map.moodMorning, categories: ['noodle', 'rice', 'drink', 'cafe_view'] },
  { key: 'lunch', label: STRINGS.map.moodLunch, categories: ['rice', 'noodle'] },
  { key: 'afternoon', label: STRINGS.map.moodAfternoon, categories: ['drink', 'snack', 'park', 'checkin', 'cafe_view', 'entertainment'] },
  { key: 'evening', label: STRINGS.map.moodEvening, categories: ['hotpot', 'noodle', 'rice', 'snack', 'camping', 'entertainment', 'checkin'] },
];

// Gợi ý khung giờ hiện tại trong ngày
function detectCurrentMoodKey(): TimeMoodKey {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 14) return 'lunch';
  if (hour >= 14 && hour < 17) return 'afternoon';
  return 'evening';
}

// Ước lượng phút chạy xe máy trong nội đô (~22 km/h)
function estimateMotorbikeMinutes(distanceKm: number): number {
  return Math.max(2, Math.round((distanceKm / 22) * 60));
}

interface RankedSpot {
  spot: Spot;
  distanceKm: number | null;
}

// 04 · Tab Chong Chóng Tre — Radar Ẩm Thực Gần Đây (không dùng iframe bản đồ tốn diện tích)
export const MapScreen: React.FC<MapScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onOpenDetail,
}) => {
  const { spots } = useSpots();
  const autoMoodKey = useMemo(() => detectCurrentMoodKey(), []);
  const [domainFilter, setDomainFilter] = useState<SpotDomain | 'all'>('all');
  const [selectedMood, setSelectedMood] = useState<TimeMoodKey>('all');

  const activeMood = useMemo(
    () => TIME_MOODS.find((m) => m.key === selectedMood) ?? TIME_MOODS[0],
    [selectedMood]
  );

  // Tính khoảng cách thật và lọc theo lĩnh vực (Tất cả / Ăn uống / Đi chơi) + khung giờ
  const rankedSpots = useMemo<RankedSpot[]>(() => {
    return spots
      .filter((spot) => {
        if (domainFilter !== 'all' && getSpotDomain(spot) !== domainFilter) return false;
        if (activeMood.categories.length === 0) return true;
        return activeMood.categories.includes(spot.category);
      })
      .map((spot) => {
        const distanceKm =
          userCoords && spot.lat !== null && spot.lng !== null
            ? haversineDistanceKm(userCoords, { lat: spot.lat, lng: spot.lng })
            : null;
        return { spot, distanceKm };
      })
      .sort((a, b) => {
        const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
  }, [spots, userCoords, activeMood, domainFilter]);

  // Top 3 quán Muốn đi sát bên bạn nhất
  const topNearestWishlist = useMemo(() => {
    return rankedSpots
      .filter((item) => item.spot.status === 'wishlist' && item.distanceKm !== null)
      .slice(0, 3);
  }, [rankedSpots]);

  // Gom nhóm thành các vòng khoảng cách trực quan
  const zones = useMemo(() => {
    const walk: RankedSpot[] = [];
    const near: RankedSpot[] = [];
    const city: RankedSpot[] = [];
    const far: RankedSpot[] = [];
    const noCoords: RankedSpot[] = [];

    for (const item of rankedSpots) {
      if (item.distanceKm === null) {
        noCoords.push(item);
      } else if (item.distanceKm < 1.5) {
        walk.push(item);
      } else if (item.distanceKm <= 4) {
        near.push(item);
      } else if (item.distanceKm <= 10) {
        city.push(item);
      } else {
        far.push(item);
      }
    }

    return [
      { id: 'walk', title: STRINGS.map.zoneWalkTitle, tone: 'text-doraemon-green', items: walk },
      { id: 'near', title: STRINGS.map.zoneNearTitle, tone: 'text-doraemon-blue', items: near },
      { id: 'city', title: STRINGS.map.zoneCityTitle, tone: 'text-doraemon-pink-dark', items: city },
      { id: 'far', title: STRINGS.map.zoneFarTitle, tone: 'text-doraemon-dorayaki', items: far },
      { id: 'none', title: STRINGS.map.zoneNoCoordsTitle, tone: 'text-doraemon-muted', items: noCoords },
    ].filter((z) => z.items.length > 0);
  }, [rankedSpots]);

  const headerNode = (
    <div className="space-y-2 py-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={DORAEMON_ASSETS.takeCopter}
            alt={STRINGS.map.title}
            className="w-10 h-10 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-lg font-black text-doraemon-ink leading-tight truncate">
              {STRINGS.map.title}
            </h1>
            <p className="text-xs font-bold text-doraemon-muted truncate">
              {locationLabel || STRINGS.map.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLocate}
          aria-label={STRINGS.map.recenterAria}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-doraemon-blue text-white text-[11px] font-extrabold shadow-sm active:scale-95 shrink-0"
        >
          <Crosshair className={`w-3.5 h-3.5 ${gpsStatus === 'locating' ? 'animate-spin' : ''}`} />
          <span>{STRINGS.map.myLocationBtn}</span>
        </button>
      </div>

      {/* Bộ lọc lĩnh vực: Tất cả / Ăn uống / Đi chơi */}
      <div className="grid grid-cols-3 p-1 rounded-2xl bg-white border border-doraemon-border shadow-sm">
        <button
          type="button"
          onClick={() => setDomainFilter('all')}
          className={`py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
            domainFilter === 'all' ? 'bg-doraemon-ink text-white shadow-sm' : 'text-doraemon-muted'
          }`}
        >
          {STRINGS.domains.all}
        </button>
        <button
          type="button"
          onClick={() => setDomainFilter('food')}
          className={`py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
            domainFilter === 'food' ? 'bg-doraemon-blue text-white shadow-sm' : 'text-doraemon-muted'
          }`}
        >
          🎒 {STRINGS.domains.food}
        </button>
        <button
          type="button"
          onClick={() => setDomainFilter('hangout')}
          className={`py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
            domainFilter === 'hangout'
              ? 'bg-doraemon-pink text-white shadow-sm'
              : 'text-doraemon-muted'
          }`}
        >
          🚪 {STRINGS.domains.hangout}
        </button>
      </div>

      {/* Thanh chọn khung giờ / tâm trạng ăn uống */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {TIME_MOODS.map((mood) => {
          const isAuto = mood.key === autoMoodKey;
          return (
            <BaseChip
              key={mood.key}
              tone={isAuto ? 'pink' : 'blue'}
              active={selectedMood === mood.key}
              leftIcon={isAuto ? <Clock className="w-3 h-3" /> : undefined}
              onClick={() => setSelectedMood(mood.key)}
            >
              {mood.label}
              {isAuto ? ` • ${STRINGS.map.moodAutoBadge}` : ''}
            </BaseChip>
          );
        })}
      </div>
    </div>
  );

  return (
    <BaseScreenLayout header={headerNode}>
      <div className="space-y-4 mt-1">
        {!userCoords && gpsStatus !== 'locating' && (
          <div
            onClick={onLocate}
            className="cursor-pointer rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-doraemon-dorayaki"
          >
            {STRINGS.home.gpsRequiredHint}
          </div>
        )}

        {/* Top 3 quán Muốn đi sát bên bạn nhất (trượt ngang chọn nhanh 1 chạm) */}
        {topNearestWishlist.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 px-1">
              <Sparkles className="w-4 h-4 text-doraemon-pink" />
              <h2 className="text-xs font-black uppercase tracking-wide text-doraemon-ink">
                {STRINGS.map.topNearestTitle}
              </h2>
            </div>

            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {topNearestWishlist.map(({ spot, distanceKm }) => (
                <div
                  key={spot.id}
                  onClick={() => onOpenDetail(spot)}
                  className="cursor-pointer w-[230px] shrink-0 rounded-3xl bg-white border border-doraemon-pink/30 shadow-card overflow-hidden active:scale-[0.98] transition-transform"
                >
                  <div className="relative h-28 bg-doraemon-blue-soft">
                    <img
                      src={resolveSpotImage(spot).src}
                      alt={spot.name}
                      className="w-full h-full object-cover"
                    />
                    {distanceKm !== null && (
                      <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-doraemon-ink/85 text-white text-[11px] font-black">
                        {formatDistanceKm(distanceKm)}
                      </span>
                    )}
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/95 text-doraemon-blue text-[10px] font-extrabold inline-flex items-center gap-1">
                      <Bike className="w-3 h-3" />
                      {distanceKm !== null
                        ? `${STRINGS.map.motorbikeMinPrefix}${estimateMotorbikeMinutes(distanceKm)} ${STRINGS.map.motorbikeMinSuffix}`
                        : getCategoryMeta(spot.category).label}
                    </span>
                  </div>
                  <div className="p-3 space-y-2">
                    <div>
                      <p className="text-sm font-black text-doraemon-ink truncate">{spot.name}</p>
                      <p className="text-[11px] text-doraemon-muted truncate mt-0.5">
                        {spot.address || STRINGS.detail.addressEmpty}
                      </p>
                    </div>
                    <a
                      href={buildDirectionsUrl(spot.address, spot.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="block"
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
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Danh sách gom nhóm theo vòng khoảng cách */}
        {zones.length === 0 ? (
          <BaseCard tone="blue" className="text-center py-6 space-y-2">
            <img
              src={DORAEMON_ASSETS.takeCopter}
              alt={STRINGS.map.title}
              className="w-16 h-16 object-contain mx-auto"
            />
            <h2 className="text-sm font-extrabold text-doraemon-ink">
              {spots.length === 0 ? STRINGS.map.emptyAllTitle : STRINGS.map.moodAll}
            </h2>
            <p className="text-xs text-doraemon-muted max-w-[260px] mx-auto">
              {spots.length === 0 ? STRINGS.map.emptyAllDesc : STRINGS.map.emptyMoodDesc}
            </p>
            {selectedMood !== 'all' && (
              <BaseButton size="sm" variant="outline" onClick={() => setSelectedMood('all')}>
                {STRINGS.map.moodAll}
              </BaseButton>
            )}
          </BaseCard>
        ) : (
          <div className="space-y-4">
            {zones.map((zone) => (
              <section key={zone.id} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className={`text-xs font-black uppercase tracking-wide ${zone.tone}`}>
                    {zone.title}
                  </h2>
                  <span className="text-[11px] font-extrabold text-doraemon-muted">
                    {zone.items.length} {STRINGS.app.spotCountSuffix}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {zone.items.map(({ spot, distanceKm }) => (
                    <BaseCard
                      key={spot.id}
                      interactive
                      padding="sm"
                      onClick={() => onOpenDetail(spot)}
                      className="space-y-2.5"
                    >
                      <div className="flex gap-3">
                        <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 bg-doraemon-blue-soft border border-doraemon-border">
                          <img
                            src={resolveSpotImage(spot).src}
                            alt={spot.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white ${
                              spot.status === 'visited' ? 'bg-doraemon-green' : 'bg-doraemon-pink'
                            }`}
                          >
                            {spot.status === 'visited'
                              ? STRINGS.badges.visited
                              : STRINGS.badges.wishlist}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-black text-doraemon-ink truncate">
                              {spot.name}
                            </h3>
                            {distanceKm !== null && (
                              <span className="text-xs font-black text-doraemon-blue shrink-0">
                                {formatDistanceKm(distanceKm)}
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-doraemon-muted truncate mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-doraemon-blue shrink-0" />
                            <span>{spot.address || STRINGS.detail.addressEmpty}</span>
                          </p>

                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              {distanceKm !== null && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-doraemon-blue-soft text-doraemon-blue text-[10px] font-extrabold">
                                  <Bike className="w-3 h-3" />
                                  {STRINGS.map.motorbikeMinPrefix}
                                  {estimateMotorbikeMinutes(distanceKm)}{' '}
                                  {STRINGS.map.motorbikeMinSuffix}
                                </span>
                              )}
                              {spot.dishes[0] && (
                                <span className="text-[11px] font-bold text-doraemon-dorayaki truncate">
                                  {spot.dishes[0].name}
                                </span>
                              )}
                            </div>
                            {spot.overallRating > 0 && (
                              <DorayakiRating value={spot.overallRating} size="sm" />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 2 nút hành động nhanh 1 chạm ngay trên thẻ */}
                      <div
                        className="flex gap-2 pt-2 border-t border-doraemon-border/60"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <a
                          href={buildDirectionsUrl(spot.address, spot.name)}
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

                        {spot.tiktokUrl && (
                          <a href={spot.tiktokUrl} target="_blank" rel="noopener noreferrer">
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
                      </div>
                    </BaseCard>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </BaseScreenLayout>
  );
};
