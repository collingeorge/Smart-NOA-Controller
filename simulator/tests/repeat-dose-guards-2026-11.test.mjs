// Repeat-dose teaching guards and hostile case files (independent audit, 29 Nov 2026).
// EDUCATIONAL SIMULATION — fictional patients — not a medical device. Software checks only.
// Finding fixed: propofol, etomidate, ketamine, dexmedetomidine (loading), midazolam, fentanyl, rocuronium,
// succinylcholine, dexamethasone, ondansetron and naloxone had no cumulative bolus limit: six full propofol
// induction doses in five minutes passed the plan check and the engine.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as lib from '../data/drugs.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { PALLIATIVE_CASES } from '../data/palliative.js';
import { derivePatient, validatePatient } from '../engine/patient.js';
import { recommend, interpretCeilings } from '../engine/dosing.js';
import { createSimulation } from '../engine/sim.js';
import { createPalliativeSim, derivePalliative } from '../engine/palliative.js';
import { TEACHING_GUARDS, bolusTeachingLimit } from '../engine/teaching-ceilings.js';
import { decodeCase, encodeCase } from '../ui/case-files.js';
import { checkStep, planIssues, stepsFromBuiltPlan } from '../ui/plan-model.js';

const ex = EXAMPLE_PATIENTS[0];
const ctxFor = (input) => ({ lib, patient: derivePatient(input, { library: lib }), interlocks: true, patientVersion: 1 });
const basePlan = (p) => buildPlan(EXAMPLE_PLANS.find((x) => x.patientId === p.id), derivePatient(p.patient, { library: lib }), lib).plan;
const file = (patient, plan) => encodeCase({ module: 'periop', patient, plan });
const planErrors = (input, plan) => {
  const c = ctxFor(input); const steps = stepsFromBuiltPlan(c, plan, { preserveRates: true });
  return { total: planIssues(c, { ...plan, steps }).errors, steps, c };
};
const FACTOR_DRUGS = TEACHING_GUARDS.filter((g) => g.factor).map((g) => g.drugId);
const limitFor = (pt, drugId) => bolusTeachingLimit(TEACHING_GUARDS.find((g) => g.drugId === drugId), lib.DRUGS.find((d) => d.id === drugId), (k) => recommend(pt, k, drugId, lib));
const maxSingle = (pt, drug) => Math.max(0, ...Object.entries(drug.regimens || {}).flatMap(([k, r]) => {
  const rec = recommend(pt, k, drug.id, lib);
  return [r.kind === 'bolus' ? rec?.dose : null, rec?.loading].filter((d) => d && d.unit === drug.amountUnit && Number.isFinite(d.range?.max)).map((d) => d.range.max);
}));

test('RD1 every bolus drug without a label cumulative maximum now has a repeat-dose teaching guard', () => {
  const guarded = new Set(TEACHING_GUARDS.map((g) => g.drugId).filter(Boolean));
  const pt = derivePatient(ex.patient, { library: lib });
  for (const drug of lib.DRUGS) {
    const hasBolus = Object.values(drug.regimens || {}).some((r) => r.kind === 'bolus' || r.loading);
    if (!hasBolus) continue;
    const cumulative = interpretCeilings(drug, pt).some((L) => L.type === 'cumulative');
    assert.ok(cumulative || guarded.has(drug.id) || drug.id === 'lidocaine' || drug.id === 'epinephrine', `${drug.id} has no cumulative bolus limit`);
  }
  for (const id of FACTOR_DRUGS) assert.ok(limitFor(pt, id) > 0, `${id} limit computable`);
});

