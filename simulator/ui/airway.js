// Airway management module screen (design: docs/AIRWAY_MODULE_DESIGN.md). Uses engine/airway-session.js.
// EDUCATIONAL SIMULATION — fictional adult patients — not a medical device, not medical advice.
// The screen never shows where a tube went: as in practice, the learner reads it from the capnogram.

import { h, fill, setText, announce, fmtClock } from './dom.js';
import { AirwaySession } from '../engine/airway-session.js';
import { baselineViewGrade } from '../engine/airway.js';
import { capnogram, plethysmograph } from '../engine/waveforms.js';
import { AIRWAY_RULES, AIRWAY_SOURCES, PLAN_LABELS, VENT_LIMITS } from '../data/airway.js';
import { derivePatient } from '../engine/patient.js';
import { getDefaultLibrary } from '../engine/library.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { createVentModePanel } from './vent-mode-panel.js';

const HARD = { mallampati: 4, difficultHistory: true, limitedMouthOpening: true, limitedNeck: true };
const CASES = [
  ...EXAMPLE_PATIENTS.map((p) => ({ id: p.id, label: p.label || p.id, patient: p.patient })),
  { id: 'difficult_airway', label: 'Difficult airway (fictional: Mallampati 4, previous difficulty, limited mouth opening and neck movement)', patient: { ...EXAMPLE_PATIENTS[0].patient, airway: { ...(EXAMPLE_PATIENTS[0].patient.airway || {}), ...HARD } } },
];
const WINDOW_SEC = 15; const SPS = 10; // rolling traces: 15 s at 10 samples/s

/** Module state (one airway case at a time). */
export const air = { session: null, caseId: CASES[0].id, seed: 1, timer: null, speed: 1, testClock: false, traces: { co2: [], pleth: [], paw: [] }, nadir: null, root: null };

export function stopAirway() { if (air.timer) { clearInterval(air.timer); air.timer = null; } }

function newCase() {
  stopAirway();
  const c = CASES.find((x) => x.id === air.caseId) || CASES[0];
  const lib = getDefaultLibrary();
  air.session = new AirwaySession({ patient: derivePatient(c.patient, { library: lib }), seed: air.seed });
  air.traces = { co2: [], pleth: [], paw: [] }; air.nadir = null;
}

/** Advance `sec` simulated seconds and extend the rolling traces. */
function advance(sec) {
  const s = air.session; if (!s) return;
  for (let i = 0; i < sec; i++) {
    s.step();
    const v = s.vitals; const path = s.core.ventilationPath; const ventOn = s.vent.running && !!s.vent.settings;
    const rr = ventOn ? s.vent.settings.rr : (path === 'partial' ? s.handBreathsPerMin : 0);
    const co2Back = (path === 'lungs' || path === 'partial') && Number.isFinite(v.etco2) && rr > 0;
    const one = co2Back ? capnogram({ etco2: v.etco2, rr, ieRatio: ventOn ? s.vent.settings.ieRatio : 0.5, obstructive: s.vent.resistance > 20, n: 100 }) : null;
    const pl = plethysmograph({ hr: v.hr, spo2: v.spo2, seconds: 1, sampleRate: SPS });
    const vs = ventOn ? s.vent.samples(100) : null;
    for (let k = 0; k < SPS; k++) {
      const t = s.tSec - 1 + k / SPS;
      const ph = rr > 0 ? ((t % (60 / rr)) / (60 / rr)) : 0;
      air.traces.co2.push(one ? one.co2[Math.min(99, Math.floor(ph * 100))] : 0);
      air.traces.pleth.push(pl.value[k]);
      air.traces.paw.push(vs ? vs.pressure[Math.min(99, Math.floor(ph * 100))] : 0);
    }
    for (const k of Object.keys(air.traces)) if (air.traces[k].length > WINDOW_SEC * SPS) air.traces[k].splice(0, air.traces[k].length - WINDOW_SEC * SPS);
    if (!s.awake) air.nadir = air.nadir === null ? v.spo2 : Math.min(air.nadir, v.spo2);
  }
  refresh();
}

