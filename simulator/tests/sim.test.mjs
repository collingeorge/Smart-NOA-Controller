import test from 'node:test';
import assert from 'node:assert/strict';
import { derivePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { recommend, interpretCeilings } from '../engine/dosing.js';
import { CompartmentModel, VolatileModel, fitCalibrated, curveMetrics, macForAge, MARSH_1991, createPkModel, GENERIC_ILLUSTRATIVE } from '../engine/pk.js';
import { severinghaus } from '../engine/physiology.js';
import { AlarmManager } from '../engine/alarms.js';
import { buildTemplatePlan } from '../engine/templates.js';

test('an active oxygen-monitor fault blocks a new propofol dose', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()), plan: { mode: 'MAC', steps: [] } });
  assert.equal(sim.setPhase('sedation').ok, true);
  sim.alarmMgr.pulse(sim.state.tSec, 'sensor_fault_spo2', 'high', 'SpO2 probe off');
  const result = sim.administer({ drugId: 'propofol', kind: 'bolus', amount: 40,
    amountUnit: 'mg', overSec: 300, regimenKey: 'sedation_moderate' });
  assert.equal(result.blocked, true);
  assert.match(result.reasons[0], /probe off/);
  assert.equal(sim.timed.length, 0);
  assert.equal(sim.state.drugs.propofol.cumulative, 0);
});

test('oxygen-monitor fault blocks a propofol rate increase but allows reduction and stop', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()), plan: { mode: 'MAC', steps: [] } });
  assert.equal(sim.setPhase('sedation').ok, true);
  const rate = (value) => sim.administer({ drugId: 'propofol', kind: 'infusion', rate: value,
    rateUnit: 'mcg/kg/min', regimenKey: 'sedation_moderate' });
  assert.equal(rate(25).ok, true);
  sim.alarmMgr.pulse(sim.state.tSec, 'sensor_fault_spo2', 'high', 'SpO2 probe off');
  assert.match(rate(50).reasons[0], /starting or increasing/);
  assert.equal(sim.state.drugs.propofol.infusionRate, 25);
  assert.equal(rate(10).ok, true);
  assert.equal(sim.administer({ drugId: 'propofol', kind: 'stop' }).ok, true);
});

test('an acknowledged but active critical MAP alarm blocks manual incision', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()), plan: { mode: 'MAC', steps: [] } });
  assert.equal(sim.setPhase('sedation').ok, true);
  assert.equal(sim.action('confirm_time_out').ok, true);
  sim.alarmMgr.pulse(sim.state.tSec, 'map_critical', 'high', 'MAP 59 below threshold');
  assert.equal(sim.action('acknowledge:map_critical').ok, true);
  const result = sim.action('start_surgery');
  assert.equal(result.ok, false);
  assert.match(result.message, /MAP 59/);
  assert.equal(sim.stim.surgeryStartAt, null);
});

test('a bolus cannot bypass dose limits by naming an infusion-only regimen', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()) });
  sim.action('mask_ventilate');
  assert.equal(sim.setPhase('induction').ok, true);
  const result = sim.administer({ drugId: 'propofol', kind: 'bolus', amount: 1000000,
    amountUnit: 'mg', regimenKey: 'maintenance' });
  assert.equal(result.blocked, true);
  assert.match(result.reasons[0], /administration method/);
  assert.equal(sim.state.drugs.propofol.cumulative, 0);
});

test('planned maintenance cannot start after its timed loading dose is stopped', () => {
  const patient = derivePatient(basePatient());
  const { plan } = buildTemplatePlan('mac_dex', patient);
  const sim = createSimulation({ patient, plan });
  const load = plan.steps.find((step) => step.drugId === 'dexmedetomidine' && step.kind === 'bolus');
  const maintenance = plan.steps.find((step) => step.drugId === 'dexmedetomidine' && step.kind === 'infusion');
  sim.setPhase('sedation');
  sim.step(10);
  assert.equal(sim.executed.get(load.id).ok, true);
  assert.ok(sim.state.drugs.dexmedetomidine.cumulative > 0);
  assert.equal(sim.administer({ drugId: 'dexmedetomidine', kind: 'stop' }).ok, true);
  sim.step(600);
  assert.match(sim.executed.get(maintenance.id).reasons[0], /cancelled/);
  assert.equal(sim.state.drugs.dexmedetomidine.infusionRate, 0);
});

test('a pending sedation dose expires when recovery starts', () => {
  const sim = createSimulation({
    patient: derivePatient(basePatient()),
    plan: { mode: 'MAC', steps: [{ id: 'active', order: 0, phase: 'sedation', atSec: 0,
      drugId: 'midazolam', regimenKey: 'sedation_moderate', kind: 'bolus', amount: 1, amountUnit: 'mg', overSec: 120 },
    { id: 'late', order: 1, phase: 'sedation', atSec: 30,
      drugId: 'midazolam', regimenKey: 'sedation_moderate', kind: 'bolus', amount: 1, amountUnit: 'mg', overSec: 120 }] },
  });
  assert.equal(sim.setPhase('sedation').ok, true);
  sim.step(10);
  const delivered = sim.state.drugs.midazolam.cumulative;
  assert.ok(delivered > 0 && delivered < 1);
  assert.equal(sim.setPhase('emergence').ok, true);
  sim.step(31);
  assert.match(sim.executed.get('late').reasons[0], /expired/);
  assert.equal(sim.planStatus().find((step) => step.id === 'late').status, 'expired');
  assert.equal(sim.state.drugs.midazolam.cumulative, delivered);
  assert.equal(sim.stats.timedCancellations.length, 1);
});

