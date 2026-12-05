// Guided mode: a gate left waiting past its timeout pauses ONCE (2026-12). Before this change the timeout only
// posted a banner while the clock ran on (seen in a visible-browser click-through: a MAC case waiting for the WHO
// time out ran to 5 h of simulated time at 60x). The pause must never act: no drug, no rate change, no phase
// change, no gate approval, no clinician item confirmed, no alarm acknowledged.
// EDUCATIONAL SIMULATION — fictional patients — not a medical device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultLibrary } from '../engine/library.js';
import { derivePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { createAutoRunner, pauseAction } from '../engine/autorun.js';
import { AUTORUN_CONFIG } from '../engine/autorun-config.js';

const LIB = getDefaultLibrary();
const MAC = EXAMPLE_PLANS.filter((p) => p.mode === 'MAC');
const GA = EXAMPLE_PLANS.filter((p) => p.mode === 'GA');

function setup(tpl, { seed = 1, mode = 'guided' } = {}) {
  const pt = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === tpl.patientId).patient, { library: LIB });
  const { plan } = buildPlan(tpl, pt, LIB);
  const sim = createSimulation({ patient: pt, plan, seed, library: LIB });
  const runner = createAutoRunner({ sim, mode });
  return { sim, runner };
}
function spy(sim, runner) {
  const calls = [];
  for (const k of ['administer', 'action', 'setPhase', 'setVentilator', 'setVentMode', 'approveVentProposal']) {
    if (typeof sim[k] !== 'function') continue;
    const f = sim[k].bind(sim); sim[k] = (...a) => { calls.push(k); return f(...a); };
  }
  for (const k of ['approve', 'clinicianAction', '_execute', 'takeOver']) {
    const f = runner[k].bind(runner); runner[k] = (...a) => { calls.push(`runner.${k}`); return f(...a); };
  }
  return calls;
}

test('MAC guided, WHO time out never confirmed: one pause exactly at the "Start procedure" timeout; it acts on nothing; Resume keeps waiting; not repeated', () => {
  const limit = AUTORUN_CONFIG.SEDATION_TARGET_TIMEOUT_SEC.value;
  for (const tpl of MAC) for (const seed of [1, 2, 3]) {
    const { sim, runner } = setup(tpl, { seed }); runner.start();
    let enteredAt = null; let pausedAt = null; let calls = null; let resumed = 0;
    for (let s = 0; s < 4 * limit; s++) {
      const st = runner.current;
      if (runner.state === 'paused') {
        assert.ok(runner.pauseReasons.every((r) => r.kind === 'gate_timeout'), `${tpl.id}/${seed}: only the timeout pause (${runner.pauseReasons.map((r) => r.kind)})`);
        if (pausedAt === null) {
          pausedAt = sim.state.tSec;
          assert.deepEqual(calls, [], `${tpl.id}/${seed}: the pause called nothing that acts`);
          const r = runner.pauseReasons[0];
          assert.equal(r.item, 'start_procedure'); assert.match(r.message, /WHO Surgical Safety Checklist/);
          assert.match(pauseAction(r), /Nothing has been given, changed or confirmed/);
          assert.equal(runner.current.id, 'start_procedure', 'still at the gate');
          assert.ok(!sim.state.log.some((e) => /time out confirmed/i.test(e.message)), 'time out not confirmed by the pause');
        }
        assert.equal(runner.resume().ok, true); resumed += 1; continue;
      }
      if (runner.state !== 'running') break;
      if (st && st.id === 'start_procedure' && enteredAt === null) { enteredAt = sim.state.tSec; calls = spy(sim, runner); }
      else if (st && st.gate && st.id !== 'start_procedure') runner.approve(st.id);
      if (calls) calls.length = 0;
      sim.step(1); runner.tick();
    }
    assert.ok(enteredAt !== null, `${tpl.id}/${seed}: reached Start procedure`);
    assert.ok(pausedAt !== null, `${tpl.id}/${seed}: paused`);
    assert.ok(Math.abs(pausedAt - enteredAt - limit) <= 1, `${tpl.id}/${seed}: paused at the timeout (${pausedAt - enteredAt} s)`);
    assert.equal(resumed, 1, `${tpl.id}/${seed}: paused once only`);
    assert.equal(runner.prompts.filter((p) => p.kind === 'gate_timeout').length, 1);
    assert.equal(runner.current.id, 'start_procedure', 'still waiting for the clinician');
    assert.equal(runner.state, 'running');
  }
});

test('MAC guided with the clinician items done: no timeout pause, procedure starts', () => {
  for (const tpl of MAC) {
    const { sim, runner } = setup(tpl); runner.start();
    for (let s = 0; s < 3600 && runner.state === 'running'; s++) {
      const st = runner.current;
      if (st && st.id === 'start_procedure') {
        runner.clinicianAction('confirm_time_out'); runner.clinicianAction('give_prophylaxis');
        if (runner.approve('start_procedure').ok) break;
        runner.clinicianAction('acknowledge_sedation_below_target');
      } else if (st && st.gate) runner.approve(st.id);
      sim.step(1); runner.tick();
    }
    assert.equal(runner.prompts.filter((p) => p.kind === 'gate_timeout').length, 0, tpl.id);
    assert.notEqual(runner.current.id, 'start_procedure', `${tpl.id}: procedure started`);
  }
});

test('full demonstration: a timeout still stops the demonstration as before (no gate_timeout pause)', () => {
  for (const tpl of [...GA, ...MAC]) {
    const { sim, runner } = setup(tpl, { mode: 'full' }); runner.start();
    for (let s = 0; s < 5400 && ['running', 'paused'].includes(runner.state); s++) {
      if (runner.state === 'paused') assert.ok(runner.pauseReasons.every((r) => r.kind !== 'gate_timeout'), tpl.id);
      if (runner.state === 'paused') break;
      sim.step(1); runner.tick();
    }
    assert.equal(runner.prompts.filter((p) => p.kind === 'gate_timeout').length, 0, tpl.id);
  }
});
