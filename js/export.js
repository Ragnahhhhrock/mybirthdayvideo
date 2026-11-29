// Records the canvas animation plus music into a video file, in real time.
import { drawFrame, totalDuration } from './render.js';
import { playMusic } from './audio.js';

const TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function pickType() {
  if (typeof MediaRecorder === 'undefined') return null;
  return TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

export function canExport() {
  return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
}

export async function exportVideo(project, format, music, onProgress) {
  const { w, h } = format;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const duration = totalDuration(project);
  drawFrame(g, w, h, project, 0);

  const stream = canvas.captureStream(30);
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  // The audio clock drives the recording. If the browser keeps it suspended
  // (no recent tap), fail fast instead of hanging forever.
  await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1500))]);
  if (ac.state !== 'running') {
    ac.close();
    throw new Error('audio-blocked');
  }
  const dest = ac.createMediaStreamDestination();
  const hasAudio = music && music.kind !== 'none';
  if (hasAudio) stream.addTrack(dest.stream.getAudioTracks()[0]);

  const mimeType = pickType();
  const rec = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: w * h > 900000 ? 6_000_000 : 4_000_000,
    audioBitsPerSecond: 128_000,
  });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise((resolve) => { rec.onstop = resolve; });

  const t0 = ac.currentTime + 0.15;
  const stopMusic = hasAudio ? playMusic(ac, dest, music, t0, duration) : () => {};
  rec.start(1000);

  await new Promise((resolve) => {
    const tick = () => {
      const t = Math.max(0, ac.currentTime - t0);
      drawFrame(g, w, h, project, Math.min(t, duration));
      onProgress && onProgress(Math.min(1, t / duration));
      if (t >= duration + 0.1) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  rec.stop();
  await done;
  stopMusic();
  stream.getTracks().forEach((tr) => tr.stop());
  ac.close();
  const type = (rec.mimeType || mimeType || 'video/webm').split(';')[0];
  return new Blob(chunks, { type });
}
