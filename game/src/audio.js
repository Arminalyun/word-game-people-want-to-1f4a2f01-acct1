// WORD FORGE — tiny WebAudio sound effects, no audio files. Never throws:
// every play function no-ops silently when audio is missing, suspended, or muted.
let audioCtx = null;
let muted = false;

function tone(freq, dur, type, vol, when, slideTo) {
  if (!audioCtx || muted || audioCtx.state !== "running") return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const t0 = audioCtx.currentTime + (when || 0);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (err) {
    // Sound is decoration; a failure here must never break the game.
  }
}

/** Create/resume the AudioContext. Call from a user gesture (pointer/key). */
export function ensureAudio() {
  if (muted) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (err) {
    audioCtx = null;
  }
}

/** Bright two-note chime, like metal ringing. */
export function playForge() {
  tone(660, 0.14, "sine", 0.22, 0);
  tone(990, 0.22, "sine", 0.2, 0.09);
}

/** Low dull thud, a tone sliding down. */
export function playFizzle() {
  tone(160, 0.35, "triangle", 0.25, 0, 70);
}

/** Short soft tick for picking a block. */
export function playClick() {
  tone(1200, 0.04, "sine", 0.12, 0);
}

/** Small rising arpeggio for the end screen. */
export function playWin() {
  tone(523, 0.14, "sine", 0.2, 0);
  tone(659, 0.14, "sine", 0.2, 0.12);
  tone(784, 0.14, "sine", 0.2, 0.24);
  tone(1046, 0.28, "sine", 0.22, 0.36);
}

export function setMuted(m) {
  muted = !!m;
}

export function isMuted() {
  return muted;
}
