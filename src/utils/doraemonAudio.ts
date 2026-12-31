// Trình tổng hợp giai điệu vui nhộn phong cách Doraemon & hiệu ứng mở bảo bối bằng Web Audio API (0ms, 100% offline)

let sharedAudioCtx: AudioContext | null = null;
const activeNodes: OscillatorNode[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function stopAllDoraemonAudio(): void {
  while (activeNodes.length > 0) {
    const osc = activeNodes.pop();
    try {
      osc?.stop();
    } catch {
      // Bỏ qua nếu oscillator đã kết thúc
    }
  }
}

// Phát 1 nốt nhạc dạng chuông hộp nhạc anime ấm áp
function playBellNote(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  volume = 0.16,
  type: OscillatorType = 'triangle'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.03);
  activeNodes.push(osc);
}

// Phát giai điệu vui tươi phong cách Doraemon (~2.5 giây khớp vòng quay món ăn)
export function playDoraemonDoorMelody(): void {
  stopAllDoraemonAudio();
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.04;

  // [tần số Hz, thời điểm bắt đầu (s), độ dài (s)]
  const melody: Array<[number, number, number]> = [
    [392.0, 0.0, 0.18],   // G4
    [523.25, 0.18, 0.22], // C5
    [523.25, 0.42, 0.16], // C5
    [659.25, 0.6, 0.2],   // E5
    [880.0, 0.82, 0.26],  // A5
    [659.25, 1.1, 0.18],  // E5
    [783.99, 1.3, 0.34],  // G5
    [783.99, 1.66, 0.16], // G5
    [880.0, 1.84, 0.16],  // A5
    [783.99, 2.02, 0.16], // G5
    [659.25, 2.2, 0.22],  // E5
  ];

  // Nền bass nhịp vui nhẹ nhàng
  const bass: Array<[number, number, number]> = [
    [261.63, 0.18, 0.24], // C4
    [196.0, 0.6, 0.22],   // G3
    [220.0, 0.82, 0.26],  // A3
    [196.0, 1.3, 0.3],    // G3
    [261.63, 1.84, 0.28], // C4
  ];

  for (const [freq, offset, dur] of melody) {
    playBellNote(ctx, freq, now + offset, dur, 0.16, 'triangle');
    playBellNote(ctx, freq * 2, now + offset, dur * 0.65, 0.035, 'sine');
  }

  for (const [freq, offset, dur] of bass) {
    playBellNote(ctx, freq, now + offset, dur, 0.06, 'sine');
  }
}

// Tiếng tích nhẹ mỗi khi vòng quay lướt sang 1 món mới
export function playSlotTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playBellNote(ctx, 1180, ctx.currentTime, 0.035, 0.04, 'sine');
}

// Phát hợp âm "Tèn ten tén tèn!" lúc chốt món trúng thưởng
export function playGadgetRevealFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;
  const fanfare: Array<[number, number, number]> = [
    [523.25, 0.0, 0.11],  // C5
    [659.25, 0.11, 0.11], // E5
    [783.99, 0.22, 0.11], // G5
    [1046.5, 0.34, 0.48], // C6 ngân sáng
  ];

  for (const [freq, offset, dur] of fanfare) {
    playBellNote(ctx, freq, now + offset, dur, 0.2, 'triangle');
    playBellNote(ctx, freq * 1.5, now + offset, dur * 0.55, 0.05, 'sine');
  }
}
