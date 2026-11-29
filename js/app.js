import { CONFIG } from './config.js';
import { FORMATS, drawFrame, totalDuration } from './render.js';
import { playMusic, decodeFile } from './audio.js';
import { exportVideo, canExport, pickType } from './export.js';
import { track } from './analytics.js';

const $ = (id) => document.getElementById(id);
const state = {
  photos: [], // { id, name, bitmap, thumb, caption, modified }
  format: 'vertical',
  music: 'birthday',
  audioBuffer: null,
  t: 0,
  playing: false,
  busy: false,
};
let nextId = 1;

const canvas = $('canvas');
const ctx = canvas.getContext('2d');

function project(watermark = CONFIG.watermark) {
  return {
    photos: state.photos,
    name: $('name').value.trim(),
    age: $('age').value ? String(parseInt($('age').value, 10)) : '',
    message: $('message').value.trim(),
    perPhoto: parseFloat($('per').value),
    watermark,
  };
}
function musicOpt() {
  return { kind: state.music, buffer: state.audioBuffer };
}
const fmt = () => FORMATS[state.format];
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- Rendering the preview ----------
function setCanvasSize() {
  const f = fmt();
  canvas.width = f.w;
  canvas.height = f.h;
}
function paint() {
  const p = project();
  const dur = totalDuration(p);
  state.t = Math.min(state.t, dur);
  drawFrame(ctx, canvas.width, canvas.height, p, state.t);
  $('scrub').value = String(Math.round((state.t / dur) * 1000));
  $('time').textContent = `${fmtTime(state.t)} / ${fmtTime(dur)}`;
}

// ---------- Playback ----------
let raf = 0;
let ac = null;
let stopMusic = () => {};
let playStart = 0; // ac time that corresponds to state.t at start of play
let playFrom = 0;

