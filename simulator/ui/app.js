// Smart NOA web simulator — UI entry point. Educational simulation with fictional patients.
import * as LIB from '../data/drugs.js';
import { h, clear, announce, fmtClock, fill, add, focusJumpHandler } from './dom.js';
import { derivePatient, validatePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { CASE_ACTIONS } from '../engine/case-actions.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS, buildPlan } from '../data/scenarios.js';
import { initSources, srcTags } from './sources.js';
import { renderPatient, defaultPatientInput } from './patient-form.js';
import { renderAssessment } from './assessment.js';
import { renderPlan, setMode, interlockExplanation } from './plan-editor.js';
import { renderMonitor, newRunState, readinessRow } from './monitor.js';
import { renderDebrief } from './debrief.js';
import { exportPlan, planIssues, stepsFromBuiltPlan, setLockoutRemoved } from './plan-model.js';
import { notModeled } from './labels.js';
import { renderModelCard, loadModelAssumptions, assumptionsList, AI_DISCLOSURE, TOOL_DESCRIPTION } from './model-card.js';
import { renderAirway, stopAirway, airwaySnapshot, airwayTest, startAirwayCase } from './airway.js';
import { pal, renderPalliative, setPalModule, stop as stopPalliative, renderEthics, palSnapshot, palliativeCaseDraft, defaultPalliativePlan } from './palliative.js';
import { PALLIATIVE_CASES } from '../data/palliative.js';
import { derivePalliative } from '../engine/palliative.js';
import { decodeCase, downloadText, encodeCase, MAX_CASE_BYTES } from './case-files.js';

const lib = LIB;
const STEPS = [
  { n: 1, label: 'Patient' }, { n: 2, label: 'Assessment' }, { n: 3, label: 'Anesthetic plan' }, { n: 4, label: 'Run' }, { n: 5, label: 'Debrief' },
];

const store = {
  step: 1,
  module: 'periop',
  patientInput: defaultPatientInput(),
  patientVersion: 1,
  exampleId: null,
  plan: { mode: 'GA', sedationTarget: 'moderate', steps: [], stepsByMode: null },
  planVersion: 1,
  planNotice: null,
  interlocks: true,
  seed: 1,
  sim: null, simKey: null,
  run: newRunState(),
};
store.plan.stepsByMode = { GA: store.plan.steps, MAC: [] };

let derivedCache = { v: -1, p: null };
function getPatient() {
  if (derivedCache.v === store.patientVersion) return derivedCache.p;
  let p = null;
  try { if (validatePatient(store.patientInput, { library: lib }).ok) p = derivePatient(store.patientInput, { library: lib }); } catch { p = null; }
  derivedCache = { v: store.patientVersion, p };
  return p;
}

let fluidsCache = null;
function fluidsSupported() {
  if (fluidsCache !== null) return fluidsCache;
  try {
    const s = createSimulation({ patient: derivePatient(EXAMPLE_PATIENTS[0].patient, { library: lib }), library: lib });
    fluidsCache = !!s.action('fluid_bolus:250').ok;
  } catch { fluidsCache = false; }
  return fluidsCache;
}

const simKey = () => JSON.stringify([store.patientVersion, store.planVersion, store.interlocks, store.seed]);
function restartSim() {
  const p = getPatient();
  store.sim = createSimulation({ patient: p, plan: exportPlan(store.plan), seed: store.seed, interlocks: store.interlocks, library: lib });
  store.simKey = simKey();
  store.run = { ...newRunState(), testClock: !!(store.run && store.run.testClock), airwayView: (store.run && store.run.airwayView) || 'split' };
  return store.sim;
}
function ensureSim() { if (!store.sim || store.simKey !== simKey()) restartSim(); return store.sim; }

function planCtx() { return { lib, patient: getPatient(), interlocks: store.interlocks, patientVersion: store.patientVersion }; }

function canGo(n) {
  if (n <= 1) return { ok: true };
  if (!getPatient()) return { ok: false, why: 'Complete a valid patient first.' };
  if (n <= 3) return { ok: true };
  if (n === 4) { const iss = planIssues(planCtx(), store.plan); return iss.errors ? { ok: false, why: `Fix ${iss.errors} blocking plan issue(s) first.` } : { ok: true }; }
  if (n === 5) return store.sim && store.simKey === simKey() ? { ok: true } : { ok: false, why: 'Run the case first.' };
  return { ok: true };
}

let current = null;
// Context passed to every view (functions below are hoisted declarations).
const ctx = { store, lib, go, rerender, refreshStepper, getPatient, loadExample, ensureSim, restartSim, openExtubation, fluidsSupported,
  startGuidedExample() {
    loadExample('mh_susceptible');
    store.guidedLesson = true;
    go(2);
    announce('Guided case loaded. Identify the locked agents, then continue to the plan and start guided mode.');
  },
  patientChanged() { store.patientVersion += 1; },
  planChanged() { store.planVersion += 1; } };

function go(n) {
  const c = canGo(n);
  if (!c.ok) { announce(c.why, true); refreshStepper(); return false; }
  if (current && current.leave) current.leave();
  current = null;
  if (n === 4 && store.guidedLesson) {
    ensureSim();
    store.run.autoStart = 'guided';
    store.guidedLesson = false;
  }
  store.step = n;
  render();
  const t = document.getElementById('step-title');
  if (t) t.focus();
  window.scrollTo({ top: 0 });
  return true;
}

/** Second skip link (2026-12 review): on the Run step a keyboard user reaches the Alarms panel in two Tab
 *  presses instead of ~70. It is a link (it moves focus only), so it can never acknowledge an alarm. */
function showAlarmSkip() { const a = document.getElementById('skip-alarms'); if (a) a.hidden = !(store.module === 'periop' && store.step === 4); }
function render() {
  const main = document.getElementById('main');
  showAlarmSkip();
  if (store.module === 'airway') { current = renderAirway(main) || null; main.dataset.step = 'airway'; return; }
  if (store.module !== 'periop') { renderPalliative(main); main.dataset.step = `pal-${pal.step}`; return; }
  const views = { 1: renderPatient, 2: renderAssessment, 3: renderPlan, 4: renderMonitor, 5: renderDebrief };
  current = views[store.step](ctx, main) || null;
  main.dataset.step = String(store.step);
  refreshStepper();
}
function rerender() { if (current && current.leave) current.leave(); current = null; render(); }

/** Module chooser: Perioperative (existing) | Palliative pain management | End-of-life care. */
function setModule(m) {
  if (!['periop', 'pain', 'eol', 'airway'].includes(m)) return;
  if (current && current.leave) current.leave();
  current = null;
  stopPalliative(); stopAirway();
  if (m === 'pain' || m === 'eol') setPalModule(m);
  store.module = m;
  const palOn = m === 'pain' || m === 'eol';
  document.getElementById('pal-banner').hidden = !palOn;
  document.getElementById('open-ethics').hidden = !palOn;
  document.querySelector('.stepper').hidden = m !== 'periop';
  for (const b of document.querySelectorAll('[data-module]')) b.setAttribute('aria-pressed', String(b.dataset.module === m));
  render();
  const t = document.getElementById('step-title'); if (t) t.focus();
  announce(`Module: ${{ periop: 'Perioperative', pain: 'Palliative pain management', eol: 'End-of-life care', airway: 'Airway management' }[m]}.`);
}

function refreshStepper() {
  const ol = document.getElementById('stepper-list');
  clear(ol);
  for (const s of STEPS) {
    const c = canGo(s.n);
    const b = h('button', { type: 'button', class: 'stepper__btn', id: `stepper-${s.n}`, 'aria-current': store.step === s.n ? 'step' : null, 'aria-disabled': c.ok ? null : 'true', title: c.ok ? null : c.why },
      h('span', { class: 'stepper__num' }, String(s.n)), h('span', { class: 'stepper__label' }, s.label), c.ok ? null : h('span', { class: 'sr-only' }, ` (unavailable: ${c.why})`));
    b.addEventListener('click', () => { if (store.step !== s.n) go(s.n); });
    add(ol, h('li', { class: store.step === s.n ? 'is-current' : store.step > s.n ? 'is-done' : '' }, b));
  }
}

function loadExample(id) {
  const ex = EXAMPLE_PATIENTS.find((e) => e.id === id);
  if (!ex) return;
  store.patientInput = JSON.parse(JSON.stringify(ex.patient));
  store.exampleId = id;
  store.patientVersion += 1;
  const p = getPatient();
  const t = EXAMPLE_PLANS.find((pl) => pl.patientId === id);
  if (p && t) {
    const { plan, skipped } = buildPlan(t, p, lib);
    setMode(store.plan, t.mode);
    store.plan.sedationTarget = t.sedationTarget || store.plan.sedationTarget;
    store.plan.steps.splice(0, store.plan.steps.length, ...stepsFromBuiltPlan(planCtx(), plan));
    setLockoutRemoved(store.plan, plan.lockoutRemoved || []);
    store.planNotice = `Example plan “${t.label}” loaded.${skipped.length ? ` Skipped: ${skipped.map((s) => `${s.drugId} (${s.reason})`).join('; ')}` : ''}`;
  }
  store.planVersion += 1;
}

function openCaseFiles(button) {
  const dialog = document.getElementById('case-files-dialog');
  const status = document.getElementById('case-file-status');
  const picker = document.getElementById('case-file-input');
  const importButton = document.getElementById('case-file-import');
  const sample = document.getElementById('case-file-template');
  const exportButton = document.getElementById('case-file-export');
  const report = document.getElementById('case-file-review');
  const module = store.module;
  picker.value = '';
  status.textContent = '';
  report.hidden = module === 'periop' ? store.step !== 5 : pal.step !== 4;
  const send = (name, setup) => {
    try {
      const text = encodeCase(setup);
      if (new Blob([text]).size > MAX_CASE_BYTES) throw new Error('The case exceeds the 256 KiB file limit.');
      decodeCase(text, lib);
      downloadText(`smart-noa-${name}.json`, text, 'application/json');
      status.textContent = 'Case file downloaded.';
    } catch (error) { status.textContent = error.message; }
  };
  sample.onclick = () => {
    if (module !== 'periop') {
      const example = PALLIATIVE_CASES.find((item) => item.module === module);
      send(`${module}-template`, { module, patient: example.patient, plan: defaultPalliativePlan(derivePalliative(example.patient), example.plan), exampleId: example.id });
      return;
    }
    const example = EXAMPLE_PATIENTS[0];
    const template = EXAMPLE_PLANS.find((item) => item.patientId === example.id);
    const plan = template ? buildPlan(template, derivePatient(example.patient, { library: lib }), lib).plan : { mode: 'GA', steps: [] };
    send('periop-template', { module, patient: example.patient, plan });
  };
  exportButton.onclick = () => send(`${module}-case`, module === 'periop'
    ? { module, patient: store.patientInput, plan: exportPlan(store.plan) }
    : palliativeCaseDraft());
  report.onclick = () => {
    const pdfButton = document.querySelector('#main [data-debrief-pdf]');
    if (!pdfButton) { status.textContent = 'Open the completed case debrief first.'; return; }
    pdfButton.click();
    status.textContent = 'Debrief PDF downloaded.';
  };
  importButton.onclick = async () => {
    const file = picker.files?.[0];
    if (!file || file.size > MAX_CASE_BYTES) {
      status.textContent = 'Choose a Smart NOA JSON file no larger than 256 KiB.';
      return;
    }
    importButton.disabled = true;
    try {
      const imported = decodeCase(await file.text(), lib);
      if (!dialog.open || picker.files?.[0] !== file) return;
      if (imported.module === 'periop') {
        const patient = derivePatient(imported.patient, { library: lib });
        const version = store.patientVersion + 1;
        const steps = stepsFromBuiltPlan({ lib, patient, interlocks: true, patientVersion: version }, imported.plan, { preserveRates: true });
        store.patientInput = imported.patient;
        store.patientVersion = version;
        store.plan = { ...imported.plan, steps, stepsByMode: { [imported.plan.mode]: steps },
          prophylaxisByMode: { [imported.plan.mode]: imported.plan.prophylaxisIndicated } };
        Object.assign(store, { interlocks: true, planVersion: store.planVersion + 1, exampleId: null, sim: null,
          simKey: null, guidedLesson: false, planNotice: 'Imported case. Review the patient, doses, and timing before running.', step: 3 });
      } else {
        Object.assign(pal, { module: imported.module, input: imported.patient, caseId: imported.exampleId, sim: null,
          plan: imported.plan, derived: derivePalliative(imported.patient), step: 2 });
      }
      dialog.close();
      setModule(imported.module);
      announce('Case imported. Review the patient and plan before starting a new run.');
    } catch (error) { status.textContent = error.message; }
    finally { importButton.disabled = false; }
  };
  dialog.addEventListener('close', () => button.focus(), { once: true });
  dialog.showModal();
}

// ---------------------------------------------------------------- extubation dialog
/**
 * Extubation dialog. `opts.pause()` is called when it opens and `opts.resume()` when it closes, so
 * the simulation clock does not run while the clinician reads the checklist. Readiness is
 * re-evaluated when a button is pressed: if it changed since the dialog was drawn, the dialog is
 * redrawn with the current state instead of acting on a stale snapshot (2026-11 audit, finding 3).
 */
function openExtubation(sim, opts = {}) {
  const o = typeof opts === 'function' ? { after: opts } : opts;
  const after = o.after || (() => {});
  const dlg = document.getElementById('extubate-dialog');
  if (!dlg.open) {
    if (o.pause) o.pause();
    dlg.addEventListener('close', () => { if (o.resume) o.resume(); after(); }, { once: true });
  }
  drawExtubation(sim, dlg);
  if (!dlg.open) dlg.showModal();
  const first = document.getElementById('extubate-body').querySelector('button'); if (first) first.focus();
}

function drawExtubation(sim, dlg) {
  const body = document.getElementById('extubate-body');
  const r = sim.extubationReadiness();
  const unmet = r.criteria.filter((c) => !c.met);
  const sig = JSON.stringify(r.criteria.map((c) => c.met));
  const E = lib.SOURCE_IDS_ENGINE || {};
  const doIt = () => {
    const now = sim.extubationReadiness();
    if (JSON.stringify(now.criteria.map((c) => c.met)) !== sig) {
      // Readiness changed since the dialog was drawn: show the current checklist; do not act.
      drawExtubation(sim, dlg);
      announce('Readiness changed — the checklist was updated. Review it and confirm again.', true);
      body.querySelector('#ext-confirm')?.focus();
      return;
    }
    const res = CASE_ACTIONS.extubateFromDialog(sim);
    if (!res.ok) { drawExtubation(sim, dlg); announce(res.message, true); return; }
    announce(res.message);
    dlg.close();
  };
  fill(body, 
    h('p', {}, `Sim time ${fmtClock(sim.state.tSec)}. TOFR ≥ 0.9 must be confirmed before extubation `, srcTags([E.tofExtubation]), '; other criteria are illustrative simulator rules.'),
    h('ul', { class: 'ready-list ready-list--light' }, r.criteria.map((c) => readinessRow(c))),
    r.ready ? h('p', { class: 'notice' }, 'All readiness criteria are met.')
      : h('p', { class: 'notice notice--warn', role: 'alert' }, `Extubation is blocked: ${unmet.map((c) => c.label).join('; ')}.`),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Cancel — keep the tube'),
      r.ready && sim.state.phase === 'emergence'
        ? h('button', { type: 'button', class: 'btn btn--primary', id: 'ext-confirm', onclick: doIt }, 'Extubate')
        : null));
}