export function drawTrace(canvas, data, { min, max, color, label, n = WINDOW_SEC * SPS }) {
  if (!canvas || !canvas.getContext) return;
  const dpr = window.devicePixelRatio || 1; const w = Math.max(200, canvas.clientWidth || 300); const hgt = Math.max(60, canvas.clientHeight || 70);
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
  g.strokeStyle = '#2c4d63'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, hgt - 1); g.lineTo(w, hgt - 1); g.stroke();
  g.fillStyle = '#b5c6d2'; g.font = '11px sans-serif'; g.fillText(label, 6, 12);
  if (!data.length) return;
  const x0 = w - (data.length / n) * w;
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
  data.forEach((v, i) => { const x = x0 + (i / n) * w; const y = hgt - 4 - ((v - min) / (max - min)) * (hgt - 18); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
  g.stroke();
}

const has = (code) => air.session && air.session.core.events.some((e) => e.code === code);
function sequence() {
  const s = air.session; const c = s.core;
  return [
    { done: has('preoxygenation_started'), text: 'Preoxygenate: facemask, high FiO2, patient breathing spontaneously' },
    { done: has('help_called') || c.helpCalledAtSec !== null, text: 'Plan out loud and know when to call for help' },
    { done: has('induced'), text: 'Induce (illustrative here: the patient becomes apnoeic)' },
    { done: c.attempts.A > 0 || c.plan !== 'A', text: 'Plan A: intubate, best first attempt (position, device, adjunct)' },
    { done: c.confirmed, text: 'Confirm with waveform capnography before anything else' },
    { done: s.vent.running, text: 'Ventilate: set and start the ventilator, then reassess' },
  ];
}

let els = null; let modePanel = null;
function refresh() {
  const s = air.session; if (!s || !els) return;
  const v = s.vitals || {}; const c = s.core;
  setText(els.time, `Sim time ${fmtClock(s.tSec)} · ${s.awake ? 'awake, breathing spontaneously' : 'anaesthetised (apnoeic)'}`);
  setText(els.spo2, v.spo2 ?? '—'); setText(els.hr, v.hr ?? '—'); setText(els.etco2, v.etco2 === null || v.etco2 === undefined ? '—' : v.etco2);
  els.spo2.parentElement.classList.toggle('tile--alarm', Number(v.spo2) < 90);
  const b = s.vent.running ? s.vent.last : null;
  setText(els.paw, b ? `${b.peak.toFixed(0)} / ${b.plateau.toFixed(0)}` : '—'); setText(els.vte, b ? Math.round(b.exhaled) : '—');
  setText(els.plan, `${PLAN_LABELS[c.plan]}${c.cicoDeclared ? ' · CICO declared' : ''}`);
  setText(els.status, c.secured ? 'Airway secured (capnography confirmed)' : c.confirmed ? 'Ventilation confirmed: not a definitive airway' : 'Airway not secured');
  els.status.className = `il-badge ${c.secured ? 'il-badge--green' : 'il-badge--red'}`;
  const fixation = !c.secured && c.attempts.A > 0 && c.events.some((e) => e.code === 'unchanged_technique' && e.attempt === c.attempts.A);
  const alarms = [...(b ? b.alarms : []), ...(c.noTraceRaised && !c.confirmed ? [{ code: 'no_co2', priority: 'high', message: 'No CO2 waveform: assume the device is not in the airway' }] : []),
    ...(fixation ? [{ code: 'fixation', priority: 'medium', message: `Attempt ${c.attempts.A} repeated the previous technique unchanged: change the device, adjunct or position, or declare failed intubation and move to Plan B` }] : [])];
  fill(els.alarms, alarms.length ? h('ul', { class: 'list list--tight' }, alarms.map((a) => h('li', { class: a.priority === 'high' ? 'error-text' : 'warn-text' }, a.message))) : h('p', { class: 'hint' }, 'No active alarms.'));
  fill(els.seq, h('ol', { class: 'list' }, sequence().map((x) => h('li', { class: x.done ? 'seq-done' : '' }, `${x.done ? '✓ ' : ''}${x.text}`))));
  fill(els.log, c.events.length ? h('ol', { class: 'list list--tight' }, c.events.slice(-14).map((e) => h('li', {}, `${fmtClock(e.tSec)} · ${e.message}`))) : h('p', { class: 'hint' }, 'Nothing yet.'));
  const att = c.attempts; const lim = AIRWAY_RULES.MAX_INTUBATION_ATTEMPTS;
  setText(els.attempts, `Plan A attempts: ${att.A}${lim.value === null ? ' (the elective-adult limit is pending the DAS 2025 full text: counted, not enforced)' : ` of ${lim.value}`} · Plan B: ${att.B} · Plan C: ${att.C} · Plan D: ${att.D}`);
  const pre = s.awake; const noDev = !c.device;
  els.preox.disabled = !pre; els.induce.disabled = !pre;
  els.attempt.disabled = pre || c.plan !== 'A' || !noDev || !!c.facemask; els.remove.disabled = !c.device;
  els.sga.disabled = pre || c.plan !== 'B' || !noDev; els.mask.disabled = pre || !noDev || !!c.facemask; els.maskStop.disabled = !c.facemask;
  els.fail.disabled = pre || c.secured || c.plan === 'C' || c.plan === 'D'; els.cico.disabled = pre || c.secured || c.cicoDeclared; els.fona.disabled = !c.cicoDeclared || (c.device && c.device.kind === 'FONA');
  els.ventStart.disabled = !s.vent.settings || s.vent.running; els.ventStop.disabled = !s.vent.running;
  setText(els.debrief, `SpO2 lowest after induction: ${air.nadir ?? '—'}% · time to secured airway: ${(() => { const e = c.events.find((x) => x.code === 'airway_secured'); const i = c.events.find((x) => x.code === 'induced'); return e && i ? fmtClock(e.tSec - i.tSec) : '—'; })()} · attempts A/B/C/D: ${att.A}/${att.B}/${att.C}/${att.D} · help called: ${c.helpCalledAtSec === null ? 'no' : fmtClock(c.helpCalledAtSec)}${c.events.some((e) => e.code === 'cico_without_rescue') ? ' · CICO declared before any SGA or facemask rescue attempt (review)' : ''}`);
  if (modePanel) modePanel.render();
  drawTrace(els.cCo2, air.traces.co2, { min: 0, max: 60, color: '#f2d16b', label: 'CO2 (capnogram), mmHg' });
  drawTrace(els.cPleth, air.traces.pleth, { min: 0, max: 1.4, color: '#7fd6ff', label: 'Pleth (SpO2)' });
  drawTrace(els.cPaw, air.traces.paw, { min: 0, max: 40, color: '#9be59b', label: 'Airway pressure, cmH2O' });
}

function act(fn, okMsg) {
  const r = fn();
  if (r && r.ok === false) announce(r.reason, true); else if (okMsg) announce(okMsg);
  refresh();
  return r;
}

function setRunning(on) {
  stopAirway();
  if (on && !air.testClock) air.timer = setInterval(() => advance(air.speed), 1000);
  els.play.setAttribute('aria-pressed', String(on)); setText(els.play, on ? 'Pause' : 'Run');
}

function ventForm() {
  const s = air.session; const L = VENT_LIMITS;
  const num = (id, label, v, lim, step) => h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id }, `${label} (${lim.min}–${lim.max} ${lim.unit})`), h('input', { id, class: 'input input--num', type: 'number', step, min: lim.min, max: lim.max, value: v }));
  const mode = h('select', { id: 'aw-mode', class: 'input' }, h('option', { value: 'VC' }, 'Volume control'), h('option', { value: 'PC' }, 'Pressure control'));
  const out = h('p', { class: 'hint', id: 'aw-vent-out', role: 'status' }, `Predicted body weight ${s.vent.pbw.toFixed(1)} kg. Ranges shown are simulator limits, not recommendations. Lung-protective consensus [V1]: start at a tidal volume of 6–8 mL/kg predicted body weight and PEEP 5 cmH2O, then individualise PEEP; zero PEEP is not recommended. Settings outside this are accepted and an advisory is logged. Nothing is pre-filled.`);
  const apply = h('button', { type: 'button', class: 'btn', id: 'aw-vent-set' }, 'Apply settings');
  const confirmBtn = h('button', { type: 'button', class: 'btn btn--warn', id: 'aw-vent-confirm', hidden: true }, 'Confirm and apply these settings');
  const submit = (confirm) => {
    const g = (id) => { const x = document.getElementById(id).value; return x === '' ? NaN : Number(x); };
    const r = s.vent.setSettings({ mode: mode.value, vtMlPerKgPbw: g('aw-vt'), pInsp: g('aw-pinsp'), rr: g('aw-rr'), peep: g('aw-peep'), fio2: g('aw-fio2'), ieRatio: g('aw-ie'), pAlarmHigh: g('aw-palarm') }, { confirm });
    confirmBtn.hidden = !r.needsConfirmation;
    if (!r.ok) { setText(out, r.reason); announce(r.reason, true); } else {
      s.fio2 = r.settings.fio2; s.ventCtl.manualChange();
      s.core._log('vent_settings', `Ventilator settings applied${r.confirmedOutside ? ` (predicted ${r.confirmedOutside === 'low' ? 'hypoventilation' : 'hyperventilation'} confirmed by the clinician)` : ''}`);
      setText(out, `Settings applied${r.setVtMl ? `: set tidal volume ${r.setVtMl} mL` : ''}.${[...r.warnings, ...r.advisories].map((w) => ` ${w}`).join('')} Start the ventilator to deliver them.`); announce('Ventilator settings applied.');
    }
    refresh();
  };
  apply.addEventListener('click', () => submit(false));
  confirmBtn.addEventListener('click', () => submit(true));
  modePanel = createVentModePanel({ ctl: s.ventCtl, vent: s.vent, prefix: 'aw-vm', setMode: (m, o) => { const r = s.ventCtl.setMode(m, o); return { ok: r.ok, message: r.ok ? s.ventCtl.message : r.reason }; },
    approve: (pid) => { const r = s.ventCtl.approve(pid); return { ok: r.ok, message: r.ok ? 'Proposal applied' : r.reason }; },
    decline: (pid) => { const r = s.ventCtl.decline(pid); return { ok: r.ok, message: r.ok ? 'Proposal declined' : r.reason }; }, after: () => refresh() });
  return h('div', {}, h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: 'aw-mode' }, 'Mode'), mode),
    h('div', { class: 'grid grid--3' }, num('aw-vt', 'Tidal volume, VC', '', L.vtMlPerKgPbw, '0.5'), num('aw-pinsp', 'Inspiratory pressure, PC', '', L.pInsp, '1'), num('aw-rr', 'Rate', '', L.rr, '1'),
      num('aw-peep', 'PEEP', '', L.peep, '1'), num('aw-fio2', 'FiO2', '', L.fio2, '0.05'), num('aw-ie', 'I:E as I/E', '', L.ieRatio, '0.05'), num('aw-palarm', 'High-pressure alarm', '', L.pAlarmHigh, '1')),
    h('div', { class: 'actions' }, apply, confirmBtn, els.ventStart, els.ventStop), out, modePanel.el);
}

