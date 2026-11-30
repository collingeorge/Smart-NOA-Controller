import assert from 'node:assert/strict';
import test from 'node:test';
import * as lib from '../data/drugs.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { PALLIATIVE_CASES } from '../data/palliative.js';
import { derivePatient } from '../engine/patient.js';
import { decodeCase, encodeCase } from '../ui/case-files.js';
import { checkStep, planIssues, stepsFromBuiltPlan } from '../ui/plan-model.js';

const example = EXAMPLE_PATIENTS[0];
const patient = derivePatient(example.patient, { library: lib });
const ctx = { lib, patient, interlocks: true, patientVersion: 1 };
const setup = {
  module: 'periop',
  patient: example.patient,
  plan: buildPlan(EXAMPLE_PLANS.find((item) => item.patientId === example.id), patient, lib).plan,
};

test('the two assessment cases build valid plans and survive a case-file round trip', () => {
  for (const id of ['prophylaxis_allergy', 'difficult_airway_osa']) {
    const exCase = EXAMPLE_PATIENTS.find((item) => item.id === id);
    const exPatient = derivePatient(exCase.patient, { library: lib });
    const context = { ...ctx, patient: exPatient };
    const built = buildPlan(EXAMPLE_PLANS.find((item) => item.patientId === id), exPatient, lib).plan;
    const { plan } = decodeCase(encodeCase({ module: 'periop', patient: exCase.patient, plan: built }), lib);
    assert.equal(planIssues(context, { ...plan, steps: stepsFromBuiltPlan(context, plan, { preserveRates: true }) }).errors, 0, id);
    assert.ok(exCase.objective);
    if (id === 'prophylaxis_allergy') {
      assert.equal(plan.steps.find(({ kind }) => kind === 'antibiotic').drugId, 'clindamycin');
    } else {
      assert.equal(plan.mode, 'MAC');
      assert.equal(exCase.patient.airway.difficultHistory, true);
    }
  }
});

test('a perioperative example round trips with timing and units and remains runnable through the plan checks', () => {
  const { plan, patient: input } = decodeCase(encodeCase(setup), lib);
  assert.deepEqual(input, example.patient);
  assert.equal(plan.steps.length, setup.plan.steps.length);
  assert.deepEqual(plan.steps.map(({ atSec, amount, amountUnit, rate, rateUnit, overSec }) => [atSec, amount, amountUnit, rate, rateUnit, overSec]),
    setup.plan.steps.map(({ atSec, amount, amountUnit, rate, rateUnit, overSec }) => [atSec, amount, amountUnit, rate, rateUnit, overSec]));
  assert.equal(planIssues(ctx, { ...plan, steps: stepsFromBuiltPlan(ctx, plan) }).errors, 0);
});

test('an imported editable dose still goes through the normal plan guard', () => {
  const bad = structuredClone(setup);
  const step = { phase: 'induction', kind: 'bolus', drugId: 'lidocaine', regimenKey: 'induction',
    amount: 1e8, amountUnit: 'mg', atSec: 0, overSec: 600 };
  bad.plan.steps.push(step);
  const { plan } = decodeCase(encodeCase(bad), lib);
  assert.ok(planIssues(ctx, { ...plan, steps: stepsFromBuiltPlan(ctx, plan) }).errors > 0);
  step.drugId = 'unknown';
  assert.throws(() => decodeCase(encodeCase(bad), lib), /Plan step/);
});

test('imported excessive doses, rates and incompatible regimens block Run', () => {
  for (const step of [
    { kind: 'bolus', regimenKey: 'induction', amount: 1e6, amountUnit: 'mg' },
    { kind: 'bolus', regimenKey: 'maintenance', amount: 100, amountUnit: 'mg' },
    { kind: 'infusion', regimenKey: 'maintenance', rate: 1e6, rateUnit: 'mcg/kg/min' },
  ]) {
    const bad = structuredClone(setup);
    bad.plan.steps.push({ phase: 'induction', drugId: 'propofol', atSec: 0, ...step });
    const { plan } = decodeCase(encodeCase(bad), lib);
    const steps = stepsFromBuiltPlan(ctx, plan, { preserveRates: true });
    assert.ok(planIssues(ctx, { ...plan, steps }).errors > 0, JSON.stringify(step));
  }
});

test('palliative setup preserves its scenario and discards imported approval and runtime state', () => {
  for (const module of ['pain', 'eol']) {
    const palCase = PALLIATIVE_CASES.find((item) => item.module === module);
    const text = encodeCase({ module, exampleId: palCase.id, patient: palCase.patient,
      plan: { ...palCase.plan, ack: true, sim: { playing: true } } });
    const result = decodeCase(text, lib);
    assert.equal(result.exampleId, palCase.id);
    assert.equal(result.plan.ack, false);
    assert.equal(result.plan.sim, undefined);
  }
});

