// Ventilation modes (engine/vent-modes.js): manual, guided (clinician approves), automatic hold / correct.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../engine/sim.js';
import { derivePatient } from '../engine/patient.js';
import { AirwaySession } from '../engine/airway-session.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { VENT_CONFIRM } from '../data/airway.js';
import { REAL, runFor, prepareInduction } from './helpers.mjs';

const pt = derivePatient(EXAMPLE_PATIENTS.find((e) => e.id === 'healthy_adult').patient, { library: REAL });
const SLOW = { mode: 'VC', vtMlPerKgPbw: 7, rr: 8, peep: 5, ieRatio: 0.5, pAlarmHigh: 35 };
const TARGETS = { etco2: [35, 42], spo2Floor: 92, peakMax: 30, rr: [8, 20], vtMlPerKgPbw: [6, 8], fio2: [0.3, 1] };
const logOf = (s) => s.state.log.map((e) => e.text || e.message || '').join('\n');

function intubated(settings = SLOW, seed = 1) {
  const s = createSimulation({ patient: pt, library: REAL, seed }); const w = s.patient.weightKg;
  s.action('set_fio2:1'); runFor(s, 180); prepareInduction(s);
  s.administer({ drugId: 'propofol', kind: 'bolus', amount: 2 * w, amountUnit: 'mg' }); runFor(s, 60);
  s.administer({ drugId: 'rocuronium', kind: 'bolus', amount: 0.6 * w, amountUnit: 'mg' }); runFor(s, 120);
  assert.ok(s.action('secure_airway').ok);
  s.administer({ drugId: 'sevoflurane', kind: 'inhaled', rate: 2, rateUnit: '%' });
  assert.ok(s.setVentilator(settings).ok); runFor(s, 600);
  return s;
}

test('modes need entered ventilator settings and valid clinician targets; nothing is pre-filled', () => {
  const fresh = createSimulation({ patient: pt, library: REAL, seed: 1 });
  assert.equal(fresh.setVentMode('auto', { policy: 'correct', targets: TARGETS }).ok, false, 'no tube, no settings');
  const s = intubated();
  assert.equal(s.setVentMode('guided', {}).ok, false, 'targets required');
  assert.match(s.setVentMode('guided', { targets: { ...TARGETS, rr: [10, 20] } }).message, /current rate \(8\) is outside the bounds/);
  assert.match(s.setVentMode('guided', { targets: { ...TARGETS, peakMax: 40 } }).message, /above the high-pressure alarm/);
  assert.equal(s.setVentMode('guided', { targets: { ...TARGETS, etco2: [45, 35] } }).ok, false);
  assert.equal(s.setVentMode('auto', { policy: 'fly', targets: TARGETS }).ok, false);
  assert.equal(s.ventCtl.mode, 'manual');
  const mac = createSimulation({ patient: pt, library: REAL, seed: 1, plan: { mode: 'MAC', steps: [] } });
  assert.equal(mac.setVentMode('guided', { targets: TARGETS }).ok, false);
});

test('guided: the simulator proposes; nothing changes until the clinician approves; declines are logged', () => {
  const s = intubated(); const et0 = s.state.vitals.etco2; assert.ok(et0 > 42, `EtCO2 ${et0} starts above target`);
  assert.ok(s.setVentMode('guided', { targets: TARGETS }).ok);
  runFor(s, 40);
  const p = s.ventCtl.pending; assert.ok(p, 'proposal made'); assert.deepEqual([p.key, p.from, p.to], ['rr', 8, 10]);
  assert.equal(s.vent.settings.rr, 8, 'not applied before approval'); runFor(s, 120); assert.equal(s.vent.settings.rr, 8);
  assert.ok(s.declineVentProposal(p.id).ok); assert.equal(s.vent.settings.rr, 8);
  runFor(s, 130); const q = s.ventCtl.pending; assert.ok(q);
  assert.ok(s.approveVentProposal(q.id).ok); assert.equal(s.vent.settings.rr, 10);
  assert.equal(s.approveVentProposal(q.id).ok, false, 'cannot approve twice');
  const L = logOf(s); assert.match(L, /Proposal 1: rate 8 → 10/); assert.match(L, /Clinician declined: rate 8 → 10/); assert.match(L, /Clinician approved: rate 8 → 10/);
  const sum = s.summary().ventModes; assert.equal(sum.declined, 1); assert.equal(sum.approved, 1);
});

