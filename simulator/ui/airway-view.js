// Airway view inside the perioperative Run screen: the same patient, clock and physiology as the anaesthesia monitor.
// Shows what airway monitoring looks like for the running case (capnogram, plethysmograph, airway pressure), the
// breathing and airway sequence checked against the case state, and the ventilator settings that drive the case.
// EDUCATIONAL SIMULATION — fictional adult patients — illustrative traces; not a medical device, not medical advice.

import { h, fill, setText, announce, add } from './dom.js';
import { drawTrace } from './airway.js';
import { capnogram, plethysmograph } from '../engine/waveforms.js';
import { VENT_LIMITS } from '../data/airway.js';
import { TIMING_CONFIG } from '../engine/timing.js';
import { createVentModePanel } from './vent-mode-panel.js';

const WINDOW_SEC = 15; const SPS = 10; const N = WINDOW_SEC * SPS;
export const AIRWAY_VIEWS = Object.freeze([['anesthesia', 'Anesthesia'], ['airway', 'Airway'], ['both', 'Both (stacked)'], ['split', 'Side by side']]);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Rolling trace store kept on the run state so it survives re-renders of the Run screen. */
export function newAirwayTraces() { return { co2: [], pleth: [], paw: [], seen: { preox: false, mask: false } }; }

/** Append one simulated second of samples from the case state. */
export function sampleAirway(sim, tr) {
  const S = sim.state; const V = S.vitals; const A = S.airway;
  if (A.fio2 >= 0.99 && S.phase === 'premed') tr.seen.preox = true;
  if (A.maskVentilation) tr.seen.mask = true;
  const rr = isNum(V.rr) ? V.rr : 0;
  const co2Back = rr > 0 && isNum(V.etco2) && V.etco2 > 0;
  const vs = sim.vent.running && sim.vent.last ? sim.vent.samples(100) : null;
  const one = co2Back ? capnogram({ etco2: V.etco2, rr, ieRatio: vs ? sim.vent.settings.ieRatio : 0.5, obstructive: sim.vent.resistance > 20, n: 100 }) : null;
  const probe = S.sensors.spo2 !== 'fault' && isNum(V.spo2);
  const perfusion = isNum(V.map) ? Math.max(0.1, Math.min(1, V.map / 85)) : 0.5;
  const pl = probe ? plethysmograph({ hr: isNum(V.hr) ? V.hr : 70, spo2: V.spo2, perfusion, seconds: 1, sampleRate: SPS }) : null;
  for (let k = 0; k < SPS; k++) {
    const t = S.tSec - 1 + k / SPS; const ph = rr > 0 ? (t % (60 / rr)) / (60 / rr) : 0; const i = Math.min(99, Math.floor(ph * 100));
    tr.co2.push(one ? one.co2[i] : 0);
    tr.pleth.push(pl ? pl.value[k] : 0);
    tr.paw.push(vs ? vs.pressure[i] : 0);
  }
  for (const k of ['co2', 'pleth', 'paw']) if (tr[k].length > N) tr[k].splice(0, tr[k].length - N);
}

/** Breathing and airway sequence for the running case, each step checked against the engine state. */
export function caseAirwaySequence(sim, tr) {
  const S = sim.state; const A = S.airway; const V = S.vitals;
  if (sim.plan.mode === 'MAC') {
    return [
      { done: true, text: 'Monitor ventilation with capnography throughout sedation (watch the CO2 trace, not only the SpO2)' },
      { done: S.phase !== 'premed', text: 'Start sedation in steps; reassess breathing after each step' },
      { done: A.jawThrust || A.maskVentilation, text: 'If the trace flattens or the rate falls: stimulate, jaw thrust, then bag-mask ventilation' },
    ];
  }
  const inductionOrLater = S.phase !== 'premed';
  return [
    { done: tr.seen.preox, text: 'Preoxygenate: FiO2 1.0 by facemask before induction' },
    { done: tr.seen.mask || A.secured, text: 'Bag-mask ventilation ready before the induction drugs' },
    { done: inductionOrLater && V.depthIndex <= TIMING_CONFIG.GA_DEPTH_BAND.value[1], text: 'Induce: adequate simulated depth (the patient stops breathing)' },
    { done: A.secured || (inductionOrLater && V.tofCount <= 1), text: 'Neuromuscular block: TOF count 0–1 before laryngoscopy' },
    { done: A.secured || sim.stim.extubatedAt !== null, text: 'Plan A: intubate (tube placed)' },
    { done: A.confirmed || sim.stim.extubatedAt !== null, text: 'Confirm with sustained exhaled CO2 before anything else (guided mode waits here)' },
    { done: !!A.vent || sim.stim.extubatedAt !== null, text: 'Ventilate: enter ventilator settings, then reassess the pressures and the CO2' },
    { done: sim.stim.extubatedAt !== null, text: 'Emergence: extubate only when the readiness checklist is met' },
  ];
}

