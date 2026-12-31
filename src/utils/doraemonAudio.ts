// Bộ tổng hợp âm thanh hoạt hình Doraemon bằng Web Audio API (0ms, 100% offline, 2 bộ SFX riêng cho Túi 4D & Cánh cửa 3D)

let sharedAudioCtx: AudioContext | null = null;
const activeSources: AudioScheduledSourceNode[] = [];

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
  while (activeSources.length > 0) {
    const node = activeSources.pop();
    try {
      node?.stop();
    } catch {
      // Bỏ qua nếu nguồn âm thanh đã kết thúc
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
  activeSources.push(osc);
}

// 1. TÚI 4D (Nhịp 1): Tiếng lục lọi đàn hồi vui nhộn bên trong Túi không gian 4 chiều (pop-pop)
export function playPocketRummageSfx(): void {
  stopAllDoraemonAudio();
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;
  const pops = [310, 420, 360, 490, 390, 560];
  pops.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + i * 0.125;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.78, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.38, t + 0.075);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
    activeSources.push(osc);
  });
}

// 2. TÚI 4D (Nhịp 2): Trọn 2 câu giai điệu vui tươi phong cách Doraemon (~4.4s)
export function playDoraemonDoorMelody(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.05;

  const melody: Array<[number, number, number]> = [
    [392.0, 0.0, 0.24],
    [523.25, 0.26, 0.28],
    [523.25, 0.58, 0.22],
    [659.25, 0.84, 0.26],
    [880.0, 1.14, 0.34],
    [659.25, 1.52, 0.24],
    [783.99, 1.8, 0.46],
    [783.99, 2.32, 0.22],
    [880.0, 2.58, 0.22],
    [783.99, 2.84, 0.22],
    [659.25, 3.1, 0.24],
    [698.46, 3.38, 0.24],
    [659.25, 3.66, 0.24],
    [587.33, 3.94, 0.44],
  ];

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
    playBellNote(ctx, freq, now + offset, dur, 0.15, 'triangle');
    playBellNote(ctx, freq * 2, now + offset, dur * 0.7, 0.032, 'sine');
  }
  for (const [freq, offset, dur] of bass) {
    playBellNote(ctx, freq, now + offset, dur, 0.055, 'sine');
  }
}

// 3. Tiếng tích chuông nhỏ nhẹ mỗi nhịp vòng quay lướt qua 1 ứng viên mới
export function playSlotTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playBellNote(ctx, 1120, ctx.currentTime, 0.045, 0.035, 'sine');
}

// 4. TÚI 4D (Nhịp 3): Tiếng rút bảo bối kinh điển "vút lấp lánh -> Tèn - ten - tén - TÈN!!"
export function playGadgetRevealFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.02;

  const shimmer = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  shimmer.forEach((freq, i) => {
    playBellNote(ctx, freq, now + i * 0.045, 0.14, 0.08, 'sine');
  });

  const base = now + 0.28;
  playBellNote(ctx, 523.25, base + 0.0, 0.14, 0.2, 'triangle');
  playBellNote(ctx, 659.25, base + 0.14, 0.14, 0.2, 'triangle');
  playBellNote(ctx, 783.99, base + 0.28, 0.14, 0.22, 'triangle');

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playBellNote(ctx, freq, base + 0.44, 0.98, idx === 3 ? 0.22 : 0.1, 'triangle');
  });
}

// 5. CÁNH CỬA 3D (Nhịp 1): Tiếng vặn tay nắm vàng "cạch - tách!" mở chốt khóa
export function playDoorKnobClickSfx(): void {
  stopAllDoraemonAudio();
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.04;
  playBellNote(ctx, 720, now, 0.045, 0.11, 'square');
  playBellNote(ctx, 1180, now + 0.065, 0.055, 0.1, 'triangle');
  playBellNote(ctx, 1567.98, now + 0.15, 0.18, 0.06, 'sine');
}

// 6. CÁNH CỬA 3D (Nhịp 2): Tiếng luồng gió xuyên cổng không gian + đàn harp lấp lánh
export function playDoorOpenPortalSfx(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;

  const bufferSize = Math.floor(ctx.sampleRate * 1.45);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(2.5, now);
  filter.frequency.setValueAtTime(240, now);
  filter.frequency.exponentialRampToValueAtTime(1450, now + 0.8);
  filter.frequency.exponentialRampToValueAtTime(480, now + 1.42);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.14, now + 0.52);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.42);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 1.44);
  activeSources.push(noise);

  const harp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98];
  harp.forEach((f, idx) => {
    playBellNote(ctx, f, now + 0.14 + idx * 0.075, 0.34, 0.075, 'sine');
  });
}

// 7. CÁNH CỬA 3D (Nhịp 2-3): Nhạc phiêu lưu đi chơi tươi sáng (~3.6s)
export function playDoorAdventureMelody(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.05;

  const notes: Array<[number, number, number]> = [
    [523.25, 0.0, 0.2],
    [659.25, 0.22, 0.2],
    [783.99, 0.44, 0.28],
    [1046.5, 0.76, 0.36],
    [987.77, 1.16, 0.22],
    [880.0, 1.42, 0.22],
    [783.99, 1.68, 0.4],
    [698.46, 2.14, 0.22],
    [783.99, 2.4, 0.22],
    [880.0, 2.66, 0.26],
    [1046.5, 2.96, 0.48],
  ];

  for (const [freq, offset, dur] of notes) {
    playBellNote(ctx, freq, now + offset, dur, 0.13, 'triangle');
    playBellNote(ctx, freq * 1.5, now + offset, dur * 0.6, 0.025, 'sine');
  }
}

// 8. CÁNH CỬA 3D (Nhịp 3-4): Hợp âm "Tà-đaa!!" rực rỡ khi tới điểm đi chơi
export function playPortalArrivalFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;

  const arpeggio = [587.33, 739.99, 880.0, 1174.66, 1479.98];
  arpeggio.forEach((f, idx) => {
    playBellNote(ctx, f, now + idx * 0.055, 0.22, 0.09, 'sine');
  });

  const chordAt = now + 0.32;
  [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
    playBellNote(ctx, f, chordAt, 0.95, idx === 3 ? 0.2 : 0.11, 'triangle');
  });
}
