// Airway module engine: rules provenance, plan state machine, capnography gate, ventilator mechanics, waveforms and
// the coupled session. EDUCATIONAL SIMULATION — fictional patients — not a medical device. Software checks only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRWAY_RULES, AIRWAY_SOURCES, VENT_LIMITS, PLAN_LABELS } from '../data/airway.js';
import { AirwayCore, baselineViewGrade } from '../engine/airway.js';
import { Ventilator, predictedBodyWeight } from '../engine/ventilator.js';
import { capnogram, flatCapnogram, plethysmograph } from '../engine/waveforms.js';
import { AirwaySession } from '../engine/airway-session.js';
import { derivePatient } from '../engine/patient.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { REAL } from './helpers.mjs';

const skip = !REAL && 'default library not available';
const EX = (id, over = {}) => derivePatient({ ...EXAMPLE_PATIENTS.find((p) => p.id === id).patient, ...over }, { library: REAL });
const VS = { mode: 'VC', vtMlPerKgPbw: 7, rr: 12, peep: 5, fio2: 1, ieRatio: 0.5, pAlarmHigh: 35 };
const HARD = { mallampati: 4, difficultHistory: true, limitedMouthOpening: true, limitedNeck: true };

/** First seed whose first Plan A attempt puts the tube where `want` says (deterministic search). */
function seedFor(patient, want, technique = {}) {
  for (let seed = 1; seed < 2000; seed++) {
    const c = new AirwayCore({ patient, seed }); c.attemptIntubation(technique);
    if (want === null ? !c.device : c.device && c.device.position === want) return seed;
  }
  throw new Error(`no seed gives ${want}`);
}

// ------------------------------------------------------------------ rules and sources
test('rules: every rule has a provenance; guideline rules quote a source that was read; pending rules are null', () => {
  for (const [k, r] of Object.entries(AIRWAY_RULES)) {
    assert.ok(['guideline', 'pending_source', 'simulator_convention'].includes(r.provenance), k);
    if (r.provenance === 'guideline') {
      assert.ok(r.quote && r.quote.length > 40, `${k} quotes its source`);
      for (const id of r.sourceIds) assert.notEqual(AIRWAY_SOURCES[id].read, 'none', `${k}: ${id} must have been read`);
    }
    if (r.provenance === 'pending_source') assert.equal(r.value, null, `${k} stays unset until its source is read`);
  }
  assert.deepEqual([...AIRWAY_RULES.PLAN_ORDER.value], ['A', 'B', 'C', 'D']);
  assert.match(AIRWAY_RULES.PLAN_ORDER.quote, /tracheal intubation \(Plan A\); supraglottic airway device ventilation \(Plan B\); facemask ventilation \(Plan C\); and emergency front-of-neck airway \(Plan D\)/);
  for (const s of Object.values(AIRWAY_SOURCES)) assert.match(s.doi, /^10\./);
  assert.equal(VENT_LIMITS.lungProtectiveDefaults.provenance, 'guideline'); assert.equal(AIRWAY_SOURCES.V1.read, 'full', 'V1 defaults only after the full text was read');
});

// ------------------------------------------------------------------ plan state machine
test('plans: A -> B -> C only by declared failure; Plan D only after a CICO declaration', () => {
  const c = new AirwayCore({ patient: { airway: HARD }, seed: 1 });
  assert.equal(c.plan, 'A');
  assert.equal(c.insertSGA().blocked, true, 'SGA belongs to Plan B');
  assert.equal(c.frontOfNeckAccess().blocked, true, 'FONA needs CICO');
  assert.equal(c.declareFailure('test').plan, 'B');
  assert.equal(c.attemptIntubation({}).blocked, true, 'no Plan A attempts during Plan B');
  assert.ok(c.insertSGA().ok);
  assert.equal(c.declareFailure('SGA not ventilating').plan, 'C', 'Plan B can be declared failed with the device still in place');
  assert.ok(c.events.filter((e) => e.code === 'plan_failed').length === 2, 'each declaration is logged');
});

