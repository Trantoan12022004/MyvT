import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { BaseButton, BaseCard, BaseChip, BaseScreenLayout } from '@/base';
import { useSpots } from '@/context/SpotsContext';
import { GpsStatus } from '@/hooks/useGeolocation';
import { resolveSpotImage } from '@/services/imageFallback';
import { FoodCategory, Spot, SpotStatus } from '@/types/models';
import {
  playDoraemonDoorMelody,
  playGadgetRevealFanfare,
  playSlotTick,
  stopAllDoraemonAudio,
} from '@/utils/doraemonAudio';
import {
  filterRandomCandidates,
  formatDistanceKm,
  GeoPoint,
  pickRandomCandidate,
  PriceTier,
  RandomCandidate,
  RandomMode,
} from '@/utils/radiusRandomizer';
import { FOOD_CATEGORIES } from '@/values/categories';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';
import { RandomResultModal } from './RandomResultModal';

interface RandomizerScreenProps {
  userCoords: GeoPoint | null;
  locationLabel: string;
  gpsStatus: GpsStatus;
  onLocate: () => void;
  onOpenDetail: (spot: Spot) => void;
}

const SOUND_PREF_KEY = 'myvt_door_sound_v1';
const RADIUS_PRESETS: Array<number | null> = [1, 2, 3, 5, 10, null];
// Nhịp giảm tốc chậm rãi & đều (~3.6 giây quay + 0.9s mở cửa = ~4.5s khớp trọn 2 câu nhạc Doraemon)
const SPIN_STEP_DELAYS_MS = [140, 155, 175, 200, 230, 270, 320, 380, 460, 560, 680];

const PRICE_TIERS: Array<{ id: PriceTier; label: string }> = [
  { id: 'all', label: STRINGS.random.priceAll },
  { id: 'budget', label: STRINGS.random.priceBudget },
  { id: 'mid', label: STRINGS.random.priceMid },
  { id: 'premium', label: STRINGS.random.pricePremium },
];

type DoorStage = 'idle' | 'opening' | 'spinning' | 'revealed';

