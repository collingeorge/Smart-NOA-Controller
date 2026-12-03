// Ventilation mode panel (manual / guided / automatic hold or correct), shared by the case airway view and the
// standalone airway module. engine/vent-modes.js does the work; this panel only collects the clinician's targets.
// EDUCATIONAL SIMULATION — fictional patients — not a medical device, not medical advice, not clinically validated.

import { h, fill, setText, announce } from './dom.js';
import { VENT_AUTO, VENT_LIMITS } from '../data/airway.js';

/**
 * opts = { ctl (VentController), vent (Ventilator), prefix (id prefix), setMode(mode, {policy, targets}) → {ok, message},
 *          approve(id) → {ok, message}, decline(id) → {ok, message}, after() (re-render the host) }
 */
export function createVentModePanel({ ctl, vent, prefix, setMode, approve, decline, after = () => {} }) {
  const id = (k) => `${prefix}-${k}`;
  const T = VENT_AUTO.TARGET_LIMITS; const L = VENT_LIMITS;
  const num = (k, label, lim, step) => h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id(k) }, `${label} (${lim.min}–${lim.max})`), h('input', { id: id(k), class: 'input input--num', type: 'number', step, min: lim.min, max: lim.max }));
  const modeSel = h('select', { id: id('mode'), class: 'input input--hmi' },
    h('option', { value: 'manual' }, 'Manual: you set and change everything'),
    h('option', { value: 'guided' }, 'Guided: the simulator proposes, you approve each change'),
    h('option', { value: 'auto' }, 'Automatic: autopilot inside your targets and bounds'));
  const policySel = h('select', { id: id('policy'), class: 'input input--hmi' },
    h('option', { value: 'hold' }, 'Hold: keep my settings exactly, alarm only'),
    h('option', { value: 'correct' }, 'Correct: adjust in small steps toward my targets'));
  const vtLabel = h('span', {});
  const targetsBox = h('div', { class: 'aw-vent-grid', id: id('targets') },
    num('et-lo', 'EtCO2 target low, mmHg', T.etco2, '1'), num('et-hi', 'EtCO2 target high, mmHg', T.etco2, '1'),
    num('spo2', 'SpO2 floor, %', T.spo2Floor, '1'), num('peak', 'Peak pressure limit, cmH2O', T.peakMax, '1'),
    num('rr-lo', 'Rate lowest', L.rr, '1'), num('rr-hi', 'Rate highest', L.rr, '1'),
    h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id('vt-lo') }, vtLabel, ' lowest'), h('input', { id: id('vt-lo'), class: 'input input--num', type: 'number', step: '0.5' })),
    h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id('vt-hi') }, vtLabel.cloneNode(), ' highest'), h('input', { id: id('vt-hi'), class: 'input input--num', type: 'number', step: '0.5' })),
    num('fio2-lo', 'FiO2 lowest', L.fio2, '0.05'), num('fio2-hi', 'FiO2 highest', L.fio2, '0.05'));
  const out = h('p', { class: 'hint hint--hmi', id: id('out'), role: 'status' });
  const status = h('p', { class: 'hint hint--hmi', id: id('status') });
  const pendingBox = h('div', { id: id('pending'), role: 'alert' });
  const startBtn = h('button', { type: 'button', class: 'btn btn--hmi', id: id('start') }, 'Use this mode');
  const policyField = h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id('policy') }, 'Automatic behaviour'), policySel);

  const v = (k) => { const x = document.getElementById(id(k)).value; return x === '' ? NaN : Number(x); };
  startBtn.addEventListener('click', () => {
    const mode = modeSel.value; const vtKey = vent.settings && vent.settings.mode === 'PC' ? 'pInsp' : 'vtMlPerKgPbw';
    const targets = { etco2: [v('et-lo'), v('et-hi')], spo2Floor: v('spo2'), peakMax: v('peak'), rr: [v('rr-lo'), v('rr-hi')], [vtKey]: [v('vt-lo'), v('vt-hi')], fio2: [v('fio2-lo'), v('fio2-hi')] };
    const r = setMode(mode, mode === 'manual' ? {} : { policy: policySel.value, targets });
    setText(out, r.ok ? '' : r.message); announce(r.ok ? ctl.message : r.message, !r.ok); render(); after();
  });
  const sync = () => { const m = modeSel.value; targetsBox.hidden = m === 'manual'; policyField.hidden = m !== 'auto'; };
  modeSel.addEventListener('change', sync);

  const el = h('div', { class: 'hmi-panel', id: id('panel'), 'aria-labelledby': id('h') },
    h('h4', { id: id('h') }, 'Ventilation mode'),
    h('div', { class: 'field field--sm' }, h('label', { class: 'label', for: id('mode') }, 'Mode'), modeSel), policyField, targetsBox,
    h('p', { class: 'hint hint--hmi' }, 'Every target and bound is yours: nothing is pre-filled, as alarm limits should be set to patient-specific values [M1]. For the tidal-volume bounds, the lung-protective consensus starts at 6–8 mL/kg predicted body weight [V1]. The modes only change the rate, tidal volume or inspiratory pressure, and FiO2, inside your bounds; they never change the airway, never confirm the tube and never extubate. They hand control back on a disconnection, no-CO2 or high-pressure alarm, a lost SpO2 reading, or SpO2 below your floor with FiO2 at its upper bound. Any manual change ends guided or automatic mode. Every proposal and change is logged.'),
    h('div', { class: 'btn-row' }, startBtn), out, status, pendingBox);
  sync();

  let lastPending = null; let lastMode = ctl.status().mode;
  function render() {
    setText(vtLabel, vent.settings && vent.settings.mode === 'PC' ? 'Inspiratory pressure, cmH2O' : 'Tidal volume, mL/kg PBW');
    for (const n of targetsBox.querySelectorAll('label span')) n.textContent = vtLabel.textContent;
    const st = ctl.status();
    // Keep the dropdown in step with the controller when the mode changes underneath it (hand-back, manual change),
    // without overwriting a choice the learner is still making.
    if (st.mode !== lastMode) { lastMode = st.mode; if (modeSel.value !== st.mode) { modeSel.value = st.mode; sync(); } }
    setText(status, st.message); status.className = `hint hint--hmi ${st.mode === 'manual' ? '' : 'aw-mode-on'}`;
    const p = st.pending; const key = p ? p.id : null;
    if (key === lastPending) return; lastPending = key;
    if (!p) { fill(pendingBox, null); return; }
    const ok = h('button', { type: 'button', class: 'btn btn--hmi', id: id('approve') }, 'Approve');
    const no = h('button', { type: 'button', class: 'btn btn--hmi', id: id('decline') }, 'Decline');
    ok.addEventListener('click', () => { const r = approve(p.id); announce(r.message, !r.ok); lastPending = undefined; render(); after(); });
    no.addEventListener('click', () => { const r = decline(p.id); announce(r.message, !r.ok); lastPending = undefined; render(); after(); });
    fill(pendingBox, h('div', { class: 'notice' }, h('p', {}, h('strong', {}, `Proposal ${p.id}: `), `${p.key === 'rr' ? 'rate' : p.key === 'fio2' ? 'FiO2' : p.key === 'pInsp' ? 'inspiratory pressure' : 'tidal volume (mL/kg PBW)'} ${p.from} → ${p.to}`, ` — ${p.reason}.`), h('div', { class: 'btn-row' }, ok, no)));
  }
  return { el, render };
}
