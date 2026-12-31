import React, { useMemo, useState } from 'react';
import { Crosshair, Plus, Search, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout } from '@/base';
import { MagicDoor3DRandomModal } from '@/components/MagicDoor3DRandomModal';
import { SpotCard } from '@/components/SpotCard';
import { useSpots } from '@/context/SpotsContext';
import { GpsStatus } from '@/hooks/useGeolocation';
import { getSpotDomain, HangoutCategory, Spot, SpotStatus } from '@/types/models';
import { stopAllDoraemonAudio } from '@/utils/doraemonAudio';
import { filterRandomCandidates, GeoPoint } from '@/utils/radiusRandomizer';
import { HANGOUT_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface RandomizerScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
  onOpenAddHangout: (url?: string) => void;
}

const SOUND_PREF_KEY = 'myvt_door_sound_v1';
const RADIUS_PRESETS: Array<number | null> = [5, 15, 30, 60, null];

// 02 · Tab Cánh Cửa Thần Kỳ (Đi chơi) — Kho địa điểm đi chơi + Hiệu ứng Mở Cửa 3D anime Doraemon
export const RandomizerScreen: React.FC<RandomizerScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onOpenDetail,
  onOpenAddHangout,
}) => {
  const { spots } = useSpots();

  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [statusTab, setStatusTab] = useState<SpotStatus | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<HangoutCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [isDoorModalOpen, setIsDoorModalOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (!next) stopAllDoraemonAudio();
      try {
        window.localStorage.setItem(SOUND_PREF_KEY, next ? 'on' : 'off');
      } catch {
        // Bỏ qua lỗi storage
      }
      return next;
    });
  };

  // Lọc toàn bộ địa điểm thuộc lĩnh vực 'hangout' (Đi chơi)
  const hangoutSpots = useMemo(() => spots.filter((s) => getSpotDomain(s) === 'hangout'), [spots]);

  const wishlistCount = useMemo(
    () => hangoutSpots.filter((s) => s.status === 'wishlist').length,
    [hangoutSpots]
  );
  const visitedCount = useMemo(
    () => hangoutSpots.filter((s) => s.status === 'visited').length,
    [hangoutSpots]
  );

  // Ứng viên cho vòng quay Mở Cánh Cửa Thần Kỳ 3D
  const doorCandidates = useMemo(() => {
    const list = filterRandomCandidates(hangoutSpots, {
      center: userCoords,
      radiusKm,
      mode: 'spot',
      status: statusTab,
      categories: selectedCategory === 'all' ? [] : [selectedCategory],
      priceTier: 'all',
      avoidRecentDays: 0,
    });
    return list;
  }, [hangoutSpots, userCoords, radiusKm, statusTab, selectedCategory]);

  // Danh sách hiển thị địa điểm đi chơi theo bộ lọc + tìm kiếm
  const filteredHangouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hangoutSpots
      .filter((spot) => {
        if (statusTab !== 'all' && spot.status !== statusTab) return false;
        if (selectedCategory !== 'all' && spot.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          spot.name.toLowerCase().includes(q) ||
          spot.address.toLowerCase().includes(q) ||
          spot.tags.some((t) => t.toLowerCase().includes(q)) ||
          spot.dishes.some((d) => d.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [hangoutSpots, statusTab, selectedCategory, searchQuery]);

  const headerNode = (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src={DORAEMON_ASSETS.anywhereDoor}
          alt={STRINGS.random.title}
          className="w-10 h-10 object-contain shrink-0"
        />
        <div className="min-w-0">
          <h1 className="text-lg font-black text-doraemon-ink leading-tight truncate">
            {STRINGS.random.title}
          </h1>
          <p className="text-xs font-bold text-doraemon-muted truncate">
            {STRINGS.domains.hangout} • {hangoutSpots.length} {STRINGS.app.hangoutCountSuffix}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundEnabled ? STRINGS.random.soundOnAria : STRINGS.random.soundOffAria}
          className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-sm active:scale-95 ${
            soundEnabled
              ? 'bg-doraemon-yellow-soft border-doraemon-yellow text-doraemon-dorayaki'
              : 'bg-white border-doraemon-border text-doraemon-muted'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onLocate}
          aria-label={STRINGS.map.recenterAria}
          className="w-9 h-9 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-pink shadow-sm active:scale-95"
        >
          <Crosshair className={`w-4 h-4 ${gpsStatus === 'locating' ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <BaseScreenLayout header={headerNode}>
        <div className="space-y-3.5 mt-1">
          {/* Thẻ Hero Mở Cánh Cửa Thần Kỳ 3D (Đi chơi) */}
          <div className="rounded-3xl bg-gradient-to-br from-[#FF6B9D] to-[#D6336C] text-white p-4 shadow-lg space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-white/95 p-1.5 shadow-md shrink-0 flex items-center justify-center">
                <img
                  src={DORAEMON_ASSETS.anywhereDoor}
                  alt={STRINGS.tabs.random}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-base font-black leading-tight">{STRINGS.random.title}</p>
                <p className="text-[11px] text-[#FCE7F3] font-semibold leading-snug mt-0.5">
                  {STRINGS.random.subtitle}
                </p>
              </div>
            </div>

            {/* Chọn nhanh bán kính đi chơi */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {RADIUS_PRESETS.map((preset) => {
                const isActive = radiusKm === preset;
                const label =
                  preset === null
                    ? STRINGS.random.radiusAll
                    : `${preset} ${STRINGS.random.radiusKmSuffix}`;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setRadiusKm(preset)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 transition-all ${
                      isActive ? 'bg-white text-[#D6336C] shadow-sm' : 'bg-white/20 text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {locationLabel && (
              <p className="text-[11px] font-bold text-[#FEF08A]">📍 {locationLabel}</p>
            )}

            {doorCandidates.length > 0 ? (
              <button
                type="button"
                onClick={() => setIsDoorModalOpen(true)}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#FFD54F] text-[#2B103A] text-sm font-black shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {STRINGS.random.openDoorBtn} ({doorCandidates.length}{' '}
                  {STRINGS.random.matchSpotUnit})
                </span>
              </button>
            ) : hangoutSpots.length > 0 && radiusKm !== null ? (
              <button
                type="button"
                onClick={() => setRadiusKm(null)}
                className="w-full py-2.5 px-4 rounded-2xl bg-white/20 text-white text-xs font-extrabold"
              >
                {STRINGS.random.expandRadiusBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAddHangout()}
                className="w-full py-3 px-4 rounded-2xl bg-white text-[#D6336C] text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{STRINGS.random.addHangoutBtn}</span>
              </button>
            )}
          </div>

          {/* Tìm kiếm địa điểm đi chơi */}
          <div className="relative">
            <Search className="w-4 h-4 text-doraemon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={STRINGS.random.searchHangoutPlaceholder}
              className="w-full h-11 pl-10 pr-9 rounded-2xl bg-white border border-doraemon-border focus:border-doraemon-pink focus:outline-none text-sm font-semibold text-doraemon-ink shadow-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={STRINGS.common.close}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-doraemon-muted"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Lọc trạng thái Tất cả / Muốn đi / Đã đi */}
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-white border border-doraemon-border shadow-sm">
            <button
              type="button"
              onClick={() => setStatusTab('all')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                statusTab === 'all' ? 'bg-doraemon-blue text-white shadow-sm' : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.random.statusAll} ({hangoutSpots.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab('wishlist')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                statusTab === 'wishlist'
                  ? 'bg-doraemon-pink text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.badges.wishlist} ({wishlistCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab('visited')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                statusTab === 'visited'
                  ? 'bg-doraemon-green text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.badges.visitedHangout} ({visitedCount})
            </button>
          </div>

          {/* Chip lọc 6 nhóm địa điểm đi chơi */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <BaseChip
              tone="pink"
              active={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
            >
              {STRINGS.hangoutCategories.all}
            </BaseChip>
            {HANGOUT_CATEGORIES.map((item) => (
              <BaseChip
                key={item.id}
                tone="pink"
                active={selectedCategory === item.id}
                onClick={() => setSelectedCategory(item.id)}
              >
                {item.label}
              </BaseChip>
            ))}
          </div>

          {/* Danh sách thẻ địa điểm đi chơi */}
          {filteredHangouts.length > 0 ? (
            <div className="space-y-3">
              {filteredHangouts.map((spot) => (
                <SpotCard
                  key={spot.id}
                  spot={spot}
                  userCoords={userCoords}
                  onSelect={onOpenDetail}
                />
              ))}
            </div>
          ) : (
            <BaseCard tone="pink" className="text-center py-6 space-y-3">
              <img
                src={DORAEMON_ASSETS.anywhereDoor}
                alt={STRINGS.random.title}
                className="w-20 h-20 object-contain mx-auto"
              />
              <div>
                <h2 className="text-base font-extrabold text-doraemon-ink">
                  {STRINGS.random.emptyHangoutTitle}
                </h2>
                <p className="text-xs text-doraemon-muted mt-1 leading-relaxed max-w-[270px] mx-auto">
                  {STRINGS.random.emptyHangoutDesc}
                </p>
              </div>
              <BaseButton
                variant="pink"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => onOpenAddHangout()}
              >
                {STRINGS.random.addHangoutBtn}
              </BaseButton>
            </BaseCard>
          )}
        </div>
      </BaseScreenLayout>

      {/* Hoạt cảnh Anime Mở Cánh Cửa Thần Kỳ 3D (chuẩn Figma 24:261) */}
      <MagicDoor3DRandomModal
        open={isDoorModalOpen}
        candidates={doorCandidates}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        onClose={() => setIsDoorModalOpen(false)}
        onOpenDetail={onOpenDetail}
      />
    </>
  );
};
