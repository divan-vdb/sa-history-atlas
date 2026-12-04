// Timeline scrubber (plan §6, D5, D12): non-linear D3 track, month snapping from 1488,
// play / reverse / speeds, ±month, ±year, ±event, era chips and an event-density strip.
import { tToFrac, fracToT, snap, T_MIN, T_MAX, SEGMENTS, yearMonth, fromYearMonth, unitAt } from './time.js';
import { t as tx, fmtSlider } from './i18n.js';
import { ERAS, SPEEDS } from './config.js';

const d3 = window.d3;
const chev = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const ICON = {
  prevEvent: '<path d="M5 5h2.4v14H5z"/><path d="M19 5v14L8.5 12z"/>',
  backYear: chev('M12 6l-6 6 6 6M19 6l-6 6 6 6'),
  backMonth: chev('M15 6l-6 6 6 6'),
  reverse: '<path d="M17 5v14L6 12z"/>',
  play: '<path d="M7 5v14l11-7z"/>',
  pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  fwdMonth: chev('M9 6l6 6-6 6'),
  fwdYear: chev('M5 6l6 6-6 6M12 6l6 6-6 6'),
  nextEvent: '<path d="M16.6 5H19v14h-2.4z"/><path d="M5 5v14l10.5-7z"/>',
};
const svgIcon = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>`;

export function initTimeline(root, opts) {
  const { getT, setT, eventTimes, recordStarts, onRender, onCalendar } = opts;
  let playing = 0;          // -1 reverse, 0 paused, 1 forward
  let speed = localStorage.getItem('atlas.speed') || '1y';
  let tCont = getT();
  let raf = 0;
  let last = 0;

  root.innerHTML = `
    <div class="tl-top">
      <div class="tl-readout" id="tl-readout" aria-live="polite">
        <button type="button" class="tl-cal tl-cal-m" data-cal="month"></button>
        <button type="button" class="tl-cal tl-cal-y" data-cal="year"></button>
      </div>
      <div class="tl-controls" role="toolbar" data-i18n-attr="aria-label:timeline.label">
        <button type="button" class="tl-btn" data-act="prevEvent">${svgIcon(ICON.prevEvent)}</button>
        <button type="button" class="tl-btn tl-wide" data-act="backYear">${svgIcon(ICON.backYear)}</button>
        <button type="button" class="tl-btn" data-act="backMonth">${svgIcon(ICON.backMonth)}</button>
        <button type="button" class="tl-btn" data-act="reverse">${svgIcon(ICON.reverse)}</button>
        <button type="button" class="tl-btn tl-play" data-act="play">${svgIcon(ICON.play)}</button>
        <button type="button" class="tl-btn" data-act="fwdMonth">${svgIcon(ICON.fwdMonth)}</button>
        <button type="button" class="tl-btn tl-wide" data-act="fwdYear">${svgIcon(ICON.fwdYear)}</button>
        <button type="button" class="tl-btn" data-act="nextEvent">${svgIcon(ICON.nextEvent)}</button>
        <label class="tl-speed"><span class="sr-only" data-i18n="timeline.speed"></span>
          <select id="tl-speed">${SPEEDS.map(s => `<option value="${s.id}">${s.id}</option>`).join('')}</select>
        </label>
      </div>
    </div>
    <div class="tl-track" id="tl-track" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="1000"></div>
    <div class="tl-eras" role="group" id="tl-eras"></div>`;

  const readout = root.querySelector('#tl-readout');
  const calM = readout.querySelector('.tl-cal-m'), calY = readout.querySelector('.tl-cal-y');
  readout.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cal]'); if (!b || b.disabled) return;
    const { y, m } = yearMonth(getT());
    onCalendar?.(y, m, b.dataset.cal);
  });
  const track = root.querySelector('#tl-track');
  const speedSel = root.querySelector('#tl-speed');
  const erasEl = root.querySelector('#tl-eras');
  const playBtn = root.querySelector('[data-act="play"]');
  const revBtn = root.querySelector('[data-act="reverse"]');
  speedSel.value = speed;

  // ------------------------------------------------------------ drawing
  const svg = d3.select(track).append('svg').attr('class', 'tl-svg');
  const gBands = svg.append('g').attr('class', 'tl-bands');
  const gDensity = svg.append('g').attr('class', 'tl-density');
  const gAxis = svg.append('g').attr('class', 'tl-axis');
  const gHandle = svg.append('g').attr('class', 'tl-handle');
  // the red marker: a glowing line, a cap at the top, and a diamond knob with a light core
  gHandle.append('line').attr('class', 'tl-handle-line');
  gHandle.append('path').attr('class', 'tl-handle-cap').attr('d', 'M-6,0 L6,0 L0,7 Z');
  gHandle.append('circle').attr('class', 'tl-handle-ring').attr('r', 15);
  gHandle.append('path').attr('class', 'tl-handle-knob').attr('d', 'M0,-11 L11,0 L0,11 L-11,0 Z');
  gHandle.append('path').attr('class', 'tl-handle-core').attr('d', 'M0,-4 L4,0 L0,4 L-4,0 Z');
  let W = 600; const H = 58; const AXIS_Y = 38;
  const x = (tv) => tToFrac(tv) * W;

  function eraEnd(i) { return i + 1 < ERAS.length ? ERAS[i + 1].start : T_MAX; }

  function draw() {
    W = Math.max(280, track.clientWidth);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    // era bands
    const bands = gBands.selectAll('g.band').data(ERAS, d => d.id).join(enter => {
      const g = enter.append('g').attr('class', 'band');
      g.append('rect'); g.append('text'); return g;
    });
    bands.select('rect')
      .attr('x', (d) => x(d.start)).attr('y', 0).attr('height', 14)
      .attr('width', (d, i) => Math.max(0, x(eraEnd(i)) - x(d.start)))
      .attr('class', (d, i) => `band-rect band-${i % 2}`);
    bands.select('text')
      .attr('x', (d, i) => (x(d.start) + x(eraEnd(i))) / 2).attr('y', 10.5)
      .text((d, i) => { const w = x(eraEnd(i)) - x(d.start); const label = tx(`eras.${d.id}`); return w > label.length * 5.6 + 6 ? label : ''; });
    // density strip
    const bins = new Map(); const bw = 3;
    for (const s of recordStarts()) { const b = Math.floor(x(s) / bw); bins.set(b, (bins.get(b) ?? 0) + 1); }
    const max = Math.max(1, ...bins.values());
    gDensity.selectAll('rect').data([...bins.entries()]).join('rect')
      .attr('x', ([b]) => b * bw).attr('width', bw - 0.5)
      .attr('y', ([, n]) => AXIS_Y - 4 - 16 * Math.sqrt(n / max)).attr('height', ([, n]) => 16 * Math.sqrt(n / max));
    // axis: line, segment breaks, ticks
    gAxis.selectAll('*').remove();
    gAxis.append('line').attr('class', 'tl-axis-line').attr('x1', 0).attr('x2', W).attr('y1', AXIS_Y).attr('y2', AXIS_Y);
    const ticks = [];
    ticks.push({ t: -3_000_000, label: tx('timeline.tick_ma', { n: 3 }), major: true });
    ticks.push({ t: -100_000, label: W >= 700 ? tx('timeline.tick_ka', { n: 100 }) : '', major: true });
    ticks.push({ t: 1, label: W >= 700 ? tx('dates.ce', { y: 1 }) : '', major: true });
    for (let y = 1500; y <= 2000; y += 50) ticks.push({ t: y, label: (y % 100 === 0 && (W >= 480 || y % 200 === 0)) || W > 900 ? String(y) : '', major: y % 100 === 0 });
    const tk = gAxis.selectAll('g.tick').data(ticks).join('g').attr('class', d => `tick${d.major ? ' major' : ''}`)
      .attr('transform', d => `translate(${x(d.t)},${AXIS_Y})`);
    tk.append('line').attr('y1', -3).attr('y2', d => (d.major ? 6 : 4));
    tk.append('text').attr('y', 17).attr('text-anchor', d => (d.t === -3_000_000 ? 'start' : 'middle')).text(d => d.label);
    for (const s of SEGMENTS.slice(1)) {
      gAxis.append('line').attr('class', 'tl-break').attr('x1', s.f0 * W).attr('x2', s.f0 * W).attr('y1', 0).attr('y2', H - 14);
    }
    gHandle.raise();
    render();
  }

  function render() {
    const tv = getT();
    const px = x(tv);
    gHandle.select('line').attr('x1', px).attr('x2', px).attr('y1', 0).attr('y2', AXIS_Y + 12);
    gHandle.select('.tl-handle-cap').attr('transform', `translate(${px},0)`);
    gHandle.select('.tl-handle-ring').attr('cx', px).attr('cy', AXIS_Y);
    gHandle.selectAll('.tl-handle-knob, .tl-handle-core').attr('transform', `translate(${px},${AXIS_Y})`);
    const label = fmtSlider(tv);
    // the month and the year are buttons that open the calendar of days (D28); before 1488 only the year shows
    if (tv >= 1488) {
      const { y, m } = yearMonth(tv);
      calM.hidden = false; calM.textContent = tx('months.long')[m - 1]; calY.textContent = String(y); calY.disabled = false;
      calM.title = tx('calendar.open_month'); calY.title = tx('calendar.open_year');
    } else { calM.hidden = true; calY.textContent = label; calY.disabled = true; calY.title = ''; }
    onRender?.(tv, label, currentEra(tv));
    track.setAttribute('aria-valuenow', String(Math.round(tToFrac(tv) * 1000)));
    track.setAttribute('aria-valuetext', label);
    const cur = currentEra(tv);
    erasEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.era === cur)));
  }

  function currentEra(tv) {
    let id = ERAS[0].id;
    for (const e of ERAS) if (tv >= e.start - 1e-9) id = e.id;
    return id;
  }

  function buildEras() {
    erasEl.innerHTML = ERAS.map(e => `<button type="button" class="chip" data-era="${e.id}">${tx(`eras.${e.id}`)}</button>`).join('');
  }

  // ------------------------------------------------------------ interaction
  const fromPointer = (evx) => snap(fracToT(evx / W));
  d3.select(track).call(d3.drag()
    .container(track)
    .on('start', (ev) => { pause(); setT(fromPointer(ev.x)); track.classList.add('dragging'); })
    .on('drag', (ev) => setT(fromPointer(ev.x)))
    .on('end', () => track.classList.remove('dragging')));

  function step(kind, dir) {
    pause();
    const tv = getT();
    if (kind === 'month') {
      // one month from 1488; before that, one snapping unit (year, century or 10,000 years)
      if (tv >= 1488) { const n = tv + dir / 12; setT(snap(n < 1488 ? 1487 : n)); }
      else { const n = tv + dir * unitAt(tv); setT(snap(n >= 1488 ? 1488 : n)); }
    } else if (kind === 'year') {
      if (tv >= 1488) { const { y, m } = yearMonth(tv); setT(snap(fromYearMonth(y + dir, m))); }
      else setT(snap(tv + dir * Math.max(1, unitAt(tv))));
    } else if (kind === 'event') {
      const times = eventTimes();
      const eps = 1e-6;
      const target = dir > 0 ? times.find(s => s > tv + eps) : [...times].reverse().find(s => s < tv - eps);
      if (target != null) setT(snap(target));
    }
  }

  function setPlaying(dir) {
    playing = dir;
    playBtn.innerHTML = svgIcon(playing === 1 ? ICON.pause : ICON.play);
    playBtn.setAttribute('aria-label', tx(playing === 1 ? 'timeline.pause' : 'timeline.play'));
    playBtn.setAttribute('aria-pressed', String(playing === 1));
    revBtn.setAttribute('aria-pressed', String(playing === -1));
    revBtn.classList.toggle('on', playing === -1);
    root.classList.toggle('is-playing', playing !== 0);
    opts.onPlayState?.(playing);
  }
  function play(dir = 1) {
    if (playing === dir) { pause(); return; }
    tCont = getT();
    if (dir > 0 && tCont >= T_MAX) tCont = T_MIN;
    if (dir < 0 && tCont <= T_MIN) tCont = T_MAX;
    setPlaying(dir);
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }
  function pause() { if (playing) { setPlaying(0); cancelAnimationFrame(raf); opts.onPlayStop?.(); } }

  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const sp = SPEEDS.find(s => s.id === speed) ?? SPEEDS[2];
    const yearsPerSec = sp.monthsPerSec / 12;
    if (tCont >= 1488 && !(playing < 0 && tCont <= 1488)) {
      tCont += playing * yearsPerSec * dt;
    } else {
      // Deep past: move at the same on-screen speed, but never slower than 0.4% of the track per second.
      const fracPerSec = Math.max(yearsPerSec * (0.8 / 536), 0.004);
      tCont = fracToT(tToFrac(tCont) + playing * fracPerSec * dt);
    }
    if (tCont >= T_MAX) { tCont = T_MAX; setT(T_MAX); pause(); return; }
    if (tCont <= T_MIN) { tCont = T_MIN; setT(T_MIN); pause(); return; }
    const s = snap(tCont);
    if (s !== getT()) setT(s, { playing: true });
    raf = requestAnimationFrame(tick);
  }

  root.querySelector('.tl-controls').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const map = { prevEvent: ['event', -1], nextEvent: ['event', 1], backYear: ['year', -1], fwdYear: ['year', 1], backMonth: ['month', -1], fwdMonth: ['month', 1] };
    if (map[act]) step(...map[act]);
    else if (act === 'play') play(1);
    else if (act === 'reverse') play(-1);
  });
  speedSel.addEventListener('change', () => { speed = speedSel.value; localStorage.setItem('atlas.speed', speed); });
  erasEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-era]');
    if (!b) return;
    pause();
    setT(ERAS.find(er => er.id === b.dataset.era).start);
  });

  // Keyboard shortcuts (plan §6): ← → months, Shift years, Alt events, Space plays.
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (['input', 'select', 'textarea'].includes(tag) || e.target.isContentEditable) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      step(e.altKey ? 'event' : e.shiftKey ? 'year' : 'month', dir);
      e.preventDefault();
    } else if (e.key === ' ' && tag !== 'button' && tag !== 'a') {
      play(1); e.preventDefault();
    } else if (e.key === 'Home' && e.target === track) { setT(T_MIN); e.preventDefault(); }
    else if (e.key === 'End' && e.target === track) { setT(T_MAX); e.preventDefault(); }
  });

  function applyLang() {
    const titles = { prevEvent: 'timeline.prev_event', backYear: 'timeline.back_year', backMonth: 'timeline.back_month', reverse: 'timeline.reverse',
      play: playing === 1 ? 'timeline.pause' : 'timeline.play', fwdMonth: 'timeline.fwd_month', fwdYear: 'timeline.fwd_year', nextEvent: 'timeline.next_event' };
    for (const [act, key] of Object.entries(titles)) {
      const b = root.querySelector(`[data-act="${act}"]`);
      b.setAttribute('aria-label', tx(key)); b.title = tx(key);
    }
    speedSel.querySelectorAll('option').forEach(o => { o.textContent = tx(`timeline.speed_${o.value}`); });
    speedSel.title = tx('timeline.speed');
    track.setAttribute('aria-label', tx('timeline.slider'));
    erasEl.setAttribute('aria-label', tx('timeline.eras'));
    buildEras();
    draw();
  }

  new ResizeObserver(() => draw()).observe(track);
  applyLang();
  setPlaying(0);

  return { render, applyLang, play, pause, step, isPlaying: () => playing !== 0 };
}