/** Build the airway view for the Run screen. Returns { el, render }. */
export function createAirwayView(sim, tr) {
  const isGA = sim.plan.mode === 'GA';
  const val = (id) => h('span', { class: 'tile__value mono', id }, '—');
  const els = {
    spo2: val('awv-spo2'), etco2: val('awv-etco2'), rr: val('awv-rr'), paw: val('awv-paw'), vte: val('awv-vte'), fio2: val('awv-fio2'),
    status: h('span', { class: 'il-badge', id: 'awv-status' }), seq: h('div', { id: 'awv-seq' }), alarms: h('div', { id: 'awv-alarms' }),
    cCo2: h('canvas', { class: 'aw-trace', id: 'awv-capno', role: 'img', 'aria-label': 'Capnogram for the running case: CO2 against time' }),
    cPleth: h('canvas', { class: 'aw-trace', id: 'awv-pleth', role: 'img', 'aria-label': 'Pulse oximetry plethysmograph for the running case' }),
    cPaw: h('canvas', { class: 'aw-trace', id: 'awv-paw-trace', role: 'img', 'aria-label': 'Airway pressure against time for the running case' }),
    ventOut: h('p', { class: 'hint hint--hmi', id: 'awv-vent-out', role: 'status' }),
  };
  const tile = (label, unit, v) => h('div', { class: 'tile' }, h('span', { class: 'tile__label' }, label, ' ', h('span', { class: 'tile__unit' }, unit)), v);

  let ventCard = null; let modePanel = null;
  if (isGA) {
    const L = VENT_LIMITS;
    const num = (id, label, lim, step) => h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id }, `${label} (${lim.min}–${lim.max} ${lim.unit})`), h('input', { id, class: 'input input--num', type: 'number', step, min: lim.min, max: lim.max }));
    const mode = h('select', { id: 'awv-mode', class: 'input input--hmi' }, h('option', { value: 'VC' }, 'Volume control'), h('option', { value: 'PC' }, 'Pressure control'));
    const apply = h('button', { type: 'button', class: 'btn btn--hmi', id: 'awv-vent-set' }, 'Apply ventilator settings');
    // Settings outside the model's confirmation band need a second, explicit click (logged as a clinician confirmation).
    const confirmBtn = h('button', { type: 'button', class: 'btn btn--hmi btn--warn', id: 'awv-vent-confirm', hidden: true }, 'Confirm and apply these settings');
    const submit = (confirm) => {
      const g = (id) => { const x = document.getElementById(id).value; return x === '' ? NaN : Number(x); };
      const r = sim.setVentilator({ mode: mode.value, vtMlPerKgPbw: g('awv-vt'), pInsp: g('awv-pinsp'), rr: g('awv-rr-set'), peep: g('awv-peep'), ieRatio: g('awv-ie'), pAlarmHigh: g('awv-palarm') }, { confirm });
      confirmBtn.hidden = !r.needsConfirmation;
      setText(els.ventOut, r.message); announce(r.message, !r.ok); render();
    };
    apply.addEventListener('click', () => submit(false));
    confirmBtn.addEventListener('click', () => submit(true));
    const clear = h('button', { type: 'button', class: 'btn btn--hmi', id: 'awv-vent-clear' }, 'Use built-in ventilation');
    clear.addEventListener('click', () => { const r = sim.clearVentilator(); setText(els.ventOut, r.message); announce(r.message); render(); });
    ventCard = h('div', { class: 'hmi-panel', 'aria-labelledby': 'awv-vent-h' }, h('h4', { id: 'awv-vent-h' }, 'Ventilator for this case'),
      h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: 'awv-mode' }, 'Mode'), mode),
      h('div', { class: 'aw-vent-grid' }, num('awv-vt', 'Tidal volume, VC', L.vtMlPerKgPbw, '0.5'), num('awv-pinsp', 'Inspiratory pressure, PC', L.pInsp, '1'),
        num('awv-rr-set', 'Rate', L.rr, '1'), num('awv-peep', 'PEEP', L.peep, '1'), num('awv-ie', 'I:E ratio', L.ieRatio, '0.05'), num('awv-palarm', 'High-pressure alarm', L.pAlarmHigh, '1')),
      h('div', { class: 'btn-row' }, apply, confirmBtn, clear),
      h('p', { class: 'hint hint--hmi' }, `Predicted body weight ${sim.vent.pbw.toFixed(1)} kg. FiO2 is set with the case FiO2 control. The settings act while the tube is in place and ventilation is on; without them the simulator uses its built-in controlled ventilation. Ranges are simulator limits, not recommendations. Lung-protective consensus [V1]: start at a tidal volume of 6–8 mL/kg predicted body weight and PEEP 5 cmH2O, then individualise PEEP; zero PEEP is not recommended. Settings outside this are accepted and an advisory is logged. Nothing is pre-filled.`),
      els.ventOut);
    modePanel = createVentModePanel({ ctl: sim.ventCtl, vent: sim.vent, prefix: 'awv-vm', setMode: (m, o) => sim.setVentMode(m, o),
      approve: (pid) => sim.approveVentProposal(pid), decline: (pid) => sim.declineVentProposal(pid), after: () => render() });
    add(ventCard, modePanel.el);
  }

  const el = h('section', { class: 'hmi-panel hmi-panel--wide aw-view', id: 'awv', 'aria-labelledby': 'awv-h' },
    h('div', { class: 'aw-view__head' }, h('h3', { id: 'awv-h' }, 'Airway monitor (same patient, same clock)'), els.status),
    h('div', { class: 'tiles' }, tile('SpO2', '%', els.spo2), tile('EtCO2', 'mmHg', els.etco2), tile('RR', '/min', els.rr), tile('Peak / plateau', 'cmH2O', els.paw), tile('Exhaled Vt', 'mL', els.vte), tile('FiO2', '', els.fio2)),
    h('div', { class: 'aw-view__grid' },
      h('div', {}, h('div', { class: 'aw-traces' }, els.cCo2, els.cPleth, els.cPaw), els.alarms,
        h('p', { class: 'hint hint--hmi' }, 'Capnogram: a square wave on each breath means CO2 is returning from the lungs; a flat line means no ventilation reaching the monitor (apnoea, disconnection or a tube not in the airway). A sloping "shark-fin" plateau suggests bronchospasm. Pleth: a clean pulse wave means the SpO2 reading can be trusted; SpO2 lags behind the lungs. Illustrative traces.')),
      h('div', {}, h('h4', {}, 'Breathing and airway sequence'), els.seq)), ventCard);

  function render() {
    const S = sim.state; const V = S.vitals; const A = S.airway; const vt = A.vent;
    setText(els.spo2, S.sensors.spo2 === 'fault' || !isNum(V.spo2) ? '—' : V.spo2);
    setText(els.etco2, isNum(V.etco2) ? V.etco2 : '—'); setText(els.rr, isNum(V.rr) ? V.rr : '—');
    setText(els.paw, vt ? `${vt.peak.toFixed(0)}/${vt.plateau.toFixed(0)}` : '—'); setText(els.vte, vt ? Math.round(vt.exhaledMl) : '—'); setText(els.fio2, A.fio2.toFixed(2));
    const co2n = Math.min(7, Math.floor((A.co2Breaths || 0) + 1e-9));
    const st = A.confirmed ? ['Tube in place; exhaled CO2 confirmed', 'green'] : A.secured ? [co2n >= 7 ? 'Exhaled CO2 on 7 of 7 breaths: press Confirm tube placement' : `Tube placed: exhaled CO2 on ${co2n} of 7 breaths`, 'amber'] : A.maskVentilation ? ['Bag-mask ventilation', 'amber'] : ['No airway device', isGA && S.phase !== 'premed' && S.phase !== 'emergence' && sim.stim.extubatedAt === null ? 'red' : 'green'];
    setText(els.status, st[0]); els.status.className = `il-badge il-badge--${st[1]}`;
    const al = [...(vt ? vt.alarms : [])];
    if (A.secured && A.ventilated && !(V.etco2 > 0)) al.push({ priority: 'high', message: 'No CO2 waveform with the tube in place: check the tube, the circuit and the patient' });
    fill(els.alarms, al.length ? h('ul', { class: 'list list--tight' }, al.map((a) => h('li', { class: a.priority === 'high' ? 'error-text' : 'warn-text' }, a.message))) : null);
    fill(els.seq, h('ol', { class: 'list list--tight' }, caseAirwaySequence(sim, tr).map((x) => h('li', { class: x.done ? 'seq-done' : '' }, `${x.done ? '✓ ' : ''}${x.text}`))));
    if (modePanel) modePanel.render();
    drawTrace(els.cCo2, tr.co2, { min: 0, max: 60, color: '#f2d16b', label: 'CO2 (capnogram), mmHg', n: N });
    drawTrace(els.cPleth, tr.pleth, { min: 0, max: 1.4, color: '#7fd6ff', label: 'Pleth (SpO2)', n: N });
    drawTrace(els.cPaw, tr.paw, { min: 0, max: 40, color: '#9be59b', label: vt ? 'Airway pressure, cmH2O' : 'Airway pressure, cmH2O (enter ventilator settings to see it)', n: N });
  }
  return { el, render };
}