test('edited perioperative files are refused across patient and comorbidity combinations', () => {
  const edits = [
    { kind: 'bolus', amount: 1e6, amountUnit: 'mg' },
    { kind: 'bolus', amount: 1, amountUnit: 'mL' },
    { kind: 'infusion', rate: 1e6, rateUnit: 'mcg/kg/min' },
    { kind: 'infusion', rate: 1, rateUnit: 'mL/s' },
    { kind: 'bolus', amount: 1, amountUnit: 'mg', regimenKey: 'maintenance' },
    { kind: 'bolus', amount: 1, amountUnit: 'mg', allergy: true },
    { kind: 'bolus', amount: '100', amountUnit: 'mg', invalidFile: true },
    { kind: 'bolus', amount: -1, amountUnit: 'mg', invalidFile: true },
    { kind: 'bolus', amount: 1, amountUnit: 'mg', atSec: -1, invalidFile: true },
  ];
  for (const profile of EXAMPLE_PATIENTS) {
    for (const addedConditions of [[], ['osa'], ['cad'], ['osa', 'cad']]) {
      for (const { allergy, invalidFile, ...edit } of edits) {
        const input = structuredClone(profile.patient);
        input.conditions = [...new Set([...input.conditions, ...addedConditions])];
        if (allergy) input.allergies.push('propofol');
        const step = { phase: 'induction', drugId: 'propofol', atSec: 0,
          regimenKey: edit.kind === 'infusion' ? 'maintenance' : 'induction', ...edit };
        const source = encodeCase({ module: 'periop', patient: input, plan: { mode: 'GA', approved: true, steps: [step] } });
        if (invalidFile) {
          assert.throws(() => decodeCase(source, lib), /Plan step 1/);
          continue;
        }
        const { plan, patient: imported } = decodeCase(source, lib);
        assert.equal(plan.approved, undefined);
        const context = { ...ctx, patient: derivePatient(imported, { library: lib }) };
        const steps = stepsFromBuiltPlan(context, plan, { preserveRates: true });
        const result = checkStep(context, steps[0], steps);
        assert.ok(result.errors.length, JSON.stringify({ profile: profile.id, addedConditions, edit }));
      }
    }
  }
});

test('unrecognized formats, incomplete patients and excessive step counts are refused', () => {
  assert.throws(() => decodeCase('{}', lib), /supported Smart NOA/);
  assert.throws(() => decodeCase(encodeCase({ ...setup, patient: {} }), lib), /invalid/);
  assert.throws(() => decodeCase(encodeCase({ ...setup, plan: { mode: 'GA', steps: Array(201).fill(setup.plan.steps[0]) } }), lib), /200/);
});

test('an imported antibiotic above the prophylaxis maximum blocks Run', () => {
  const bad = structuredClone(setup);
  bad.plan.steps.push({ phase: 'premed', drugId: 'cefazolin', kind: 'antibiotic',
    regimenKey: 'prophylaxis', atSec: 0, amount: 1e6, amountUnit: 'mg' });
  const { plan } = decodeCase(encodeCase(bad), lib);
  const steps = stepsFromBuiltPlan(ctx, plan, { preserveRates: true });
  assert.match(checkStep(ctx, steps.at(-1), steps).errors[0].text, /prophylaxis maximum/);
});

test('import review blocks relabeled medications and unsupported routes or fluid units', () => {
  for (const step of [
    { kind: 'fluid_bolus', drugId: 'propofol', amount: 250, amountUnit: 'mL' },
    { kind: 'bolus', drugId: 'cefazolin', amount: 2000, amountUnit: 'mg' },
    { kind: 'antibiotic', drugId: 'cefazolin', route: 'IM', amount: 2000, amountUnit: 'mg' },
    { kind: 'bolus', drugId: 'propofol', route: 'IM', regimenKey: 'induction', amount: 124, amountUnit: 'mg' },
    { kind: 'fluid_bolus', drugId: lib.FLUIDS[0].id, amount: 250, amountUnit: 'L' },
  ]) {
    const planInput = { mode: 'GA', steps: [{ phase: 'induction', atSec: 0, ...step }] };
    const { plan } = decodeCase(encodeCase({ ...setup, plan: planInput }), lib);
    const steps = stepsFromBuiltPlan(ctx, plan, { preserveRates: true });
    assert.ok(checkStep(ctx, steps[0], steps).errors.length, JSON.stringify(step));
  }
});

test('imported repeated boluses count toward the same ceiling across dose units', () => {
  const steps = [0, 60, 120].map((atSec) => ({
    phase: 'maintenance', drugId: 'phenylephrine', kind: 'bolus', regimenKey: 'rescue',
    atSec, amount: atSec === 0 ? 100 : 0.1, amountUnit: atSec === 0 ? 'mcg' : 'mg',
  }));
  const { plan } = decodeCase(encodeCase({ ...setup, plan: { mode: 'GA', steps } }), lib);
  const imported = stepsFromBuiltPlan(ctx, plan, { preserveRates: true });
  assert.match(checkStep(ctx, imported[0], imported).errors.map(({ text }) => text).join('\n'), /planned total 300 mcg/);
});

test('custom imported conditions and allergies block contraindicated steps in multi-drug plans', () => {
  const cases = [
    { conditions: ['mh_susceptible'], allergies: [], blocked: 'sevoflurane',
      step: { kind: 'inhaled', rate: 1, rateUnit: '%', phase: 'maintenance', regimenKey: 'maintenance' } },
    { conditions: ['osa', 'cad'], allergies: ['propofol'], blocked: 'propofol',
      step: { kind: 'bolus', amount: 50, amountUnit: 'mg', phase: 'induction', regimenKey: 'induction' } },
    { conditions: ['diabetes', 'copd'], allergies: ['beta_lactam_severe'], blocked: 'cefazolin',
      step: { kind: 'antibiotic', amount: 2000, amountUnit: 'mg', phase: 'premed', regimenKey: 'prophylaxis' } },
  ];
  for (const { conditions, allergies, blocked, step } of cases) {
    const bad = structuredClone(setup);
    Object.assign(bad.patient, { conditions, allergies });
    bad.plan.steps.push({ ...step, drugId: blocked, atSec: 0 });
    const { plan, patient: input } = decodeCase(encodeCase(bad), lib);
    const context = { ...ctx, patient: derivePatient(input, { library: lib }) };
    const steps = stepsFromBuiltPlan(context, plan, { preserveRates: true });
    assert.match(checkStep(context, steps.at(-1), steps).errors.map(({ text }) => text).join('\n'), /Locked for this patient/, blocked);
  }
});