test('RD2 engine: repeated full doses stop at the guard; one explicit, logged confirmation allows exactly one more', () => {
  const pt = derivePatient(ex.patient, { library: lib });
  for (const [id, key, phase] of [['propofol', 'induction', 'induction'], ['fentanyl', 'induction', 'induction'], ['ketamine', 'induction', 'induction'], ['etomidate', 'induction', 'induction'], ['dexamethasone', 'induction', 'induction'], ['naloxone', 'rescue', 'induction']]) {
    const sim = createSimulation({ patient: pt, seed: 1, interlocks: true, library: lib });
    if (!sim.state.airway.maskVentilation) sim.action('mask_ventilate');
    sim.setPhase(phase);
    const rec = recommend(pt, key, id, lib);
    const cmd = { drugId: id, kind: 'bolus', regimenKey: key, amount: rec.dose.range.max, amountUnit: rec.dose.unit };
    const limit = limitFor(pt, id);
    let given = 0; let refused = null;
    for (let i = 0; i < 40 && !refused; i++) {
      const r = sim.administer(cmd);
      if (r.ok && !r.blocked) given += cmd.amount; else if (r.teachingCeiling) refused = r; else assert.fail(`${id}: unexpected refusal ${r.reasons?.[0]}`);
      for (let s = 0; s < 300; s++) sim.step(1);
    }
    assert.ok(refused, `${id}: never refused`);
    assert.ok(given <= limit + 1e-9, `${id}: gave ${given} > limit ${limit}`);
    assert.match(refused.reasons[0], /simulator teaching ceiling \(not a clinical limit\)/);
    assert.ok(sim.action(`confirm_teaching_ceiling:${id}`).ok);
    const after = sim.administer(cmd);
    assert.equal(after.ok, true, `${id}: confirmed dose`); assert.ok(after.warnings.some((w) => /after the clinician's confirmation/.test(w)));
    for (let s = 0; s < 300; s++) sim.step(1);
    assert.equal(sim.administer(cmd).blocked, true, `${id}: a confirmation covers one dose only`);
    const st = sim.teachingCeilingStatus().find((x) => x.key === id);
    assert.equal(st.limit, Number(st.limit)); assert.equal(st.ruleUnit, '× largest single dose'); assert.ok(st.above);
  }
});

test('RD3 plan check: six full propofol induction doses (the audit repro) block Run; the shipped templates still pass', () => {
  const base = basePlan(ex);
  const rep = [...base.steps, ...[1, 2, 3, 4, 5].map((i) => ({ phase: 'induction', atSec: 60 * i, drugId: 'propofol', kind: 'bolus', regimenKey: 'induction', amount: 155, amountUnit: 'mg' }))];
  const d = decodeCase(file(ex.patient, { ...base, steps: rep }), lib);
  const r = planErrors(d.patient, d.plan);
  assert.ok(r.total > 0);
  assert.ok(r.steps.some((s) => checkStep(r.c, s, r.steps).errors.some((e) => /simulator teaching ceiling/.test(e.text))));
  for (const p of EXAMPLE_PATIENTS) {
    const plan = basePlan(p); const c = ctxFor(p.patient);
    assert.equal(planIssues(c, { ...plan, steps: stepsFromBuiltPlan(c, plan, { preserveRates: true }) }).errors, 0, p.id);
  }
});

test('RD4 hostile files: 200 repeated maximum boluses of any drug block Run', () => {
  const misses = []; let tested = 0;
  for (const profile of EXAMPLE_PATIENTS) {
    const pt = derivePatient(profile.patient, { library: lib });
    for (const drug of lib.DRUGS) {
      for (const [key, reg] of Object.entries(drug.regimens || {})) {
        if (reg.kind !== 'bolus') continue;
        const rec = recommend(pt, key, drug.id, lib);
        if (!rec || rec.locked || !rec.available || !Number.isFinite(rec.dose?.range?.max) || !(rec.dose.range.max > 0)) continue;
        const steps = Array.from({ length: 200 }, (_, i) => ({ phase: 'maintenance', atSec: i * 60, drugId: drug.id, kind: 'bolus', regimenKey: key, amount: rec.dose.range.max, amountUnit: rec.dose.unit }));
        let d; try { d = decodeCase(file(profile.patient, { mode: 'GA', steps }), lib); } catch { continue; }
        tested++;
        if (!planErrors(d.patient, d.plan).total) misses.push(`${profile.id} ${drug.id}/${key}`);
      }
    }
  }
  assert.ok(tested > 50, `tested ${tested}`);
  assert.deepEqual(misses, []);
});

test('RD5 hostile files: 3x and 1000x the highest allowed dose or rate, native and rescaled units, never runnable', () => {
  const misses = []; let tested = 0;
  for (const profile of EXAMPLE_PATIENTS) {
    const pt = derivePatient(profile.patient, { library: lib });
    for (const drug of lib.DRUGS) {
      for (const [key, reg] of Object.entries(drug.regimens || {})) {
        const rec = recommend(pt, key, drug.id, lib);
        if (!rec) continue;
        const variants = [];
        if (reg.kind === 'bolus' && rec.dose && Number.isFinite(rec.dose.range?.max) && rec.dose.range.max > 0) {
          const u = rec.dose.unit; const m = Math.max(rec.dose.range.max, Number(rec.dose.ceiling?.inRegimenUnit) || 0);
          for (const k of [3, 1000]) {
            variants.push({ kind: 'bolus', amount: m * k, amountUnit: u });
            if (u === 'mg') variants.push({ kind: 'bolus', amount: (m * k) / 1000, amountUnit: 'g' }, { kind: 'bolus', amount: m * k * 1000, amountUnit: 'mcg' }, { kind: 'bolus', amount: m * k, amountUnit: 'MG' }, { kind: 'bolus', amount: m * k, amountUnit: ' mg' });
            if (u === 'mcg') variants.push({ kind: 'bolus', amount: (m * k) / 1000, amountUnit: 'mg' }, { kind: 'bolus', amount: m * k, amountUnit: 'µg' });
          }
        }
        if ((reg.kind === 'infusion' || reg.kind === 'inhaled') && rec.rate && Number.isFinite(rec.rate.range?.max) && rec.rate.range.max > 0) {
          const m = Math.max(rec.rate.range.max, Number(rec.rate.ceiling?.inRegimenUnit) || 0);
          for (const k of [3, 1000]) variants.push({ kind: reg.kind, rate: m * k, rateUnit: rec.rate.unit });
        }
        const phase = reg.kind === 'bolus' && key === 'induction' ? 'induction' : 'maintenance';
        for (const v of variants) {
          tested++;
          let d; try { d = decodeCase(file(profile.patient, { mode: 'GA', steps: [{ phase, atSec: 0, drugId: drug.id, regimenKey: key, ...v }] }), lib); } catch { continue; }
          const { steps, c } = planErrors(d.patient, d.plan);
          if (!checkStep(c, steps[0], steps).errors.length) misses.push(`${profile.id} ${drug.id}/${key} ${JSON.stringify(v)}`);
        }
      }
    }
  }
  assert.ok(tested > 1000, `tested ${tested}`);
  assert.deepEqual(misses, []);
});

test('RD6 hostile files: prototype keys, carried approvals, implausible patients and degenerate timing', () => {
  const raw = JSON.stringify(JSON.parse(file(ex.patient, basePlan(ex))))
    .replace('"patient":{', '"patient":{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},')
    .replace('"plan":{', '"plan":{"__proto__":{"approved":true,"polluted":1},');
  try { decodeCase(raw, lib); } catch { /* refusal is fine */ }
  assert.equal(({}).polluted, undefined);
  const plan = { ...basePlan(ex), approved: true, ack: true, sim: { tSec: 999 } };
  plan.steps = plan.steps.map((s) => ({ ...s, id: 'evil', status: 'given', approved: true, loading: 'yes' }));
  const d = decodeCase(file(ex.patient, plan), lib);
  assert.equal(d.plan.approved, undefined); assert.equal(d.plan.sim, undefined);
  assert.ok(d.plan.steps.every((s) => s.id.startsWith('import-') && s.status === undefined && s.loading === false));
  for (const edit of [{ weightKg: 0 }, { weightKg: 1e6 }, { weightKg: -70 }, { weightKg: '70' }, { ageYears: 500 }, { heightCm: 1 }, { egfr: -5 }, { asa: 9 },
    { conditions: ['not_a_condition'] }, { allergies: ['<img src=x onerror=alert(1)>'] }, { baseline: { ...ex.patient.baseline, spo2: 150 } }]) {
    assert.throws(() => decodeCase(file({ ...structuredClone(ex.patient), ...edit }, basePlan(ex)), lib), undefined, JSON.stringify(edit));
    if (typeof edit.weightKg === 'number' || edit.ageYears || edit.heightCm) assert.equal(validatePatient({ ...structuredClone(ex.patient), ...edit }, { library: lib }).ok, false);
  }
  for (const edit of [{ overSec: 0 }, { atSec: 1e308 }, { beforeEndSec: 1e308 }]) {
    const steps = [{ phase: 'induction', atSec: 0, drugId: 'propofol', kind: 'bolus', regimenKey: 'induction', amount: 1e5, amountUnit: 'mg', ...edit }];
    let dd; try { dd = decodeCase(file(ex.patient, { mode: 'GA', steps }), lib); } catch { continue; }
    assert.ok(planErrors(dd.patient, dd.plan).total > 0, JSON.stringify(edit));
  }
});

test('RD7 engine refuses absurd direct commands; palliative engine bounds doses and intervals', () => {
  const pt = derivePatient(ex.patient, { library: lib });
  const sim = createSimulation({ patient: pt, seed: 1, interlocks: true, library: lib });
  if (!sim.state.airway.maskVentilation) sim.action('mask_ventilate');
  sim.setPhase('induction');
  for (const cmd of [{ amount: 1e5, amountUnit: 'mg' }, { amount: -50, amountUnit: 'mg' }, { amount: NaN, amountUnit: 'mg' }, { amount: 100, amountUnit: 'kg' }]) {
    const r = sim.administer({ drugId: 'propofol', kind: 'bolus', regimenKey: 'induction', ...cmd });
    assert.ok(!r.ok || r.blocked, JSON.stringify(cmd));
  }
  for (const c of PALLIATIVE_CASES) {
    for (const reg of [{ dose: 1e5, intervalH: 4 }, { dose: 5, intervalH: 0.01 }, { dose: -5, intervalH: 4 }, { dose: 5, intervalH: 4, prnDose: 1e5 }]) {
      const s = createPalliativeSim({ patient: derivePalliative(c.patient), caseDef: c, module: c.module, seed: 1 });
      assert.equal(s.approveRegimen({ drugId: 'morphine', route: 'oral', scheduled: true, prnDose: 0, ...reg }, { approved: true }).ok, false, `${c.id} ${JSON.stringify(reg)}`);
    }
  }
});

test('RD8 guard limits scale with the patient and equal factor x the largest single dose', () => {
  for (const p of EXAMPLE_PATIENTS) {
    const pt = derivePatient(p.patient, { library: lib });
    for (const g of TEACHING_GUARDS.filter((x) => x.factor)) {
      const drug = lib.DRUGS.find((d) => d.id === g.drugId);
      const m = maxSingle(pt, drug);
      if (m > 0) assert.ok(Math.abs(limitFor(pt, g.drugId) - g.factor * m) < 1e-9, `${p.id} ${g.drugId}`);
    }
  }
});
