// Mechanical ventilator and lung mechanics for the airway module. Pure; no DOM.
// EDUCATIONAL SIMULATION — illustrative single-compartment lung model; not a medical device, not medical advice.
//
// Physics (single-compartment equation of motion): Paw = PEEP + V/C + R·flow.
//   Volume control: plateau = PEEP + Vt/C; peak = plateau + R·(Vt/Ti) (constant inspiratory flow).
//   Pressure control: Vt = C·Pinsp·(1 − e^(−Ti/τ)), τ = R·C.
// Setting limits are SIMULATOR plausibility limits (data/airway.js VENT_LIMITS), not clinical recommendations.
// V1's initial lung-protective settings (VENT_LIMITS.lungProtectiveDefaults) produce a logged advisory, never a refusal,
// and are never pre-filled.

import { VENT_LIMITS, AIRWAY_MODEL, VENT_CONFIRM } from '../data/airway.js';
import { devineIbw } from './patient.js';

/** Predicted body weight (kg) from sex and height: the simulator's ideal-body-weight formula (Devine 1974). */
export function predictedBodyWeight(sex, heightCm) { return Math.max(30, devineIbw(sex, heightCm)); }

// Illustrative constants for converting delivered volume to an alveolar-ventilation factor for the physiology model.
export const VENT_MODEL = Object.freeze({ DEAD_SPACE_ML_PER_KG: 2.2, REFERENCE_ALV_VENT_ML_PER_KG_MIN: 58, STOMACH_COMPLIANCE_FACTOR: 3, LOW_VT_ALARM_FRACTION: 0.5 });

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export class Ventilator {
  constructor({ patient = { sex: 'male', heightCm: 175 }, model = AIRWAY_MODEL } = {}) {
    this.pbw = predictedBodyWeight(patient.sex, patient.heightCm);
    this.compliance = model.COMPLIANCE_NORMAL; // mL/cmH2O
    this.resistance = model.RESISTANCE_NORMAL; // cmH2O/L/s
    this.model = model;
    this.settings = null; this.running = false;
    this.last = null;
  }

  /**
   * Validate and store settings. Every value must be a finite number inside the simulator plausibility limits.
   * s = { mode: 'VC'|'PC', vtMlPerKgPbw (VC), pInsp (PC), rr, peep, fio2, ieRatio, pAlarmHigh }
   */
  setSettings(s = {}, { confirm = false } = {}) {
    const mode = s.mode === 'PC' ? 'PC' : s.mode === 'VC' ? 'VC' : null;
    if (!mode) return { ok: false, reason: 'Choose a mode: volume control (VC) or pressure control (PC)' };
    const need = ['rr', 'peep', 'fio2', 'ieRatio', 'pAlarmHigh', mode === 'VC' ? 'vtMlPerKgPbw' : 'pInsp'];
    for (const k of need) {
      const L = VENT_LIMITS[k]; const v = s[k];
      if (!isNum(v)) return { ok: false, reason: `${k} must be a number` };
      if (v < L.min || v > L.max) return { ok: false, reason: `${k} ${v} is outside the simulator's accepted range ${L.min}–${L.max} ${L.unit} (a simulator limit, not a clinical recommendation)` };
    }
    // Consistency: a high-pressure alarm at or below the pressure every breath must reach would alarm on every breath.
    const floor = mode === 'PC' ? s.peep + s.pInsp : s.peep;
    if (s.pAlarmHigh <= floor) return { ok: false, reason: `High-pressure alarm ${s.pAlarmHigh} cmH2O is at or below ${mode === 'PC' ? 'PEEP + inspiratory pressure' : 'PEEP'} (${floor} cmH2O): it would sound on every breath. Set the alarm above the expected peak pressure.` };
    const pred = this.predict({ mode, ...s });
    const warnings = [];
    if (pred.peak >= s.pAlarmHigh) warnings.push(`At the current lung mechanics the predicted peak pressure (${pred.peak.toFixed(0)} cmH2O) reaches the alarm limit ${s.pAlarmHigh} cmH2O.`);
    const advisories = lungProtectiveAdvisories(mode, s, pred.vtMl / this.pbw);
    const outside = pred.ventFactor < VENT_CONFIRM.LOW_FRACTION ? 'low' : pred.ventFactor > VENT_CONFIRM.HIGH_FRACTION ? 'high' : null;
    if (outside && !confirm) {
      return { ok: false, needsConfirmation: true, predicted: pred, reason: `These settings give a predicted ventilation ${Math.round(pred.ventFactor * 100)}% of the simulator's reference (${outside === 'low' ? 'marked hypoventilation' : 'marked hyperventilation'} in this model). Confirm explicitly to apply them (simulator convention; the confirmation is logged).` };
    }
    this.settings = Object.freeze(Object.fromEntries([['mode', mode], ...need.map((k) => [k, s[k]])]));
    return { ok: true, settings: this.settings, setVtMl: mode === 'VC' ? Math.round(s.vtMlPerKgPbw * this.pbw) : null, predicted: pred, confirmedOutside: outside, warnings, advisories };
  }

  /** Predicted tidal volume, peak/plateau pressure and ventilation factor for settings `s` at the current mechanics (no side effects). */
  predict(s) {
    const T = 60 / s.rr; const ti = T * s.ieRatio / (1 + s.ieRatio); const C = this.compliance; const R = this.resistance; const tau = R * (C / 1000);
    const vt = s.mode === 'VC' ? s.vtMlPerKgPbw * this.pbw : C * s.pInsp * (1 - Math.exp(-ti / tau));
    const plateau = s.peep + vt / C; const peak = s.mode === 'VC' ? plateau + R * ((vt / 1000) / ti) : s.peep + s.pInsp;
    const alv = Math.max(0, vt - VENT_MODEL.DEAD_SPACE_ML_PER_KG * this.pbw) * s.rr;
    return { vtMl: vt, peak, plateau, ventFactor: alv / (VENT_MODEL.REFERENCE_ALV_VENT_ML_PER_KG_MIN * this.pbw) };
  }

  start() { if (!this.settings) return { ok: false, reason: 'Set the ventilator first' }; this.running = true; return { ok: true }; }
  stop() { this.running = false; return { ok: true }; }

  /** Set lung mechanics (events such as bronchospasm change resistance; obesity or endobronchial tube, compliance). */
  setMechanics({ compliance, resistance } = {}) {
    if (isNum(compliance) && compliance > 0) this.compliance = compliance;
    if (isNum(resistance) && resistance > 0) this.resistance = resistance;
  }

  /** Breath timing (s) from rate and I:E. */
  timing() { const T = 60 / this.settings.rr; const ti = T * this.settings.ieRatio / (1 + this.settings.ieRatio); return { T, ti, te: T - ti }; }

  /**
   * One breath through `path` ('lungs' | 'partial' | 'stomach' | 'none'), with `endobronchial` for a tube in a main
   * bronchus. Returns delivered alveolar tidal volume, pressures, exhaled volume and alarms.
   */
  breath(path, { endobronchial = false } = {}) {
    if (!this.running || !this.settings) return null;
    const S = this.settings; const { ti } = this.timing();
    let C = this.compliance; const R = this.resistance;
    if (endobronchial) C *= this.model.ENDOBRONCHIAL_COMPLIANCE_FACTOR;
    if (path === 'stomach') C *= VENT_MODEL.STOMACH_COMPLIANCE_FACTOR;
    const tau = R * (C / 1000);
    let vt; // mL into the compartment
    if (S.mode === 'VC') vt = S.vtMlPerKgPbw * this.pbw;
    else vt = C * S.pInsp * (1 - Math.exp(-ti / tau));
    let peak; let plateau;
    if (path === 'none') { vt = 0; peak = S.peep; plateau = S.peep; }
    else if (S.mode === 'VC') { plateau = S.peep + vt / C; peak = plateau + R * ((vt / 1000) / ti); }
    else { peak = S.peep + S.pInsp; plateau = S.peep + vt / C; }
    const leak = path === 'partial' ? this.model.SGA_LEAK_FRACTION : 0;
    const toLungs = path === 'lungs' || path === 'partial' ? vt * (1 - leak) : 0;
    const exhaled = path === 'lungs' || path === 'partial' ? toLungs : path === 'stomach' ? vt * 0.2 : 0;
    const alarms = [];
    if (path === 'none') alarms.push({ code: 'disconnection', priority: 'high', message: 'No delivered volume: disconnection or no airway' });
    if (peak > S.pAlarmHigh) alarms.push({ code: 'high_pressure', priority: 'high', message: `Peak pressure ${peak.toFixed(0)} cmH2O above the alarm limit ${S.pAlarmHigh}` });
    const setVt = S.mode === 'VC' ? S.vtMlPerKgPbw * this.pbw : null;
    if (path !== 'none' && setVt !== null && exhaled < setVt * VENT_MODEL.LOW_VT_ALARM_FRACTION) alarms.push({ code: 'low_exhaled_volume', priority: 'medium', message: `Exhaled volume ${exhaled.toFixed(0)} mL is well below the set ${setVt.toFixed(0)} mL` });
    this.last = { path, endobronchial, vtSet: setVt, vtDelivered: vt, toLungs, exhaled, peak, plateau, peep: S.peep, minuteVolumeL: (exhaled * S.rr) / 1000, alarms };
    return this.last;
  }

  /** Alveolar-ventilation factor for engine/physiology.js (1 = reference adult ventilation; illustrative). */
  ventFactor(lungVtMl = this.last ? this.last.toLungs : 0) {
    if (!this.settings) return 0;
    const alv = Math.max(0, lungVtMl - VENT_MODEL.DEAD_SPACE_ML_PER_KG * this.pbw) * this.settings.rr;
    return Math.max(0, Math.min(2, alv / (VENT_MODEL.REFERENCE_ALV_VENT_ML_PER_KG_MIN * this.pbw)));
  }

  /** Pressure, flow and volume samples over one breath (for the waveform display). n samples, t in s. */
  samples(n = 60) {
    if (!this.last || !this.settings) return { t: [], pressure: [], flow: [], volume: [] };
    const { T, ti } = this.timing(); const b = this.last; const S = this.settings;
    let C = this.compliance; if (b.endobronchial) C *= this.model.ENDOBRONCHIAL_COMPLIANCE_FACTOR;
    if (b.path === 'stomach') C *= VENT_MODEL.STOMACH_COMPLIANCE_FACTOR;
    const R = this.resistance; const tau = Math.max(0.05, R * (C / 1000));
    const out = { t: [], pressure: [], flow: [], volume: [] };
    for (let i = 0; i < n; i++) {
      const t = (i / n) * T; let v; let flow; let p;
      if (b.path === 'none') { v = 0; flow = 0; p = S.peep; }
      else if (t <= ti) {
        if (S.mode === 'VC') { flow = (b.vtDelivered / 1000) / ti; v = flow * 1000 * t; p = S.peep + v / C + R * flow; }
        else { v = b.vtDelivered === 0 ? 0 : C * S.pInsp * (1 - Math.exp(-t / tau)); flow = (C * S.pInsp / 1000 / tau) * Math.exp(-t / tau); p = S.peep + S.pInsp; }
      } else {
        const te = t - ti; const vEnd = b.vtDelivered;
        v = vEnd * Math.exp(-te / tau); flow = -(vEnd / 1000 / tau) * Math.exp(-te / tau); p = S.peep;
      }
      out.t.push(+t.toFixed(3)); out.pressure.push(+p.toFixed(2)); out.flow.push(+flow.toFixed(3)); out.volume.push(+v.toFixed(1));
    }
    return out;
  }
}

