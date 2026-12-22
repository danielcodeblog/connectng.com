// Shared Web Audio notification sound service.
// Uses a single reusable AudioContext unlocked on user gesture so incoming
// realtime messages play reliably across desktop and mobile browsers without
// depending on external MP3 hosts that can fail or be blocked.

let sharedAudioCtx: AudioContext | null = null;
let unlockListenersInstalled = false;
let lastPlayedAt = 0;

const MIN_REPLAY_GAP_MS = 250;

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getOrCreateAudioContext(): AudioContext | null {
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return null;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function primeSilentBuffer(ctx: AudioContext) {
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore priming failures
  }
}

/**
 * Unlocks / resumes the shared AudioContext during a user gesture.
 * Safe to call multiple times.
 */
export function unlockNotificationAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  primeSilentBuffer(ctx);
}

/**
 * Installs lightweight global interaction listeners so the first tap, click,
 * or keypress unlocks Web Audio before realtime messages arrive.
 * Keeps listeners active while suspended (e.g. after mobile tab switching).
 */
export function installAudioUnlockListeners(): () => void {
  if (typeof window === 'undefined' || unlockListenersInstalled) {
    return () => {};
  }
  unlockListenersInstalled = true;

  const handleGesture = () => {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          primeSilentBuffer(ctx);
        })
        .catch(() => {});
    }
  };

  window.addEventListener('pointerdown', handleGesture, { passive: true, capture: true });
  window.addEventListener('touchstart', handleGesture, { passive: true, capture: true });
  window.addEventListener('keydown', handleGesture, { passive: true, capture: true });

  return () => {
    window.removeEventListener('pointerdown', handleGesture, { capture: true });
    window.removeEventListener('touchstart', handleGesture, { capture: true });
    window.removeEventListener('keydown', handleGesture, { capture: true });
    unlockListenersInstalled = false;
  };
}

/**
 * Plays ConnectUp's subtle two-note message chime (E5 -> B5).
 * Awaits AudioContext.resume() before scheduling oscillators so notes are
 * never dropped while the browser wakes the audio thread.
 */
export async function playChatNotificationSound(options?: { force?: boolean }): Promise<void> {
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastPlayedAt < MIN_REPLAY_GAP_MS) {
    return;
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  if (ctx.state !== 'running') {
    return;
  }

  lastPlayedAt = Date.now();

  try {
    const now = ctx.currentTime + 0.01;

    const scheduleNote = (
      freq: number,
      startOffset: number,
      duration: number,
      peakGain: number
    ) => {
      const start = now + startOffset;

      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmonicGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, start);

      harmonicGain.gain.setValueAtTime(0.14, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + duration + 0.03);
      harmonic.stop(start + duration + 0.03);
    };

    scheduleNote(659.25, 0, 0.24, 0.14); // E5
    scheduleNote(987.77, 0.09, 0.34, 0.11); // B5
  } catch {
    // Ignore audio scheduling errors
  }
}
