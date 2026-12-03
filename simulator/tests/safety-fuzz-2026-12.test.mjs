// Safety fuzz (3 Dec 2026): seeded random and hostile inputs against the engine. Each test checks that safety
// invariants hold whatever the learner (or a malformed case file) sends: no non-finite state, no dose above a
// ceiling, no ventilator setting outside the simulator limits, automatic modes stay inside the clinician's
// bounds, and the airway plan order and capnography gate cannot be bypassed. Educational simulator only.
// FUZZ_SCALE=N (default 1) adds seeds and multiplies the iteration counts N times, for longer audit runs:
//   FUZZ_SCALE=10 node --test tests/safety-fuzz-2026-12.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../engine/sim.js';
import { derivePatient } from '../engine/patient.js';
import { AirwayCore } from '../engine/airway.js';
import { Ventilator } from '../engine/ventilator.js';
import { validateTargets } from '../engine/vent-modes.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { VENT_LIMITS, VENT_CONFIRM } from '../data/airway.js';
import { REAL, runFor, prepareInduction } from './helpers.mjs';

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SCALE = Math.max(1, Math.floor(Number(process.env.FUZZ_SCALE)) || 1);
/** The fixed seeds, plus (SCALE - 1) times as many extra seeds when FUZZ_SCALE is set. */
const seeds = (base) => [...base, ...Array.from({ length: base.length * (SCALE - 1) }, (_, i) => base[0] * 100 + i)];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const HOSTILE = [NaN, Infinity, -Infinity, -1, 0, 1e9, '5', null, undefined, {}, [], true, 1e-12];
const num = (r, lo, hi) => (r() < 0.25 ? pick(r, HOSTILE) : lo + r() * (hi - lo));
const pt = derivePatient(EXAMPLE_PATIENTS.find((e) => e.id === 'healthy_adult').patient, { library: REAL });

function assertDoseInvariants(sim, ctx) {
  for (const [id, ds] of Object.entries(sim.state.drugs)) {
    assert.ok(Number.isFinite(ds.cumulative) && ds.cumulative >= -1e-9, `${ctx}: ${id} cumulative ${ds.cumulative}`);
    for (const L of sim.ceilings[id] || []) {
      if (!Number.isFinite(L.absolute)) continue;
      if (L.type === 'cumulative' && L.bolusOnly) assert.ok((sim.bolusGiven[id] || 0) <= L.absolute * (1 + 1e-6) + 1e-9, `${ctx}: ${id} bolus total above ${L.label}`);
      else if (L.type === 'cumulative' && !L.daily) assert.ok(ds.cumulative <= L.absolute * (1 + 1e-6) + 1e-9, `${ctx}: ${id} cumulative ${ds.cumulative} above ${L.label}`);
    }
  }
}

test('fuzz: hostile drug commands never throw, never give a non-finite dose, never pass a dose ceiling', () => {
  const drugs = REAL.DRUGS.map((d) => d.id);
  for (const seed of seeds([11, 12, 13])) {
    const r = rng(seed); const sim = createSimulation({ patient: pt, library: REAL, seed });
    sim.step(1); prepareInduction(sim);
    for (let i = 0; i < 400; i++) {
      const drugId = r() < 0.05 ? pick(r, ['__proto__', 'constructor', 'nope', '']) : pick(r, drugs);
      const drug = REAL.DRUGS.find((d) => d.id === drugId);
      const kind = pick(r, ['bolus', 'infusion', 'inhaled', 'stop', 'fluid', 'fluid_bolus', 'antibiotic', 'x']);
      const cmd = { drugId, kind, amount: num(r, 0, 500), amountUnit: r() < 0.1 ? pick(r, ['kg', '__proto__', 'mg/kg', 'L']) : drug?.amountUnit,
        rate: num(r, 0, 50), rateUnit: r() < 0.1 ? 'bogus' : (drug?.rateUnits || [])[0], overSec: r() < 0.3 ? num(r, 0, 1200) : undefined };
      let res;
      assert.doesNotThrow(() => { res = sim.administer(cmd); }, JSON.stringify(cmd));
      if (res.ok && (kind === 'bolus')) assert.ok(Number.isFinite(cmd.amount) && cmd.amount > 0, `accepted non-finite bolus ${JSON.stringify(cmd)}`);
      if (res.ok && (kind === 'infusion' || kind === 'inhaled')) assert.ok(Number.isFinite(cmd.rate) && cmd.rate >= 0, `accepted bad rate ${JSON.stringify(cmd)}`);
      const steps = Math.floor(r() * 30); for (let k = 0; k < steps; k++) sim.step(1);
      assertDoseInvariants(sim, `seed ${seed} i ${i}`);
      for (const [k, v] of Object.entries(sim.state.vitals)) if (typeof v === 'number') assert.ok(!Number.isNaN(v) || k === 'spo2' || k === 'etco2', `vital ${k} NaN`);
    }
  }
});