// ---------------------------------------------------------------- about + model card
async function renderAbout() {
  const body = document.getElementById('about-body');
  const assumptions = await loadModelAssumptions();
  const sim = store.sim;
  const info = sim ? sim.modelInfo() : {};
  fill(body, 
    h('p', {}, h('strong', {}, TOOL_DESCRIPTION), ' It is not a medical device, not clinical decision support, and is not connected to any monitor, pump or record system. Nothing you enter leaves this page.'),
    h('h3', {}, 'What it does'),
    h('p', {}, 'You build a fictional adult patient, review a computed assessment, plan an anaesthetic with doses auto-filled from FDA prescribing information and society guidelines (each with its source), then run an illustrative monitor and debrief the case.'),
    h('h3', {}, 'Model limits'),
    h('ul', { class: 'list' },
      h('li', {}, 'Every displayed physiological value is illustrative model output; the simulator as a whole is not validated.'),
      h('li', {}, 'The depth number is a processed-EEG depth index (BIS-style, simulated; 0–100, illustrative). It is not a BIS value; BIS is a trademark of its owner.'),
      h('li', {}, 'Doses are label/guideline values; the auto-filled default within a range is a simulator convention, not a recommendation.')),
    h('h4', {}, 'Model assumptions recorded in SOURCES.md'), assumptionsList(assumptions),
    h('h4', {}, 'Engine model records for drugs used in the current case'),
    Object.keys(info).length ? h('ul', { class: 'list list--tight' }, Object.entries(info).map(([id, m]) => h('li', {}, h('strong', {}, (lib.DRUGS.find((d) => d.id === id) || {}).name || id), `: ${m.type} — ${m.provenance}`)))
      : h('p', { class: 'hint' }, 'No drugs used yet. The Model card lists every drug’s parameters.'),
    h('h4', {}, 'Not modelled'), h('ul', { class: 'chips' }, notModeled(lib, { fluids: fluidsSupported() }).map((x) => h('li', { class: 'chip chip--muted' }, x))),
    h('h3', {}, 'Relation to the Smart NOA Python controller'), interlockExplanation(lib),
    h('p', {}, 'The interlock layer is a port of the decision rules in smart_noa_controller.py with the thresholds of config.yaml; automated parity tests reproduce the Python reference outcomes and event messages. Both release a hold only through the same two explicit, logged steps (acknowledge, then release; held infusions stay at zero) and share the time-limited HR/MAP suspension. The simulator adds the Run-screen panels, the guided and automatic modes and the dose rules (label repeat intervals, teaching ceilings), which the Python controller does not have.'),
    h('p', {}, 'Write-up: ', h('a', { href: '/projects/smart-noa/SAFETY_DESIGN', id: 'about-safety-design' }, 'How the safety logic works, and why these design principles reduce risk'), ' (SAFETY_DESIGN.md as published on collinbgeorge.com; the page may not exist when the simulator is run locally). It explains the safety logic this simulation demonstrates and what published evidence and standards say about these design principles in real anaesthesia practice. The simulation itself does not reduce clinical risk and is not for patient care.'),
    h('h3', {}, 'AI assistance'), h('p', {}, AI_DISCLOSURE),
    h('h3', {}, 'Accessibility'), h('p', {}, 'Alarms are announced to screen readers, every colour signal is paired with text, and all controls work from the keyboard.'));
}