test('plans: declaring failure from C is refused; CICO moves to D and unlocks front-of-neck access', () => {
  const c = new AirwayCore({ patient: { airway: HARD }, seed: 3 });
  c.declareFailure('A'); c.declareFailure('B'); assert.equal(c.plan, 'C');
  assert.match(c.declareFailure().reason, /can't intubate, can't oxygenate/);
  assert.equal(c.declareCICO().plan, 'D'); assert.ok(c.cicoDeclared);
  const r = c.frontOfNeckAccess(); assert.ok(r.ok);
  assert.ok(c.events.some((e) => e.code === 'cico_declared'));
});

test('attempt limits are counted but not enforced while pending; enforced once a verified value is supplied', () => {
  const c = new AirwayCore({ patient: { airway: HARD }, seed: 1 });
  for (let i = 0; i < 6; i++) { if (c.device) c.removeDevice('test'); assert.ok(c.attemptIntubation({ laryngoscope: i % 2 ? 'video' : 'direct' }).ok); }
  assert.equal(c.attempts.A, 6);
  const rules = { ...AIRWAY_RULES, MAX_INTUBATION_ATTEMPTS: { value: 2, provenance: 'guideline', sourceIds: ['A1'], quote: 'test value' } };
  const d = new AirwayCore({ patient: { airway: HARD }, seed: 1, rules });
  d.attemptIntubation({}); if (d.device) d.removeDevice('x'); d.attemptIntubation({ laryngoscope: 'video' }); if (d.device) d.removeDevice('x');
  const third = d.attemptIntubation({ bougie: true });
  assert.equal(third.blocked, true); assert.ok(third.limitReached); assert.match(third.reason, /declare failed intubation/);
});

test('an unchanged repeat attempt is flagged; laryngoscopy view follows the predictors and the device', () => {
  const c = new AirwayCore({ patient: { airway: HARD }, seed: 5 });
  c.attemptIntubation({}); if (c.device) c.removeDevice('x'); c.attemptIntubation({});
  assert.ok(c.events.some((e) => e.code === 'unchanged_technique'));
  assert.equal(baselineViewGrade({ airway: {} }), 1); assert.equal(baselineViewGrade({ airway: HARD }), 4);
  const grades = (t) => { const g = []; for (let s = 1; s <= 200; s++) { const k = new AirwayCore({ patient: { airway: HARD }, seed: s }); g.push(k.attemptIntubation(t).grade); } return g.reduce((a, b) => a + b, 0) / g.length; };
  assert.ok(grades({ laryngoscope: 'video', optimised: true }) < grades({}), 'video + optimised position improves the view');
});

test('outcomes are reproducible for a given seed', () => {
  const run = (seed) => { const c = new AirwayCore({ patient: { airway: HARD }, seed }); for (let i = 0; i < 4; i++) { c.attemptIntubation({ laryngoscope: 'video' }); if (c.device) c.removeDevice('x'); } return JSON.stringify(c.events); };
  assert.equal(run(42), run(42)); assert.notEqual(run(42), run(43));
});

// ------------------------------------------------------------------ capnography gate
test('capnography gate: a tracheal tube is secured only after the confirming CO2 breaths; an oesophageal tube never is', () => {
  const need = AIRWAY_RULES.CAPNO_CONFIRM_BREATHS.value; const noTrace = AIRWAY_RULES.NO_TRACE_BREATHS.value;
  const t = new AirwayCore({ patient: { airway: {} }, seed: seedFor({ airway: {} }, 'trachea') }); t.attemptIntubation({});
  for (let i = 1; i < need; i++) { t.breath(true); assert.equal(t.secured, false, `not secured after ${i} breath(s)`); }
  t.breath(true); assert.equal(t.secured, true);
  assert.ok(t.events.some((e) => e.code === 'airway_secured'));
  t.breath(false); assert.equal(t.secured, false, 'CO2 lost: no longer counted as secured'); assert.ok(t.events.some((e) => e.code === 'co2_lost'));
  const o = new AirwayCore({ patient: { airway: HARD }, seed: seedFor({ airway: HARD }, 'oesophagus') }); o.attemptIntubation({});
  for (let i = 0; i < noTrace + 5; i++) o.breath(false);
  assert.equal(o.secured, false); assert.equal(o.ventilationPath, 'stomach');
  assert.equal(o.events.filter((e) => e.code === 'no_co2_trace').length, 1, 'raised once');
});