// 03 · Màn hình Random Món / Quán theo bán kính (Cánh cửa thần kỳ + Hiệu ứng mở cửa 3D + Quay món + Nhạc Doraemon)
export const RandomizerScreen: React.FC<RandomizerScreenProps> = ({
  userCoords,
  locationLabel,
  gpsStatus,
  onLocate,
  onOpenDetail,
}) => {
  const { spots } = useSpots();
  const timersRef = useRef<number[]>([]);

  const [mode, setMode] = useState<RandomMode>('dish');
  const [radiusKm, setRadiusKm] = useState<number | null>(5);
  const [statusFilter, setStatusFilter] = useState<SpotStatus | 'all'>('all');
  const [selectedCategories, setSelectedCategories] = useState<FoodCategory[]>([]);
  const [priceTier, setPriceTier] = useState<PriceTier>('all');
  const [avoidRecent, setAvoidRecent] = useState(true);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const [doorStage, setDoorStage] = useState<DoorStage>('idle');
  const [isDoorLeafOpen, setIsDoorLeafOpen] = useState(false);
  const [spinCandidate, setSpinCandidate] = useState<RandomCandidate | null>(null);
  const [spinTickKey, setSpinTickKey] = useState(0);
  const [pickedResult, setPickedResult] = useState<RandomCandidate | null>(null);

  const clearDoorTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearDoorTimers();
      stopAllDoraemonAudio();
    };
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

  const toggleCategory = (cat: FoodCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  // Đếm live số ứng viên thỏa mãn bộ lọc bán kính + trạng thái + giá + chống lặp 7 ngày
  const candidates = useMemo(
    () =>
      filterRandomCandidates(spots, {
        center: userCoords,
        radiusKm,
        mode,
        status: statusFilter,
        categories: selectedCategories,
        priceTier,
        avoidRecentDays: avoidRecent ? 7 : 0,
      }),
    [spots, userCoords, radiusKm, mode, statusFilter, selectedCategories, priceTier, avoidRecent]
  );

  // Chạy trọn bộ hoạt cảnh mô phỏng Doraemon rút bảo bối (~6 giây):
  // Mở cánh cửa 3D chậm rãi -> Nhạc Doraemon 2 câu -> Quay món giảm tốc -> "Tèn ten tén tèn!" chốt bảo bối
  const runDoorAnimation = () => {
    if (candidates.length === 0 || doorStage !== 'idle') return;
    const finalPick = pickRandomCandidate(candidates);
    if (!finalPick) return;

    clearDoorTimers();
    setPickedResult(null);
    setIsDoorLeafOpen(false);
    setDoorStage('opening');
    setSpinCandidate(candidates[0]);
    setSpinTickKey((k) => k + 1);

    if (soundEnabled) {
      playDoraemonDoorMelody();
    }

    // Nhịp 1: Từ từ mở cánh cửa 3D trong 1.4 giây
    timersRef.current.push(
      window.setTimeout(() => {
        setIsDoorLeafOpen(true);
      }, 120)
    );

    // Chuyển trạng thái sang vòng quay khi cửa đã hé mở tỏa sáng
    timersRef.current.push(
      window.setTimeout(() => {
        setDoorStage('spinning');
      }, 850)
    );

    // Nhịp 2: Vòng quay chậm rãi, rõ ràng từng món và giảm tốc dần về đúng finalPick
    let elapsed = 900;
    SPIN_STEP_DELAYS_MS.forEach((delay, idx) => {
      elapsed += delay;
      const isLast = idx === SPIN_STEP_DELAYS_MS.length - 1;

      const timerId = window.setTimeout(() => {
        if (isLast) {
          // Nhịp 3: Chốt bảo bối + hào quang + hợp âm "Tèn ten tén tèn!!"
          setSpinCandidate(finalPick);
          setSpinTickKey((k) => k + 1);
          setDoorStage('revealed');
          if (soundEnabled) {
            playGadgetRevealFanfare();
          }
          const finishTimer = window.setTimeout(() => {
            setDoorStage('idle');
            setIsDoorLeafOpen(false);
            setPickedResult(finalPick);
          }, 1450);
          timersRef.current.push(finishTimer);
        } else {
          const nextItem = candidates[Math.floor(Math.random() * candidates.length)];
          setSpinCandidate(nextItem);
          setSpinTickKey((k) => k + 1);
          if (soundEnabled) {
            playSlotTick();
          }
        }
      }, elapsed);

      timersRef.current.push(timerId);
    });
  };

  const handleRetryFromModal = () => {
    setPickedResult(null);
    window.setTimeout(() => {
      runDoorAnimation();
    }, 60);
  };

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
            {STRINGS.random.subtitle}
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
          className="w-9 h-9 rounded-full bg-white border border-doraemon-border flex items-center justify-center text-doraemon-blue shadow-sm active:scale-95"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <BaseScreenLayout header={headerNode}>
        <div className="space-y-3.5 mt-1">
          {/* Chọn chế độ Random Món ăn / Random Quán ăn */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-doraemon-border shadow-sm">
            <button
              type="button"
              onClick={() => setMode('dish')}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'dish'
                  ? 'bg-doraemon-pink text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.random.modeDish}
            </button>
            <button
              type="button"
              onClick={() => setMode('spot')}
              className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'spot'
                  ? 'bg-doraemon-blue text-white shadow-sm'
                  : 'text-doraemon-muted'
              }`}
            >
              {STRINGS.random.modeSpot}
            </button>
          </div>

          {/* Thẻ chọn bán kính với thanh kéo Chuông vàng Doraemon */}
          <BaseCard tone="yellow" className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-doraemon-ink">
                {STRINGS.random.radiusLabel}
              </span>
              <span className="px-3 py-1 rounded-full bg-white text-doraemon-blue text-xs font-black shadow-sm">
                {radiusKm === null
                  ? STRINGS.random.radiusAll
                  : `${radiusKm} ${STRINGS.random.radiusKmSuffix}`}
              </span>
            </div>

            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={radiusKm ?? 10}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full bell-slider"
            />

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {RADIUS_PRESETS.map((preset) => {
                const isActive = radiusKm === preset;
                const label =
                  preset === null
                    ? STRINGS.random.radiusAll
                    : `${preset} ${STRINGS.random.radiusKmSuffix}`;
                return (
                  <BaseChip
                    key={label}
                    tone="blue"
                    active={isActive}
                    onClick={() => setRadiusKm(preset)}
                  >
                    {label}
                  </BaseChip>
                );
              })}
            </div>

            {gpsStatus !== 'ready' ? (
              <p className="text-[11px] font-bold text-doraemon-dorayaki">
                {STRINGS.home.gpsRequiredHint}
              </p>
            ) : (
              locationLabel && (
                <p className="text-[11px] font-bold text-doraemon-blue">{locationLabel}</p>
              )
            )}
          </BaseCard>

          {/* Bộ lọc chi tiết */}
          <BaseCard className="space-y-3.5">
            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.random.statusLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <BaseChip
                  active={statusFilter === 'all'}
                  onClick={() => setStatusFilter('all')}
                >
                  {STRINGS.random.statusAll}
                </BaseChip>
                <BaseChip
                  tone="pink"
                  active={statusFilter === 'wishlist'}
                  onClick={() => setStatusFilter('wishlist')}
                >
                  {STRINGS.badges.wishlist}
                </BaseChip>
                <BaseChip
                  tone="green"
                  active={statusFilter === 'visited'}
                  onClick={() => setStatusFilter('visited')}
                >
                  {STRINGS.badges.visited}
                </BaseChip>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.addModal.categoryLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <BaseChip
                  active={selectedCategories.length === 0}
                  onClick={() => setSelectedCategories([])}
                >
                  {STRINGS.categories.all}
                </BaseChip>
                {FOOD_CATEGORIES.map((item) => (
                  <BaseChip
                    key={item.id}
                    active={selectedCategories.includes(item.id)}
                    onClick={() => toggleCategory(item.id)}
                  >
                    {item.label}
                  </BaseChip>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold text-doraemon-ink mb-1.5">
                {STRINGS.random.priceLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRICE_TIERS.map((tier) => (
                  <BaseChip
                    key={tier.id}
                    tone="yellow"
                    active={priceTier === tier.id}
                    onClick={() => setPriceTier(tier.id)}
                  >
                    {tier.label}
                  </BaseChip>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 border-t border-doraemon-border/70">
              <div>
                <p className="text-xs font-extrabold text-doraemon-ink">
                  {STRINGS.random.avoidRecentTitle}
                </p>
                <p className="text-[11px] text-doraemon-muted">
                  {STRINGS.random.avoidRecentSubtitle}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={avoidRecent}
                onClick={() => setAvoidRecent((prev) => !prev)}
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                  avoidRecent ? 'bg-doraemon-green' : 'bg-doraemon-border'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    avoidRecent ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </BaseCard>

          {/* Đếm live ứng viên + Nút mở Cánh cửa thần kỳ */}
          <BaseCard tone="pink" className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3">
              <img
                src={DORAEMON_ASSETS.anywhereDoor}
                alt={STRINGS.tabs.random}
                className="w-16 h-16 object-contain"
              />
              <div className="text-left">
                <p className="text-sm font-black text-doraemon-ink">
                  {STRINGS.random.matchCountPrefix}{' '}
                  <span className="text-doraemon-pink-dark text-lg">{candidates.length}</span>{' '}
                  {mode === 'dish' ? STRINGS.random.matchDishUnit : STRINGS.random.matchSpotUnit}
                </p>
                <p className="text-xs font-bold text-doraemon-muted">
                  {radiusKm === null
                    ? STRINGS.random.matchAllArea
                    : `${STRINGS.random.matchInRadius} ${radiusKm} ${STRINGS.random.radiusKmSuffix}`}
                </p>
              </div>
            </div>

            {candidates.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-doraemon-muted">
                  {STRINGS.random.zeroMatchHint}
                </p>
                {radiusKm !== null && (
                  <BaseButton
                    variant="outline"
                    size="sm"
                    onClick={() => setRadiusKm(null)}
                  >
                    {STRINGS.random.expandRadiusBtn}
                  </BaseButton>
                )}
              </div>
            ) : (
              <BaseButton
                variant="pink"
                size="lg"
                fullWidth
                disabled={doorStage !== 'idle'}
                leftIcon={<Sparkles className="w-5 h-5" />}
                onClick={runDoorAnimation}
              >
                {doorStage !== 'idle' ? STRINGS.random.openingDoorBtn : STRINGS.random.openDoorBtn}
              </BaseButton>
            )}
          </BaseCard>
        </div>
      </BaseScreenLayout>

      {/* Hoạt cảnh toàn màn hình: Mô phỏng Doraemon mở Cánh cửa 3D & rút bảo bối */}
      {doorStage !== 'idle' && spinCandidate && (
        <div className="fixed inset-0 z-50 bg-doraemon-ink/80 backdrop-blur-md flex items-center justify-center p-5">
          <div className="w-full max-w-[340px] flex flex-col items-center space-y-4">
            {/* Tiêu đề hoạt cảnh đổi theo từng nhịp */}
            <div
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-black shadow-lg transition-colors ${
                doorStage === 'revealed'
                  ? 'bg-doraemon-pink text-white scale-105'
                  : 'bg-doraemon-yellow text-doraemon-ink'
              }`}
            >
              <Sparkles className="w-4 h-4 animate-spin" />
              <span>
                {doorStage === 'opening'
                  ? STRINGS.random.doorOpeningTitle
                  : doorStage === 'spinning'
                  ? STRINGS.random.doorSpinningTitle
                  : STRINGS.random.doorRevealedTitle}
              </span>
            </div>

            {/* Khung Cánh cửa thần kỳ 3D */}
            <div className="door-scene relative w-[262px] h-[348px] rounded-t-[30px] rounded-b-2xl bg-gradient-to-b from-[#FF85B3] to-[#FF5C93] p-3 shadow-2xl border-4 border-white">
              {/* Không gian ánh sáng hào quang bảo bối bên trong cửa */}
              <div className="relative w-full h-full rounded-t-[22px] rounded-b-xl bg-gradient-to-b from-[#FFF9C4] via-[#FFFDF7] to-[#E6F5FE] overflow-hidden flex flex-col items-center justify-center p-3 text-center">
                {/* Vòng tia sáng sunburst xoay tròn kiểu anime Doraemon rút bảo bối */}
                <div
                  className={`gadget-sunburst absolute -inset-24 pointer-events-none transition-opacity duration-700 ${
                    doorStage === 'revealed' ? 'opacity-100' : 'opacity-65'
                  }`}
                />

                {/* Các ngôi sao lấp lánh xung quanh */}
                <Sparkles className="w-5 h-5 text-doraemon-yellow absolute top-3 left-3 animate-sparkle" />
                <Sparkles className="w-4 h-4 text-doraemon-pink absolute top-5 right-4 animate-sparkle" />
                <Sparkles className="w-5 h-5 text-doraemon-blue absolute bottom-4 right-3 animate-sparkle" />
                <Sparkles className="w-4 h-4 text-doraemon-dorayaki absolute bottom-6 left-4 animate-sparkle" />

                {/* Thẻ món/quán đang quay chậm rãi -> phóng nổi khi chốt bảo bối */}
                <div
                  key={spinTickKey}
                  className={`relative z-10 w-full flex flex-col items-center space-y-2.5 ${
                    doorStage === 'revealed' ? 'animate-gadget-reveal' : 'animate-slot-pop'
                  }`}
                >
                  <div
                    className={`w-36 h-36 rounded-3xl overflow-hidden border-4 shadow-xl bg-white transition-all ${
                      doorStage === 'revealed'
                        ? 'border-doraemon-yellow ring-4 ring-doraemon-pink/40'
                        : 'border-white'
                    }`}
                  >
                    <img
                      src={resolveSpotImage(spinCandidate.spot).src}
                      alt={spinCandidate.spot.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="space-y-0.5 px-1.5 w-full bg-white/80 backdrop-blur-[2px] rounded-2xl py-2 shadow-sm">
                    {spinCandidate.dish && (
                      <p className="text-xs font-black text-doraemon-pink-dark truncate">
                        {spinCandidate.dish.name}
                      </p>
                    )}
                    <p className="text-base font-black text-doraemon-ink line-clamp-2 leading-snug">
                      {spinCandidate.spot.name}
                    </p>
                    {spinCandidate.distanceKm !== null && (
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-doraemon-blue-soft text-doraemon-blue text-[11px] font-extrabold">
                        {formatDistanceKm(spinCandidate.distanceKm)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Cánh cửa hồng 3D mở chậm 1.4 giây sang trái */}
              <div
                className={`door-leaf ${
                  isDoorLeafOpen ? 'door-leaf-open' : ''
                } absolute inset-3 rounded-t-[22px] rounded-b-xl bg-gradient-to-br from-[#FF7AA8] to-[#FF5590] border-2 border-[#E04379] shadow-xl flex flex-col justify-between p-4 pointer-events-none`}
              >
                <div className="flex-1 rounded-xl border-2 border-white/35 mb-3" />
                <div className="flex-1 rounded-xl border-2 border-white/35" />
                {/* Tay nắm tròn màu vàng */}
                <div className="w-5 h-5 rounded-full bg-doraemon-yellow border-2 border-[#B45309] shadow-md absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* Doraemon nhún nhảy hào hứng kèm túi thần kỳ */}
            <div className="flex items-center gap-3">
              <img
                src={DORAEMON_ASSETS.pocket4d}
                alt={STRINGS.tabs.home}
                className="w-11 h-11 object-contain drop-shadow-md animate-sparkle"
              />
              <img
                src={DORAEMON_ASSETS.mascot}
                alt={STRINGS.app.name}
                className="w-20 h-20 object-contain drop-shadow-xl animate-doraemon-bounce"
              />
              <img
                src={DORAEMON_ASSETS.goldenBell}
                alt={STRINGS.random.radiusLabel}
                className="w-10 h-10 object-contain drop-shadow-md animate-sparkle"
              />
            </div>
          </div>
        </div>
      )}

      <RandomResultModal
        candidate={pickedResult}
        onClose={() => setPickedResult(null)}
        onRetry={handleRetryFromModal}
        onOpenDetail={onOpenDetail}
      />
    </>
  );
};
