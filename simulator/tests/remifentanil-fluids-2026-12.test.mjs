// Remifentanil (ULTIVA label [S57]; Minto 1997 PK [S58]) and maintenance IV fluids in the example plans (2026-12).
// EDUCATIONAL SIMULATION — fictional patients — not a medical device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultLibrary, getDrug } from '../engine/library.js';
import { derivePatient } from '../engine/patient.js';
import { createSimulation, FLUID_MODEL } from '../engine/sim.js';
import { recommend } from '../engine/dosing.js';
import { mintoRemifentanil, jamesLbm, jamesLbmCapped, MINTO_1997, CompartmentModel, createPkModel } from '../engine/pk.js';
import { validatePlanTiming, liveTimingChecks, TIMING_CONFIG, REMIFENTANIL_LABEL } from '../engine/timing.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, EXAMPLE_FLUID_DEFAULT_ML_H, buildPlan } from '../data/scenarios.js';
import { createAutoRunner } from '../engine/autorun.js';

const LIB = getDefaultLibrary();
const REMI = getDrug(LIB, 'remifentanil');
const EXP = (id) => EXAMPLE_PATIENTS.find((p) => p.id === id).patient;
const PT = (id, changes = {}) => derivePatient({ ...EXP(id), ...changes }, { library: LIB });
const TPL = EXAMPLE_PLANS.find((p) => p.id === 'tiva_remi');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const model = (m) => new CompartmentModel({ v1L: m.v1, k10: m.k10, k12: m.k12, k21: m.k21, k13: m.k13, k31: m.k31, ke0: m.ke0 });
// Phase helpers (white-box airway state for the maintenance tests; the airway path itself is tested elsewhere).
function toInduction(sim) { assert.equal(sim.action('mask_ventilate').ok, true); assert.equal(sim.setPhase('induction').ok, true); }
function toMaintenance(sim) {
  toInduction(sim); Object.assign(sim.state.airway, { secured: true, ventilated: true, confirmed: true, maskVentilation: false });
  const r = sim.setPhase('maintenance'); assert.equal(r.ok, true, r.message);
}
const run = (c, min) => { for (let i = 0; i < Math.round(min * 60); i++) c.step(1 / 60); };

test('Minto 1997: implementation reproduces the published reference individual and covariate equations [S58]', () => {
  const r = mintoRemifentanil({ ageYears: 40, lbmKg: 55 });
  for (const [k, v] of Object.entries({ v1: 5.1, v2: 9.82, v3: 5.42, cl: 2.6, q2: 2.05, q3: 0.076, ke0: 0.595 })) near(r[k], v, 1e-12, k);
  // a 70-year-old with LBM 45 kg, by hand from the published equations
  const o = mintoRemifentanil({ ageYears: 70, lbmKg: 45 });
  near(o.v1, 5.1 - 0.0201 * 30 + 0.072 * -10, 1e-12, 'V1'); near(o.cl, 2.6 - 0.0162 * 30 + 0.0191 * -10, 1e-12, 'CL');
  near(o.q3, 0.076 - 0.00113 * 30, 1e-12, 'Q3'); near(o.ke0, 0.595 - 0.007 * 30, 1e-12, 'ke0');
  near(jamesLbm('male', 70, 170), 1.1 * 70 - 128 * (70 / 170) ** 2, 1e-12, 'James male');
  near(jamesLbm('female', 60, 165), 1.07 * 60 - 148 * (60 / 165) ** 2, 1e-12, 'James female');
  assert.throws(() => mintoRemifentanil({ ageYears: 40, lbmKg: -1 }), /positive/);
  // simulator convention: James LBM held at its maximum above the peak weight, so the model is valid for every
  // patient the simulator accepts (the raw formula turns negative, e.g. 250 kg, 150 cm, female)
  assert.ok(jamesLbm('female', 250, 150) < 0);
  const cap = jamesLbmCapped('female', 250, 150);
  assert.ok(cap.capped && cap.lbmKg > 0); near(cap.peakWeightKg, 1.07 * 150 * 150 / 296, 1e-9, 'peak weight');
  near(cap.lbmKg, jamesLbm('female', cap.peakWeightKg, 150), 1e-9, 'LBM at the peak');
  assert.equal(jamesLbmCapped('male', 70, 170).capped, false);
  for (const [w, h, sex, age] of [[250, 140, 'female', 90], [250, 140, 'male', 18], [35, 210, 'female', 90], [35, 140, 'male', 18]]) {
    const m = mintoRemifentanil({ ageYears: age, weightKg: w, heightCm: h, sex });
    for (const k of ['v1', 'v2', 'cl', 'q2', 'q3', 'ke0']) assert.ok(m[k] > 0, `${w} kg ${h} cm ${sex} ${age} y: ${k}`);
  }
  assert.equal(REMI.pkModel, 'minto'); assert.deepEqual([...REMI.pkModelInfo.sources], ['S58']);
  assert.deepEqual(MINTO_1997.REF, { ageYears: 40, lbmKg: 55, weightKg: 70 });
});

