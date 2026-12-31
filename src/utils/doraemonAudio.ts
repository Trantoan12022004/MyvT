// Trình tổng hợp giai điệu Doraemon 2 câu đầy đủ & âm thanh rút bảo bối kinh điển bằng Web Audio API (0ms, 100% offline)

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
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.04);
  activeNodes.push(osc);
}

// Phát trọn 2 câu giai điệu vui tươi phong cách Doraemon (~4.4 giây khớp nhịp mở cửa & quay món)
export function playDoraemonDoorMelody(): void {
  stopAllDoraemonAudio();
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.05;

  // [tần số Hz, thời điểm bắt đầu (s), độ dài (s)]
  const melody: Array<[number, number, number]> = [
    // Câu 1: nhịp mở cánh cửa hào hứng
    [392.0, 0.0, 0.24],   // G4
    [523.25, 0.26, 0.28], // C5
    [523.25, 0.58, 0.22], // C5
    [659.25, 0.84, 0.26], // E5
    [880.0, 1.14, 0.34],  // A5
    [659.25, 1.52, 0.24], // E5
    [783.99, 1.8, 0.46],  // G5
    // Câu 2: nhịp quay món chậm rãi vui tai
    [783.99, 2.32, 0.22], // G5
    [880.0, 2.58, 0.22],  // A5
    [783.99, 2.84, 0.22], // G5
    [659.25, 3.1, 0.24],  // E5
    [698.46, 3.38, 0.24], // F5
    [659.25, 3.66, 0.24], // E5
    [587.33, 3.94, 0.44], // D5 ngân chờ rút bảo bối
  ];

  // Nền đệm nhịp ấm áp
  const bass: Array<[number, number, number]> = [
    [261.63, 0.26, 0.35],
    [196.0, 0.84, 0.35],
    [220.0, 1.14, 0.4],
    [196.0, 1.8, 0.45],
    [261.63, 2.32, 0.38],
    [220.0, 2.84, 0.38],
    [174.61, 3.38, 0.38],
    [196.0, 3.94, 0.48],
  ];

  for (const [freq, offset, dur] of melody) {
    playBellNote(ctx, freq, now + offset, dur, 0.16, 'triangle');
    playBellNote(ctx, freq * 2, now + offset, dur * 0.7, 0.035, 'sine');
  }

  for (const [freq, offset, dur] of bass) {
    playBellNote(ctx, freq, now + offset, dur, 0.06, 'sine');
  }
}

// Tiếng tích chuông nhỏ nhẹ mỗi nhịp vòng quay lướt qua 1 món mới
export function playSlotTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playBellNote(ctx, 1120, ctx.currentTime, 0.045, 0.035, 'sine');
}

// Mô phỏng tiếng rút bảo bối kinh điển của Doraemon: vút lấp lánh đi lên -> "Tèn ten tén tèn!!" ngân vang
export function playGadgetRevealFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;

  // 1. Tiếng vút lấp lánh khi rút bảo bối ra khỏi Cánh cửa
  const shimmer = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  shimmer.forEach((freq, i) => {
    playBellNote(ctx, freq, now + i * 0.045, 0.14, 0.08, 'sine');
  });

  // 2. Hợp âm "Tèn - ten - tén - TÈN!!" rực rỡ ngân dài ~1 giây
  const base = now + 0.28;
  playBellNote(ctx, 523.25, base + 0.0, 0.14, 0.2, 'triangle');   // C5
  playBellNote(ctx, 659.25, base + 0.14, 0.14, 0.2, 'triangle');  // E5
  playBellNote(ctx, 783.99, base + 0.28, 0.14, 0.22, 'triangle'); // G5

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playBellNote(ctx, freq, base + 0.44, 0.98, idx === 3 ? 0.22 : 0.1, 'triangle');
  });
}