async function renderModel() {
  const body = document.getElementById('model-body');
  const assumptions = await loadModelAssumptions();
  const p = getPatient() || derivePatient(EXAMPLE_PATIENTS[0].patient, { library: lib });
  renderModelCard(body, { lib, patient: store.sim ? store.sim.patient : p, sim: store.sim, assumptions });
}

/** Publishes the sticky simulation banner's height as --sim-banner-h so sticky Run elements sit just below it
 *  (the banner wraps to two or three lines on narrow screens). Layout only. */
function trackBannerHeight() {
  const b = document.querySelector('.sim-banner');
  if (!b) return;
  const set = () => document.documentElement.style.setProperty('--sim-banner-h', `${Math.ceil(b.getBoundingClientRect().height)}px`);
  set();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(set).observe(b); else window.addEventListener('resize', set);
}

function init() {
  trackBannerHeight();
  initSources(lib);
  const caseFiles = document.getElementById('open-case-files');
  caseFiles.addEventListener('click', () => openCaseFiles(caseFiles));
  document.getElementById('skip-alarms').addEventListener('click', focusJumpHandler());
  document.getElementById('loading')?.remove();
  document.getElementById('open-sources').addEventListener('click', (e) => { document.getElementById('sources-dialog').showModal(); const r = e.currentTarget; document.getElementById('sources-dialog').addEventListener('close', () => r.focus(), { once: true }); });
  document.getElementById('open-about').addEventListener('click', async (e) => { const r = e.currentTarget; await renderAbout(); const d = document.getElementById('about-dialog'); d.showModal(); d.addEventListener('close', () => r.focus(), { once: true }); });
  document.getElementById('open-ethics').addEventListener('click', (e) => { const r = e.currentTarget; renderEthics(document.getElementById('ethics-body')); const d = document.getElementById('ethics-dialog'); d.showModal(); d.addEventListener('close', () => r.focus(), { once: true }); });
  for (const b of document.querySelectorAll('[data-module]')) b.addEventListener('click', () => { if (store.module !== b.dataset.module) setModule(b.dataset.module); });
  document.getElementById('open-model').addEventListener('click', async (e) => { const r = e.currentTarget; await renderModel(); const d = document.getElementById('model-dialog'); d.showModal(); d.addEventListener('close', () => r.focus(), { once: true }); });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-close-dialog]'); if (b) b.closest('dialog').close(); });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  render();
}