// ------------------------------------------------------------------ ventilator
test('ventilator: volume and pressure control follow the single-compartment equation; settings are validated', () => {
  const v = new Ventilator({ patient: { sex: 'male', heightCm: 175 } });
  assert.ok(Math.abs(v.pbw - predictedBodyWeight('male', 175)) < 1e-9);
  for (const bad of [{ ...VS, rr: Number.NaN }, { ...VS, rr: 100 }, { ...VS, mode: 'X' }, { ...VS, vtMlPerKgPbw: '7' }, { ...VS, fio2: 1.2 }]) assert.equal(v.setSettings(bad).ok, false, JSON.stringify(bad));
  assert.ok(v.setSettings(VS).ok); v.start();
  const b = v.breath('lungs'); const vt = 7 * v.pbw; const { ti } = v.timing();
  assert.ok(Math.abs(b.vtDelivered - vt) < 1e-9);
  assert.ok(Math.abs(b.plateau - (5 + vt / v.compliance)) < 1e-9);
  assert.ok(Math.abs(b.peak - (b.plateau + v.resistance * (vt / 1000 / ti))) < 1e-9);
  const e = v.breath('lungs', { endobronchial: true }); assert.ok(e.plateau > b.plateau, 'endobronchial tube: higher plateau');
  const pc = new Ventilator({ patient: { sex: 'male', heightCm: 175 } });
  assert.ok(pc.setSettings({ mode: 'PC', pInsp: 15, rr: 12, peep: 5, fio2: 1, ieRatio: 0.5, pAlarmHigh: 35 }).ok); pc.start();
  const p = pc.breath('lungs'); const tau = pc.resistance * pc.compliance / 1000;
  assert.ok(Math.abs(p.vtDelivered - pc.compliance * 15 * (1 - Math.exp(-pc.timing().ti / tau))) < 1e-9); assert.equal(p.peak, 20);
});

test('ventilator alarms: disconnection, high pressure, low exhaled volume through an oesophageal tube', () => {
  const v = new Ventilator({ patient: { sex: 'female', heightCm: 160 } }); v.setSettings({ ...VS, pAlarmHigh: 20 }); v.start();
  assert.ok(v.breath('none').alarms.some((a) => a.code === 'disconnection'));
  v.setMechanics({ resistance: 40 }); assert.ok(v.breath('lungs').alarms.some((a) => a.code === 'high_pressure'), 'bronchospasm-like resistance');
  v.setMechanics({ resistance: 8 });
  const s = v.breath('stomach'); assert.equal(s.toLungs, 0); assert.ok(s.alarms.some((a) => a.code === 'low_exhaled_volume'));
  const w = v.samples(40); assert.equal(w.pressure.length, 40); assert.ok(Math.max(...w.volume) > 0);
});

// ------------------------------------------------------------------ waveforms
test('waveforms: capnogram phases, obstructive shape, flat trace; plethysmograph', () => {
  const n = capnogram({ etco2: 38, rr: 12 }); assert.ok(Math.max(...n.co2) <= 38 + 1e-9 && Math.max(...n.co2) > 36);
  assert.ok(n.phases.includes('inspiration') && n.phases.includes('alveolar plateau'));
  const o = capnogram({ etco2: 38, rr: 12, obstructive: true });
  assert.ok(o.phases.filter((p) => p === 'expiratory upstroke').length > n.phases.filter((p) => p === 'expiratory upstroke').length, 'slower upstroke');
  assert.equal(Math.max(...capnogram({ etco2: 38, present: false }).co2), 0); assert.equal(Math.max(...flatCapnogram().co2), 0);
  const p = plethysmograph({ hr: 60, seconds: 4 }); assert.equal(p.value.length, 100); assert.ok(Math.max(...p.value) > 0.5);
});

