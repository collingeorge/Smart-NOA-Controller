// Ventilation modes: manual, guided (the simulator proposes; the clinician approves each change) and automatic
// (hold the entered settings, or correct them step by step toward the clinician's targets, inside the clinician's bounds).
// EDUCATIONAL SIMULATION — fictional patients — not a medical device, not medical advice, not clinically validated.
//
// Safety rules (same principles as the case's guided and automatic modes, engine/autorun.js):
//  * nothing is pre-filled: the clinician enters every target and bound; the ventilator must already have settings;
//  * it only ever changes ventilator settings (rate, tidal volume or inspiratory pressure, FiO2): never the airway plan,
//    never "airway secured", never extubation;
//  * every proposal, approval, decline, automatic change and hand-back is logged with its reason;
//  * it hands control back (mode → manual) on a disconnection or no-CO2 alarm, a high-pressure alarm, an invalid SpO2
//    reading, the tube or ventilator no longer in use, or SpO2 below the floor with FiO2 already at its upper bound;
//  * a change that would need the explicit hypo/hyperventilation confirmation (VENT_CONFIRM) is never made by the machine.
// Step sizes, timing and target plausibility limits: data/airway.js VENT_AUTO (simulator conventions).

import { VENT_AUTO, VENT_LIMITS } from '../data/airway.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const VENT_MODES = Object.freeze(['manual', 'guided', 'auto']);
export const AUTO_POLICIES = Object.freeze(['hold', 'correct']);
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** Validate clinician targets against the plausibility limits and the current settings. Returns { ok, reason } or { ok, targets }. */
export function validateTargets(t = {}, settings) {
  if (!settings) return { ok: false, reason: 'Enter and apply ventilator settings first: the modes never choose settings for you.' };
  const L = VENT_AUTO.TARGET_LIMITS;
  const need = (k, v, lim) => (!isNum(v) ? `${k} must be a number` : v < lim.min || v > lim.max ? `${k} ${v} is outside the simulator's accepted range ${lim.min}–${lim.max} ${lim.unit}` : null);
  const pair = (k, a, lim) => {
    if (!Array.isArray(a) || a.length !== 2) return `${k} needs a lower and an upper value`;
    return need(`${k} lower`, a[0], lim) || need(`${k} upper`, a[1], lim) || (a[0] >= a[1] ? `${k}: the lower value must be below the upper value` : null);
  };
  const vtKey = settings.mode === 'VC' ? 'vtMlPerKgPbw' : 'pInsp';
  const err = pair('EtCO2 target', t.etco2, L.etco2) || need('SpO2 floor', t.spo2Floor, L.spo2Floor) || need('Peak pressure limit', t.peakMax, L.peakMax)
    || pair('Rate bounds', t.rr, VENT_LIMITS.rr) || pair(settings.mode === 'VC' ? 'Tidal volume bounds' : 'Inspiratory pressure bounds', t[vtKey], VENT_LIMITS[vtKey])
    || pair('FiO2 bounds', t.fio2, VENT_LIMITS.fio2);
  if (err) return { ok: false, reason: err };
  if (t.peakMax > settings.pAlarmHigh) return { ok: false, reason: `Peak pressure limit ${t.peakMax} is above the high-pressure alarm ${settings.pAlarmHigh}: set it at or below the alarm.` };
  for (const [k, what] of [['rr', 'rate'], [vtKey, settings.mode === 'VC' ? 'tidal volume' : 'inspiratory pressure']]) {
    if (settings[k] < t[k][0] || settings[k] > t[k][1]) return { ok: false, reason: `The current ${what} (${settings[k]}) is outside the bounds you entered: set bounds that include it.` };
  }
  return { ok: true, targets: Object.freeze({ etco2: [...t.etco2], spo2Floor: t.spo2Floor, peakMax: t.peakMax, rr: [...t.rr], [vtKey]: [...t[vtKey]], fio2: [...t.fio2] }) };
}

/**
 * Controller shared by the perioperative case (engine/sim.js) and the standalone airway session.
 * io = { vent, getFio2(), setFio2(v) → {ok, message}, log(code, message), clock() → tSec }
 */
export class VentController {
  constructor(io) {
    this.io = io; this.mode = 'manual'; this.policy = 'hold'; this.targets = null;
    this.pending = null; this.lastChangeSec = -Infinity; this.lastEvalSec = -Infinity; this.lowSpo2Sec = 0; this.seq = 0;
    this.message = 'Manual: you set and change every ventilator setting.';
    this.stats = { proposals: 0, approved: 0, declined: 0, autoChanges: 0, handbacks: [], log: [] };
  }