test('automatic (correct): brings EtCO2 into the target by small steps, never outside the clinician bounds', () => {
  const s = intubated(); assert.ok(s.setVentMode('auto', { policy: 'correct', targets: TARGETS }).ok);
  let maxRr = 0;
  for (let i = 0; i < 1800; i++) { s.step(1); maxRr = Math.max(maxRr, s.vent.settings.rr); assert.ok(s.vent.settings.rr >= 8 && s.vent.settings.rr <= 20); }
  assert.ok(s.state.vitals.etco2 <= 42 && s.state.vitals.etco2 >= 35, `EtCO2 ${s.state.vitals.etco2}`);
  assert.ok(s.summary().ventModes.autoChanges >= 1); assert.equal(s.ventCtl.mode, 'auto');
  assert.match(logOf(s), /Automatic correction: rate 8 → 10/);
});

test('automatic (hold): keeps the entered settings exactly', () => {
  const s = intubated(); assert.ok(s.setVentMode('auto', { policy: 'hold', targets: TARGETS }).ok);
  runFor(s, 1200); assert.equal(s.vent.settings.rr, 8); assert.equal(s.vent.settings.vtMlPerKgPbw, 7); assert.equal(s.summary().ventModes.autoChanges, 0);
});

test('hand-back: high-pressure alarm, SpO2 probe off, ventilator cleared; a manual change ends the mode', () => {
  let s = intubated({ ...SLOW, pAlarmHigh: 20 }); assert.ok(s.setVentMode('auto', { policy: 'correct', targets: { ...TARGETS, peakMax: 20 } }).ok);
  s.inject('bronchospasm'); runFor(s, 180);
  assert.equal(s.ventCtl.mode, 'manual'); assert.match(logOf(s), /Control handed back to the clinician: high airway pressure alarm/);
  s = intubated(); assert.ok(s.setVentMode('auto', { policy: 'correct', targets: TARGETS }).ok); s.inject('spo2_probe_off'); runFor(s, 30);
  assert.equal(s.ventCtl.mode, 'manual'); assert.match(logOf(s), /handed back to the clinician: no valid SpO2 reading/);
  s = intubated(); assert.ok(s.setVentMode('guided', { targets: TARGETS }).ok); s.clearVentilator(); runFor(s, 2); assert.equal(s.ventCtl.mode, 'manual');
  s = intubated(); assert.ok(s.setVentMode('auto', { policy: 'hold', targets: TARGETS }).ok);
  assert.ok(s.setVentilator({ ...SLOW, rr: 12 }).ok); assert.equal(s.ventCtl.mode, 'manual'); assert.match(logOf(s), /guided\/automatic ventilation ended/);
  s = intubated(); assert.ok(s.setVentMode('auto', { policy: 'hold', targets: TARGETS }).ok);
  s.action('set_fio2:0.5'); assert.equal(s.ventCtl.mode, 'manual', 'a manual FiO2 change is manual control');
});

test('the machine never makes a change that needs the explicit hypoventilation confirmation; it hands back instead', () => {
  const s = intubated({ ...SLOW, rr: 12 });
  // Clinician asks for a very high EtCO2 target with a wide rate bound: corrections would drive ventilation down.
  assert.ok(s.setVentMode('auto', { policy: 'correct', targets: { ...TARGETS, etco2: [70, 80], rr: [4, 20], vtMlPerKgPbw: [2, 8] } }).ok);
  runFor(s, 3600);
  assert.ok(s.vent.predict(s.vent.settings).ventFactor >= VENT_CONFIRM.LOW_FRACTION, 'never below the confirmation band');
  assert.equal(s.ventCtl.mode, 'manual'); assert.match(logOf(s), /a correction was refused/);
});

test('never touches the airway: no extubation, the tube stays, the plan and phase are unchanged', () => {
  const s = intubated(); const phase = s.state.phase;
  assert.ok(s.setVentMode('auto', { policy: 'correct', targets: TARGETS }).ok); runFor(s, 1800);
  assert.equal(s.state.airway.secured, true); assert.equal(s.state.phase, phase); assert.equal(s.stim.extubatedAt, null);
});

test('standalone airway session: automatic correction works and hands back when the ventilator stops', () => {
  const a = new AirwaySession({ patient: pt, seed: 1 }); a.startPreoxygenation(1); a.run(180); a.induce();
  a.core.attemptIntubation({ laryngoscope: 'video' });
  assert.ok(a.vent.setSettings({ ...SLOW, fio2: 1 }).ok); a.vent.start(); a.run(600);
  assert.ok(a.core.secured);
  assert.ok(a.ventCtl.setMode('auto', { policy: 'correct', targets: TARGETS }).ok); a.run(900);
  assert.ok(a.vent.settings.rr > 8); assert.ok(a.core.events.some((e) => e.code === 'vent_auto_change'));
  a.vent.stop(); a.run(2); assert.equal(a.ventCtl.mode, 'manual'); assert.ok(a.core.events.some((e) => e.code === 'vent_handback'));
});
