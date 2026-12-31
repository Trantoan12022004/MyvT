import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  MapPin,
  Music2,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout } from '@/base';
import { SpotCard } from '@/components/SpotCard';
import { useSession } from '@/context/SessionContext';
import { useSpots } from '@/context/SpotsContext';
import { GpsStatus } from '@/hooks/useGeolocation';
import { enablePushNotifications, getPushState, PushState } from '@/services/pushClient';
import { FoodCategory, Spot, SpotStatus } from '@/types/models';
import { GeoPoint, haversineDistanceKm } from '@/utils/radiusRandomizer';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { AVATAR_ASSETS, DORAEMON_ASSETS } from '@/values/theme';

interface HomeScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onSelectSpot: (spot: Spot) => void;
  onOpenAddWithUrl: (tiktokUrl?: string) => void;
}

const TIKTOK_URL_REGEX = /https?:\/\/(?:[\w-]+\.)?tiktok\.com\/[^\s]+/i;

// 01 · Màn hình Trang chủ (Túi thần kỳ)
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
  const [clipboardTikTokUrl, setClipboardTikTokUrl] = useState('');
  const [pushState, setPushState] = useState<PushState>('subscribed');
  const [hidePushBanner, setHidePushBanner] = useState(false);

  useEffect(() => {
    void getPushState().then(setPushState);
  }, []);

  const handleEnablePushQuick = async () => {
    try {
      const next = await enablePushNotifications(session?.displayName || 'MyvT');
      setPushState(next);
    } catch {
      // Người dùng có thể thử lại trong tab Nhật ký
    }
  };

  // Tự kiểm tra link TikTok trong clipboard khi quay lại ứng dụng (an toàn nếu trình duyệt chặn)
  useEffect(() => {
    const checkClipboard = async () => {
      if (!navigator.clipboard?.readText) return;
      try {
        const text = await navigator.clipboard.readText();
        const match = text.match(TIKTOK_URL_REGEX);
        if (match) {
          setClipboardTikTokUrl(match[0]);
        }
      } catch {
        // Trình duyệt yêu cầu thao tác người dùng mới cho đọc clipboard -> bỏ qua êm ái
      }
    };

    void checkClipboard();
    window.addEventListener('focus', checkClipboard);
    return () => window.removeEventListener('focus', checkClipboard);
  }, []);

  const wishlistCount = useMemo(
    () => spots.filter((s) => s.status === 'wishlist').length,
    [spots]
  );
  const visitedCount = useMemo(
    () => spots.filter((s) => s.status === 'visited').length,
    [spots]
  );

  // Lọc và sắp xếp client-side tức thì 0ms
  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = spots.filter((spot) => {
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
  }, [spots, statusTab, selectedCategory, searchQuery, sortBy, userCoords]);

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
            {STRINGS.app.name}
          </h1>
          <p className="text-xs font-bold text-doraemon-muted truncate">
            {STRINGS.tabs.home} • {spots.length} {STRINGS.app.spotCountSuffix}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onLocate}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-doraemon-border text-[11px] font-extrabold text-doraemon-ink shadow-sm active:scale-95 max-w-[140px]"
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
    <BaseScreenLayout header={headerNode}>
      <div className="space-y-3.5 mt-1">
        {/* Banner nhắc bật thông báo đẩy khi có quán/món mới (chỉ hiện nếu chưa bật) */}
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

        {/* Banner tự nhận diện link TikTok từ Clipboard hoặc lối tắt dán link nhanh */}
        <div
          onClick={() => onOpenAddWithUrl(clipboardTikTokUrl || undefined)}
          className="cursor-pointer rounded-3xl bg-doraemon-tiktok text-white p-3.5 flex items-center justify-between gap-3 shadow-comic active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
              <Music2 className="w-5 h-5 text-[#25F4EE]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#25F4EE] truncate">
                {clipboardTikTokUrl
                  ? STRINGS.home.clipboardDetectedTitle
                  : STRINGS.home.quickTikTokTitle}
              </p>
              <p className="text-[11px] text-white/80 truncate mt-0.5">
                {clipboardTikTokUrl || STRINGS.home.quickTikTokSubtitle}
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-doraemon-pink text-white text-xs font-extrabold shrink-0">
            {clipboardTikTokUrl ? STRINGS.home.clipboardSaveBtn : STRINGS.home.quickTikTokBtn}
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

        {/* Hàng chip lọc 6 nhóm món trượt ngang */}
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

        {/* Danh sách thẻ quán hoặc trạng thái trống */}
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
        ) : spots.length === 0 ? (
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
  );
};