test('Minto model against label pharmacology statements [S57]: ~2.5 ng/mL per 0.1 mcg/kg/min within 5–10 min; effect-site context-sensitive half-time 3–6 min', () => {
  const ref = mintoRemifentanil({ ageYears: 40, lbmKg: 55 });
  const c = model(ref); c.setInfusion(0.1 * 70); run(c, 10);
  const at10 = c.cp; run(c, 300);
  near(c.cp, 2.5, 0.25, 'steady state at 0.1 mcg/kg/min (70 kg), ng/mL'); // mcg/L = ng/mL
  assert.ok(at10 >= 0.75 * c.cp, `most of the change within 10 min (${at10.toFixed(2)} of ${c.cp.toFixed(2)})`);
  for (const durMin of [60, 180]) {
    const m = model(ref); m.setInfusion(0.25 * 70); run(m, durMin);
    const ce0 = m.ce; const cp0 = m.cp; m.setInfusion(0);
    let t = 0; let tCe = null; let tCp = null;
    while (t < 30 && (tCe === null || tCp === null)) { m.step(1 / 60); t += 1 / 60; if (tCe === null && m.ce <= ce0 / 2) tCe = t; if (tCp === null && m.cp <= cp0 / 2) tCp = t; }
    assert.ok(tCe >= 3 && tCe <= 6, `effect-site 50% decrement after ${durMin} min: ${tCe.toFixed(2)} min (label 3–6)`);
    // stated limitation: the Minto plasma decrement (about 2 min) is shorter than the label range
    assert.ok(tCp > 1.5 && tCp < 3, `plasma 50% decrement ${tCp.toFixed(2)} min`);
  }
});

test('Remifentanil library entry: label doses, >65 y and obesity adjustments, ceiling, contraindication [S57]', () => {
  const p = PT('healthy_adult');
  const ind = recommend(p, 'induction', 'remifentanil', LIB);
  assert.deepEqual([ind.rate.value, ind.rate.range.min, ind.rate.range.max, ind.rate.unit], [0.5, 0.5, 1, 'mcg/kg/min']);
  assert.equal(ind.loading.overSec, 60); assert.equal(ind.loading.perKg.value, 1); assert.equal(ind.scalar, 'TBW');
  const mnt = recommend(p, 'maintenance', 'remifentanil', LIB);
  assert.deepEqual([mnt.rate.value, mnt.rate.range.min, mnt.rate.range.max], [0.25, 0.05, 2]);
  const sup = recommend(p, 'supplemental', 'remifentanil', LIB); assert.equal(sup.dose.perKg.value, 1);
  // > 65 years: starting doses halved (label 2.6)
  const old = PT('healthy_adult', { ageYears: 70 });
  assert.equal(recommend(old, 'induction', 'remifentanil', LIB).rate.value, 0.25);
  assert.equal(recommend(old, 'induction', 'remifentanil', LIB).loading.perKg.value, 0.5);
  assert.equal(recommend(old, 'maintenance', 'remifentanil', LIB).rate.value, 0.125);
  assert.equal(recommend(PT('healthy_adult', { ageYears: 65 }), 'maintenance', 'remifentanil', LIB).rate.value, 0.25, '65 is not > 65');
  // obese (> 30% over IBW): ideal body weight (label 2.9)
  const obese = PT('obese_osa');
  assert.ok(100 * obese.weightKg / obese.ibwKg > 130);
  const ob = recommend(obese, 'maintenance', 'remifentanil', LIB);
  assert.equal(ob.scalar, 'IBW'); near(ob.weightUsedKg, obese.ibwKg, 0.1, 'IBW used');
  const both = recommend(PT('obese_osa', { ageYears: 70 }), 'induction', 'remifentanil', LIB);
  assert.equal(both.scalar, 'IBW'); assert.equal(both.rate.value, 0.25);
  assert.equal(recommend(p, 'maintenance', 'remifentanil', LIB).scalar, 'TBW', 'not obese: total body weight');
  assert.deepEqual([REMI.ceiling.value, REMI.ceiling.unit], [2, 'mcg/kg/min']);
  assert.equal(recommend(PT('healthy_adult', { allergies: ['remifentanil'] }), 'maintenance', 'remifentanil', LIB).locked, true);
  for (const reg of Object.values(REMI.regimens)) assert.ok(reg.sources.includes('S57'));
  assert.match(LIB.SOURCES.S57.verifiedVia, /DailyMed/); assert.match(LIB.SOURCES.S58.identifiers, /PMID 9009935/);
});

