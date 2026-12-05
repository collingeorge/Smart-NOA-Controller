// Guided mode: early TEXT prompt while maintenance has not been started (2026-12).
// EDUCATIONAL SIMULATION — fictional patients — not a medical device.
// The prompt must come before the HIGH depth alarm. It pauses guided mode (like the HIGH-alarm pause; Resume
// continues) and must never act: no drug, no rate change, no phase change, no gate approval, no alarm
// acknowledgement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultLibrary } from '../engine/library.js';
import { derivePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { createAutoRunner } from '../engine/autorun.js';
import { AUTORUN_CONFIG, CONVENTION } from '../engine/autorun-config.js';
import { TIMING_CONFIG } from '../engine/timing.js';

const LIB = getDefaultLibrary();
const GA = EXAMPLE_PLANS.filter((p) => p.mode === 'GA');
const MAC = EXAMPLE_PLANS.filter((p) => p.mode === 'MAC');

function setup(tpl, { seed = 1, mode = 'guided' } = {}) {
  const pt = derivePatient(EXAMPLE_PATIENTS.find((p) => p.id === tpl.patientId).patient, { library: LIB });
  const { plan } = buildPlan(tpl, pt, LIB);
  const sim = createSimulation({ patient: pt, plan, seed, library: LIB });
  const events = [];
  const runner = createAutoRunner({ sim, mode, onEvent: (e) => events.push(e) });
  return { sim, runner, events };
}

/** Spies on everything that can change the patient or the sequence; returns a counter read per tick. */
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

/**
 * Guided run: approve every gate as soon as it is available except "Start maintenance" (never confirmed);
 * after a maintenance prompt the user presses Resume (as in the UI). Stops at any other pause (the HIGH alarm).
 */
function runWithoutMaintenance(tpl, seed) {
  const { sim, runner, events } = setup(tpl, { seed });
  runner.start();
  let tubeAt = null; let alarmAt = null;
  const calls = spy(sim, runner);
  const promptTicks = [];
  const resumes = [];
  for (let s = 0; s < 3600; s++) {
    if (runner.state === 'paused' && runner.pauseReasons.every((x) => x.kind === 'maintenance_prompt')) resumes.push(runner.resume());
    if (runner.state !== 'running') break;
    const st = runner.current;
    if (st && st.gate && st.id !== 'start_maintenance') { const a = runner.approve(st.id); if (a.ok && st.id === 'confirm_tube') tubeAt = sim.state.tSec; }
    const phase = sim.state.phase;
    const nPrompt = runner.prompts.length;
    sim.step(1);
    const acksBefore = sim.state.alarms.filter((x) => x.acknowledged).length;
    const before = calls.length;
    runner.tick();
    if (runner.prompts.length !== nPrompt) {
      // Drug, rate, alarm-acknowledgement and gate changes all go through the spied methods; none may run in this tick.
      const acks = sim.state.alarms.filter((x) => x.acknowledged).length;
      promptTicks.push({ tSec: sim.state.tSec, callsInTick: calls.slice(before), stateAfter: runner.state, reasons: runner.pauseReasons.map((x) => x.kind),
        action: (runner.status().pauseDetails[0] || {}).action, phaseBefore: phase, phaseAfter: sim.state.phase, acks, acksBefore });
    }
    if (!alarmAt && sim.state.alarms.some((a) => a.id === 'depth_high' && a.active)) alarmAt = sim.state.tSec;
  }
  return { sim, runner, events, tubeAt, alarmAt, promptTicks, resumes };
}

test('config: both prompt entries are guided-only simulator conventions; the depth prompt sits below the GA band limit', () => {
  for (const k of ['MAINTENANCE_PROMPT_WAIT_SEC', 'MAINTENANCE_PROMPT_DEPTH']) {
    assert.equal(AUTORUN_CONFIG[k].appliesTo, 'guided'); assert.equal(AUTORUN_CONFIG[k].provenance, CONVENTION);
    assert.match(AUTORUN_CONFIG[k].rationale, /never gives or changes a drug/);
  }
  assert.ok(AUTORUN_CONFIG.MAINTENANCE_PROMPT_DEPTH.value < TIMING_CONFIG.GA_DEPTH_BAND.value[1]);
});

for (const tpl of GA) for (const seed of [1, 2, 3]) {
  test(`${tpl.id} seed ${seed}: maintenance never confirmed — wait prompt at 2 min, depth prompt before the HIGH alarm, each once, and neither acts`, () => {
    const { sim, runner, events, tubeAt, alarmAt, promptTicks, resumes } = runWithoutMaintenance(tpl, seed);
    assert.ok(tubeAt !== null, 'tube confirmed');
    assert.ok(alarmAt !== null, 'the depth alarm still fires when maintenance is never started (the prompt does not hide it)');
    const kinds = runner.prompts.map((p) => p.kind);
    assert.deepEqual(kinds, ['wait', 'depth'], `one wait prompt, then one depth prompt: ${JSON.stringify(runner.prompts)}`);
    const [wait, depth] = runner.prompts;
    assert.equal(wait.tSec - tubeAt, AUTORUN_CONFIG.MAINTENANCE_PROMPT_WAIT_SEC.value, 'wait prompt exactly 2 min after tube confirmation');
    assert.ok(depth.depthIndex >= AUTORUN_CONFIG.MAINTENANCE_PROMPT_DEPTH.value && depth.depthIndex <= TIMING_CONFIG.GA_DEPTH_BAND.value[1]);
    assert.ok(alarmAt - depth.tSec >= 60, `depth prompt at least 60 s before the alarm (${alarmAt - depth.tSec} s)`);
    for (const p of promptTicks) {
      assert.deepEqual(p.callsInTick, [], `the prompt tick calls nothing that acts: ${p.callsInTick}`);
      assert.equal(p.stateAfter, 'paused', 'the prompt pauses guided mode (the clock stops in the UI)');
      assert.deepEqual(p.reasons, ['maintenance_prompt']);
      assert.match(p.action, /Nothing has been given or changed\. Press Resume/);
      assert.equal(p.phaseAfter, p.phaseBefore, 'the prompt never changes the phase');
      assert.equal(p.acks, p.acksBefore, 'the prompt never acknowledges an alarm');
    }
    assert.equal(sim.phaseStart.maintenance, undefined, 'maintenance never started without the clinician');
    for (const st of sim.plan.steps.filter((x) => x.phase === 'maintenance')) assert.ok(!sim.executed.has(st.id), `maintenance step ${st.id} never ran`);
    assert.equal(resumes.length, 2); for (const x of resumes) assert.equal(x.ok, true, 'Resume continues after a prompt');
    assert.equal(events.filter((e) => e.type === 'paused' && e.reasons.some((x) => x.kind === 'maintenance_prompt')).length, 2, 'one pause per prompt');
    assert.equal(runner.state, 'paused', 'the HIGH alarm still pauses afterwards');
    assert.ok(runner.pauseReasons.some((x) => x.kind === 'alarm' && x.alarmId === 'depth_high'));
    const logged = sim.state.log.filter((e) => e.kind === 'auto' && /^AUTO: Paused — Maintenance not started/.test(e.message));
    assert.equal(logged.length, 2, 'each prompt logged once');
    for (const e of logged) assert.match(e.message, /Guided mode never starts maintenance, gives a drug or confirms a step for you\./);
    for (const e of logged) assert.match(e.message, /only after you press "Enter maintenance mode"/, 'names the button the clinician actually sees');
    assert.ok(sim.summary().automatic.prompts.length === 2, 'prompts in the session summary');
  });
}

for (const tpl of GA) {
  test(`${tpl.id}: maintenance confirmed as soon as it is available — no prompt, no depth alarm before incision`, () => {
    const { sim, runner } = setup(tpl);
    runner.start();
    for (let s = 0; s < 3600 && runner.state === 'running' && !(runner.current && runner.current.id === 'start_surgery'); s++) {
      const st = runner.current; if (st && st.gate) runner.approve(st.id);
      sim.step(1); runner.tick();
    }
    assert.equal(runner.current.id, 'start_surgery');
    assert.deepEqual(runner.prompts, []);
    assert.ok(!sim.state.alarms.some((a) => a.id === 'depth_high'), 'no depth alarm');
  });
}

test('full demonstration and MAC plans: no maintenance prompt', () => {
  for (const tpl of GA) {
    const { sim, runner } = setup(tpl, { mode: 'full' }); runner.start();
    for (let s = 0; s < 2400 && runner.state === 'running'; s++) { sim.step(1); runner.tick(); }
    assert.deepEqual(runner.prompts, [], `${tpl.id} full`); // full mode: neither prompt kind
  }
  for (const tpl of MAC) {
    const { sim, runner } = setup(tpl); runner.start();
    for (let s = 0; s < 2400 && runner.state === 'running'; s++) { const st = runner.current; if (st && st.gate) runner.approve(st.id); sim.step(1); runner.tick(); }
    // MAC has no maintenance prompt. (The separate gate-timeout pause may appear here, since this loop never
    // confirms the WHO time out; it is tested in gate-timeout-pause-2026-12.test.mjs.)
    assert.deepEqual(runner.prompts.filter((p) => p.kind !== 'gate_timeout'), [], `${tpl.id} guided MAC`);
  }
});

test('a manual takeover ends guided mode: no prompt afterwards', () => {
  const tpl = EXAMPLE_PLANS.find((p) => p.id === 'tiva_mh');
  const { sim, runner } = setup(tpl); runner.start();
  for (let s = 0; s < 3600 && runner.state === 'running'; s++) {
    const st = runner.current;
    if (st && st.id === 'start_maintenance') { runner.takeOver('test: manual control'); break; }
    if (st && st.gate) runner.approve(st.id);
    sim.step(1); runner.tick();
  }
  assert.equal(runner.state, 'manual');
  for (let s = 0; s < 1200; s++) { sim.step(1); runner.tick(); }
  assert.deepEqual(runner.prompts, []);
});
