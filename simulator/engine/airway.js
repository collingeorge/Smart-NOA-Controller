// Airway management engine (design: docs/AIRWAY_MODULE_DESIGN.md). Pure; no DOM.
// EDUCATIONAL SIMULATION — fictional adult patients — not a medical device, not medical advice.
//
// Enforced (A1 abstract, quoted in data/airway.js): the linear Plan A → B → C → D; progression only after an explicit,
// logged declaration of failure; an airway is "secured" only after waveform capnography confirms ventilation.
// Counted but NOT enforced until the verified number is supplied: attempt limits (provenance 'pending_source').
// Laryngoscopy outcomes are illustrative (seeded RNG); nothing here predicts real intubation success.

import { AIRWAY_RULES, AIRWAY_MODEL, DEVICE_VIEW_GAIN, PLAN_LABELS } from '../data/airway.js';
import { createRng } from './rng.js';

const LUNG_POSITIONS = new Set(['trachea', 'endobronchial']);

/** Illustrative baseline laryngoscopy view grade (1-4) from the patient's airway predictors. */
export function baselineViewGrade(patient) {
  const a = (patient && patient.airway) || {};
  let g = 1;
  if (a.mallampati >= 3) g++;
  if (a.difficultHistory) g++;
  if (a.limitedMouthOpening) g++;
  if (a.limitedNeck) g++;
  return Math.min(4, g);
}

export class AirwayCore {
  constructor({ patient = null, seed = 1, rules = AIRWAY_RULES, model = AIRWAY_MODEL, anaesthetised = true } = {}) {
    this.rules = rules; this.model = model; this.patient = patient;
    // Airway interventions (laryngoscopy, supraglottic airway, facemask ventilation, CICO, front-of-neck airway) are for an
    // anaesthetised patient. A session that starts awake passes anaesthetised: false and calls setAnaesthetised() at induction.
    this.anaesthetised = !!anaesthetised;
    this.rng = createRng(seed);
    this.order = [...rules.PLAN_ORDER.value];
    this.plan = this.order[0];
    this.attempts = Object.fromEntries(this.order.map((p) => [p, 0]));
    this.failed = Object.fromEntries(this.order.map((p) => [p, false]));
    /** Device in place: { kind: 'ETT'|'SGA'|'FONA', position, attemptNo } or null. Facemask is an action, not a device. */
    this.device = null;
    this.facemask = null; // { twoPerson, effective } while facemask ventilation is in progress
    this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    this.cicoDeclared = false; this.helpCalledAtSec = null;
    this.lastTechnique = null;
    this.baseGrade = baselineViewGrade(patient);
    this.clockSec = 0;
    this.events = [];
  }

  _log(code, message, extra = {}) { const e = { tSec: this.clockSec, code, plan: this.plan, message, ...extra }; this.events.push(e); return e; }
  _no(reason, extra = {}) { this._log('refused', reason); return { ok: false, blocked: true, reason, ...extra }; }
  _awake() { return this.anaesthetised ? null : this._no('The patient is awake and breathing: preoxygenate and induce before any airway intervention'); }
  setAnaesthetised() { if (!this.anaesthetised) { this.anaesthetised = true; this._log('anaesthetised', 'Patient anaesthetised: airway interventions available'); } return { ok: true }; }
  _limit(key) { const r = this.rules[key]; return r && r.provenance !== 'pending_source' && Number.isFinite(r.value) ? r.value : null; }

  /** True when a definitive airway (tube in the trachea or a front-of-neck airway) is confirmed by capnography. */
  get secured() { return !!(this.device && (this.device.kind === 'ETT' || this.device.kind === 'FONA') && LUNG_POSITIONS.has(this.device.position) && this.confirmed); }

  /** Where ventilation through the current device goes: 'lungs', 'stomach', 'partial' (supraglottic/facemask) or 'none'. */
  get ventilationPath() {
    if (this.device) {
      if (LUNG_POSITIONS.has(this.device.position)) return 'lungs';
      if (this.device.position === 'oesophagus') return 'stomach';
      if (this.device.kind === 'SGA') return this.device.effective ? 'partial' : 'none';
    }
    if (this.facemask) return this.facemask.effective ? 'partial' : 'none';
    return 'none';
  }

  callForHelp() {
    if (this.helpCalledAtSec !== null) return { ok: true, already: true };
    this.helpCalledAtSec = this.clockSec; this._log('help_called', 'Help called'); return { ok: true };
  }