test('Engine rules: no premed start, no MAC, mask ventilation before the induction dose, bolus only at induction (initial dose) or maintenance, over ≥ 30 s when not intubated, 2-min repeat', () => {
  const p = PT('healthy_adult');
  const s0 = createSimulation({ patient: p, library: LIB, seed: 1 });
  const bolus = (extra = {}) => ({ drugId: 'remifentanil', kind: 'bolus', amount: 60, amountUnit: 'mcg', overSec: 60, ...extra });
  assert.match(s0.administer({ ...bolus(), regimenKey: 'induction' }).reasons[0], /not in the preoperative phase/);
  assert.match(s0.administer({ drugId: 'remifentanil', kind: 'infusion', rate: 0.5, rateUnit: 'mcg/kg/min', regimenKey: 'induction' }).reasons[0], /not in the preoperative phase/);
  const mac = createSimulation({ patient: p, library: LIB, seed: 1, plan: { mode: 'MAC', sedationTarget: 'moderate', steps: [] } }); mac.setPhase('sedation');
  assert.match(mac.administer({ ...bolus(), regimenKey: 'induction' }).reasons[0], /general anaesthesia only/);
  const s = createSimulation({ patient: p, library: LIB, seed: 1 }); toInduction(s);
  assert.match(s.action('stop_mask_ventilation').message, /Keep bag-mask ventilation active during induction/);
  s.state.airway.maskVentilation = false; // white-box: the engine block itself
  assert.match(s.administer({ ...bolus(), regimenKey: 'induction' }).reasons[0], /bag-mask ventilation/);
  assert.equal(s.action('mask_ventilate').ok, true);
  assert.match(s.administer({ ...bolus({ overSec: null }), regimenKey: 'induction' }).reasons[0], /over 30 to 60 s/);
  assert.match(s.administer({ ...bolus(), regimenKey: 'supplemental' }).reasons[0], /maintenance of general anaesthesia only/);
  assert.equal(s.administer({ ...bolus(), regimenKey: 'induction' }).ok, true, 'initial dose at induction over 60 s');
  const m = createSimulation({ patient: p, library: LIB, seed: 1 }); toMaintenance(m);
  assert.equal(m.administer({ ...bolus(), regimenKey: 'supplemental' }).ok, true, 'supplemental bolus in maintenance');
  for (let i = 0; i < 60; i++) m.step(1);
  const rep = m.administer({ ...bolus(), regimenKey: 'supplemental' });
  assert.equal(rep.ok, false, 'repeat within 2 min refused'); assert.match(rep.reasons.join(' '), /remifentanil/i);
  for (let i = 0; i < 61; i++) m.step(1);
  assert.equal(m.administer({ ...bolus(), regimenKey: 'supplemental' }).ok, true, 'allowed after 2 min');
  assert.equal(TIMING_CONFIG.REMIFENTANIL_REPEAT_MIN_SEC.value, 120); assert.deepEqual([...TIMING_CONFIG.REMIFENTANIL_REPEAT_MIN_SEC.sourceIds], ['S57']);
  assert.equal(m.setPhase('emergence').ok, true);
  for (let i = 0; i < 180; i++) m.step(1);
  assert.match(m.administer({ ...bolus(), regimenKey: 'supplemental' }).reasons[0], /maintenance of general anaesthesia only/);
  // a patient-specific Minto model is created from age, weight, height and sex
  const pk = createPkModel(REMI, p);
  assert.equal(pk.type, 'minto'); near(pk.params.lbm, jamesLbm(p.sex, p.weightKg, p.heightCm), 1e-9, 'James LBM');
  assert.ok(pk.ref.value > 0 && /steady-state Ce at default maintenance rate/.test(pk.ref.basis));
});