test('manual repeat rocuronium is refused before modeled peak without delivering another dose', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()) });
  sim.action('mask_ventilate');
  assert.equal(sim.setPhase('induction').ok, true);
  sim.state.vitals.depthIndex = 50;
  const dose = { drugId: 'rocuronium', kind: 'bolus', amount: 48, amountUnit: 'mg', regimenKey: 'induction' };
  assert.equal(sim.administer(dose).ok, true);
  const result = sim.administer(dose);
  assert.equal(result.blocked, true);
  assert.match(result.reasons[0], /modeled peak/);
  assert.equal(sim.state.drugs.rocuronium.cumulative, 48);
});

test('manual sedation procedure requires the right phase and a timeout and refuses during a critical oxygen alarm', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()), plan: { mode: 'MAC', steps: [] } });
  assert.equal(sim.action('end_surgery').ok, false);
  assert.match(sim.action('start_surgery').message, /sedation phase/);
  sim.setPhase('sedation');
  assert.match(sim.action('start_surgery').message, /Time Out/);
  assert.equal(sim.stim.surgeryStartAt, null);
  assert.equal(sim.action('confirm_time_out').ok, true);
  sim.alarmMgr.pulse(sim.state.tSec, 'spo2_low', 'high', 'SpO2 89%');
  assert.match(sim.action('start_surgery').message, /critical oxygenation/);
  assert.equal(sim.stim.surgeryStartAt, null);
  sim.alarmMgr.update(sim.state.tSec, []);
  sim.alarmMgr.update(sim.state.tSec + 1, []);
  sim.state.alarms = sim.alarmMgr.list();
  sim.state.vitals.sedationLevel = 'deep';
  assert.match(sim.action('start_surgery').message, /deeper than planned/);
  assert.equal(sim.stim.surgeryStartAt, null);
  sim.state.vitals.sedationLevel = 'moderate';
  assert.equal(sim.action('start_surgery').ok, true);
  assert.equal(sim.setPhase('emergence').ok, false);
  assert.equal(sim.state.phase, 'sedation');
  assert.equal(sim.action('end_surgery').ok, true);
  assert.equal(sim.setPhase('emergence').ok, true);
});

test('induction paralysis is blocked during an active oxygen alarm, including after acknowledgment', () => {
  const sim = createSimulation({ patient: derivePatient(basePatient()) });
  assert.equal(sim.setPhase('induction').ok, false);
  assert.equal(sim.action('secure_airway').ok, false);
  assert.equal(sim.action('start_surgery').ok, false);
  assert.equal(sim.action('mask_ventilate').ok, true);
  assert.equal(sim.setPhase('induction').ok, true);
  sim.alarmMgr.pulse(sim.state.tSec, 'spo2_low', 'high', 'SpO2 89%');
  sim.action('acknowledge:spo2_low');
  const dose = { drugId: 'rocuronium', kind: 'bolus', amount: 46.8, amountUnit: 'mg', regimenKey: 'induction' };
  for (const source of ['manual', 'plan']) {
    const result = sim.administer(dose, { source });
    assert.equal(result.blocked, true);
    assert.match(result.reasons[0], /SpO2 89%/);
  }
  assert.equal(sim.state.airway.maskVentilation, true);
});
import { SCENARIOS, EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan, overSecFromTiming } from '../data/scenarios.js';
import { basePatient, LIBS, runFor, track, prepareInduction, startSedationProcedure } from './helpers.mjs';

// ------------------------------------------------------------------ PK sanity
test('PK: bolus rises then falls, never negative, mass balance holds', () => {
  const fit = fitCalibrated({ onsetMin: 1, peakMin: 3, durationMin: 30 });
  const m = new CompartmentModel({ v1L: 20, k10: fit.k10, k12: fit.k12, k21: fit.k21, ke0: fit.ke0 });
  m.bolus(100);
  const ce = [];
  for (let i = 0; i < 120 * 60; i++) { m.step(1 / 60); ce.push(m.ce); assert.ok(m.cp >= 0 && m.ce >= 0 && m.a2 >= 0); }
  const iPeak = ce.indexOf(Math.max(...ce));
  assert.ok(iPeak > 10 && iPeak < 20 * 60, `peak at ${iPeak}s`);
  assert.ok(ce[ce.length - 1] < 0.2 * ce[iPeak]);
  assert.ok(Math.abs(m.massBalanceError()) < 1e-9 * 100);
  assert.ok(m.cp < 100 / 20);
});

