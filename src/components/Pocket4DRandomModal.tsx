import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { resolveSpotImage } from '@/services/imageFallback';
import { detectSourcePlatformFromUrl, Spot } from '@/types/models';
import {
  playDoraemonDoorMelody,
  playGadgetRevealFanfare,
  playPocketRummageSfx,
  playSlotTick,
  stopAllDoraemonAudio,
} from '@/utils/doraemonAudio';
import { formatDistanceKm, pickRandomCandidate, RandomCandidate } from '@/utils/radiusRandomizer';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface Pocket4DRandomModalProps {
  open: boolean;
  candidates: RandomCandidate[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onOpenDetail: (spot: Spot) => void;
  onOpenFilter?: () => void;
}

// 4 nhịp chuẩn phim Doraemon & Storyboard Figma (28:253 -> 28:286 -> 28:331 -> 24:216)
type PocketStage = 'rummaging' | 'spinning' | 'burst' | 'revealed';

const SPIN_STEP_DELAYS_MS = [135, 150, 170, 195, 225, 260, 310, 370, 445, 540, 650];

// Màn hình hiệu ứng Rút Bảo Bối từ Túi Thần Kỳ 4D (Ăn uống) — chuẩn Figma 24:216
export const Pocket4DRandomModal: React.FC<Pocket4DRandomModalProps> = ({
  open,
  candidates,
  soundEnabled,
  onToggleSound,
  onClose,
  onOpenDetail,
  onOpenFilter,
}) => {
  const timersRef = useRef<number[]>([]);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const [stage, setStage] = useState<PocketStage>('rummaging');
  const [activeCandidate, setActiveCandidate] = useState<RandomCandidate | null>(null);
  const [prevCandidate, setPrevCandidate] = useState<RandomCandidate | null>(null);
  const [nextCandidate, setNextCandidate] = useState<RandomCandidate | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [tickKey, setTickKey] = useState(0);
  const [showFlash, setShowFlash] = useState(false);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const startSequence = useCallback(() => {
    if (candidates.length === 0) return;
    const finalPick = pickRandomCandidate(candidates);
    if (!finalPick) return;

    clearAllTimers();
    stopAllDoraemonAudio();

    setStage('rummaging');
    setShowFlash(false);
    setStepIndex(0);
    setActiveCandidate(candidates[0]);
    setPrevCandidate(candidates[candidates.length - 1] ?? candidates[0]);
    setNextCandidate(candidates[1 % candidates.length] ?? candidates[0]);
    setTickKey((k) => k + 1);

    // Nhịp 1 (0.0s - 0.9s): Lục Túi 4D rung lắc + tiếng pop-pop
    if (soundRef.current) {
      playPocketRummageSfx();
    }

    // Nhịp 2 (0.9s - 4.4s): Tia tốc độ phóng lên + 2 câu nhạc Doraemon + quay chậm 11 nhịp
    timersRef.current.push(
      window.setTimeout(() => {
        setStage('spinning');
        if (soundRef.current) {
          playDoraemonDoorMelody();
        }
      }, 900)
    );

    let elapsed = 920;
    SPIN_STEP_DELAYS_MS.forEach((delay, idx) => {
      elapsed += delay;
      const isLast = idx === SPIN_STEP_DELAYS_MS.length - 1;

      timersRef.current.push(
        window.setTimeout(() => {
          setStepIndex(idx + 1);
          setTickKey((k) => k + 1);

          if (isLast) {
            // Nhịp 3: Chớp sáng anime + Sunburst xoay + "Tèn ten tén tèn!!"
            setActiveCandidate(finalPick);
            setShowFlash(true);
            setStage('burst');
            if (soundRef.current) {
              playGadgetRevealFanfare();
            }

            timersRef.current.push(
              window.setTimeout(() => setShowFlash(false), 450)
            );

            // Nhịp 4: Hiện đầy đủ thẻ kết quả chuẩn Figma 24:216
            timersRef.current.push(
              window.setTimeout(() => {
                setStage('revealed');
              }, 1350)
            );
          } else {
            const pickIdx = Math.floor(Math.random() * candidates.length);
            const cur = candidates[pickIdx];
            setActiveCandidate(cur);
            setPrevCandidate(candidates[(pickIdx - 1 + candidates.length) % candidates.length]);
            setNextCandidate(candidates[(pickIdx + 1) % candidates.length]);
            if (soundRef.current) {
              playSlotTick();
            }
          }
        }, elapsed)
      );
    });
  }, [candidates, clearAllTimers]);

  useEffect(() => {
    if (open && candidates.length > 0) {
      startSequence();
    } else {
      clearAllTimers();
      stopAllDoraemonAudio();
    }
    return () => {
      clearAllTimers();
      stopAllDoraemonAudio();
    };
  }, [open, startSequence, clearAllTimers, candidates.length]);

  if (!open || !activeCandidate) return null;

  const spot = activeCandidate.spot;
  const platform = spot.sourcePlatform || detectSourcePlatformFromUrl(spot.tiktokUrl);
  const platformLabel = STRINGS.platforms[platform] || STRINGS.platforms.manual;
  const distText = formatDistanceKm(activeCandidate.distanceKm);
  const progressPct = Math.min(100, Math.round((stepIndex / SPIN_STEP_DELAYS_MS.length) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#092047] to-[#0F4C81] text-white flex flex-col items-center overflow-y-auto">
      {/* Lớp chớp sáng trắng-vàng khoảnh khắc rút bảo bối */}
      {showFlash && (
        <div className="fixed inset-0 z-50 bg-gradient-to-b from-white via-[#FEF08A] to-white pointer-events-none animate-anime-flash" />
      )}

      <div className="w-full max-w-[430px] flex-1 flex flex-col px-4 pt-[max(env(safe-area-inset-top),14px)] pb-[max(env(safe-area-inset-bottom),20px)] gap-3.5">
        {/* Top Row chuẩn Figma 24:216 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2.5 py-1 rounded-full bg-[#38BDF8]/25 text-white text-[11px] font-extrabold">
              🎒{' '}
              {stage === 'rummaging'
                ? STRINGS.pocketAnim.step1Badge
                : stage === 'spinning'
                ? STRINGS.pocketAnim.step2Badge
                : STRINGS.pocketAnim.badge}
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15]/20 text-[#FEF08A] text-[11px] font-extrabold active:scale-95"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? STRINGS.pocketAnim.soundOn : STRINGS.pocketAnim.soundOff}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              clearAllTimers();
              stopAllDoraemonAudio();
              onClose();
            }}
            aria-label={STRINGS.common.close}
            className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-white active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* NHỊP 1: LỤC TÚI 4D RUNG LẮC & SÓNG KHÔNG GIAN */}
        {stage === 'rummaging' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
            <div className="relative w-64 h-64 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#38BDF8]/40 animate-pocket-ripple" />
              <div
                className="absolute inset-5 rounded-full border-2 border-[#7DD3FC]/55 animate-pocket-ripple"
                style={{ animationDelay: '0.4s' }}
              />
              <div className="absolute inset-11 rounded-full bg-[#0EA5E9]/25 border-2 border-[#FDE047]/65" />

              <Sparkles className="w-6 h-6 text-[#FDE047] absolute top-4 left-6 animate-sparkle" />
              <Sparkles className="w-5 h-5 text-[#38BDF8] absolute top-8 right-5 animate-sparkle" />
              <Sparkles className="w-5 h-5 text-[#FDE047] absolute bottom-6 right-8 animate-sparkle" />

              <div className="relative z-10 w-36 h-36 rounded-full bg-white/95 border-4 border-[#38BDF8] shadow-2xl flex items-center justify-center p-3 animate-pocket-rummage">
                <img
                  src={DORAEMON_ASSETS.pocket4d}
                  alt={STRINGS.tabs.home}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="space-y-1.5 px-3">
              <p className="text-lg font-black text-white leading-snug">
                🖐️ {STRINGS.pocketAnim.step1Title}
              </p>
              <p className="text-xs font-bold text-[#BAE6FD]">{STRINGS.pocketAnim.step1Desc}</p>
            </div>

            <div className="flex items-center gap-4 pt-2">
              <img
                src={DORAEMON_ASSETS.goldenBell}
                alt={STRINGS.app.name}
                className="w-10 h-10 object-contain animate-sparkle"
              />
              <img
                src={DORAEMON_ASSETS.mascot}
                alt={STRINGS.app.name}
                className="w-24 h-24 object-contain drop-shadow-xl animate-doraemon-bounce"
              />
              <img
                src={DORAEMON_ASSETS.goldenBell}
                alt={STRINGS.app.name}
                className="w-10 h-10 object-contain animate-sparkle"
              />
            </div>
          </div>
        )}

        {/* NHỊP 2: TIA TỐC ĐỘ ANIME + QUAY CHẬM 11 NHỊP GIẢM TỐC */}
        {stage === 'spinning' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-2">
            <div className="relative w-full h-72 flex items-center justify-center overflow-hidden">
              {/* Chùm tia tốc độ anime phía sau */}
              <div className="gadget-sunburst absolute -inset-16 opacity-35 pointer-events-none" />

              {/* Thẻ mờ bên trái */}
              {prevCandidate && (
                <div className="absolute left-1 top-14 w-20 rounded-2xl bg-white/15 p-1.5 opacity-60 scale-90">
                  <img
                    src={resolveSpotImage(prevCandidate.spot).src}
                    alt={prevCandidate.spot.name}
                    className="w-full h-16 rounded-xl object-cover"
                  />
                  <p className="text-[10px] font-bold text-[#E0F2FE] truncate mt-1">
                    {prevCandidate.spot.name}
                  </p>
                </div>
              )}

              {/* Thẻ mờ bên phải */}
              {nextCandidate && (
                <div className="absolute right-1 top-14 w-20 rounded-2xl bg-white/15 p-1.5 opacity-60 scale-90">
                  <img
                    src={resolveSpotImage(nextCandidate.spot).src}
                    alt={nextCandidate.spot.name}
                    className="w-full h-16 rounded-xl object-cover"
                  />
                  <p className="text-[10px] font-bold text-[#E0F2FE] truncate mt-1">
                    {nextCandidate.spot.name}
                  </p>
                </div>
              )}

              {/* Thẻ món đang quay ở trung tâm trồi lên từ Túi 4D */}
              <div
                key={tickKey}
                className="relative z-10 w-48 rounded-3xl bg-white text-doraemon-ink p-2.5 border-4 border-[#FDE047] shadow-2xl animate-slot-pop"
              >
                <img
                  src={resolveSpotImage(spot).src}
                  alt={spot.name}
                  className="w-full h-32 rounded-2xl object-cover"
                />
                <div className="mt-2 px-1">
                  {activeCandidate.dish && (
                    <p className="text-[11px] font-extrabold text-doraemon-blue truncate">
                      {activeCandidate.dish.name}
                    </p>
                  )}
                  <p className="text-sm font-black text-doraemon-ink truncate">{spot.name}</p>
                </div>
              </div>
            </div>

            {/* Túi 4D phát sáng phía dưới đang phóng bảo bối */}
            <div className="w-20 h-20 rounded-full bg-white/95 border-4 border-[#7DD3FC] p-2 shadow-xl animate-pocket-rummage">
              <img
                src={DORAEMON_ASSETS.pocket4d}
                alt={STRINGS.tabs.home}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="space-y-1">
              <p className="text-base font-black text-white">🌀 {STRINGS.pocketAnim.step2Title}</p>
              <p className="text-xs font-semibold text-[#BAE6FD]">{STRINGS.pocketAnim.step2Desc}</p>
            </div>

            {/* Thanh tiến độ nhịp nhạc */}
            <div className="w-full rounded-2xl bg-white/15 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="text-[#FEF08A]">
                  🎵 {stepIndex}/{SPIN_STEP_DELAYS_MS.length}
                </span>
                <span className="text-[#E0F2FE]">
                  {candidates.length} {STRINGS.app.spotCountSuffix}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FACC15] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* NHỊP 3: CHỚP SÁNG SUNBURST "TÈN TEN TÉN TÈN!!" */}
        {stage === 'burst' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-2">
            <span className="px-4 py-2 rounded-full bg-[#FACC15] text-[#1A2B49] text-xs font-black shadow-lg">
              ✨ {STRINGS.pocketAnim.step3Ribbon} ✨
            </span>

            <div className="relative w-full h-80 flex items-center justify-center overflow-hidden rounded-3xl">
              <div className="gadget-sunburst absolute -inset-24 opacity-95 pointer-events-none" />
              <Sparkles className="w-6 h-6 text-[#FEF08A] absolute top-4 left-5 animate-sparkle" />
              <Sparkles className="w-6 h-6 text-white absolute top-6 right-6 animate-sparkle" />
              <Sparkles className="w-5 h-5 text-[#7DD3FC] absolute bottom-8 left-8 animate-sparkle" />

              <div className="relative z-10 w-56 rounded-[28px] bg-white text-doraemon-ink p-3 border-4 border-[#FACC15] shadow-2xl animate-pocket-eject">
                <img
                  src={resolveSpotImage(spot).src}
                  alt={spot.name}
                  className="w-full h-40 rounded-2xl object-cover"
                />
                <p className="text-lg font-black text-doraemon-ink mt-2.5 leading-tight line-clamp-2">
                  {spot.name}
                </p>
                {activeCandidate.dish && (
                  <p className="text-xs font-extrabold text-doraemon-blue mt-0.5 truncate">
                    {activeCandidate.dish.name}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={DORAEMON_ASSETS.mascot}
                alt={STRINGS.app.name}
                className="w-16 h-16 object-contain drop-shadow-xl animate-doraemon-bounce"
              />
              <div className="rounded-2xl bg-white/95 text-left px-3.5 py-2.5 shadow-lg">
                <p className="text-xs font-black text-[#0072B5]">"{spot.name} đó!!"</p>
                <p className="text-[11px] font-bold text-[#5A6E8C]">{STRINGS.pocketAnim.step3Speech}</p>
              </div>
            </div>
          </div>
        )}

        {/* NHỊP 4: THẺ KẾT QUẢ CHỐT MÓN CHUẨN FIGMA 24:216 */}
        {stage === 'revealed' && (
          <div className="flex-1 flex flex-col items-center justify-between gap-3.5 py-1 animate-gadget-reveal">
            {/* Sân khấu Túi 4D tròn phát sáng */}
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="p-3.5 rounded-full bg-[#38BDF8]/20 border-2 border-[#7DD3FC]/50">
                <div className="p-3 rounded-full bg-white/95 shadow-lg">
                  <img
                    src={DORAEMON_ASSETS.pocket4d}
                    alt={STRINGS.tabs.home}
                    className="w-24 h-24 object-contain"
                  />
                </div>
              </div>
              <p className="text-[15px] font-black text-white text-center">
                ✨ {STRINGS.pocketAnim.revealedTitle}
              </p>
            </div>

            {/* Thẻ RevealCard trắng bo 24px chuẩn Figma 24:236 */}
            <div className="w-full rounded-[24px] bg-white text-[#1A2B49] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#F3FAFF] text-[#0072B5] text-[11px] font-extrabold">
                  🎉 {STRINGS.pocketAnim.revealedCardBadge}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#FFFDF7] text-[#5A6E8C] text-[10px] font-extrabold">
                  {platformLabel}
                  {distText ? ` · ${distText}` : ''}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={resolveSpotImage(spot).src}
                  alt={spot.name}
                  className="w-[74px] h-[74px] rounded-[18px] object-cover shrink-0 border border-[#D2E8F8]"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-[17px] font-black text-[#1A2B49] leading-tight line-clamp-2">
                    {spot.name}
                  </h3>
                  <p className="text-[11px] font-semibold text-[#5A6E8C] line-clamp-2 flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0096E6] shrink-0 mt-0.5" />
                    <span>{spot.address || STRINGS.detail.addressEmpty}</span>
                  </p>
                  <p className="text-[11px] font-extrabold text-[#0072B5] truncate">
                    {spot.priceRange ? `💰 ${spot.priceRange}` : ''}
                    {spot.priceRange && spot.overallRating > 0 ? ' · ' : ''}
                    {spot.overallRating > 0 ? `🥞 ${spot.overallRating}/5` : ''}
                  </p>
                </div>
              </div>

              {/* Món gợi ý */}
              {(activeCandidate.dish || spot.dishes.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {activeCandidate.dish && (
                    <span className="px-2.5 py-1 rounded-full bg-[#F3FAFF] text-[#0072B5] text-[10px] font-extrabold">
                      🍜 {activeCandidate.dish.name}
                    </span>
                  )}
                  {spot.dishes
                    .filter((d) => d.id !== activeCandidate.dish?.id)
                    .slice(0, 2)
                    .map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded-full bg-[#F3FAFF] text-[#0072B5] text-[10px] font-extrabold"
                      >
                        {d.name}
                      </span>
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDetail(spot);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#0096E6] text-white text-[13px] font-black shadow-md active:scale-[0.98] transition-transform"
              >
                👀 {STRINGS.pocketAnim.openDetailBtn}
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={startSequence}
                  className="flex-1 py-3 px-3 rounded-2xl bg-[#F3FAFF] border border-[#D2E8F8] text-[#0072B5] text-xs font-black active:scale-[0.98] transition-transform"
                >
                  🎲 {STRINGS.pocketAnim.spinAgainBtn}
                </button>
                {onOpenFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFilter();
                    }}
                    className="py-3 px-3.5 rounded-2xl bg-[#FFFDF7] border border-[#D2E8F8] text-[#1A2B49] text-xs font-black active:scale-[0.98] transition-transform shrink-0"
                  >
                    🎛️ {STRINGS.pocketAnim.changeFilterBtn}
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/15 text-[#E0F2FE] text-xs font-bold active:scale-95"
            >
              ← {STRINGS.pocketAnim.backBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