  _log(code, message) { const t = this.io.clock(); this.stats.log.push({ tSec: t, code, message }); this.io.log(code, message); }

  status() { return { mode: this.mode, policy: this.policy, targets: this.targets, pending: this.pending ? { ...this.pending } : null, message: this.message }; }

  /** Switch mode. mode 'guided' or 'auto' needs targets (validated); 'manual' needs nothing. */
  setMode(mode, { policy = 'hold', targets = null } = {}) {
    if (!VENT_MODES.includes(mode)) return { ok: false, reason: 'Choose manual, guided or automatic' };
    if (mode === 'manual') { const was = this.mode; this.mode = 'manual'; this.pending = null; this.message = 'Manual: you set and change every ventilator setting.'; if (was !== 'manual') this._log('vent_mode', 'Ventilation mode: manual (clinician)'); return { ok: true }; }
    if (mode === 'auto' && !AUTO_POLICIES.includes(policy)) return { ok: false, reason: 'Choose hold or correct' };
    const v = validateTargets(targets || {}, this.io.vent.settings);
    if (!v.ok) return { ok: false, reason: v.reason };
    this.mode = mode; this.policy = mode === 'auto' ? policy : 'propose'; this.targets = v.targets; this.pending = null;
    this.lastEvalSec = this.io.clock(); this.lowSpo2Sec = 0;
    const T = v.targets;
    const desc = `EtCO2 ${T.etco2[0]}–${T.etco2[1]} mmHg, SpO2 floor ${T.spo2Floor}%, peak ≤ ${T.peakMax} cmH2O, rate ${T.rr[0]}–${T.rr[1]}/min, FiO2 ${T.fio2[0]}–${T.fio2[1]}`;
    this.message = mode === 'guided' ? `Guided: the simulator proposes changes toward your targets; nothing changes until you approve. Targets: ${desc}.`
      : policy === 'hold' ? `Automatic (hold): keeps your settings exactly and watches your targets; hands control back on a critical alarm. Targets: ${desc}.`
        : `Automatic (correct): adjusts rate, ${this.io.vent.settings.mode === 'VC' ? 'tidal volume' : 'inspiratory pressure'} and FiO2 in small steps toward your targets, inside your bounds; hands control back on a critical alarm. Targets: ${desc}.`;
    this._log('vent_mode', `Ventilation mode: ${mode === 'guided' ? 'guided (clinician approves each change)' : `automatic (${policy})`}; targets set by the clinician: ${desc}`);
    return { ok: true };
  }

  /** A manual settings change by the clinician ends guided or automatic mode (manual control). */
  manualChange() { if (this.mode !== 'manual') { this._log('vent_takeover', 'Manual ventilator change: guided/automatic ventilation ended (clinician has control)'); this.setMode('manual'); } }

  _handBack(reason) {
    this.stats.handbacks.push({ tSec: this.io.clock(), reason });
    this._log('vent_handback', `Control handed back to the clinician: ${reason}`);
    this.mode = 'manual'; this.pending = null; this.message = `Manual: control handed back — ${reason}.`;
  }

  /** Next change toward the targets (pure; no side effects), or null. Order: pressure, oxygenation, CO2. */
  propose(obs) {
    const T = this.targets; const S = this.io.vent.settings; if (!T || !S) return null;
    const st = VENT_AUTO.STEP; const vtKey = S.mode === 'VC' ? 'vtMlPerKgPbw' : 'pInsp'; const fio2 = this.io.getFio2();
    const ch = (key, to, why) => ({ key, from: key === 'fio2' ? fio2 : S[key], to: round(to), reason: why });
    if (isNum(obs.peak) && obs.peak > T.peakMax) {
      if (S[vtKey] - st[vtKey] >= T[vtKey][0]) return ch(vtKey, S[vtKey] - st[vtKey], `peak pressure ${obs.peak.toFixed(0)} above your limit ${T.peakMax}`);
      return null;
    }
    if (isNum(obs.spo2) && obs.spo2 < T.spo2Floor && fio2 + 1e-9 < T.fio2[1]) return ch('fio2', Math.min(T.fio2[1], fio2 + st.fio2), `SpO2 ${obs.spo2}% below your floor ${T.spo2Floor}%`);
    if (isNum(obs.etco2) && obs.etco2 > T.etco2[1]) {
      if (S.rr + st.rr <= T.rr[1]) return ch('rr', S.rr + st.rr, `EtCO2 ${obs.etco2} above your target ${T.etco2[0]}–${T.etco2[1]}`);
      if (S[vtKey] + st[vtKey] <= T[vtKey][1]) return ch(vtKey, S[vtKey] + st[vtKey], `EtCO2 ${obs.etco2} above target with the rate at its upper bound`);
    }
    if (isNum(obs.etco2) && obs.etco2 < T.etco2[0]) {
      if (S.rr - st.rr >= T.rr[0]) return ch('rr', S.rr - st.rr, `EtCO2 ${obs.etco2} below your target ${T.etco2[0]}–${T.etco2[1]}`);
      if (S[vtKey] - st[vtKey] >= T[vtKey][0]) return ch(vtKey, S[vtKey] - st[vtKey], `EtCO2 ${obs.etco2} below target with the rate at its lower bound`);
    }
    return null;
  }