// Test hook for the browser smoke test, only when the page URL has ?test=1. It exposes a
// snapshot() function returning a deep copy of the state (plain data; nothing live or mutable).
function testSnapshot() {
  const sim = store.sim; const a = store.run.auto;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  return copy({
    step: store.step, interlocksOn: store.interlocks, overrides: store.run.overrides,
    sim: sim ? { t: sim.state.tSec, phase: sim.state.phase, v: sim.state.vitals, il: sim.state.interlocks.status, interlocks: sim.state.interlocks,
      airway: sim.state.airway, ready: sim.extubationReadiness().ready, readiness: sim.extubationReadiness(), log: sim.state.log, playing: store.run.playing,
      fluids: sim.state.fluids, prophylaxis: sim.state.prophylaxis, checklist: sim.prophylaxisChecklist(), alarms: sim.state.alarms, drugs: { lidocaine: sim.state.drugs.lidocaine, dexmedetomidine: sim.state.drugs.dexmedetomidine, ketamine: sim.state.drugs.ketamine } } : null,
    plan: { mode: store.plan.mode, sedationTarget: store.plan.sedationTarget, template: store.plan.template || null, steps: store.plan.steps.map((x) => ({ drugId: x.drugId, kind: x.kind, phase: x.phase, regimenKey: x.regimenKey, amount: x.amount, rate: x.rate, atSec: x.atSec })) },
    auto: a ? { ...a.status(), idx: a.idx, history: a.history } : null,
    hist: store.run && store.run.hist ? { hr: store.run.hist.hr.slice(-3), map: store.run.hist.map.slice(-3), spo2: store.run.hist.spo2.slice(-3) } : null, // trend-chart samples (NaN gap → null)
    periop: sim ? sim.state.periop : null, planStatus: sim ? sim.planStatus().map((x) => ({ id: x.id, phase: x.phase, drugId: x.drugId, kind: x.kind, status: x.status, waiting: x.waiting || null })) : null,
  });
}
function testLite() {
  const sim = store.sim; const a = store.run.auto; const st = a ? a.status() : null;
  return JSON.parse(JSON.stringify({ t: sim ? sim.state.tSec : null, phase: sim ? sim.state.phase : null, v: sim ? sim.state.vitals : null, airway: sim ? sim.state.airway : null,
    ready: sim ? sim.extubationReadiness().ready : null, playing: store.run.playing,
    auto: st ? { state: st.state, message: st.message, current: st.current, historyIds: a.history.map((x) => x.id) } : null }));
}
try {
  if (['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) && new URLSearchParams(window.location.search).get('test') === '1') {
    window.__smartNoa = Object.freeze({
      snapshot: testSnapshot,
      /** Step-driven tests: true = the wall clock never advances simulated time (only advance() does). */
      testClock: (on) => { store.run.testClock = !!on; return store.run.testClock; },
      /** Advance simulated time synchronously by `sec` seconds on the Run screen (runner ticks each second). */
      advance: (sec) => (store.run && typeof store.run.testAdvance === 'function' && store.run.testAdvance(sec) ? testLite() : null),
      /** Small status object (cheap to poll): time, phase, vitals, airway, readiness, runner state. */
      lite: () => testLite(),
      /** Injects a scenario event directly into the engine (no UI control is clicked) — used to reproduce self-pauses. */
      inject: (id) => (store.sim ? JSON.parse(JSON.stringify(store.sim.inject(id))) : null),
      /** Advisory record (engine/rescue.js), plain data. */
      advisories: () => (store.sim ? JSON.parse(JSON.stringify(store.sim.summary().advisories)) : null),
      /** Depth-low advisory record (engine/depth-advisory.js), plain data. */
      depthAdvisories: () => (store.sim ? JSON.parse(JSON.stringify(store.sim.summary().depthAdvisories)) : null),
      /** Palliative modules: plain-data snapshot, step-driven clock, synchronous advance by `min` simulated minutes. */
      pal: () => palSnapshot(),
      palTestClock: (on) => { pal.testClock = !!on; return pal.testClock; },
      airwayView: () => (store.run ? { view: store.run.airwayView, traces: Object.fromEntries(['co2', 'pleth', 'paw'].map((k) => [k, (store.run.awTraces || {})[k] ? store.run.awTraces[k].length : 0])), maxPaw: store.run.awTraces ? Math.max(0, ...store.run.awTraces.paw) : 0, maxCo2: store.run.awTraces ? Math.max(0, ...store.run.awTraces.co2) : 0 } : null),
      airway: () => airwaySnapshot(),
      airwayClock: (on) => airwayTest.clock(on),
      airwayAdvance: (sec) => airwayTest.advance(sec),
      airwayCase: (id, seed) => startAirwayCase(id, seed),
      palAdvance: (min) => (typeof pal.testAdvance === 'function' && pal.step === 3 ? (pal.testAdvance(min), palSnapshot()) : null),
    });
  }
} catch { /* no test hook */ }

init();