test('PK: infusion approaches steady state Css = R/(k10·V1); stop → decline', () => {
  const m = new CompartmentModel({ v1L: 10, k10: 0.2, k12: 0.1, k21: 0.05, ke0: 0.5 });
  m.setInfusion(2);
  for (let i = 0; i < 600; i++) m.step(1);
  const css = 2 / (0.2 * 10);
  assert.ok(Math.abs(m.cp - css) / css < 0.01, `cp ${m.cp} vs ${css}`);
  assert.ok(Math.abs(m.ce - css) / css < 0.01);
  assert.ok(Math.abs(m.massBalanceError()) < 1e-6);
  const peak = m.cp; m.setInfusion(0); for (let i = 0; i < 30; i++) m.step(1);
  assert.ok(m.cp < peak);
  assert.throws(() => m.setInfusion(-1)); assert.throws(() => m.bolus(NaN)); assert.throws(() => m.step(0));
});

test('PK: calibrated fit reproduces label timing (onset/peak/duration within a factor of 2)', () => {
  for (const t of [{ onsetMin: 1, peakMin: 3, durationMin: 31 }, { onsetMin: 0.5, peakMin: 1, durationMin: 8 }, { onsetMin: 4, peakMin: 15, durationMin: 60 }]) {
    const f = fitCalibrated(t);
    for (const [k, v] of [['onset', t.onsetMin], ['peak', t.peakMin], ['duration', t.durationMin]]) assert.ok(f.metrics[k] / v < 2 && f.metrics[k] / v > 0.5, `${k} ${f.metrics[k]} vs ${v}`);
  }
  const g = fitCalibrated(null);
  assert.equal(g.k10, GENERIC_ILLUSTRATIVE.k10); assert.match(g.provenance, /illustrative/);
  // closed form agrees with the numerical model
  const p = fitCalibrated({ onsetMin: 1, peakMin: 3, durationMin: 31 });
  const m = new CompartmentModel({ v1L: 1, ...p }); m.bolus(1); let peak = 0;
  for (let i = 0; i < 40 * 60; i++) { m.step(1 / 60); peak = Math.max(peak, m.ce); }
  assert.ok(Math.abs(peak - curveMetrics(p, 300).peakValue) / peak < 0.02);
});

test('PK: Marsh parameters wired; volatile wash-in/out; Mapleson MAC', () => {
  const d = { id: 'propofol', pkModel: 'marsh', regimens: { induction: { kind: 'bolus', perKg: { default: 2 }, unit: 'mg/kg' } }, amountUnit: 'mg' };
  const pk = createPkModel(d, { weightKg: 70, ageYears: 40 });
  assert.equal(pk.type, 'marsh'); assert.ok(Math.abs(pk.model.v1L - MARSH_1991.v1PerKg * 70) < 1e-9);
  assert.ok(pk.ref.value > 0);
  const v = new VolatileModel({ macAge: 2 }); v.setDial(2);
  for (let i = 0; i < 30; i++) v.step(1, 1);
  assert.ok(v.et > 1.95 && v.et <= 2); assert.ok(v.macFraction > 0.9);
  v.setDial(0); for (let i = 0; i < 30; i++) v.step(1, 1); assert.ok(v.et < 0.05);
  const n = new VolatileModel({ macAge: 2 }); n.setDial(2); for (let i = 0; i < 10; i++) n.step(1, 0); assert.equal(n.et, 0); // no uptake without ventilation
  assert.ok(Math.abs(macForAge(1.8, 40) - 1.8) < 1e-12);
  assert.ok(Math.abs(macForAge(1.8, 80) - 1.8 * Math.pow(10, -0.00269 * 40)) < 1e-12);
});

test('Severinghaus curve and overSec parsing', () => {
  assert.ok(Math.abs(severinghaus(100) - 97.7) < 0.3);
  assert.ok(Math.abs(severinghaus(60) - 90.6) < 0.6);
  assert.ok(Math.abs(severinghaus(27) - 50) < 3);
  assert.equal(overSecFromTiming('Loading infusion over 10 minutes'), 600);
  assert.equal(overSecFromTiming('Inject over 30–60 seconds.'), 60);
  assert.equal(overSecFromTiming('give over 30 s'), null);
});

test('alarm latching until acknowledged after clearing', () => {
  const a = new AlarmManager();
  a.update(1, [{ id: 'x', priority: 'medium', message: 'm', active: true }]);
  assert.equal(a.list()[0].active, true);
  a.update(2, [{ id: 'x', priority: 'medium', message: 'm', active: false }]);
  assert.equal(a.list().length, 1); assert.equal(a.list()[0].active, false); // latched
  a.acknowledge('x'); assert.equal(a.list().length, 0);
  a.update(3, [{ id: 'y', priority: 'high', message: 'h', active: true }]);
  a.acknowledge('y'); assert.equal(a.list()[0].acknowledged, true);
  a.update(4, [{ id: 'y', priority: 'high', message: 'h', active: false }]); assert.equal(a.list().length, 0);
  a.pulse(5, 'z', 'low', 'p'); a.update(5, []); assert.equal(a.list()[0].active, true);
  a.update(6, []); assert.equal(a.list()[0].active, false);
  assert.equal(a.history.length, 3);
});