/** Render the airway module into `main`. */
export function renderAirway(main) {
  air.root = main;
  if (!air.session) newCase();
  const s = air.session; const p = s.patient;
  const b = (id, text, onClick, extra = {}) => h('button', { type: 'button', class: 'btn btn--hmi', id, ...extra, onclick: onClick }, text);
  els = {
    time: h('p', { class: 'hint hint--hmi', id: 'aw-time', role: 'status', 'aria-live': 'off' }),
    spo2: h('span', { class: 'tile__value', id: 'aw-spo2' }), hr: h('span', { class: 'tile__value', id: 'aw-hr' }), etco2: h('span', { class: 'tile__value', id: 'aw-etco2' }),
    paw: h('span', { class: 'tile__value', id: 'aw-paw' }), vte: h('span', { class: 'tile__value', id: 'aw-vte' }),
    plan: h('strong', { id: 'aw-plan' }), status: h('span', { id: 'aw-status', class: 'il-badge' }), attempts: h('p', { class: 'hint hint--hmi', id: 'aw-attempts' }),
    alarms: h('div', { id: 'aw-alarms', role: 'alert' }), seq: h('div', { id: 'aw-seq' }), log: h('div', { id: 'aw-log' }), debrief: h('p', { id: 'aw-debrief' }),
    cCo2: h('canvas', { class: 'aw-trace', id: 'aw-capno', role: 'img', 'aria-label': 'Capnogram: CO2 against time' }),
    cPleth: h('canvas', { class: 'aw-trace', id: 'aw-pleth', role: 'img', 'aria-label': 'Pulse oximetry plethysmograph' }),
    cPaw: h('canvas', { class: 'aw-trace', id: 'aw-paw-trace', role: 'img', 'aria-label': 'Airway pressure against time' }),
  };
  els.play = b('aw-play', 'Run', () => setRunning(!air.timer), { 'aria-pressed': 'false' });
  els.preox = b('aw-preox', 'Preoxygenate (FiO2 1.0)', () => act(() => s.startPreoxygenation(1), 'Preoxygenation started.'));
  els.induce = b('aw-induce', 'Induce', () => act(() => s.induce(), 'Induced: the patient is now apnoeic.'));
  els.help = b('aw-help', 'Call for help', () => act(() => s.core.callForHelp(), 'Help called.'));
  const lary = h('select', { id: 'aw-lary', class: 'input' }, h('option', { value: 'direct' }, 'Direct laryngoscope'), h('option', { value: 'video' }, 'Videolaryngoscope'));
  const bougie = h('input', { type: 'checkbox', id: 'aw-bougie' }); const opt = h('input', { type: 'checkbox', id: 'aw-opt' });
  els.attempt = b('aw-attempt', 'Attempt intubation', () => act(() => s.core.attemptIntubation({ laryngoscope: lary.value, bougie: bougie.checked, optimised: opt.checked })));
  els.remove = b('aw-remove', 'Remove airway device', () => act(() => s.core.removeDevice('removed by the learner'), 'Device removed.'));
  els.sga = b('aw-sga', 'Insert supraglottic airway (Plan B)', () => act(() => s.core.insertSGA()));
  els.mask = b('aw-mask', 'Two-person facemask ventilation', () => act(() => s.core.startFacemask({ twoPerson: true })));
  els.maskStop = b('aw-mask-stop', 'Stop facemask', () => act(() => s.core.stopFacemask()));
  els.fail = b('aw-fail', 'Declare this plan failed', () => act(() => s.core.declareFailure('declared by the learner')), { class: 'btn btn--hmi btn--warn' });
  els.cico = b('aw-cico', 'Declare "can\'t intubate, can\'t oxygenate"', () => act(() => s.core.declareCICO()), { class: 'btn btn--hmi btn--danger' });
  els.fona = b('aw-fona', 'Emergency front-of-neck airway (Plan D)', () => act(() => s.core.frontOfNeckAccess()), { class: 'btn btn--hmi btn--danger' });
  els.ventStart = b('aw-vent-start', 'Start ventilator', () => act(() => s.vent.start(), 'Ventilator started.'));
  els.ventStop = b('aw-vent-stop', 'Stop ventilator', () => act(() => s.vent.stop(), 'Ventilator stopped.'));
  const caseSel = h('select', { id: 'aw-case', class: 'input' }, CASES.map((c) => h('option', { value: c.id, selected: c.id === air.caseId }, c.label)));
  const restart = h('button', { type: 'button', class: 'btn', id: 'aw-new' }, 'Start this case');
  restart.addEventListener('click', () => { air.caseId = caseSel.value; newCase(); renderAirway(main); announce('New airway case started.'); });
  const speed = h('select', { id: 'aw-speed', class: 'input', 'aria-label': 'Speed' }, [1, 5, 20].map((x) => h('option', { value: String(x), selected: x === air.speed }, `${x}× speed`)));
  speed.addEventListener('change', () => { air.speed = Number(speed.value); if (air.timer) setRunning(true); });
  const tile = (label, unit, valEl) => h('div', { class: 'tile' }, h('span', { class: 'tile__label' }, label, ' ', h('span', { class: 'tile__unit' }, unit)), valEl);
  const src = (id) => h('li', {}, `[${id}] ${AIRWAY_SOURCES[id].cite} doi:${AIRWAY_SOURCES[id].doi} (${{ full: 'full text read', abstract: 'abstract read; full text pending' }[AIRWAY_SOURCES[id].read] || 'full text pending'})`);
  fill(main,
    h('h2', { id: 'step-title', tabindex: '-1' }, 'Airway management'),
    h('p', { class: 'notice' }, 'Educational simulation with fictional adult patients: not a medical device, not medical advice, not clinically validated. Plans follow the Difficult Airway Society 2025 structure (Plan A tracheal intubation; B supraglottic airway; C facemask; D emergency front-of-neck airway) [A1]. Laryngoscopy outcomes and the physiology are illustrative.'),
    h('section', { class: 'card' }, h('div', { class: 'inline-form' }, h('label', { class: 'label', for: 'aw-case' }, 'Fictional case'), caseSel, restart),
      h('p', { class: 'hint' }, `Airway predictors: Mallampati ${p.airway?.mallampati ?? '—'}, previous difficulty ${p.airway?.difficultHistory ? 'yes' : 'no'}, limited mouth opening ${p.airway?.limitedMouthOpening ? 'yes' : 'no'}, limited neck movement ${p.airway?.limitedNeck ? 'yes' : 'no'} (illustrative expected view grade ${baselineViewGrade(p)}/4).`)),
    h('section', { class: 'hmi', 'aria-label': 'Airway monitor' },
      h('div', { class: 'hmi-toolbar' }, h('div', { class: 'hmi-toolbar__group' }, els.play, speed, h('button', { type: 'button', class: 'btn btn--hmi', id: 'aw-step', onclick: () => advance(10) }, '+10 s')), h('div', { class: 'hmi-toolbar__group' }, els.plan, els.status)),
      els.time,
      h('div', { class: 'tiles' }, tile('SpO2', '%', els.spo2), tile('HR', '/min', els.hr), tile('EtCO2', 'mmHg', els.etco2), tile('Peak / plateau', 'cmH2O', els.paw), tile('Exhaled Vt', 'mL', els.vte)),
      h('div', { class: 'aw-traces' }, els.cCo2, els.cPleth, els.cPaw),
      h('ul', { class: 'list list--tight hint hint--hmi' },
        h('li', {}, 'Capnogram: a square-shaped wave on every breath means CO2 is coming back from the lungs. A flat line after intubation means the tube is not in the airway until proven otherwise.'),
        h('li', {}, 'Pleth: a clean pulse wave means the SpO2 reading can be trusted; SpO2 lags behind what is happening in the lungs.'),
        h('li', {}, 'Airway pressure: a sudden rise suggests obstruction, a kinked tube or a tube in one bronchus; a pressure near zero suggests a disconnection.')),
      els.alarms),
    h('div', { class: 'grid grid--2' },
      h('section', { class: 'card' }, h('h3', {}, 'Breathing and airway sequence'), els.seq),
      h('section', { class: 'card' }, h('h3', {}, 'Actions'),
        h('div', { class: 'actions' }, els.preox, els.induce, els.help),
        h('h4', {}, PLAN_LABELS.A), h('div', { class: 'inline-form' }, lary, h('label', { class: 'check' }, bougie, ' Bougie'), h('label', { class: 'check' }, opt, ' Optimised position')),
        h('div', { class: 'actions' }, els.attempt, els.remove), els.attempts,
        h('h4', {}, 'Rescue'), h('div', { class: 'actions' }, els.sga, els.mask, els.maskStop),
        h('div', { class: 'actions' }, els.fail, els.cico, els.fona))),
    h('section', { class: 'card' }, h('h3', {}, 'Ventilator'), ventForm()),
    h('div', { class: 'grid grid--2' },
      h('section', { class: 'card' }, h('h3', {}, 'Event log'), els.log),
      h('section', { class: 'card' }, h('h3', {}, 'Debrief so far'), els.debrief,
        h('h4', {}, 'Sources'), h('ul', { class: 'list list--tight hint' }, ['A1', 'A2', 'V1', 'M1'].map(src)),
        h('p', { class: 'hint' }, 'The attempt limits for elective adults come from the DAS 2025 guideline [A1], whose full text has not been read yet: attempts are counted, not limited. The limits for critically ill [A3] and obstetric [A5] patients are recorded on the Sources page but not applied here.'))));
  refresh();
  return { leave: stopAirway };
}

/** Test hooks (?test=1): synchronous clock control and a snapshot. */
export const airwayTest = Object.freeze({
  clock: (on) => { air.testClock = !!on; if (on) stopAirway(); return air.testClock; },
  advance: (sec) => { advance(sec); return airwaySnapshot(); },
});
export function airwaySnapshot() {
  const s = air.session; if (!s) return null;
  return { t: s.tSec, awake: s.awake, plan: s.core.plan, secured: s.core.secured, confirmed: s.core.confirmed, attempts: { ...s.core.attempts }, cico: s.core.cicoDeclared, vitals: s.vitals ? { spo2: s.vitals.spo2, etco2: s.vitals.etco2, hr: s.vitals.hr } : null, ventRunning: s.vent.running, events: s.core.events.map((e) => e.code), traceLengths: Object.fromEntries(Object.entries(air.traces).map(([k, v]) => [k, v.length])) };
}

// Re-export for tests that want to start a case with a specific seed.
export function startAirwayCase(caseId, seed = 1) { air.caseId = caseId; air.seed = seed; newCase(); if (air.root) renderAirway(air.root); return airwaySnapshot(); }