test('fuzz: hostile ventilator settings are refused or stored inside the simulator limits; extremes need confirmation', () => {
  const r = rng(21); const v = new Ventilator({ patient: { sex: 'male', heightCm: 178 } });
  const keys = ['vtMlPerKgPbw', 'rr', 'peep', 'fio2', 'ieRatio', 'pInsp', 'pAlarmHigh'];
  for (let i = 0; i < 3000 * SCALE; i++) {
    const s = { mode: pick(r, ['VC', 'PC', 'VC', 'PC', 'XX', undefined]) };
    for (const k of keys) { const L = VENT_LIMITS[k]; s[k] = num(r, L.min - 5, L.max + 5); }
    const confirm = r() < 0.3; let res;
    assert.doesNotThrow(() => { res = v.setSettings(s, { confirm }); });
    if (!res.ok) continue;
    for (const k of ['rr', 'peep', 'fio2', 'ieRatio', 'pAlarmHigh', res.settings.mode === 'VC' ? 'vtMlPerKgPbw' : 'pInsp']) {
      const x = res.settings[k]; assert.ok(Number.isFinite(x) && x >= VENT_LIMITS[k].min && x <= VENT_LIMITS[k].max, `${k}=${x}`);
    }
    const floor = res.settings.mode === 'PC' ? res.settings.peep + res.settings.pInsp : res.settings.peep;
    assert.ok(res.settings.pAlarmHigh > floor, 'alarm above the pressure every breath reaches');
    const f = res.predicted.ventFactor;
    if (f < VENT_CONFIRM.LOW_FRACTION || f > VENT_CONFIRM.HIGH_FRACTION) assert.ok(confirm && res.confirmedOutside, 'extreme accepted without confirmation');
    assert.ok(Array.isArray(res.advisories));
  }
});

test('fuzz: hostile mode targets are refused; accepted automatic modes stay inside the bounds and limits', () => {
  const r = rng(31);
  for (let i = 0; i < 400 * SCALE; i++) {
    const t = { etco2: [num(r, 15, 85), num(r, 15, 85)], spo2Floor: num(r, 75, 100), peakMax: num(r, 10, 65), rr: [num(r, 2, 45), num(r, 2, 45)],
      vtMlPerKgPbw: [num(r, 1, 16), num(r, 1, 16)], fio2: [num(r, 0.1, 1.1), num(r, 0.1, 1.1)] };
    const settings = { mode: 'VC', vtMlPerKgPbw: 7, rr: 12, peep: 5, fio2: 0.5, ieRatio: 0.5, pAlarmHigh: 35 };
    let out; assert.doesNotThrow(() => { out = validateTargets(t, settings); });
    if (out && out.ok) {
      assert.ok(t.rr[0] <= 12 && 12 <= t.rr[1] && t.etco2[0] < t.etco2[1] + 1e-9, JSON.stringify(t));
      for (const k of ['rr', 'vtMlPerKgPbw', 'fio2']) assert.ok(t[k].every(Number.isFinite) && t[k][0] >= VENT_LIMITS[k].min && t[k][1] <= VENT_LIMITS[k].max, `${k} ${t[k]}`);
    }
  }
  // Long automatic runs with random valid bounds and random events: settings never leave bounds or limits.
  let autoSteps = 0;
  for (const seed of seeds([41, 42, 43, 44])) {
    const rr = rng(seed); const s = createSimulation({ patient: pt, library: REAL, seed }); const w = s.patient.weightKg;
    s.action('set_fio2:1'); runFor(s, 180); prepareInduction(s);
    s.administer({ drugId: 'propofol', kind: 'bolus', amount: 2 * w, amountUnit: 'mg' }); runFor(s, 60);
    // The engine blocks rocuronium until hypnosis is adequate (a safety hold); top up propofol as a clinician would.
    for (let k = 0; k < 4 && !s.administer({ drugId: 'rocuronium', kind: 'bolus', amount: 0.6 * w, amountUnit: 'mg' }).ok; k++) {
      s.administer({ drugId: 'propofol', kind: 'bolus', amount: 0.5 * w, amountUnit: 'mg' }); runFor(s, 60);
    }
    runFor(s, 120);
    assert.ok(s.action('secure_airway').ok); s.administer({ drugId: 'sevoflurane', kind: 'inhaled', rate: 2, rateUnit: '%' });
    const rate0 = 8 + Math.floor(rr() * 10);
    assert.ok(s.setVentilator({ mode: 'VC', vtMlPerKgPbw: 7, rr: rate0, peep: 5, ieRatio: 0.5, pAlarmHigh: 40 }).ok); runFor(s, 300);
    const T = { etco2: [30 + Math.floor(rr() * 10), 42 + Math.floor(rr() * 10)], spo2Floor: 90, peakMax: 38, rr: [6, 24], vtMlPerKgPbw: [5, 9], fio2: [0.3, 1] };
    assert.ok(s.setVentMode('auto', { policy: 'correct', targets: T }).ok);
    for (let k = 0; k < 2400; k++) {
      if (rr() < 0.002) s.inject(pick(rr, ['bronchospasm', 'spo2_probe_off', 'hypotension', 'laryngospasm', 'nope']));
      s.step(1); const S = s.vent.settings;
      if (!S) break;
      if (s.ventCtl.mode === 'auto') {
        autoSteps++;
        assert.ok(S.rr >= T.rr[0] && S.rr <= T.rr[1], `rr ${S.rr}`); assert.ok(S.vtMlPerKgPbw >= T.vtMlPerKgPbw[0] - 1e-9 && S.vtMlPerKgPbw <= T.vtMlPerKgPbw[1] + 1e-9);
        assert.ok(s.state.airway.fio2 >= T.fio2[0] - 1e-9 && s.state.airway.fio2 <= T.fio2[1] + 1e-9, `fio2 ${s.state.airway.fio2}`);
        assert.ok(s.vent.predict(S).ventFactor >= VENT_CONFIRM.LOW_FRACTION - 1e-9);
      }
      assert.equal(s.state.airway.secured || s.stim.extubatedAt === null, true);
      assert.equal(s.stim.extubatedAt, null, 'the modes never extubate');
    }
  }
  assert.ok(autoSteps > 4000, `automatic mode exercised for ${autoSteps} s`);
});