// ------------------------------------------------------------------ physiology & full runs per library
for (const { name, lib } of LIBS) {
  const P = (over = {}) => derivePatient(basePatient(over), { library: lib });
  const sim0 = (over = {}, opts = {}) => createSimulation({ patient: P(over), seed: 7, library: lib, ...opts });
  const give = (sim, drugId, key, extra = {}) => {
    const r = recommend(sim.patient, key, drugId, lib);
    return sim.administer({ drugId, kind: 'bolus', amount: r.dose.value, amountUnit: r.dose.unit, ...extra });
  };
  const timeToSpo2 = (sim, thr, max = 1800) => { for (let i = 0; i < max; i++) { sim.step(1); if (sim.state.vitals.spo2 < thr) return sim.state.tSec; } return Infinity; };

  test(`${name}: propofol bolus lowers depth index and MAP`, () => {
    const sim = sim0(); runFor(sim, 30);
    prepareInduction(sim);
    const d0 = sim.state.vitals.depthIndex, m0 = sim.state.vitals.map;
    assert.ok(give(sim, 'propofol', 'induction').ok);
    runFor(sim, 180);
    assert.ok(sim.state.vitals.depthIndex < d0 - 25, `depth ${sim.state.vitals.depthIndex}`);
    assert.ok(sim.state.vitals.map < m0 - 8, `map ${sim.state.vitals.map}`);
    assert.ok(['deep', 'general'].includes(sim.state.vitals.sedationLevel));
    assert.ok(sim.state.drugs.propofol.cp > 0 && sim.state.drugs.propofol.unitConc > 0.3);
  });

  test(`${name}: apnoea without ventilation lowers SpO2, gives no EtCO2 reading (PaCO2 rises internally); ventilation restores`, () => {
    const sim = sim0(); runFor(sim, 10);
    assert.ok(Number.isFinite(sim.state.vitals.etco2), 'breathing: EtCO2 reading present');
    induceBlock(sim, 0);
    // Model an external loss of support; the learner control cannot switch it off during induction.
    assert.equal(sim.action('stop_mask_ventilation').ok, false);
    sim.state.airway.maskVentilation = false;
    const pa0 = sim.phys.out._true.paco2;
    const t = timeToSpo2(sim, 90, 900);
    assert.ok(t < 900, 'desaturated on room air');
    assert.equal(sim.state.vitals.rr, 0);
    assert.equal(sim.state.vitals.etco2, null, 'no breaths and no ventilation: no capnography signal');
    assert.ok(sim.phys.out._true.paco2 > pa0 + 1, 'internal PaCO2 keeps rising');
    runFor(sim, 35);
    assert.ok(sim.state.alarms.some((a) => a.id === 'apnea' && a.priority === 'high'));
    assert.ok(sim.state.alarms.some((a) => a.id === 'spo2_low' && a.active));
    sim.action('set_fio2:1'); assert.ok(sim.action('mask_ventilate').ok);
    runFor(sim, 120);
    assert.ok(Number.isFinite(sim.state.vitals.etco2), 'mask ventilation: EtCO2 reading returns');
    assert.ok(sim.state.vitals.spo2 >= 95, `spo2 ${sim.state.vitals.spo2}`);
    assert.ok(sim.state.alarms.find((a) => a.id === 'spo2_low').active === false); // latched until acknowledged
    assert.ok(sim.action('acknowledge:spo2_low').ok);
    assert.ok(!sim.state.alarms.some((a) => a.id === 'spo2_low'));
    assert.equal(sim.action('stop_mask_ventilation').ok, false);
    assert.equal(sim.state.airway.maskVentilation, true);
  });

  test(`${name}: preoxygenation prolongs and obesity shortens time to desaturation`, () => {
    const apnoea = (over, fio2) => {
      const s = sim0(over);
      if (fio2) s.action(`set_fio2:${fio2}`);
      runFor(s, 180);
      // Apply identical apnoea to compare oxygen reserve independently of drug response.
      s.phys.spontaneous = () => ({ s: 0, capability: 0 });
      return timeToSpo2(s, 90, 1800);
    };
    const air = apnoea({}, null), preox = apnoea({}, 1), obese = apnoea({ weightKg: 140 }, 1);
    assert.ok(preox > air + 120, `preox ${preox} vs air ${air}`);
    assert.ok(obese < preox, `obese ${obese} vs ${preox}`);
  });

  const induceBlock = (sim, settleSec = 300) => {
    prepareInduction(sim);
    assert.equal(give(sim, 'propofol', 'induction').ok, true);
    for (let i = 0; i < 120 && sim.state.vitals.depthIndex > 60; i++) sim.step(1);
    assert.ok(sim.state.vitals.depthIndex <= 60, 'adequate modeled hypnosis');
    const paralysis = give(sim, 'rocuronium', 'induction');
    assert.equal(paralysis.ok, true, paralysis.reasons.join('; '));
    runFor(sim, settleSec);
  };

  test(`${name}: rocuronium drops TOF; sugammadex restores TOFR ≥ 0.9; neostigmine ineffective at deep block`, () => {
    const sim = sim0(); induceBlock(sim);
    assert.equal(sim.state.vitals.tofCount, 0); assert.equal(sim.state.vitals.tofRatio, 0);
    const neo = sim0(); induceBlock(neo);
    const r = give(neo, 'neostigmine', 'emergence');
    assert.ok(r.ok && r.warnings.some((w) => /minimal|TOF/i.test(w)), 'runtime TOF-depth warning');
    runFor(neo, 600);
    assert.ok(neo.state.vitals.tofRatio < 0.9, `TOFR after neostigmine at deep block ${neo.state.vitals.tofRatio}`);
    const sgx = recommend(sim.patient, 'emergence', 'sugammadex', lib);
    const deep = Math.min(sgx.dose.range.max, 16 * sim.patient.weightKg);
    assert.ok(sim.administer({ drugId: 'sugammadex', kind: 'bolus', amount: Math.min(deep, 4 * sim.patient.weightKg), amountUnit: 'mg' }).ok);
    runFor(sim, 300);
    assert.ok(sim.state.vitals.tofRatio >= 0.9, `TOFR ${sim.state.vitals.tofRatio}`);
    assert.equal(sim.extubationReadiness().criteria.find((c) => c.id === 'tofr').met, true);
  });

  test(`${name}: neostigmine helps at minimal depth (shallow recovery)`, () => {
    const mk = () => { const s = sim0(); induceBlock(s); assert.equal(s.state.vitals.tofCount, 0); for (let i = 0; i < 7200 && !(s.state.vitals.tofCount === 4 && s.state.vitals.tofRatio >= 0.4); i++) s.step(1); return s; };
    const a = mk(), b = mk();
    assert.ok(b.state.vitals.tofRatio >= 0.4 && b.state.vitals.tofRatio < 0.9);
    const r = give(b, 'neostigmine', 'emergence'); assert.ok(r.ok); assert.ok(!r.warnings.some((w) => /minimal depth/i.test(w) && /TOFR 0\.[0-3]/.test(w)));
    runFor(a, 600); runFor(b, 600);
    assert.ok(b.state.vitals.tofRatio >= a.state.vitals.tofRatio);
  });

  test(`${name}: determinism — same seed identical trace, different seed differs`, () => {
    const run = (seed) => { const s = createSimulation({ patient: P(), seed, library: lib }); give(s, 'propofol', 'induction'); return track(s, 300, (st) => [st.vitals.hr, st.vitals.map, st.vitals.spo2, st.vitals.depthIndex, st.vitals.etco2].join(',')); };
    assert.deepEqual(run(11), run(11));
    assert.notDeepEqual(run(11), run(12));
  });

  test(`${name}: full GA run (healthy adult example plan) completes and is extubation-ready`, () => {
    const tpl = EXAMPLE_PLANS.find((p) => p.id === 'ga_healthy');
    const pat = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === tpl.patientId).patient, { library: lib });
    const { plan } = buildPlan(tpl, pat, lib);
    assert.ok(plan.steps.length >= 5);
    for (const s of plan.steps) if (s.kind === 'bolus') assert.ok(s.amount > 0 && s.amountUnit);
    const sim = createSimulation({ patient: pat, plan, seed: 1, library: lib });
    runFor(sim, 60);
    sim.action('set_fio2:1');
    prepareInduction(sim);
    for (let i = 0; i < 600 && !(sim.state.vitals.depthIndex <= 60 && sim.state.vitals.tofCount <= 1); i++) sim.step(1);
    assert.equal(sim.state.vitals.sedationLevel, 'general');
    assert.ok(sim.action('secure_airway').ok);
    assert.equal(sim.state.surgery.stimulus, 'laryngoscopy');
    runFor(sim, 40);
    assert.equal(sim.action('confirm_tube').ok, true);
    assert.equal(sim.setPhase('maintenance').ok, true);
    runFor(sim, 300);
    assert.equal(sim.action('confirm_time_out').ok, true);
    if (sim.state.vitals.depthIndex < 40) assert.equal(sim.action('acknowledge_depth_below_band').ok, true);
    const incision = sim.action('start_surgery');
    assert.equal(incision.ok, true, incision.message);
    runFor(sim, 1800);
    assert.ok(sim.state.vitals.depthIndex < 60);
    assert.equal(sim.action('end_surgery').ok, true);
    assert.equal(sim.setPhase('emergence').ok, true);
    let ready = false; for (let i = 0; i < 1800 && !ready; i++) { sim.step(1); ready = sim.extubationReadiness().ready; }
    assert.ok(ready, JSON.stringify(sim.extubationReadiness()));
    assert.ok(sim.action('extubate').ok); runFor(sim, 300);
    const sum = sim.summary();
    assert.ok(sum.totals.propofol.amount > 0 && sum.totals.rocuronium.perKg > 0);
    assert.ok(sum.durationSec > 3000); assert.ok(sum.minSpo2 >= 90);
    assert.equal(sum.extubation.ready, true);
    assert.ok(sim.planStatus().every((s) => s.status === 'done'));
    for (const v of Object.values(sim.state.vitals)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    assert.ok(JSON.stringify(sum));
  });

  test(`${name}: MAC run (obese OSA, moderate target) completes; deep-sedation alarm`, () => {
    const tpl = EXAMPLE_PLANS.find((p) => p.id === 'mac_obese_osa');
    const pat = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === tpl.patientId).patient, { library: lib });
    const { plan } = buildPlan(tpl, pat, lib);
    const sim = createSimulation({ patient: pat, plan, seed: 5, library: lib });
    sim.action('set_fio2:0.3'); sim.setPhase('sedation'); runFor(sim, 1200);
    assert.ok(sim.state.vitals.depthIndex < 95);
    assert.ok(sim.state.drugs.propofol.cumulative > 0);
    // ASA III patient in MAC: a rapid propofol bolus is refused (label S11; review 2026-11-27); the same dose
    // given over 3 min still deepens sedation past the target.
    const push = give(sim, 'propofol', 'induction');
    assert.equal(push.blocked, true); assert.match(push.reasons[0], /rapid \(single or repeated\) bolus should not be used/);
    assert.ok(give(sim, 'propofol', 'induction', { overSec: 180 }).ok); runFor(sim, 300);
    assert.ok(sim.state.alarms.some((a) => a.id === 'depth_over_target'));
    sim.action('jaw_thrust'); runFor(sim, 300); sim.setPhase('emergence'); runFor(sim, 900);
    const s = sim.summary(); assert.ok(s.durationSec > 2000);
  });

  test(`${name}: all example patients/plans build; locked drugs skipped`, () => {
    for (const tpl of EXAMPLE_PLANS) {
      const pat = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === tpl.patientId).patient, { library: lib });
      const { plan } = buildPlan(tpl, pat, lib);
      const sim = createSimulation({ patient: pat, plan, library: lib });
      for (const ph of ['premed', tpl.mode === 'MAC' ? 'sedation' : 'induction', 'maintenance', 'emergence']) { sim.setPhase(ph); runFor(sim, 200); }
      assert.ok(!sim.planStatus().some((s) => s.status === 'blocked'), `${tpl.id}: ${JSON.stringify(sim.planStatus().filter((s) => s.status === 'blocked'))}`);
    }
    const mh = derivePatient(basePatient({ conditions: ['mh_susceptible'] }), { library: lib });
    const { plan, skipped } = buildPlan({ mode: 'GA', steps: [{ phase: 'induction', atSec: 0, drugId: 'succinylcholine', regimenKey: 'induction', kind: 'bolus' }, { phase: 'maintenance', atSec: 0, drugId: 'sevoflurane', regimenKey: 'maintenance', kind: 'inhaled' }] }, mh, lib);
    assert.equal(plan.steps.length, 0); assert.equal(skipped.length, 2);
  });

  test(`${name}: plan scheduler is phase-relative and ordered`, () => {
    const plan = { mode: 'GA', steps: [
      { id: 'b', phase: 'induction', atSec: 30, order: 2, drugId: 'fentanyl', kind: 'bolus', amount: 25, amountUnit: 'mcg' },
      { id: 'a', phase: 'induction', atSec: 30, order: 1, drugId: 'fentanyl', kind: 'bolus', amount: 50, amountUnit: 'mcg' },
      { id: 'c', phase: 'induction', atSec: 0, order: 3, drugId: 'propofol', kind: 'bolus', amount: 0.05, amountUnit: 'g' },
    ] };
    const sim = createSimulation({ patient: P(), plan, library: lib });
    runFor(sim, 100); assert.ok(sim.planStatus().every((s) => s.status === 'pending'));
    prepareInduction(sim); runFor(sim, 10);
    assert.equal(sim.state.drugs.propofol.cumulative, 50);
    runFor(sim, 30);
    assert.deepEqual([...sim.executed.keys()], ['c', 'a', 'b']);
    assert.ok([...sim.executed.values()].every((step) => step.ok));
  });

  test(`${name}: ceilings — cumulative/per-bolus blocked, range warnings, timed loading`, () => {
    const sim = sim0();
    prepareInduction(sim);
    const capped = lib.DRUGS.find((d) => {
      const ceiling = interpretCeilings(d, sim.patient).find((l) => l.type === 'cumulative' && !l.daily && !l.bolusOnly);
      if (!ceiling) return false;
      return Object.keys(d.regimens).some((key) => {
        const dose = recommend(sim.patient, key, d.id, lib).dose;
        return dose && ceiling.absolute * 0.6 >= dose.range.min && ceiling.absolute * 0.6 <= dose.range.max;
      });
    });
    assert.ok(capped, 'a valid individual dose can exercise the cumulative limit');
    const L = interpretCeilings(capped, sim.patient).find((l) => l.type === 'cumulative' && !l.bolusOnly);
    assert.ok(sim.administer({ drugId: capped.id, kind: 'bolus', amount: L.absolute * 0.6, amountUnit: capped.amountUnit }).ok);
    const r = sim.administer({ drugId: capped.id, kind: 'bolus', amount: L.absolute * 0.6, amountUnit: capped.amountUnit });
    assert.equal(r.blocked, true, capped.id); assert.match(r.reasons[0], /Cumulative/);
    assert.ok(sim.state.alarms.some((a) => a.id === 'dose_blocked'));
    if (lib.DRUGS.some((d) => d.id === 'phenylephrine' && d.ceiling && d.ceiling.scope)) {
      const pb = sim.administer({ drugId: 'phenylephrine', kind: 'bolus', amount: 300, amountUnit: 'mcg' });
      assert.equal(pb.blocked, true); assert.match(pb.reasons[0], /Single dose|Total bolus/);
      if (name === 'real') {
        // Conservative reading of the label: 200 mcg is a TOTAL bolus dosage (2026-11 audit, clinical finding 3).
        const ph = sim0();
        // boluses ≥ 60 s apart: a repeat sooner than the label interval (every 1–2 min [S18]) is refused (owner decision, Nov 2026)
        assert.ok(ph.administer({ drugId: 'phenylephrine', kind: 'bolus', amount: 100, amountUnit: 'mcg' }).ok);
        runFor(ph, 60);
        assert.ok(ph.administer({ drugId: 'phenylephrine', kind: 'bolus', amount: 100, amountUnit: 'mcg' }).ok);
        runFor(ph, 60);
        const third = ph.administer({ drugId: 'phenylephrine', kind: 'bolus', amount: 40, amountUnit: 'mcg' });
        assert.equal(third.blocked, true); assert.match(third.reasons[0], /Total bolus dose would exceed 200 mcg/);
        assert.ok(ph.administer({ drugId: 'phenylephrine', kind: 'infusion', rate: 20, rateUnit: 'mcg/min' }).ok, 'infusion not counted against the bolus total');
        runFor(ph, 1200); assert.ok(ph.state.drugs.phenylephrine.infusionRate > 0, 'infusion keeps running past 200 mcg total');
      }
      assert.equal(sim.administer({ drugId: 'phenylephrine', kind: 'infusion', rate: 250, rateUnit: 'mcg/min' }).blocked, true);
    }
    const w = sim.administer({ drugId: 'propofol', kind: 'bolus', amount: 20, amountUnit: 'mg' });
    assert.ok(w.ok && w.warnings.some((x) => /outside the .* simulator range/.test(x)));
    assert.ok(sim.state.alarms.some((a) => a.id === 'dose_range'));
    assert.equal(sim.administer({ drugId: 'nope', kind: 'bolus', amount: 1 }).blocked, true);
    assert.equal(sim.administer({ drugId: 'propofol', kind: 'bolus', amount: -1 }).blocked, true);
    assert.equal(sim.administer({ drugId: 'propofol', kind: 'infusion', rate: 1000, rateUnit: 'mcg/kg/min' }).blocked, true);
    const t = sim0();
    prepareInduction(t);
    assert.equal(t.administer({ drugId: 'propofol', kind: 'bolus', amount: 40, amountUnit: 'mg', overSec: 240 }).ok, true);
    runFor(t, 120); const c = t.state.drugs.propofol.cumulative; assert.ok(c > 15 && c < 25, `timed cumulative ${c}`);
    runFor(t, 200); assert.ok(Math.abs(t.state.drugs.propofol.cumulative - 40) < 1e-6);
  });

  test(`${name}: scenarios inject and perturb in the expected direction`, () => {
    for (const sc of SCENARIOS) {
      const sim = sc.id === 'hemorrhage' ? sim0({}, { plan: { mode: 'MAC', steps: [] } }) : sim0();
      if (sc.id === 'hemorrhage') {
        assert.equal(sim.inject(sc.id).ok, false, 'surgical bleeding cannot start before incision');
        startSedationProcedure(sim);
      }
      if (sc.perturbation.armOnExtubation) {
        assert.equal(sim.inject(sc.id).ok, false, 'extubation complication requires a tube or extubation');
        continue;
      }
      runFor(sim, 30);
      const v0 = { ...sim.state.vitals };
      assert.ok(sim.inject(sc.id).ok, sc.id);
      assert.ok(sc.description && sc.teachingPoint);
      runFor(sim, 200);
      const v = sim.state.vitals;
      if (sc.id === 'hemorrhage') {
        const control = sim0({}, { plan: { mode: 'MAC', steps: [] } });
        startSedationProcedure(control);
        runFor(control, 230);
        assert.ok(v.map < control.state.vitals.map - 5 && v.hr > control.state.vitals.hr + 5);
      }
      if (sc.id === 'vagal_bradycardia') assert.ok(sim.summary().minHr < v0.hr * 0.7);
      if (sc.id === 'anaphylaxis_hypotension') assert.ok(v.map < v0.map - 15);
      if (sc.id === 'light_anesthesia_stimulus') assert.ok(sim.summary().maxHr > v0.hr + 5);
      if (sc.id.endsWith('sensor_fault') || sc.id === 'spo2_probe_off') assert.ok(sim.state.log.some((l) => l.kind === 'event'));
    }
    const s = sim0(); s.inject('spo2_probe_off'); runFor(s, 5); assert.ok(Number.isNaN(s.state.vitals.spo2)); assert.equal(s.state.sensors.spo2, 'fault');
    assert.equal(s.inject('nonexistent').ok, false);
  });

  test(`${name}: laryngospasm armed until extubation, broken by succinylcholine/propofol`, () => {
    const sim = sim0();
    sim.action('set_fio2:1');
    induceBlock(sim, 0);
    for (let i = 0; i < 120 && sim.state.vitals.tofCount > 1; i++) sim.step(1);
    assert.equal(sim.action('secure_airway').ok, true);
    runFor(sim, 40);
    assert.equal(sim.action('confirm_tube').ok, true);
    assert.equal(sim.inject('laryngospasm_on_extubation').ok, true);
    runFor(sim, 30);
    assert.ok(sim.state.vitals.spo2 >= 97);
    assert.equal(sim.setPhase('emergence').ok, true);
    assert.equal(sim.administer({ drugId: 'sugammadex', kind: 'bolus', amount: 4 * sim.patient.weightKg, amountUnit: 'mg' }).ok, true);
    for (let i = 0; i < 2400 && !sim.extubationReadiness().ready; i++) sim.step(1);
    const removal = sim.action('extubate');
    assert.equal(removal.ok, true, removal.message);
    sim.action('set_fio2:0.21'); runFor(sim, 60);
    const sp = sim.state.vitals.spo2;
    assert.ok(sim.state._dummy === undefined);
    const tr = sim.phys.out._true; assert.ok(tr.veff < 0.05, 'no ventilation during laryngospasm');
    give(sim, 'propofol', 'induction', { amount: 20, amountUnit: 'mg' });
    sim.action('set_fio2:1'); sim.action('mask_ventilate'); runFor(sim, 120);
    assert.ok(sim.state.vitals.spo2 >= sp);
  });

  test(`${name}: TOFR < 0.9 blocks extubation and leaves ventilation active`, () => {
    const sim = sim0();
    induceBlock(sim, 0);
    for (let i = 0; i < 120 && sim.state.vitals.tofCount > 1; i++) sim.step(1);
    assert.equal(sim.action('secure_airway').ok, true);
    assert.equal(sim.setPhase('emergence').ok, true);
    const removal = sim.action('extubate');
    assert.equal(removal.ok, false);
    assert.match(removal.message, /TOF ratio/);
    assert.equal(sim.state.airway.secured, true);
    assert.equal(sim.state.airway.ventilated, true);
    assert.equal(sim.summary().extubation.ready, false);
  });

  test(`${name}: inhaled agents — additive MAC (sevo + N2O), FiO2 constraint, MH lock for desflurane`, () => {
    const mk = () => { const s = sim0(); s.action('set_fio2:1'); give(s, 'propofol', 'induction'); give(s, 'rocuronium', 'induction'); s.action('secure_airway'); s.action('start_ventilation'); return s; };
    const sevo = mk(); sevo.administer({ drugId: 'sevoflurane', kind: 'inhaled', rate: 1, rateUnit: '%' }); runFor(sevo, 1800);
    const both = mk(); both.administer({ drugId: 'sevoflurane', kind: 'inhaled', rate: 1, rateUnit: '%' });
    const n = both.administer({ drugId: 'nitrous_oxide', kind: 'inhaled', rate: 70, rateUnit: '%' });
    assert.ok(n.ok, JSON.stringify(n)); assert.ok(Math.abs(both.state.airway.fio2 - 0.3) < 1e-9); assert.ok(n.warnings.some((w) => /FiO2 reduced/.test(w)));
    runFor(both, 1800);
    const mS = sevo.state.drugs.sevoflurane.unitConc, mN = both.state.drugs.nitrous_oxide.unitConc;
    assert.ok(mS > 0.4 && mN > 0.5);
    assert.ok(both.state.vitals.depthIndex < sevo.state.vitals.depthIndex, `${both.state.vitals.depthIndex} vs ${sevo.state.vitals.depthIndex}`);
    assert.equal(both.action('set_fio2:0.5').ok, false);
    assert.equal(both.administer({ drugId: 'nitrous_oxide', kind: 'inhaled', rate: 75, rateUnit: '%' }).blocked, true);
    const f = sim0(); f.action('set_fio2:0.8');
    const blk = f.administer({ drugId: 'nitrous_oxide', kind: 'inhaled', rate: 75, rateUnit: '%' });
    assert.equal(blk.blocked, true); assert.ok(f.state.alarms.some((a) => a.id === 'fio2_n2o' || a.id === 'dose_blocked'));
    const mh = sim0({ conditions: ['mh_susceptible'] });
    for (const id of ['desflurane', 'sevoflurane', 'succinylcholine']) {
      const r = id === 'succinylcholine' ? mh.administer({ drugId: id, kind: 'bolus', amount: 50, amountUnit: 'mg' }) : mh.administer({ drugId: id, kind: 'inhaled', rate: 1, rateUnit: '%' });
      assert.equal(r.blocked, true, id);
    }
    const des = mk(); const dr = des.administer({ drugId: 'desflurane', kind: 'inhaled', rate: 6, rateUnit: '%' });
    assert.ok(dr.ok && dr.warnings.length >= 1, 'rapid increase warning from library runtime rule');
    assert.equal(des.administer({ drugId: 'sevoflurane', kind: 'infusion', rate: 1, rateUnit: '%' }).blocked, true);
  });
}
