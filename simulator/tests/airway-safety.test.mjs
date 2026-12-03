// Airway module safety audit (3 Dec 2026): adversarial checks that unsafe or contradictory airway and ventilator
// actions are refused, need an explicit logged confirmation, or are flagged. Educational simulator; fictional patients.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AirwayCore } from '../engine/airway.js';
import { AirwaySession } from '../engine/airway-session.js';
import { Ventilator } from '../engine/ventilator.js';
import { createSimulation } from '../engine/sim.js';
import { derivePatient } from '../engine/patient.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { AIRWAY_RULES, AIRWAY_SOURCES, VENT_CONFIRM } from '../data/airway.js';
import { REAL } from './helpers.mjs';

const pt = derivePatient(EXAMPLE_PATIENTS[0].patient, { library: REAL });
const VC = { mode: 'VC', vtMlPerKgPbw: 7, rr: 12, peep: 5, fio2: 1, ieRatio: 0.5, pAlarmHigh: 35 };

test('no airway intervention on an awake patient; all become available after induction', () => {
  const s = new AirwaySession({ patient: pt, seed: 1 });
  for (const [name, fn] of [['intubation', () => s.core.attemptIntubation({})], ['SGA', () => s.core.insertSGA()], ['facemask', () => s.core.startFacemask({})],
    ['declare failure', () => s.core.declareFailure('x')], ['CICO', () => s.core.declareCICO()], ['FONA', () => s.core.frontOfNeckAccess()]]) {
    const r = fn(); assert.equal(r.ok, false, name); assert.match(r.reason, /awake/, name);
  }
  assert.equal(s.core.plan, 'A'); assert.equal(s.core.cicoDeclared, false); assert.equal(s.core.device, null);
  s.startPreoxygenation(1); s.run(60); s.induce();
  assert.equal(s.core.attemptIntubation({ laryngoscope: 'video' }).ok, true);
});

test('front-of-neck airway only after an explicit CICO declaration; plans cannot be skipped', () => {
  const c = new AirwayCore({ patient: pt, seed: 1 });
  assert.equal(c.frontOfNeckAccess().ok, false); assert.equal(c.insertSGA().ok, false);
  assert.equal(c.declareFailure('a').plan, 'B'); assert.equal(c.attemptIntubation({}).ok, false, 'no Plan A attempt once in Plan B');
  assert.equal(c.declareFailure('b').plan, 'C'); assert.equal(c.declareFailure('c').ok, false, 'after Plan C only CICO leads on');
  assert.equal(c.declareCICO().plan, 'D'); assert.equal(c.frontOfNeckAccess().ok, true);
});

test('repeated unchanged laryngoscopy is flagged on every repeat; pending attempt limits stay unenforced (not invented)', () => {
  const c = new AirwayCore({ patient: { airway: { mallampati: 4, difficultHistory: true, limitedMouthOpening: true, limitedNeck: true } }, seed: 3 });
  for (let i = 0; i < 5; i++) { assert.equal(c.attemptIntubation({}).ok, true); if (c.device) c.removeDevice('x'); }
  assert.equal(c.events.filter((e) => e.code === 'unchanged_technique').length, 4);
  assert.equal(AIRWAY_RULES.MAX_INTUBATION_ATTEMPTS.value, null); assert.equal(AIRWAY_RULES.MAX_INTUBATION_ATTEMPTS.provenance, 'pending_source');
});

test('the airway is never "secured" without sustained CO2, and losing CO2 un-secures it', () => {
  const c = new AirwayCore({ patient: pt, seed: 1 });
  c.device = { kind: 'ETT', position: 'trachea', attemptNo: 1 };
  for (let i = 0; i < AIRWAY_RULES.CAPNO_CONFIRM_BREATHS.value - 1; i++) { c.breath(true); assert.equal(c.secured, false); }
  c.breath(true); assert.equal(c.secured, true);
  c.breath(false); assert.equal(c.secured, false); assert.ok(c.events.some((e) => e.code === 'co2_lost'));
});

test('ventilator: non-numeric and out-of-range settings are refused; a high-pressure alarm at or below PEEP (+Pinsp) is refused', () => {
  const v = new Ventilator({});
  assert.equal(v.setSettings({ ...VC, rr: '12' }).ok, false);
  assert.equal(v.setSettings({ ...VC, rr: NaN }).ok, false);
  assert.equal(v.setSettings({ ...VC, peep: 25 }).ok, false);
  const pc = v.setSettings({ mode: 'PC', pInsp: 30, rr: 12, peep: 10, fio2: 1, ieRatio: 0.5, pAlarmHigh: 35 });
  assert.equal(pc.ok, false); assert.match(pc.reason, /every breath/);
  assert.equal(v.setSettings({ ...VC, peep: 15, pAlarmHigh: 15 }).ok, false);
  assert.equal(v.settings, null, 'nothing stored after refusals');
});

test('ventilator: settings predicting marked hypo- or hyperventilation need an explicit confirmation', () => {
  const v = new Ventilator({});
  for (const s of [{ ...VC, vtMlPerKgPbw: 3, rr: 6 }, { ...VC, vtMlPerKgPbw: 12, rr: 35, pAlarmHigh: 60 }]) {
    const r = v.setSettings(s); assert.equal(r.ok, false); assert.equal(r.needsConfirmation, true);
    assert.ok(r.predicted.ventFactor < VENT_CONFIRM.LOW_FRACTION || r.predicted.ventFactor > VENT_CONFIRM.HIGH_FRACTION);
    const c = v.setSettings(s, { confirm: true }); assert.equal(c.ok, true); assert.ok(c.confirmedOutside);
  }
  const ok = v.setSettings(VC); assert.equal(ok.ok, true); assert.equal(ok.confirmedOutside, null);
});

test('case ventilator: confirmation is required and logged; MAC refuses; nothing changes on refusal', () => {
  const s = createSimulation({ patient: pt, library: REAL, seed: 1 });
  const lowVent = { mode: 'VC', vtMlPerKgPbw: 3, rr: 6, peep: 5, ieRatio: 0.5, pAlarmHigh: 35 };
  const r = s.setVentilator(lowVent); assert.equal(r.ok, false); assert.equal(r.needsConfirmation, true); assert.equal(s.vent.settings, null);
  const c = s.setVentilator(lowVent, { confirm: true }); assert.equal(c.ok, true);
  assert.ok(s.state.log.some((e) => /hypoventilation confirmed by the clinician/.test(e.text || e.message || '')));
  const mac = createSimulation({ patient: pt, library: REAL, seed: 1, plan: { mode: 'MAC', steps: [] } });
  assert.equal(mac.setVentilator({ ...lowVent }, { confirm: true }).ok, false);
});

test('every airway source has a citation, DOI, PMID and a reading status; only read text may set a number', () => {
  for (const [id, s] of Object.entries(AIRWAY_SOURCES)) {
    assert.ok(s.cite && /^10\./.test(s.doi) && /^\d+$/.test(s.pmid) && ['full', 'abstract', 'none'].includes(s.read) && s.supports, id);
  }
  for (const [k, r] of Object.entries(AIRWAY_RULES)) {
    if (r && r.provenance === 'guideline') for (const id of r.sourceIds || []) assert.notEqual(AIRWAY_SOURCES[id].read, 'none', `${k} cites unread ${id}`);
    if (r && r.provenance === 'pending_source') assert.equal(r.value, null, `${k} pending but has a value`);
  }
});
