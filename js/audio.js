// Music: a bouncy synthesised "Happy Birthday" (the melody is public domain),
// or the user's own track. Both are scheduled on a Web Audio context so the
// same code drives the live preview and the export.

const BPM = 140;
const BEAT = 60 / BPM;
const LOOP_BEATS = 24;

// [startBeat, midiNote, lengthInBeats]
const MELODY = [
  [0, 67, 0.75], [0.75, 67, 0.25], [1, 69, 1], [2, 67, 1], [3, 72, 1], [4, 71, 2],
  [6, 67, 0.75], [6.75, 67, 0.25], [7, 69, 1], [8, 67, 1], [9, 74, 1], [10, 72, 2],
  [12, 67, 0.75], [12.75, 67, 0.25], [13, 79, 1], [14, 76, 1], [15, 72, 1], [16, 71, 1], [17, 69, 1],
  [18, 77, 0.75], [18.75, 77, 0.25], [19, 76, 1], [20, 72, 1], [21, 74, 1], [22, 72, 2],
];
// Chord for each bar, keyed by the bar's first beat.
const BARS = { 1: 'C', 4: 'G', 7: 'G', 10: 'C', 13: 'C', 16: 'F', 19: 'C', 22: 'C' };
const CHORDS = { C: [48, 60, 64, 67], G: [43, 55, 59, 62], F: [41, 53, 57, 60] };

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function note(ctx, out, type, midi, at, len, vol) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(vol * 0.5, at + Math.min(0.12, len * 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

function scheduleSynth(ctx, out, start, duration) {
  const loopLen = LOOP_BEATS * BEAT;
  for (let base = start; base < start + duration; base += loopLen) {
    for (const [b, m, l] of MELODY) {
      const at = base + b * BEAT;
      if (at > start + duration) break;
      note(ctx, out, 'square', m, at, l * BEAT * 0.92, 0.07);
      note(ctx, out, 'triangle', m + 12, at, l * BEAT * 0.6, 0.04);
    }
    let chord = 'C';
    for (let b = 0; b < LOOP_BEATS; b++) {
      const at = base + b * BEAT;
      if (at > start + duration) break;
      if (BARS[b]) chord = BARS[b];
      const [root, ...tri] = CHORDS[chord];
      const onDown = (b - 1 + 3) % 3 === 0;
      if (onDown) note(ctx, out, 'triangle', root, at, BEAT * 0.9, 0.22);
      else tri.forEach((m) => note(ctx, out, 'sine', m - 12, at, BEAT * 0.35, 0.035));
    }
  }
}

function scheduleFile(ctx, out, buffer, start, duration) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.connect(out);
  src.start(start);
  src.stop(start + duration + 0.1);
  return src;
}

// Returns a function that stops everything. `music` = { kind: 'birthday'|'file'|'none', buffer }
export function playMusic(ctx, destination, music, start, duration) {
  if (!music || music.kind === 'none') return () => {};
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, start);
  master.gain.exponentialRampToValueAtTime(1, start + 0.3);
  master.gain.setValueAtTime(1, Math.max(start + 0.3, start + duration - 1.8));
  master.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  master.connect(destination);
  if (music.kind === 'file' && music.buffer) scheduleFile(ctx, master, music.buffer, start, duration);
  else scheduleSynth(ctx, master, start, duration);
  return () => { try { master.disconnect(); } catch (e) { /* already stopped */ } };
}

export async function decodeFile(file) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const data = await file.arrayBuffer();
  const buf = await ctx.decodeAudioData(data);
  ctx.close();
  return buf;
}