// ------------------------------------------------------------------ coupled session
test('session: preoxygenation lengthens the time to desaturation; obesity shortens it', { skip }, () => {
  const t90 = (id, preoxSec) => { const s = new AirwaySession({ patient: EX(id), seed: 1 }); s.run(30); if (preoxSec) { s.startPreoxygenation(1); s.run(preoxSec); } s.induce(); for (let i = 1; i <= 1200; i++) { s.step(); if (s.vitals.spo2 < 90) return i; } return Infinity; };
  const h0 = t90('healthy_adult', 0); const h3 = t90('healthy_adult', 180); const o3 = t90('obese_osa', 180);
  assert.ok(h3 > 3 * h0, `preoxygenation helps (${h0} -> ${h3} s)`);
  assert.ok(o3 < h3, `obesity shortens safe apnoea (${o3} vs ${h3} s)`);
});

test('session: a confirmed tracheal tube with the ventilator keeps the patient oxygenated; an oesophageal tube does not', { skip }, () => {
  const pat = EX('healthy_adult');
  const s = new AirwaySession({ patient: pat, seed: seedFor(pat, 'trachea', { laryngoscope: 'video' }) });
  s.startPreoxygenation(1); s.run(180); s.induce(); s.core.attemptIntubation({ laryngoscope: 'video' });
  assert.ok(s.vent.setSettings(VS).ok); s.vent.start(); s.run(600);
  assert.ok(s.core.secured); assert.ok(s.vitals.spo2 >= 94, `SpO2 ${s.vitals.spo2}`); assert.ok(s.vitals.etco2 > 25 && s.vitals.etco2 < 50);
  const w = s.waveforms(); assert.ok(Math.max(...w.capnogram.co2) > 20); assert.ok(w.ventilator.pressure.length > 0);
  const hard = EX('healthy_adult', { airway: { ...pat.airway, ...HARD } });
  const o = new AirwaySession({ patient: hard, seed: seedFor(hard, 'oesophagus') });
  o.startPreoxygenation(1); o.run(180); o.induce(); o.core.attemptIntubation({});
  o.vent.setSettings(VS); o.vent.start(); o.run(900);
  assert.equal(o.core.secured, false); assert.ok(o.core.events.some((e) => e.code === 'no_co2_trace'));
  assert.ok(o.vitals.spo2 < 90, `oesophageal tube: desaturates (${o.vitals.spo2})`);
  assert.equal(Math.max(...o.waveforms().capnogram.co2), 0, 'flat capnogram');
});

test('session: effective two-person facemask ventilation oxygenates better than no ventilation (Plan C)', { skip }, () => {
  const pat = EX('healthy_adult');
  let eff = null;
  for (let seed = 1; seed < 200 && !eff; seed++) { const s = new AirwaySession({ patient: pat, seed }); s.run(10); s.induce(); s.core.startFacemask({ twoPerson: true }); if (s.core.facemask.effective) eff = seed; }
  const a = new AirwaySession({ patient: pat, seed: eff }); a.run(10); a.induce(); a.core.startFacemask({ twoPerson: true }); a.run(300);
  const b = new AirwaySession({ patient: pat, seed: eff }); b.run(10); b.induce(); b.run(300);
  assert.ok(a.vitals.spo2 > b.vitals.spo2 + 10, `mask ${a.vitals.spo2} vs none ${b.vitals.spo2}`);
  assert.ok(a.core.events.some((e) => e.code === 'ventilation_confirmed'), 'capnography confirms mask ventilation (not a definitive airway)');
  assert.equal(a.core.secured, false);
  assert.ok(Object.keys(PLAN_LABELS).length === 4);
});
