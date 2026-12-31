import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { resolveSpotImage } from '@/services/imageFallback';
import { detectSourcePlatformFromUrl, Spot } from '@/types/models';
import {
  playDoorAdventureMelody,
  playDoorKnobClickSfx,
  playDoorOpenPortalSfx,
  playPortalArrivalFanfare,
  playSlotTick,
  stopAllDoraemonAudio,
} from '@/utils/doraemonAudio';
import { formatDistanceKm, pickRandomCandidate, RandomCandidate } from '@/utils/radiusRandomizer';
import { STRINGS } from '@/values/strings';
import { DORAEMON_ASSETS } from '@/values/theme';

interface MagicDoor3DRandomModalProps {
  open: boolean;
  candidates: RandomCandidate[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onOpenDetail: (spot: Spot) => void;
}

// 4 nhịp chuẩn phim Dokodemo Doa & Storyboard Figma (30:248 -> 30:287 -> 30:331 -> 24:261)
type DoorStage = 'knocking' | 'opening' | 'warping' | 'revealed';

const WARP_STEP_DELAYS_MS = [160, 185, 220, 265, 325, 410, 520, 640];

// Màn hình hiệu ứng Mở Cánh Cửa Thần Kỳ 3D (Đi chơi) — chuẩn Figma 24:261
export const MagicDoor3DRandomModal: React.FC<MagicDoor3DRandomModalProps> = ({
  open,
  candidates,
  soundEnabled,
  onToggleSound,
  onClose,
  onOpenDetail,
}) => {
  const timersRef = useRef<number[]>([]);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const [stage, setStage] = useState<DoorStage>('knocking');
  const [isDoorOpen, setIsDoorOpen] = useState(false);
  const [activeCandidate, setActiveCandidate] = useState<RandomCandidate | null>(null);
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

    setStage('knocking');
    setIsDoorOpen(false);
    setShowFlash(false);
    setActiveCandidate(candidates[0]);
    setTickKey((k) => k + 1);

    // Nhịp 1 (0.0s - 0.85s): Dựng cửa + xoay tay nắm vàng "cạch-tách!" + ánh sáng rò khe cửa
    if (soundRef.current) {
      playDoorKnobClickSfx();
    }

    // Nhịp 2 (0.85s - 2.1s): Mở cánh cửa 3D -122° (1.4s) + gió xuyên cổng + nhạc phiêu lưu
    timersRef.current.push(
      window.setTimeout(() => {
        setStage('opening');
        setIsDoorOpen(true);
        if (soundRef.current) {
          playDoorOpenPortalSfx();
          playDoorAdventureMelody();
        }
      }, 850)
    );

    // Nhịp 3 (1.75s - 4.5s): Lướt xuyên cổng các điểm đi chơi giảm tốc dần
    timersRef.current.push(
      window.setTimeout(() => {
        setStage('warping');
      }, 1750)
    );

    let elapsed = 1800;
    WARP_STEP_DELAYS_MS.forEach((delay, idx) => {
      elapsed += delay;
      const isLast = idx === WARP_STEP_DELAYS_MS.length - 1;

      timersRef.current.push(
        window.setTimeout(() => {
          setTickKey((k) => k + 1);
          if (isLast) {
            setActiveCandidate(finalPick);
            setShowFlash(true);
            if (soundRef.current) {
              playPortalArrivalFanfare();
            }
            timersRef.current.push(window.setTimeout(() => setShowFlash(false), 450));

            // Nhịp 4: Hiện đầy đủ thẻ kết quả chuẩn Figma 24:261
            timersRef.current.push(
              window.setTimeout(() => {
                setStage('revealed');
              }, 1250)
            );
          } else {
            const nextItem = candidates[Math.floor(Math.random() * candidates.length)];
            setActiveCandidate(nextItem);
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

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#2B103A] to-[#6B1D57] text-white flex flex-col items-center overflow-y-auto">
      {showFlash && (
        <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#FEF08A] via-white to-[#F9A8D4] pointer-events-none animate-anime-flash" />
      )}

      <div className="w-full max-w-[430px] flex-1 flex flex-col px-4 pt-[max(env(safe-area-inset-top),14px)] pb-[max(env(safe-area-inset-bottom),20px)] gap-3.5">
        {/* Top Row chuẩn Figma 24:261 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2.5 py-1 rounded-full bg-[#F472B6]/30 text-white text-[11px] font-extrabold">
              🚪{' '}
              {stage === 'knocking'
                ? STRINGS.doorAnim.step1Badge
                : stage === 'opening'
                ? STRINGS.doorAnim.step2Badge
                : STRINGS.doorAnim.badge}
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15]/20 text-[#FEF08A] text-[11px] font-extrabold active:scale-95"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? STRINGS.doorAnim.soundOn : STRINGS.doorAnim.soundOff}</span>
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

        {/* NHỊP 1 + 2 + 3: SÂN KHẤU CÁNH CỬA THẦN KỲ 3D MỞ RA CỔNG XOÁY KHÔNG GIAN */}
        {stage !== 'revealed' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-2">
            {stage === 'warping' && (
              <span className="px-4 py-1.5 rounded-full bg-[#FACC15] text-[#230C33] text-xs font-black shadow-lg">
                🌈 {STRINGS.doorAnim.step3Ribbon} 🌈
              </span>
            )}

            {/* Khung Cánh cửa hồng 3D chuẩn Dokodemo Doa */}
            <div className="relative animate-door-drop">
              {/* Hào quang vàng rò rỉ quanh khe cửa */}
              <div
                className={`absolute -inset-3 rounded-[32px] blur-lg transition-opacity duration-700 pointer-events-none ${
                  isDoorOpen ? 'bg-[#FDE047]/45 opacity-100' : 'bg-[#FACC15]/35 opacity-80'
                }`}
              />

              <div className="door-scene relative w-[248px] h-[338px] rounded-t-[26px] rounded-b-2xl bg-gradient-to-b from-[#FF85B3] to-[#FF5C93] p-3 border-4 border-white shadow-2xl">
                {/* Không gian Cổng xoáy phía sau cánh cửa */}
                <div className="relative w-full h-full rounded-t-[18px] rounded-b-xl bg-[#FFF7D6] overflow-hidden flex flex-col items-center justify-center p-3">
                  <div className="portal-swirl-bg absolute -inset-24 opacity-85 pointer-events-none" />
                  <Sparkles className="w-5 h-5 text-[#FACC15] absolute top-3 left-3 animate-sparkle" />
                  <Sparkles className="w-4 h-4 text-[#FF6B9D] absolute top-4 right-3 animate-sparkle" />
                  <Sparkles className="w-5 h-5 text-white absolute bottom-4 right-4 animate-sparkle" />

                  {/* Địa điểm đi chơi phóng lớn xuyên cổng khi cửa đã mở */}
                  {isDoorOpen && (
                    <div
                      key={tickKey}
                      className="relative z-10 w-full flex flex-col items-center gap-2 animate-portal-zoom"
                    >
                      <div className="w-36 h-36 rounded-2xl overflow-hidden border-4 border-white shadow-xl bg-white">
                        <img
                          src={resolveSpotImage(spot).src}
                          alt={spot.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="w-full rounded-2xl bg-white/90 backdrop-blur-sm px-2.5 py-2 shadow-sm">
                        <p className="text-sm font-black text-[#1A2B49] line-clamp-2 leading-snug">
                          {spot.name}
                        </p>
                        {activeCandidate.dish && (
                          <p className="text-[11px] font-extrabold text-[#FF6B9D] truncate mt-0.5">
                            {activeCandidate.dish.name}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Cánh cửa hồng 3D mở gập -122° sang trái */}
                <div
                  className={`door-leaf ${
                    isDoorOpen ? 'door-leaf-open' : ''
                  } absolute inset-3 rounded-t-[18px] rounded-b-xl bg-gradient-to-br from-[#FF85B3] to-[#FF5590] border-2 border-[#E04379] shadow-xl flex flex-col justify-between p-4 pointer-events-none`}
                >
                  <div className="flex-1 rounded-xl border-2 border-[#FFC2D9]/65 bg-[#FF6B9D]/40 mb-3" />
                  <div className="flex-1 rounded-xl border-2 border-[#FFC2D9]/65 bg-[#FF6B9D]/40" />
                  {/* Tay nắm tròn màu vàng xoay 45° ở Nhịp 1 */}
                  <div
                    className={`w-6 h-6 rounded-full bg-[#FACC15] border-2 border-[#B45309] shadow-lg absolute right-2.5 top-1/2 -translate-y-1/2 ${
                      stage === 'knocking' ? 'animate-knob-turn' : ''
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1 px-3">
              <p className="text-base font-black text-white leading-snug">
                {stage === 'knocking'
                  ? `🔑 ${STRINGS.doorAnim.step1Title}`
                  : stage === 'opening'
                  ? `✨ ${STRINGS.doorAnim.step2Title}`
                  : `🎡 ${spot.name}`}
              </p>
              <p className="text-xs font-semibold text-[#FBCFE8]">
                {stage === 'knocking'
                  ? STRINGS.doorAnim.step1Desc
                  : stage === 'opening'
                  ? STRINGS.doorAnim.step2Desc
                  : STRINGS.doorAnim.step3Speech}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={DORAEMON_ASSETS.mascot}
                alt={STRINGS.app.name}
                className="w-16 h-16 object-contain drop-shadow-xl animate-doraemon-bounce"
              />
              <div className="rounded-2xl bg-white/15 px-3.5 py-2 text-left">
                <p className="text-xs font-black text-[#FEF08A]">
                  {candidates.length} {STRINGS.app.hangoutCountSuffix}
                </p>
                <p className="text-[11px] font-semibold text-[#FCE7F3]">
                  {STRINGS.doorAnim.step3Speech}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* NHỊP 4: THẺ KẾT QUẢ CHỐT ĐIỂM ĐI CHƠI CHUẨN FIGMA 24:261 */}
        {stage === 'revealed' && (
          <div className="flex-1 flex flex-col items-center justify-between gap-3.5 py-1 animate-gadget-reveal">
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="p-3.5 rounded-full bg-[#FBBF24]/20 border-2 border-[#F472B6]/55">
                <div className="p-3 rounded-full bg-[#FFF7ED]/95 shadow-lg">
                  <img
                    src={DORAEMON_ASSETS.anywhereDoor}
                    alt={STRINGS.tabs.random}
                    className="w-24 h-24 object-contain"
                  />
                </div>
              </div>
              <p className="text-[15px] font-black text-white text-center">
                🌈 {STRINGS.doorAnim.revealedTitle}
              </p>
            </div>

            {/* Thẻ RevealCard trắng bo 24px chuẩn Figma 24:281 */}
            <div className="w-full rounded-[24px] bg-white text-[#1A2B49] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#FFF0F6] text-[#FF6B9D] text-[11px] font-extrabold">
                  🎡 {STRINGS.doorAnim.revealedCardBadge}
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
                  className="w-[74px] h-[74px] rounded-[18px] object-cover shrink-0 border border-[#FCE7F3]"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-[17px] font-black text-[#1A2B49] leading-tight line-clamp-2">
                    {spot.name}
                  </h3>
                  <p className="text-[11px] font-semibold text-[#5A6E8C] line-clamp-2 flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#FF6B9D] shrink-0 mt-0.5" />
                    <span>{spot.address || STRINGS.detail.addressEmpty}</span>
                  </p>
                  {spot.priceRange && (
                    <p className="text-[11px] font-extrabold text-[#FF6B9D] truncate">
                      🎟️ {spot.priceRange}
                    </p>
                  )}
                </div>
              </div>

              {/* Hoạt động / Trò chơi nổi bật */}
              {(activeCandidate.dish || spot.dishes.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {activeCandidate.dish && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FFF0F6] text-[#FF6B9D] text-[10px] font-extrabold">
                      🎡 {activeCandidate.dish.name}
                    </span>
                  )}
                  {spot.dishes
                    .filter((d) => d.id !== activeCandidate.dish?.id)
                    .slice(0, 2)
                    .map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded-full bg-[#FFF0F6] text-[#FF6B9D] text-[10px] font-extrabold"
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
                className="w-full py-3.5 px-4 rounded-2xl bg-[#FF6B9D] text-white text-[13px] font-black shadow-md active:scale-[0.98] transition-transform"
              >
                👀 {STRINGS.doorAnim.openDetailBtn}
              </button>

              <button
                type="button"
                onClick={startSequence}
                className="w-full py-3 px-4 rounded-2xl bg-[#FFF0F6] text-[#FF6B9D] text-xs font-black active:scale-[0.98] transition-transform"
              >
                🚪 {STRINGS.doorAnim.spinAgainBtn}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/15 text-[#FCE7F3] text-xs font-bold active:scale-95"
            >
              ← {STRINGS.doorAnim.backBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