test('Example plan tiva_remi: label sequence, plan checks, and the warnings the label calls for', () => {
  const p = PT(TPL.patientId);
  const { plan, skipped } = buildPlan(TPL, p, LIB);
  assert.deepEqual(skipped, []);
  const S = plan.steps; const f = (pred) => S.find(pred);
  const load = f((s) => s.drugId === 'remifentanil' && s.kind === 'bolus');
  const indInf = f((s) => s.drugId === 'remifentanil' && s.kind === 'infusion' && s.phase === 'induction');
  const prop = f((s) => s.drugId === 'propofol' && s.kind === 'bolus');
  assert.ok(load.loading && load.overSec === 60 && load.amount === Math.round(p.weightKg * 10) / 10, 'initial dose 1 mcg/kg over 60 s');
  assert.equal(indInf.atSec, 60); assert.equal(indInf.afterLoadingOf, 'remifentanil'); assert.equal(indInf.rate, 0.5);
  assert.ok(load.atSec < prop.atSec && prop.atSec - load.atSec < 8 * 60, 'hypnotic within 8 min of the start (initial-dose condition)');
  assert.equal(f((s) => s.drugId === 'remifentanil' && s.phase === 'maintenance').rate, 0.25);
  assert.equal(f((s) => s.drugId === 'propofol' && s.kind === 'infusion').rate, 100, 'propofol above the 75 mcg/kg/min awareness threshold');
  const iFent = S.findIndex((s) => s.drugId === 'fentanyl'); const iStop = S.findIndex((s) => s.drugId === 'remifentanil' && s.kind === 'stop');
  assert.ok(iFent >= 0 && iFent < iStop && S[iFent].phase === 'emergence' && S[iStop].phase === 'emergence', 'longer-acting opioid before remifentanil stops');
  assert.ok(S.every((s) => s.timingRationale && s.timingRationale.text));
  const v = validatePlanTiming(plan, LIB); const by = (id) => v.find((x) => x.id === id);
  assert.equal(by('opioid_hypnotic').status, 'pass'); assert.match(by('opioid_hypnotic').message, /fentanyl lead does not apply/);
  assert.ok(!v.some((x) => x.id === 'loading_maintenance' && x.status === 'warn'), 'induction → maintenance rate change is not a loading pair');
  assert.equal(by('remifentanil_offset').status, 'pass');
  assert.ok(!v.some((x) => x.id === 'remifentanil_awareness'));
  // without the fentanyl: warning; propofol at 75: awareness warning
  const noAlt = { ...plan, steps: S.filter((s) => s.drugId !== 'fentanyl') };
  assert.equal(validatePlanTiming(noAlt, LIB).find((x) => x.id === 'remifentanil_offset').status, 'warn');
  const low = { ...plan, steps: S.map((s) => (s.drugId === 'propofol' && s.kind === 'infusion' ? { ...s, rate: 75 } : s)) };
  const aw = validatePlanTiming(low, LIB).find((x) => x.id === 'remifentanil_awareness');
  assert.equal(aw.status, 'warn'); assert.match(aw.message, /under 55 years/); assert.deepEqual(aw.sources, ['S57']);
  assert.equal(REMIFENTANIL_LABEL.AWARENESS_PROPOFOL_MAX_MCG_KG_MIN, 75);
});

test('tiva_remi guided run: completes; remifentanil Ce tracks the label rate; offset within minutes; live checks', () => {
  const p = PT(TPL.patientId);
  const { plan } = buildPlan(TPL, p, LIB);
  const sim = createSimulation({ patient: p, plan, seed: 1, library: LIB });
  const runner = createAutoRunner({ sim, mode: 'guided' }); runner.start();
  let surgeryAt = null; let maintCe = null; let stopAt = null; let ceAtStop = null; let halfAt = null;
  for (let s = 0; s < 7200 && ['running', 'paused'].includes(runner.state); s++) {
    if (runner.state === 'paused') { runner.resume(); continue; }
    const st = runner.current;
    if (st && st.id === 'start_surgery') { runner.clinicianAction('confirm_time_out'); runner.clinicianAction('acknowledge_depth_below_band'); }
    if (st && st.id === 'end_surgery' && (surgeryAt === null || sim.state.tSec - surgeryAt < 1500)) { /* 25 min of surgery */ } else if (st && st.gate) {
      const r = runner.approve(st.id); if (r.ok && st.id === 'start_surgery') surgeryAt = sim.state.tSec;
    }
    sim.step(1); runner.tick();
    const m = sim.models.remifentanil;
    if (surgeryAt !== null && sim.state.tSec - surgeryAt === 1200) maintCe = m.model.ce;
    if (stopAt === null && sim.state.drugs.remifentanil.infusionRate === 0 && sim.doseLog.some((d) => d.drugId === 'remifentanil' && d.kind === 'infusion')) { stopAt = sim.state.tSec; ceAtStop = m.model.ce; }
    if (stopAt !== null && halfAt === null && m.model.ce <= ceAtStop / 2) halfAt = sim.state.tSec;
  }
  assert.equal(runner.state, 'completed', runner.message);
  // 0.25 mcg/kg/min: label ≈ 2.5 ng/mL per 0.1 mcg/kg/min → about 6 ng/mL
  assert.ok(maintCe > 5 && maintCe < 7.5, `maintenance Ce ${maintCe}`);
  assert.ok(halfAt - stopAt >= 3 * 60 && halfAt - stopAt <= 6 * 60, `effect-site halved ${halfAt - stopAt} s after stop`);
  const doses = sim.state.log.filter((e) => e.kind === 'dose').map((e) => e.message);
  assert.ok(doses.some((d) => /^Remifentanil \d+(\.\d+)? mcg bolus over 1 min/.test(d)));
  assert.ok(!doses.some((d) => /BLOCKED/.test(d)), doses.filter((d) => /BLOCKED/.test(d)).join('; '));
  const live = liveTimingChecks(sim);
  assert.equal(live.find((x) => x.id === 'remifentanil_offset').status, 'pass');
  assert.ok(!live.some((x) => x.id === 'remifentanil_awareness'));
});