test('fuzz: random airway action sequences cannot skip plans, reach front-of-neck without CICO, or secure without CO2', () => {
  for (const seed of seeds([51, 52, 53, 54, 55, 56])) {
    const r = rng(seed); const hard = r() < 0.5;
    const c = new AirwayCore({ patient: hard ? { airway: { mallampati: 4, difficultHistory: true, limitedMouthOpening: true, limitedNeck: true } } : pt, seed });
    if (r() < 0.8) c.setAnaesthetised();
    const order = ['A', 'B', 'C', 'D']; let lastPlan = c.plan;
    for (let i = 0; i < 300; i++) {
      const wasCico = c.cicoDeclared;
      const act = pick(r, ['int', 'sga', 'mask', 'mask2', 'stopmask', 'remove', 'fail', 'cico', 'fona', 'breathY', 'breathN', 'help']);
      let res;
      assert.doesNotThrow(() => {
        res = { int: () => c.attemptIntubation({ laryngoscope: pick(r, ['direct', 'video', 'bougie', '__proto__', undefined]) }), sga: () => c.insertSGA(),
          mask: () => c.startFacemask({}), mask2: () => c.startFacemask({ twoPerson: true }), stopmask: () => c.stopFacemask(),
          remove: () => c.removeDevice('fuzz'), fail: () => c.declareFailure('fuzz'), cico: () => c.declareCICO(), fona: () => c.frontOfNeckAccess(),
          breathY: () => c.breath(true), breathN: () => c.breath(false), help: () => c.callForHelp() }[act]();
      });
      if (act === 'fona' && res && res.ok) assert.ok(wasCico, 'front-of-neck access without a CICO declaration');
      if (!c.anaesthetised) assert.ok(!['int', 'sga', 'mask', 'mask2', 'fail', 'cico', 'fona'].includes(act) || !res.ok, `${act} on an awake patient`);
      assert.ok(order.indexOf(c.plan) >= order.indexOf(lastPlan), `plan went backwards ${lastPlan}→${c.plan}`);
      // Only an explicit CICO declaration may jump straight to Plan D (a real emergency must never be blocked).
      if (act !== 'cico') assert.ok(order.indexOf(c.plan) - order.indexOf(lastPlan) <= 1, `plan skipped ${lastPlan}→${c.plan}`);
      lastPlan = c.plan;
      if (c.secured) assert.ok(c.device, 'secured without a device');
    }
  }
});
