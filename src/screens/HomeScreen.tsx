import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Link2,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout } from '@/base';
import { Pocket4DRandomModal } from '@/components/Pocket4DRandomModal';
import {
  DEFAULT_POCKET_FILTER,
  detectMealPreset,
  MEAL_PRESET_CATEGORIES,
  MealPresetKey,
  PocketFilterModal,
  PocketFilterState,
} from '@/components/PocketFilterModal';
import { SpotCard } from '@/components/SpotCard';
import { useSession } from '@/context/SessionContext';
import { useSpots } from '@/context/SpotsContext';
import { GpsStatus } from '@/hooks/useGeolocation';
import { enablePushNotifications, getPushState, PushState } from '@/services/pushClient';
import { FoodCategory, getSpotDomain, Spot, SpotStatus } from '@/types/models';
import { stopAllDoraemonAudio } from '@/utils/doraemonAudio';
import {
  filterRandomCandidates,
  GeoPoint,
  haversineDistanceKm,
} from '@/utils/radiusRandomizer';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';

interface HomeScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onSelectSpot: (spot: Spot) => void;
  onOpenAddWithUrl: (url?: string) => void;
}

const SUPPORTED_CLIPBOARD_URL_REGEX =
  /https?:\/\/(?:[\w-]+\.)?(?:tiktok\.com|threads\.com|threads\.net|facebook\.com|fb\.watch|instagram\.com|maps\.app\.goo\.gl)\/[^\s]+/i;
const SOUND_PREF_KEY = 'myvt_door_sound_v1';