test('Live awareness check: remifentanil running with propofol ≤ 75 mcg/kg/min in a patient under 55 [S57]', () => {
  const sim = createSimulation({ patient: PT('healthy_adult'), library: LIB, seed: 1 }); toMaintenance(sim);
  assert.equal(sim.administer({ drugId: 'remifentanil', kind: 'infusion', rate: 0.25, rateUnit: 'mcg/kg/min', regimenKey: 'maintenance' }).ok, true);
  assert.equal(sim.administer({ drugId: 'propofol', kind: 'infusion', rate: 75, rateUnit: 'mcg/kg/min', regimenKey: 'maintenance' }).ok, true);
  sim.step(1);
  const c = liveTimingChecks(sim).find((x) => x.id === 'remifentanil_awareness');
  assert.equal(c.status, 'warn'); assert.match(c.message, /34-year-old/);
  const old = createSimulation({ patient: PT('healthy_adult', { ageYears: 60 }), library: LIB, seed: 1 }); toMaintenance(old);
  old.administer({ drugId: 'remifentanil', kind: 'infusion', rate: 0.125, rateUnit: 'mcg/kg/min', regimenKey: 'maintenance' });
  old.administer({ drugId: 'propofol', kind: 'infusion', rate: 75, rateUnit: 'mcg/kg/min', regimenKey: 'maintenance' }); old.step(1);
  assert.ok(!liveTimingChecks(old).some((x) => x.id === 'remifentanil_awareness'), 'label statement is for patients under 55');
});

test('IV fluids: every example plan runs lactated Ringer\'s maintenance at the simulator default from pre-op holding (GA) or the start of sedation (MAC)', () => {
  assert.equal(EXAMPLE_FLUID_DEFAULT_ML_H, FLUID_MODEL.MAINTENANCE_DEFAULT_ML_H);
  for (const tpl of EXAMPLE_PLANS) {
    const p = PT(tpl.patientId);
    const { plan } = buildPlan(tpl, p, LIB);
    const fl = plan.steps.filter((s) => s.kind === 'fluid');
    assert.equal(fl.length, 1, tpl.id);
    assert.deepEqual([fl[0].fluidId, fl[0].rate, fl[0].rateUnit, fl[0].atSec, fl[0].phase], ['lactated_ringers', FLUID_MODEL.MAINTENANCE_DEFAULT_ML_H, 'mL/h', 0, tpl.mode === 'MAC' ? 'sedation' : 'premed'], tpl.id);
    assert.match(fl[0].timingRationale.text, /Maintenance crystalloid/, tpl.id);
    assert.ok(fl[0].timingRationale.sources.includes('S47'), tpl.id);
    const sim = createSimulation({ patient: p, plan, seed: 1, library: LIB });
    const runner = createAutoRunner({ sim, mode: 'full' }); runner.start();
    for (let s = 0; s < 900 && runner.state === 'running'; s++) { sim.step(1); runner.tick(); }
    assert.ok(sim.state.log.some((e) => /^Maintenance infusion Lactated Ringer's 100 mL\/h/.test(e.message)), `${tpl.id}: maintenance fluid started`);
  }
});