  _apply(p) {
    if (p.key === 'fio2') return this.io.setFio2(p.to);
    const S = this.io.vent.settings; const next = { ...S, [p.key]: p.to };
    const r = this.io.vent.setSettings(next); // never with confirm: the machine does not make changes that need one
    return r.ok ? { ok: true } : { ok: false, message: r.reason };
  }

  approve(id) {
    if (this.mode !== 'guided' || !this.pending || (id !== undefined && id !== this.pending.id)) return { ok: false, reason: 'No proposal to approve' };
    const p = this.pending; this.pending = null; const r = this._apply(p);
    if (!r.ok) { this._log('vent_proposal_failed', `Proposal not applied: ${r.message}`); return { ok: false, reason: r.message }; }
    this.stats.approved++; this.lastChangeSec = this.io.clock();
    this._log('vent_approved', `Clinician approved: ${label(p)} (${p.reason})`); return { ok: true };
  }

  decline(id) {
    if (this.mode !== 'guided' || !this.pending || (id !== undefined && id !== this.pending.id)) return { ok: false, reason: 'No proposal to decline' };
    const p = this.pending; this.pending = null; this.stats.declined++; this.lastChangeSec = this.io.clock();
    this._log('vent_declined', `Clinician declined: ${label(p)}`); return { ok: true };
  }

  /**
   * Called once per simulated second. obs = { spo2, etco2, peak, ventilating (tube in place and ventilator running), alarms: [codes] }.
   */
  tick(obs) {
    if (this.mode === 'manual') return;
    const t = this.io.clock();
    if (!obs.ventilating) return this._handBack('the tracheal tube or the ventilator is no longer in use');
    const crit = (obs.alarms || []).find((c) => ['disconnection', 'no_co2', 'high_pressure'].includes(c));
    if (crit) return this._handBack(crit === 'high_pressure' ? 'high airway pressure alarm' : crit === 'disconnection' ? 'disconnection alarm: no delivered volume' : 'no CO2 waveform');
    if (!isNum(obs.spo2)) return this._handBack('no valid SpO2 reading');
    this.lowSpo2Sec = obs.spo2 < this.targets.spo2Floor && this.io.getFio2() >= this.targets.fio2[1] - 1e-9 ? this.lowSpo2Sec + 1 : 0;
    if (this.lowSpo2Sec >= VENT_AUTO.SPO2_HANDBACK_SEC) return this._handBack(`SpO2 below your floor ${this.targets.spo2Floor}% with FiO2 already at its upper bound`);
    if (this.mode === 'auto' && this.policy === 'hold') return;
    if (t - this.lastEvalSec < VENT_AUTO.EVAL_EVERY_SEC || t - this.lastChangeSec < VENT_AUTO.SETTLE_SEC) return;
    this.lastEvalSec = t;
    const p = this.propose(obs);
    if (this.mode === 'guided') {
      if (!p) { this.pending = null; return; }
      if (this.pending && this.pending.key === p.key && this.pending.to === p.to) return;
      this.pending = { id: ++this.seq, ...p, atSec: t }; this.stats.proposals++;
      this._log('vent_proposal', `Proposal ${this.pending.id}: ${label(p)} (${p.reason}). Approve or decline.`);
      return;
    }
    if (!p) return;
    const r = this._apply(p);
    if (!r.ok) return this._handBack(`a correction was refused (${r.message})`);
    this.stats.autoChanges++; this.lastChangeSec = t;
    this._log('vent_auto_change', `Automatic correction: ${label(p)} (${p.reason})`);
  }
}

const NAMES = { rr: 'rate', vtMlPerKgPbw: 'tidal volume (mL/kg PBW)', pInsp: 'inspiratory pressure', fio2: 'FiO2' };
function label(p) { return `${NAMES[p.key] || p.key} ${p.from} → ${p.to}`; }