  /** One laryngoscopy attempt (Plan A). technique: { laryngoscope: 'direct'|'video', bougie: bool, optimised: bool }. */
  attemptIntubation(technique = {}) {
    const aw = this._awake(); if (aw) return aw;
    if (this.plan !== 'A') return this._no(`${PLAN_LABELS[this.plan]} is in progress: tracheal intubation attempts belong to Plan A`);
    if (this.device) return this._no('A device is already in place: remove it before another attempt');
    const lim = this._limit('MAX_INTUBATION_ATTEMPTS');
    if (lim !== null && this.attempts.A >= lim) return this._no(`Plan A attempt limit (${lim}) reached: declare failed intubation and move to Plan B`, { limitReached: true });
    const t = { laryngoscope: technique.laryngoscope === 'video' ? 'video' : 'direct', bougie: !!technique.bougie, optimised: !!technique.optimised };
    const key = `${t.laryngoscope}|${t.bougie}|${t.optimised}`;
    const unchanged = this.lastTechnique === key;
    this.lastTechnique = key;
    this.attempts.A++;
    const n = this.attempts.A;
    if (unchanged) this._log('unchanged_technique', `Attempt ${n} repeats the previous technique unchanged: change something (device, adjunct, position) or move on`, { attempt: n });
    const gain = (DEVICE_VIEW_GAIN[t.laryngoscope] || 0) + (t.optimised ? 1 : 0);
    const jitter = this.rng.uniform() < 0.25 ? 1 : 0;
    const grade = Math.max(1, Math.min(4, this.baseGrade - gain + jitter));
    let p = this.model.TRACHEA_SUCCESS_BY_VIEW[grade - 1];
    if (t.bougie && grade >= 3) p = Math.min(0.95, p + 0.25);
    const u = this.rng.uniform();
    let position = null;
    if (u < p) position = this.rng.uniform() < this.model.ENDOBRONCHIAL_SHARE_OF_SUCCESS ? 'endobronchial' : 'trachea';
    else if (this.rng.uniform() < this.model.OESOPHAGEAL_SHARE_OF_FAILURES) position = 'oesophagus';
    this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    if (position) {
      this.device = { kind: 'ETT', position, attemptNo: n };
      // The learner is told only that a tube was passed: placement is unknown until capnography shows it.
      this._log('tube_passed', `Attempt ${n}: view grade ${grade}; tube passed (${t.laryngoscope} laryngoscope${t.bougie ? ', bougie' : ''}). Confirm with waveform capnography.`, { attempt: n, grade });
    } else this._log('attempt_failed', `Attempt ${n}: view grade ${grade}; tube not passed`, { attempt: n, grade });
    return { ok: true, attempt: n, grade, tubePassed: !!position };
  }

  /** Plan B: supraglottic airway device. */
  insertSGA() {
    const aw = this._awake(); if (aw) return aw;
    if (this.plan !== 'B') return this._no('A supraglottic airway is Plan B: declare failed intubation first');
    if (this.device) return this._no('A device is already in place: remove it first');
    const lim = this._limit('MAX_SGA_ATTEMPTS');
    if (lim !== null && this.attempts.B >= lim) return this._no(`Plan B attempt limit (${lim}) reached: declare failure and move to Plan C`, { limitReached: true });
    this.attempts.B++;
    const effective = this.rng.uniform() < this.model.SGA_SUCCESS;
    this.device = { kind: 'SGA', position: 'supraglottic', effective, attemptNo: this.attempts.B };
    this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    this._log('sga_inserted', `Supraglottic airway inserted (attempt ${this.attempts.B}). Check ventilation with waveform capnography.`);
    return { ok: true, attempt: this.attempts.B };
  }

  /** Facemask ventilation (oxygenation); Plan C when the algorithm has reached it. */
  startFacemask({ twoPerson = false } = {}) {
    const aw = this._awake(); if (aw) return aw;
    if (this.device) return this._no('Remove the device in place before facemask ventilation');
    if (this.plan === 'C') this.attempts.C++;
    const p = twoPerson ? this.model.FACEMASK_SUCCESS_TWO_PERSON : this.model.FACEMASK_SUCCESS_ONE_PERSON;
    this.facemask = { twoPerson: !!twoPerson, effective: this.rng.uniform() < p };
    this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    this._log('facemask_started', `Facemask ventilation (${twoPerson ? 'two-person' : 'one-person'})`);
    return { ok: true };
  }
  stopFacemask() { if (!this.facemask) return { ok: false, reason: 'No facemask ventilation in progress' }; this.facemask = null; this._log('facemask_stopped', 'Facemask ventilation stopped'); return { ok: true }; }

  /** Remove the device in place (e.g. after "no CO2 trace"). */
  removeDevice(reason = 'removed') {
    if (!this.device) return { ok: false, reason: 'No device in place' };
    const d = this.device; this.device = null; this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    this._log('device_removed', `${d.kind} removed (${reason})`, { kind: d.kind, position: d.position });
    return { ok: true };
  }

