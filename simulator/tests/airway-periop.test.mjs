// Airway view integrated with the perioperative case (shared patient, clock and physiology).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../engine/sim.js';
import { derivePatient } from '../engine/patient.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { REAL, runFor, prepareInduction } from './helpers.mjs';

const EX = (id) => derivePatient(EXAMPLE_PATIENTS.find((e) => e.id === id).patient, { library: REAL });
const VC = { mode: 'VC', vtMlPerKgPbw: 7, rr: 12, peep: 5, ieRatio: 0.5, pAlarmHigh: 35 };

function intubated(seed = 1) {
  const s = createSimulation({ patient: EX('healthy_adult'), library: REAL, seed }); const w = s.patient.weightKg;
  s.action('set_fio2:1'); runFor(s, 180); prepareInduction(s);
  assert.ok(s.administer({ drugId: 'propofol', kind: 'bolus', amount: 2 * w, amountUnit: 'mg' }).ok);
  runFor(s, 60);
  assert.ok(s.administer({ drugId: 'rocuronium', kind: 'bolus', amount: 0.6 * w, amountUnit: 'mg' }).ok);
  runFor(s, 120);
  const r = s.action('secure_airway'); assert.ok(r.ok, r.message);
  s.administer({ drugId: 'sevoflurane', kind: 'inhaled', rate: 2, rateUnit: '%' });
  return s;
}

test('without entered settings the case keeps the built-in controlled ventilation (no ventilator readout)', () => {
  const s = intubated(); runFor(s, 60);
  assert.equal(s.state.airway.vent, null); assert.equal(s.state.vitals.rr, 12); assert.equal(s.vent.running, false);
});

test('entered ventilator settings drive the case: rate, pressures, exhaled volume', () => {
  const s = intubated();
  const r = s.setVentilator({ ...VC, rr: 14 }); assert.ok(r.ok, r.message);
  runFor(s, 60);
  const v = s.state.airway.vent; assert.ok(v);
  assert.equal(s.state.vitals.rr, 14); assert.equal(v.rr, 14);
  assert.ok(v.peak > v.plateau && v.plateau > v.peep, JSON.stringify(v));
  assert.ok(Math.abs(v.exhaledMl - 7 * s.vent.pbw) < 1);
  assert.ok(s.state.log.some((e) => /Ventilator settings entered/.test(e.text || e.message || '')));
});

test('ventilator settings are validated; FiO2 stays the case FiO2; MAC pathway refuses', () => {
  const s = intubated();
  assert.equal(s.setVentilator({ ...VC, rr: 99 }).ok, false);
  assert.equal(s.setVentilator({ ...VC, mode: 'X' }).ok, false);
  assert.ok(s.setVentilator(VC).ok); assert.equal(s.vent.settings.fio2, s.state.airway.fio2);
  const mac = createSimulation({ patient: EX('healthy_adult'), library: REAL, seed: 1, plan: { mode: 'MAC', steps: [] } });
  assert.equal(mac.setVentilator(VC).ok, false);
});

test('hypoventilation from the entered settings raises EtCO2 compared with adequate settings', () => {
  const run = (settings) => { const s = intubated(); runFor(s, 120); assert.ok(s.setVentilator(settings, { confirm: true }).ok); runFor(s, 600); return s.state.vitals.etco2; };
  const ok = run(VC); const low = run({ ...VC, vtMlPerKgPbw: 4, rr: 6 });
  assert.ok(low > ok + 8, `low ${low} vs ok ${ok}`);
});

test('bronchospasm raises the peak airway pressure on the ventilator and can alarm', () => {
  const s = intubated(); assert.ok(s.setVentilator({ ...VC, pAlarmHigh: 20 }).ok); runFor(s, 60);
  const before = s.state.airway.vent.peak;
  s.inject('bronchospasm'); let peak = before; let alarmed = false;
  for (let i = 0; i < 120; i++) { s.step(1); peak = Math.max(peak, s.state.airway.vent.peak); alarmed ||= s.state.alarms.some((a) => a.id === 'vent_high_pressure'); }
  assert.ok(peak > before + 5, `${before} → ${peak}`); assert.ok(alarmed);
});

test('extubation ends mechanical ventilation and clears the ventilator readout; clearVentilator restores built-in ventilation', () => {
  const s = intubated(); assert.ok(s.setVentilator(VC).ok); runFor(s, 30); assert.ok(s.state.airway.vent);
  assert.ok(s.clearVentilator().ok); runFor(s, 5); assert.equal(s.state.airway.vent, null); assert.equal(s.state.vitals.rr, 12);
  assert.ok(s.setVentilator(VC).ok); runFor(s, 5); assert.ok(s.state.airway.vent);
  s.state.airway.secured = false; s.state.airway.ventilated = false; runFor(s, 2);
  assert.equal(s.state.airway.vent, null); assert.equal(s.vent.running, false);
});