// 01 · Tab Túi Thần Kỳ (Ăn uống) — Kho quán ăn + Hiệu ứng Rút Túi 4D anime Doraemon
export const HomeScreen: React.FC<HomeScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onSelectSpot,
  onOpenAddWithUrl,
}) => {
  const { session } = useSession();
  const { spots, isSyncing, refreshNow, seedSampleSpots } = useSpots();

  const [statusTab, setStatusTab] = useState<SpotStatus>('wishlist');
  const [selectedCategory, setSelectedCategory] = useState<FoodCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'nearest'>('newest');
  const [clipboardUrl, setClipboardUrl] = useState('');
  const [pushState, setPushState] = useState<PushState>('subscribed');
  const [hidePushBanner, setHidePushBanner] = useState(false);

  const [isPocketModalOpen, setIsPocketModalOpen] = useState(false);
  const [isPocketFilterOpen, setIsPocketFilterOpen] = useState(false);
  const [pocketFilter, setPocketFilter] = useState<PocketFilterState>(DEFAULT_POCKET_FILTER);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    void getPushState().then(setPushState);
  }, []);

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

  const handleEnablePushQuick = async () => {
    try {
      const next = await enablePushNotifications(session?.displayName || 'MyvT');
      setPushState(next);
    } catch {
      // Người dùng có thể thử lại trong tab Nhật ký
    }
  };

  // Tự kiểm tra link TikTok / Threads / FB / Maps trong clipboard
  useEffect(() => {
    const checkClipboard = async () => {
      if (!navigator.clipboard?.readText) return;
      try {
        const text = await navigator.clipboard.readText();
        const match = text.match(SUPPORTED_CLIPBOARD_URL_REGEX);
        if (match) {
          setClipboardUrl(match[0]);
        }
      } catch {
        // Trình duyệt yêu cầu thao tác mới cho đọc clipboard -> bỏ qua êm ái
      }
    };

    void checkClipboard();
    window.addEventListener('focus', checkClipboard);
    return () => window.removeEventListener('focus', checkClipboard);
  }, []);

  // Chỉ lấy danh sách quán ăn thuộc lĩnh vực 'food'
  const foodSpots = useMemo(() => spots.filter((s) => getSpotDomain(s) === 'food'), [spots]);

  const wishlistCount = useMemo(
    () => foodSpots.filter((s) => s.status === 'wishlist').length,
    [foodSpots]
  );
  const visitedCount = useMemo(
    () => foodSpots.filter((s) => s.status === 'visited').length,
    [foodSpots]
  );

  // Ứng viên để Rút Túi 4D lọc chính xác theo bán kính, loại bữa (món chính/tráng miệng/ăn vặt/đồ uống), trạng thái & giá
  const pocketCandidates = useMemo(() => {
    return filterRandomCandidates(foodSpots, {
      center: userCoords,
      radiusKm: pocketFilter.radiusKm,
      mode: pocketFilter.mode,
      status: pocketFilter.status,
      categories: pocketFilter.categories,
      priceTier: pocketFilter.priceTier,
      avoidRecentDays: pocketFilter.avoidRecent ? 7 : 0,
    });
  }, [foodSpots, userCoords, pocketFilter]);

  const activeMealPreset = useMemo(
    () => detectMealPreset(pocketFilter.categories),
    [pocketFilter.categories]
  );

  const applyQuickMealPreset = (preset: Exclude<MealPresetKey, 'custom'>) => {
    setPocketFilter((prev) => ({
      ...prev,
      categories: [...MEAL_PRESET_CATEGORIES[preset]],
    }));
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (pocketFilter.radiusKm !== null) {
      parts.push(`≤ ${pocketFilter.radiusKm} ${STRINGS.random.radiusKmSuffix}`);
    } else {
      parts.push(STRINGS.pocketFilter.radiusAllLabel);
    }
    if (pocketFilter.priceTier !== 'all') {
      parts.push(
        pocketFilter.priceTier === 'budget'
          ? STRINGS.random.priceBudget
          : pocketFilter.priceTier === 'mid'
          ? STRINGS.random.priceMid
          : STRINGS.random.pricePremium
      );
    }
    if (pocketFilter.status !== 'all') {
      parts.push(
        pocketFilter.status === 'visited' ? STRINGS.badges.visited : STRINGS.badges.wishlist
      );
    }
    return parts.join(' • ');
  }, [pocketFilter]);

  // Lọc & sắp xếp danh sách quán ăn 0ms
  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = foodSpots.filter((spot) => {
      if (spot.status !== statusTab) return false;
      if (selectedCategory !== 'all' && spot.category !== selectedCategory) return false;

      if (!q) return true;
      const inName = spot.name.toLowerCase().includes(q);
      const inAddress = spot.address.toLowerCase().includes(q);
      const inTags = spot.tags.some((t) => t.toLowerCase().includes(q));
      const inDishes = spot.dishes.some((d) => d.name.toLowerCase().includes(q));
      return inName || inAddress || inTags || inDishes;
    });

    if (sortBy === 'nearest' && userCoords) {
      return [...list].sort((a, b) => {
        const distA =
          a.lat !== null && a.lng !== null
            ? haversineDistanceKm(userCoords, { lat: a.lat, lng: a.lng })
            : Number.POSITIVE_INFINITY;
        const distB =
          b.lat !== null && b.lng !== null
            ? haversineDistanceKm(userCoords, { lat: b.lat, lng: b.lng })
            : Number.POSITIVE_INFINITY;
        return distA - distB;
      });
    }

    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [foodSpots, statusTab, selectedCategory, searchQuery, sortBy, userCoords]);

  const headerNode = (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-doraemon-blue-soft border-2 border-white shadow-sm flex items-center justify-center shrink-0">
          <img
            src={session ? AVATAR_ASSETS[session.avatar] : DORAEMON_ASSETS.mascot}
            alt={STRINGS.app.name}
            className="w-9 h-9 object-contain"
          />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-black leading-tight text-doraemon-ink">
            {STRINGS.tabs.home}
          </h1>
          <p className="text-xs font-bold text-doraemon-muted truncate">
            {STRINGS.domains.food} • {foodSpots.length} {STRINGS.app.spotCountSuffix}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onLocate}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-doraemon-border text-[11px] font-extrabold text-doraemon-ink shadow-sm active:scale-95 max-w-[132px]"
        >
          <MapPin
            className={`w-3.5 h-3.5 shrink-0 ${
              gpsStatus === 'ready' ? 'text-doraemon-blue' : 'text-doraemon-red'
            } ${gpsStatus === 'locating' ? 'animate-pulse' : ''}`}
          />
          <span className="truncate">
            {gpsStatus === 'locating'
              ? STRINGS.home.gpsLocating
              : gpsStatus === 'ready'
              ? locationLabel || STRINGS.home.gpsActive
              : gpsStatus === 'denied'
              ? STRINGS.home.gpsDenied
              : STRINGS.home.gpsError}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void refreshNow()}
          aria-label={STRINGS.diary.syncNowBtn}
          className="w-8 h-8 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-blue shadow-sm active:scale-95"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <BaseScreenLayout header={headerNode}>
        <div className="space-y-3.5 mt-1">
          {/* Banner nhắc bật thông báo đẩy khi có quán / điểm chơi mới */}
          {pushState === 'unsubscribed' && !hidePushBanner && (
            <div className="rounded-2xl bg-doraemon-yellow-soft border border-doraemon-yellow px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-4 h-4 text-doraemon-dorayaki shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-doraemon-ink truncate">
                    {STRINGS.home.pushBannerTitle}
                  </p>
                  <p className="text-[11px] text-doraemon-muted truncate">
                    {STRINGS.home.pushBannerSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <BaseButton
                  type="button"
                  variant="yellow"
                  size="sm"
                  onClick={() => void handleEnablePushQuick()}
                >
                  {STRINGS.home.pushBannerBtn}
                </BaseButton>
                <button
                  type="button"
                  onClick={() => setHidePushBanner(true)}
                  aria-label={STRINGS.common.close}
                  className="p-1 text-doraemon-muted hover:text-doraemon-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Thẻ Rút Túi Thần Kỳ 4D (Random món ăn với hiệu ứng anime 4 nhịp chuẩn Figma 24:216) */}
          <div className="rounded-3xl bg-gradient-to-br from-[#0096E6] to-[#0072B5] text-white p-4 shadow-comic-blue space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-white/95 p-1.5 shadow-md shrink-0 flex items-center justify-center">
                  <img
                    src={DORAEMON_ASSETS.pocket4d}
                    alt={STRINGS.tabs.home}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-black leading-tight">{STRINGS.home.pocketHeroTitle}</p>
                  <p className="text-[11px] text-[#E0F2FE] font-semibold leading-snug mt-0.5">
                    {STRINGS.home.pocketHeroSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? STRINGS.random.soundOnAria : STRINGS.random.soundOffAria}
                className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0 active:scale-95"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>

            {/* Hàng chip chọn nhanh loại bữa (Món chính / Tráng miệng & Ăn vặt / Đồ uống) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', STRINGS.pocketFilter.mealAll],
                  ['main', `🍜 ${STRINGS.pocketFilter.mealMain}`],
                  ['snack', `🍧 ${STRINGS.pocketFilter.mealDessertSnack}`],
                  ['drink', `🧋 ${STRINGS.pocketFilter.mealDrink}`],
                ] as Array<[Exclude<MealPresetKey, 'custom'>, string]>
              ).map(([presetKey, label]) => {
                const isActive = activeMealPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => applyQuickMealPreset(presetKey)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 transition-all ${
                      isActive ? 'bg-white text-[#0072B5] shadow-sm' : 'bg-white/20 text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Thanh tóm tắt bán kính + nút mở Bộ lọc chi tiết */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#FEF08A] truncate">
                📍 {activeFilterSummary}
              </span>
              <button
                type="button"
                onClick={() => setIsPocketFilterOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-extrabold shrink-0 active:scale-95"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{STRINGS.pocketFilter.filterBtn}</span>
              </button>
            </div>

            {pocketCandidates.length > 0 ? (
              <button
                type="button"
                onClick={() => setIsPocketModalOpen(true)}
                className="w-full py-3 px-4 rounded-2xl bg-[#FFD54F] text-[#1D3557] text-sm font-black shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {STRINGS.home.pocketHeroBtn} ({pocketCandidates.length}{' '}
                  {pocketFilter.mode === 'dish'
                    ? STRINGS.home.dishCountLabel
                    : STRINGS.app.spotCountSuffix}
                  )
                </span>
              </button>
            ) : foodSpots.length > 0 ? (
              <button
                type="button"
                onClick={() => setIsPocketFilterOpen(true)}
                className="w-full py-2.5 px-4 rounded-2xl bg-white/20 text-[#FEF08A] text-xs font-extrabold"
              >
                {STRINGS.pocketFilter.zeroMatchHint}
              </button>
            ) : (
              <p className="text-[11px] font-bold text-[#FEF08A] text-center">
                {STRINGS.home.pocketEmptyHint}
              </p>
            )}
          </div>

          {/* Lối tắt AI đọc mọi link (TikTok, Threads, Facebook, Maps...) */}
          <div
            onClick={() => onOpenAddWithUrl(clipboardUrl || undefined)}
            className="cursor-pointer rounded-3xl bg-doraemon-tiktok text-white p-3.5 flex items-center justify-between gap-3 shadow-comic active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                <Link2 className="w-5 h-5 text-[#25F4EE]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#25F4EE] truncate">
                  {clipboardUrl
                    ? STRINGS.home.clipboardDetectedTitle
                    : STRINGS.home.quickTikTokTitle}
                </p>
                <p className="text-[11px] text-white/80 truncate mt-0.5">
                  {clipboardUrl || STRINGS.home.quickTikTokSubtitle}
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-doraemon-pink text-white text-xs font-extrabold shrink-0">
              {clipboardUrl ? STRINGS.home.clipboardSaveBtn : STRINGS.home.quickTikTokBtn}
            </span>
          </div>

          {/* Thanh tìm kiếm tức thì 0ms */}
          <div className="relative">
            <Search className="w-4 h-4 text-doraemon-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={STRINGS.home.searchPlaceholder}
              className="w-full h-11 pl-10 pr-9 rounded-2xl bg-white border border-doraemon-border focus:border-doraemon-blue focus:outline-none text-sm font-semibold text-doraemon-ink shadow-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={STRINGS.common.close}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-doraemon-muted hover:text-doraemon-ink"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Segmented Tabs Muốn đi / Đã ăn + Nút sắp xếp */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 grid grid-cols-2 p-1 rounded-2xl bg-white border border-doraemon-border shadow-sm">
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
                {STRINGS.badges.visited} ({visitedCount})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSortBy((prev) => (prev === 'newest' ? 'nearest' : 'newest'))}
              className="h-10 px-3 rounded-2xl bg-white border border-doraemon-border inline-flex items-center gap-1.5 text-xs font-extrabold text-doraemon-ink shadow-sm active:scale-95 shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-doraemon-blue" />
              <span>
                {sortBy === 'newest' ? STRINGS.home.sortNewest : STRINGS.home.sortNearest}
              </span>
            </button>
          </div>

          {/* Hàng chip lọc 6 nhóm món ăn */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <BaseChip
              active={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
            >
              {STRINGS.categories.all}
            </BaseChip>
            {FOOD_CATEGORIES.map((category) => (
              <BaseChip
                key={category.id}
                active={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.label}
              </BaseChip>
            ))}
          </div>

          {/* Danh sách thẻ quán ăn */}
          {filteredSpots.length > 0 ? (
            <div className="space-y-3">
              {filteredSpots.map((spot) => (
                <SpotCard
                  key={spot.id}
                  spot={spot}
                  userCoords={userCoords}
                  onSelect={onSelectSpot}
                />
              ))}
            </div>
          ) : foodSpots.length === 0 ? (
            <BaseCard tone="blue" className="text-center py-6 space-y-3">
              <img
                src={DORAEMON_ASSETS.pocket4d}
                alt={STRINGS.tabs.home}
                className="w-20 h-20 object-contain mx-auto"
              />
              <div>
                <h2 className="text-base font-extrabold text-doraemon-ink">
                  {STRINGS.home.emptyTitle}
                </h2>
                <p className="text-xs text-doraemon-muted mt-1 leading-relaxed max-w-[270px] mx-auto">
                  {STRINGS.home.emptyDesc}
                </p>
              </div>
              <BaseButton
                variant="yellow"
                size="sm"
                leftIcon={<Sparkles className="w-4 h-4" />}
                onClick={() => void seedSampleSpots()}
              >
                {STRINGS.home.seedSampleBtn}
              </BaseButton>
            </BaseCard>
          ) : (
            <BaseCard className="text-center py-6 space-y-2">
              <img
                src={DORAEMON_ASSETS.food.other}
                alt={STRINGS.home.emptyFilteredTitle}
                className="w-16 h-16 object-contain mx-auto opacity-80"
              />
              <h2 className="text-sm font-extrabold text-doraemon-ink">
                {STRINGS.home.emptyFilteredTitle}
              </h2>
              <p className="text-xs text-doraemon-muted">{STRINGS.home.emptyFilteredDesc}</p>
            </BaseCard>
          )}
        </div>
      </BaseScreenLayout>

      {/* Bottom Sheet Bộ lọc bán kính, loại bữa & giá trước khi rút Túi 4D */}
      <PocketFilterModal
        open={isPocketFilterOpen}
        filter={pocketFilter}
        matchCount={pocketCandidates.length}
        gpsStatus={gpsStatus}
        locationLabel={locationLabel}
        onChange={setPocketFilter}
        onLocate={onLocate}
        onReset={() => setPocketFilter(DEFAULT_POCKET_FILTER)}
        onStartSpin={() => setIsPocketModalOpen(true)}
        onClose={() => setIsPocketFilterOpen(false)}
      />

      {/* Hoạt cảnh Anime Rút Bảo Bối Túi 4D (chuẩn Figma 24:216) */}
      <Pocket4DRandomModal
        open={isPocketModalOpen}
        candidates={pocketCandidates}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        onClose={() => setIsPocketModalOpen(false)}
        onOpenDetail={onSelectSpot}
        onOpenFilter={() => setIsPocketFilterOpen(true)}
      />
    </>
  );
};