function stop() {
  state.playing = false;
  cancelAnimationFrame(raf);
  stopMusic();
  stopMusic = () => {};
  if (ac) { ac.close().catch(() => {}); ac = null; }
  $('play').textContent = 'Play';
  $('play').setAttribute('aria-label', 'Play');
}
async function play() {
  if (state.busy || !state.photos.length) return;
  const p = project();
  const dur = totalDuration(p);
  if (state.t >= dur - 0.05) state.t = 0;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1500))]);
  if (ac.state !== 'running') { ac.close().catch(() => {}); ac = null; return; }
  playFrom = state.t;
  playStart = ac.currentTime + 0.05;
  stopMusic = playMusic(ac, ac.destination, musicOpt(), playStart, dur - playFrom);
  state.playing = true;
  track('preview_play', { format: state.format, photos: state.photos.length });
  $('play').textContent = 'Pause';
  $('play').setAttribute('aria-label', 'Pause');
  const tick = () => {
    if (!state.playing) return;
    state.t = Math.max(0, playFrom + (ac.currentTime - playStart));
    if (state.t >= dur) { state.t = dur; paint(); stop(); return; }
    paint();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
$('play').addEventListener('click', () => (state.playing ? stop() : play()));
$('scrub').addEventListener('input', (e) => {
  const was = state.playing;
  if (was) stop();
  state.t = (e.target.value / 1000) * totalDuration(project());
  paint();
  if (was) play();
});

// ---------- Photos ----------
async function toBitmap(file) {
  const edge = CONFIG.maxPhotoEdge;
  let bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, edge / Math.max(bmp.width, bmp.height));
  if (s < 1) {
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    bmp.close && bmp.close();
    bmp = await createImageBitmap(c);
  }
  return bmp;
}
function thumbUrl(bmp) {
  const c = document.createElement('canvas');
  const s = 240 / Math.min(bmp.width, bmp.height);
  c.width = Math.round(Math.min(240, bmp.width * s));
  c.height = Math.round(Math.min(240, bmp.height * s));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
async function addFiles(fileList) {
  const files = [...fileList].filter((f) => f.type.startsWith('image/'));
  const room = CONFIG.maxPhotos - state.photos.length;
  if (files.length > room) alert(`Up to ${CONFIG.maxPhotos} photos please. Adding the first ${Math.max(room, 0)}.`);
  let failed = 0;
  for (const f of files.slice(0, Math.max(room, 0))) {
    try {
      const bitmap = await toBitmap(f);
      state.photos.push({ id: nextId++, name: f.name, bitmap, thumb: thumbUrl(bitmap), caption: '', modified: f.lastModified || 0 });
    } catch (e) { failed++; }
  }
  if (files.length) track('photos_added', { count: files.length - failed, failed, total_photos: state.photos.length });
  if (failed) alert(`${failed} photo${failed > 1 ? 's' : ''} couldn't be opened (HEIC from some phones needs Safari, or convert to JPG).`);
  refresh();
}
function renderThumbs() {
  const ul = $('thumbs');
  ul.textContent = '';
  state.photos.forEach((ph, i) => {
    const li = document.createElement('li');
    li.className = 'thumb';
    const img = document.createElement('img');
    img.src = ph.thumb; img.alt = ph.name;
    const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
    const tools = document.createElement('div'); tools.className = 'tools';
    const mk = (txt, label, fn, dis) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', `${label} photo ${i + 1}`);
      b.disabled = !!dis; b.addEventListener('click', fn); return b;
    };
    tools.append(
      mk('←', 'Move earlier', () => move(i, -1), i === 0),
      mk('→', 'Move later', () => move(i, 1), i === state.photos.length - 1),
      mk('✕', 'Remove', () => { state.photos.splice(i, 1); refresh(); })
    );
    const cap = document.createElement('input');
    cap.type = 'text'; cap.maxLength = 40; cap.placeholder = 'Caption'; cap.value = ph.caption;
    cap.setAttribute('aria-label', `Caption for photo ${i + 1}`);
    cap.addEventListener('input', () => { ph.caption = cap.value; if (!state.playing) paint(); });
    li.append(img, n, tools, cap);
    ul.append(li);
  });
  $('thumbHint').hidden = !state.photos.length;
}
function move(i, d) {
  const j = i + d;
  if (j < 0 || j >= state.photos.length) return;
  [state.photos[i], state.photos[j]] = [state.photos[j], state.photos[i]];
  refresh();
}
function refresh() {
  renderThumbs();
  $('empty').classList.toggle('hide', state.photos.length > 0);
  $('exportOne').disabled = $('exportAll').disabled = state.busy || !state.photos.length || !canExport();
  if (!state.playing) paint();
}
$('files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
const drop = $('drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
$('sortDate').addEventListener('click', () => { track('photos_sort'); state.photos.sort((a, b) => a.modified - b.modified); refresh(); });
$('shuffle').addEventListener('click', () => {
  track('photos_shuffle');
  for (let i = state.photos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [state.photos[i], state.photos[j]] = [state.photos[j], state.photos[i]]; }
  refresh();
});
$('clearAll').addEventListener('click', () => { stop(); state.photos = []; state.t = 0; refresh(); });

// ---------- Details ----------
['name', 'age', 'message'].forEach((id) => $(id).addEventListener('input', () => { if (!state.playing) paint(); }));
$('per').addEventListener('input', () => { $('perOut').textContent = parseFloat($('per').value).toFixed(1); if (!state.playing) paint(); });

// ---------- Music ----------
document.querySelectorAll('input[name=music]').forEach((r) => r.addEventListener('change', async () => {
  if (!r.checked) return;
  if (state.playing) stop();
  if (r.value === 'file') { $('audioFile').click(); if (!state.audioBuffer) { /* wait for pick */ } }
  state.music = r.value;
  track('music_select', { music: r.value });
  $('audioName').textContent = r.value === 'file' && state.audioBuffer ? $('audioName').dataset.n || '' : '';
}));
$('audioFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) { if (!state.audioBuffer) { state.music = 'birthday'; document.querySelector('input[name=music][value=birthday]').checked = true; } return; }
  try {
    state.audioBuffer = await decodeFile(f);
    state.music = 'file';
    $('audioName').dataset.n = `Using: ${f.name}`;
    $('audioName').textContent = `Using: ${f.name}`;
  } catch (err) {
    alert("That audio file couldn't be read. Try an MP3 or M4A.");
    state.music = 'birthday';
    document.querySelector('input[name=music][value=birthday]').checked = true;
  }
  e.target.value = '';
});

// ---------- Formats ----------
function buildFormats() {
  const wrap = $('formats');
  Object.values(FORMATS).forEach((f, i) => {
    const l = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio'; r.name = 'fmt'; r.value = f.id; r.checked = i === 0;
    const s = document.createElement('span'); s.textContent = f.label; s.title = f.hint;
    l.append(r, s);
    r.addEventListener('change', () => { if (state.playing) stop(); state.format = f.id; track('format_select', { format: f.id }); setCanvasSize(); paint(); });
    wrap.append(l);
  });
}

// ---------- Export ----------
const ext = (blob) => (blob.type.includes('mp4') ? 'mp4' : 'webm');
function addResult(blob, f) {
  const url = URL.createObjectURL(blob);
  const slug = ($('name').value.trim() || 'birthday').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'birthday';
  const file = `${slug}-birthday-${f.id}.${ext(blob)}`;
  const li = document.createElement('li');
  li.className = 'result';
  const v = document.createElement('video');
  v.src = url; v.controls = true; v.playsInline = true; v.preload = 'metadata';
  const box = document.createElement('div');
  const st = document.createElement('strong'); st.textContent = `${f.label} · ${(blob.size / 1048576).toFixed(1)} MB`;
  const hint = document.createElement('span'); hint.className = 'hint'; hint.textContent = f.hint;
  const row = document.createElement('div'); row.className = 'row';
  const dl = document.createElement('a'); dl.className = 'btn main'; dl.href = url; dl.download = file; dl.textContent = 'Download';
  dl.addEventListener('click', () => track('video_download', { format: f.id, file_type: ext(blob) }));
  row.append(dl);
  const fileObj = new File([blob], file, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [fileObj] })) {
    const sh = document.createElement('button'); sh.type = 'button'; sh.textContent = 'Share';
    sh.addEventListener('click', () => { track('video_share', { format: f.id }); return navigator.share({ files: [fileObj], title: 'Happy Birthday!' }).catch(() => {}); });
    row.append(sh);
  }
  box.append(st, hint, row);
  if (ext(blob) === 'webm') {
    const w = document.createElement('p'); w.className = 'hint';
    w.textContent = 'This browser saves WebM. For the widest phone and WhatsApp support, make it in Chrome on Android or Safari on iPhone to get MP4.';
    box.append(w);
  }
  li.append(v, box);
  $('results').prepend(li);
}
async function runExport(formats) {
  if (state.busy || !state.photos.length) return;
  stop();
  state.busy = true; refresh();
  $('progress').hidden = false;
  try {
    for (let i = 0; i < formats.length; i++) {
      const f = formats[i];
      const t0 = performance.now();
      track('video_export_start', { format: f.id, photos: state.photos.length, music: state.music, has_name: !!$('name').value.trim(), has_message: !!$('message').value.trim(), batch: formats.length > 1 });
      const label = `Recording ${f.label} (${i + 1} of ${formats.length})`;
      const blob = await exportVideo(project(), f, musicOpt(), (pr) => {
        $('bar').style.width = `${Math.round(pr * 100)}%`;
        $('progressText').textContent = `${label} · ${Math.round(pr * 100)}%`;
      });
      addResult(blob, f);
      track('video_export_complete', { format: f.id, file_type: ext(blob), size_mb: Math.round(blob.size / 104857.6) / 10, seconds: Math.round((performance.now() - t0) / 1000), photos: state.photos.length });
    }
  } catch (e) {
    track('video_export_error', { reason: e && e.message === 'audio-blocked' ? 'audio-blocked' : 'other' });
    alert(e && e.message === 'audio-blocked'
      ? 'Your browser blocked audio playback, which recording needs. Tap the button again.'
      : 'Something went wrong while recording. Please try again.');
    console.error(e);
  }
  $('progress').hidden = true; $('bar').style.width = '0';
  state.busy = false; refresh();
}
$('exportOne').addEventListener('click', () => runExport([fmt()]));
$('exportAll').addEventListener('click', () => runExport(Object.values(FORMATS)));

// ---------- Start ----------
if (CONFIG.donateUrl) $('donate').href = CONFIG.donateUrl; else $('donate').hidden = true;
if (new URLSearchParams(location.search).get('thanks')) { $('thanks').hidden = false; track('donate_complete'); }
if (!canExport() || pickType() === null) { $('unsupported').hidden = false; track('export_unsupported'); }
buildFormats();
setCanvasSize();
refresh();
// Re-paint once the display font has loaded.
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paint());