/**
 * Advisories against V1 (Young 2019, expert-panel consensus for surgical patients): "The ventilator should initially be
 * set to a tidal volume of 6–8 ml kg−1 predicted body weight and positive end-expiratory pressure (PEEP) 5 cm H2O. PEEP
 * should be individualised thereafter." and "ZEEP is not recommended." Advice only: nothing is refused or changed.
 * In pressure control the tidal volume is the model's predicted volume.
 */
export function lungProtectiveAdvisories(mode, s, vtPerKg) {
  const D = VENT_LIMITS.lungProtectiveDefaults.value; const out = [];
  if (Number.isFinite(vtPerKg) && (vtPerKg < D.vtMlPerKgPbw[0] - 0.05 || vtPerKg > D.vtMlPerKgPbw[1] + 0.05)) {
    out.push(`Advisory [V1]: ${mode === 'PC' ? 'predicted ' : ''}tidal volume ${vtPerKg.toFixed(1)} mL/kg PBW is outside the initial ${D.vtMlPerKgPbw[0]}–${D.vtMlPerKgPbw[1]} mL/kg predicted body weight in the lung-protective consensus.`);
  }
  if (s.peep === 0) out.push('Advisory [V1]: zero PEEP; the lung-protective consensus states "ZEEP is not recommended".');
  return out;
}
