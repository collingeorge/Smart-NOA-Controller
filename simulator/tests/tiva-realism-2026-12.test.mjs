// TIVA example (MH-susceptible patient) after the 2026-12 realism review: aligned with the opioid-based technique
// template. EDUCATIONAL SIMULATION — fictional patients — not a medical device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultLibrary } from '../engine/library.js';
import { derivePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { createAutoRunner } from '../engine/autorun.js';

const LIB = getDefaultLibrary();
const TPL = EXAMPLE_PLANS.find((p) => p.id === 'tiva_mh');
const PT = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === TPL.patientId).patient, { library: LIB });
const built = () => buildPlan(TPL, PT, LIB);
const find = (steps, phase, drugId, kind) => steps.find((s) => s.phase === phase && s.drugId === drugId && (!kind || s.kind === kind));

test('TIVA example plan: premedication, induction order, maintenance analgesia and PONV prophylaxis', () => {
  const { plan, skipped } = built();
  assert.deepEqual(skipped, [], 'no step skipped (nothing locked for this patient)');
  const S = plan.steps;
  const mid = find(S, 'premed', 'midazolam', 'bolus');
  assert.ok(mid && mid.amount >= 1 && mid.amount <= 2.5, 'midazolam premedication within the label initial IV titration (1–2.5 mg) [S17]');
  assert.ok(find(S, 'induction', 'dexamethasone', 'bolus'), 'dexamethasone at induction (PONV history)');
  assert.ok(find(S, 'emergence', 'ondansetron', 'bolus'), 'ondansetron at the end of surgery');
  const lido = find(S, 'induction', 'lidocaine', 'bolus'); const prop = find(S, 'induction', 'propofol', 'bolus');
  const fent = find(S, 'induction', 'fentanyl', 'bolus'); const roc = find(S, 'induction', 'rocuronium', 'bolus');
  assert.equal(lido.regimenKey, 'pretreatment'); assert.equal(lido.amount, 10, 'lidocaine 10 mg = 1 mL of 1% (label) [S11]');
  assert.ok(lido.timingRationale.sources.includes('S11'));
  assert.ok(fent.atSec < lido.atSec && lido.atSec < prop.atSec && prop.atSec < roc.atSec, 'fentanyl → lidocaine → propofol → rocuronium');
  assert.equal(prop.atSec - lido.atSec, 10, 'lidocaine immediately before propofol (10 s, convention)');
  const inc = find(S, 'maintenance', 'fentanyl', 'bolus');
  assert.ok(inc && inc.amount >= 25 && inc.amount <= 100, 'fentanyl increment within the label 25–100 mcg [S13]');
  assert.match(inc.timingRationale.text, /when indicated by response/); assert.deepEqual([...inc.timingRationale.sources], ['S13']);
  assert.ok(find(S, 'maintenance', 'propofol', 'infusion'), 'propofol infusion is the maintenance hypnotic');
  assert.ok(!find(S, 'maintenance', 'rocuronium'), 'no clock-timed rocuronium top-up: response-guided (TOF), left to the clinician [S12]');
  for (const id of ['sevoflurane', 'desflurane', 'isoflurane', 'succinylcholine']) assert.ok(!S.some((s) => s.drugId === id), `no ${id} (MH-susceptible)`);
});

test('TIVA guided run (maintenance confirmed promptly): lidocaine given just before propofol, the increment runs, case completes', () => {
  const { plan } = built();
  const sim = createSimulation({ patient: PT, plan, seed: 1, library: LIB });
  const runner = createAutoRunner({ sim, mode: 'guided' }); runner.start();
  let surgeryAt = null;
  for (let s = 0; s < 7200 && ['running', 'paused'].includes(runner.state); s++) {
    if (runner.state === 'paused') break;
    const st = runner.current;
    if (st && st.id === 'start_surgery') { runner.clinicianAction('confirm_time_out'); runner.clinicianAction('acknowledge_depth_below_band'); }
    if (st && st.id === 'end_surgery' && (surgeryAt === null || sim.state.tSec - surgeryAt < 1200)) { /* 20 min of surgery */ } else if (st && st.gate) {
      const r = runner.approve(st.id); if (r.ok && st.id === 'start_surgery') surgeryAt = sim.state.tSec;
    }
    sim.step(1); runner.tick();
  }
  const doses = sim.state.log.filter((e) => e.kind === 'dose').map((e) => ({ t: e.tSec, m: e.message }));
  const at = (re) => (doses.find((d) => re.test(d.m)) || {}).t;
  const tL = at(/^Lidocaine \(IV\) 10 mg/); const tP = at(/^Propofol \d+(\.\d+)? mg bolus/);
  assert.ok(Number.isFinite(tL) && Number.isFinite(tP) && tP - tL === 10, `lidocaine 10 s before the propofol bolus (${tL}, ${tP})`);
  assert.ok(doses.some((d) => /^Midazolam /.test(d.m)), 'midazolam given');
  assert.ok(doses.filter((d) => /^Fentanyl /.test(d.m)).length >= 2, 'induction fentanyl and the maintenance increment');
  assert.equal(runner.state, 'completed', `case completes (${runner.message})`);
});
