// Airway session: couples the airway engine, the ventilator and the existing physiology model second by second.
// Pure; no DOM. EDUCATIONAL SIMULATION — fictional adult patients — not a medical device, not medical advice.
//
// The session starts with the patient awake and breathing spontaneously (preoxygenation happens here, through a
// facemask at the chosen FiO2). induce() then switches to an illustrative "anaesthetised and paralysed" state (no
// spontaneous breathing) until the module is wired into engine/sim.js and uses the real drug effects; from then on
// oxygenation depends entirely on what the learner does: facemask, supraglottic airway, tracheal tube or front-of-neck
// airway plus ventilation.

import { VentController } from './vent-modes.js';
import { AirwayCore } from './airway.js';
import { Ventilator } from './ventilator.js';
import { capnogram, flatCapnogram, plethysmograph } from './waveforms.js';
import { Physiology } from './physiology.js';
import { patientModifiers, combineEffects } from './pd.js';
import { createRng } from './rng.js';

/** Illustrative drug-effect state used until integration: deeply anaesthetised, paralysed, apnoeic. */
export function inducedApnoeicEffects(mods) {
  return { ...combineEffects([], mods), D: 1, block: 1, H: 0.9, Hairway: 0.9, A: 0.5 };
}

const BASE_EV = Object.freeze({ mapFrac: 0, hrFrac: 0, hrMult: 1, ventFactor: 1, aaAdd: 0, etco2GapAdd: 0, stimulus: 0, laryngospasm: false });

export class AirwaySession {
  constructor({ patient, seed = 1, fio2 = 1 } = {}) {
    if (!patient) throw new Error('AirwaySession needs a derived patient (engine/patient.js derivePatient)');
    this.patient = patient;
    this.core = new AirwayCore({ patient, seed, anaesthetised: false });
    this.vent = new Ventilator({ patient });
    this.mods = patientModifiers(patient);
    this.phys = new Physiology(patient, this.mods, createRng(seed + 7919));
    this.awake = true; this.effects = combineEffects([], this.mods); // awake, breathing spontaneously
    this.fio2 = 0.21; this.preoxFio2 = fio2; this.preoxygenating = false; this.inducedAtSec = null;
    this.handBreathsPerMin = 12; // bag ventilation rate for facemask/SGA without the ventilator (illustrative)
    this.tSec = 0; this.breathAcc = 0; this.vitals = null; this.lastBreath = null; this.trend = [];
    this.ventCtl = new VentController({ vent: this.vent, clock: () => this.tSec, getFio2: () => this.fio2,
      setFio2: (v) => { this.fio2 = v; return { ok: true }; }, log: (code, message) => this.core._log(code, message) });
  }

  /** Preoxygenation: awake patient breathing spontaneously through a tight-fitting facemask at `fio2`. */
  startPreoxygenation(fio2 = this.preoxFio2) {
    if (!this.awake) return { ok: false, reason: 'The patient is already anaesthetised: use facemask ventilation instead' };
    if (!(typeof fio2 === 'number' && fio2 >= 0.21 && fio2 <= 1)) return { ok: false, reason: 'FiO2 must be 0.21 to 1' };
    this.preoxygenating = true; this.fio2 = fio2; this.core._log('preoxygenation_started', `Preoxygenation started (FiO2 ${fio2})`); return { ok: true };
  }

  /** Induction (illustrative): from here the patient is apnoeic and paralysed. Oxygen stays at the preoxygenation FiO2. */
  induce() {
    if (!this.awake) return { ok: false, reason: 'Already induced' };
    this.awake = false; this.effects = inducedApnoeicEffects(this.mods); this.inducedAtSec = this.tSec; this.core.setAnaesthetised();
    this.core._log('induced', `Induction: apnoeic from now (preoxygenated ${this.preoxygenating ? 'yes' : 'no'}, FiO2 ${this.fio2})`); return { ok: true };
  }

  /** One simulated second. */
  step() {
    const core = this.core; const vent = this.vent; const path = core.ventilationPath;
    const ventOn = vent.running && !!vent.settings;
    const rate = ventOn ? vent.settings.rr : (core.facemask || (core.device && core.device.kind === 'SGA') ? this.handBreathsPerMin : 0);
    // Breaths due this second (fractional accumulation keeps the rate exact over time)
    this.breathAcc += rate / 60;
    while (this.breathAcc >= 1) {
      this.breathAcc -= 1;
      let lungVt;
      if (ventOn) { const b = vent.breath(path, { endobronchial: !!(core.device && core.device.position === 'endobronchial') }); lungVt = b ? b.toLungs : 0; this.lastBreath = b; }
      else lungVt = path === 'partial' ? 0.5 * vent.pbw * 6 : 0; // hand ventilation through mask/SGA (illustrative ~6 mL/kg, partial)
      core.breath(lungVt > 0 && (path === 'lungs' || path === 'partial'));
    }
    let ventFactor = 0; let secured = false; let ventilated = false; let maskVentilation = false;
    if (path === 'lungs' && ventOn) { secured = true; ventilated = true; ventFactor = vent.ventFactor(); }
    else if (path === 'lungs' && !ventOn) { secured = true; ventilated = false; } // tube in place, nobody ventilating
    else if (path === 'partial') { maskVentilation = true; ventFactor = ventOn ? vent.ventFactor() : 1; }
    const airway = { secured, ventilated, maskVentilation, fio2: this.fio2 };
    // With no supported ventilation, ventFactor stays 1 so an awake patient breathes normally; after induction the
    // apnoeic drug state (D = 1) already stops spontaneous breathing.
    const supported = (secured && ventilated) || maskVentilation;
    const ev = { ...BASE_EV, ventFactor: supported ? ventFactor : 1, sensors: new Set() };
    this.vitals = this.phys.step(1, { effects: this.effects, airway, stimulus: 0, ev });
    this.tSec += 1; core.clockSec = this.tSec;
    this.trend.push({ t: this.tSec, spo2: this.vitals.spo2, etco2: this.vitals.etco2, path });
    const b = ventOn ? this.lastBreath : null; const alarms = b ? b.alarms.map((x) => x.code) : [];
    if (core.noTraceRaised && !core.confirmed) alarms.push('no_co2');
    this.ventCtl.tick({ spo2: this.vitals.spo2, etco2: this.vitals.etco2, peak: b ? b.peak : NaN, ventilating: ventOn && path === 'lungs', alarms });
    return this.vitals;
  }

  run(sec) { for (let i = 0; i < sec; i++) this.step(); return this.vitals; }

  /** Current monitor waveforms for display. */
  waveforms() {
    const v = this.vitals || {}; const path = this.core.ventilationPath;
    const co2Returning = (path === 'lungs' || path === 'partial') && Number.isFinite(v.etco2);
    const rr = this.vent.running && this.vent.settings ? this.vent.settings.rr : this.handBreathsPerMin;
    return {
      capnogram: co2Returning ? capnogram({ etco2: v.etco2, rr, ieRatio: this.vent.settings ? this.vent.settings.ieRatio : 0.5, obstructive: this.vent.resistance > 20 }) : flatCapnogram(60 / rr),
      pleth: plethysmograph({ hr: v.hr || 70, spo2: v.spo2 || 0 }),
      ventilator: this.vent.running ? this.vent.samples() : null,
    };
  }
}