  /** Explicit, logged declaration that the current plan has failed; moves to the next plan (A1: progress on failure). */
  declareFailure(reason = '') {
    const aw = this._awake(); if (aw) return aw;
    if (this.secured) return this._no('The airway is secured: nothing to declare');
    const i = this.order.indexOf(this.plan);
    if (this.plan === 'C') return this._no('After Plan C, declare "can\'t intubate, can\'t oxygenate" to move to Plan D');
    if (i < 0 || i >= this.order.length - 1) return this._no('No further plan');
    this.failed[this.plan] = true;
    const from = this.plan; this.plan = this.order[i + 1];
    this._log('plan_failed', `${PLAN_LABELS[from]} declared failed${reason ? ` (${reason})` : ''} → ${PLAN_LABELS[this.plan]}`, { from, to: this.plan });
    return { ok: true, plan: this.plan };
  }

  /** "Can't intubate, can't oxygenate": explicit declaration; unlocks Plan D (emergency front-of-neck airway). */
  declareCICO() {
    const aw = this._awake(); if (aw) return aw;
    if (this.secured) return this._no('The airway is secured: nothing to declare');
    if (this.cicoDeclared) return { ok: true, already: true };
    this.cicoDeclared = true; this.failed[this.plan] = true;
    const from = this.plan; this.plan = 'D';
    this._log('cico_declared', `"Can't intubate, can't oxygenate" declared during ${PLAN_LABELS[from]} → ${PLAN_LABELS.D}`, { from });
    // Teaching flag (simulator convention, not a guideline rule): the declaration is never blocked, because a real
    // CICO emergency must not wait, but the debrief notes when no supraglottic or facemask oxygenation was tried first.
    if (this.attempts.B === 0 && this.attempts.C === 0) this._log('cico_without_rescue', 'CICO declared before any supraglottic airway or facemask oxygenation attempt: review in the debrief whether rescue oxygenation was possible', { from });
    return { ok: true, plan: 'D' };
  }

  /** Plan D: emergency front-of-neck airway (only after the CICO declaration). */
  frontOfNeckAccess() {
    const aw = this._awake(); if (aw) return aw;
    if (!this.cicoDeclared) return this._no('Emergency front-of-neck airway needs a "can\'t intubate, can\'t oxygenate" declaration first');
    if (this.device && this.device.kind === 'FONA') return this._no('A front-of-neck airway is already in place');
    if (this.device) this.removeDevice('replaced by front-of-neck airway');
    if (this.facemask) this.stopFacemask();
    this.attempts.D++;
    const ok = this.rng.uniform() < this.model.FONA_SUCCESS;
    if (ok) this.device = { kind: 'FONA', position: 'trachea', attemptNo: this.attempts.D };
    this.confirmed = false; this.capnoStreak = 0; this.noTraceStreak = 0; this.noTraceRaised = false;
    this._log(ok ? 'fona_placed' : 'fona_failed', ok ? 'Front-of-neck airway placed. Confirm with waveform capnography.' : 'Front-of-neck airway attempt unsuccessful');
    return { ok: true, placed: ok };
  }

  /**
   * One delivered breath through the current device/facemask; `co2Detected` comes from the capnograph (the ventilation
   * path reaches the lungs and there is pulmonary blood flow). Updates confirmation and the "no CO2 trace" alarm.
   */
  breath(co2Detected) {
    if (!this.device && !this.facemask) return null;
    const need = this.rules.CAPNO_CONFIRM_BREATHS.value; const noTrace = this.rules.NO_TRACE_BREATHS.value;
    if (co2Detected) {
      this.capnoStreak++; this.noTraceStreak = 0;
      if (!this.confirmed && this.capnoStreak >= need) {
        this.confirmed = true;
        if (this.secured) return this._log('airway_secured', `Waveform capnography confirms ventilation through the ${this.device.kind === 'FONA' ? 'front-of-neck airway' : 'tracheal tube'}: airway secured`);
        return this._log('ventilation_confirmed', `Waveform capnography confirms ventilation (${this.device ? 'supraglottic airway' : 'facemask'}); not a definitive airway`);
      }
      return null;
    }
    this.capnoStreak = 0; this.noTraceStreak++;
    if (this.confirmed) { this.confirmed = false; return this._log('co2_lost', 'CO2 waveform lost: check the circuit, the airway device and the patient'); }
    if (!this.noTraceRaised && this.noTraceStreak >= noTrace) {
      this.noTraceRaised = true;
      return this._log('no_co2_trace', 'No CO2 waveform: assume the device is not in the airway until proven otherwise');
    }
    return null;
  }

  /** Summary for the debrief. */
  summary() {
    return { plan: this.plan, attempts: { ...this.attempts }, failed: { ...this.failed }, cicoDeclared: this.cicoDeclared, secured: this.secured,
      device: this.device ? { ...this.device } : null, helpCalledAtSec: this.helpCalledAtSec, events: this.events.map((e) => ({ ...e })) };
  }
}
