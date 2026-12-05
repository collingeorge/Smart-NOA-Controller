// Guided (phase-gated) mode and the "Run full case automatically" demonstration.
// Pure; no DOM; deterministic. EDUCATIONAL SIMULATION — fictional patients — not a medical device.
//
// A scripted sequence of the SAME case actions the manual Run-screen buttons call
// (engine/case-actions.js). It is not a controller and not a clinical recommendation:
//  * it never gives, changes or stops a drug on its own — only the user's plan steps do that, through the
//    engine's plan scheduler, at the offsets the user set, plus clinician actions pressed in the panel
//    (clinicianAction: guideline prophylaxis, one sedation titration step within the label range);
//  * MAC sedation below the plan target: guided mode offers titration or "acknowledge and start at the
//    current level"; the full demonstration pauses there and never chooses for the clinician;
//  * it never extubates unless sim.extubationReadiness() is met, and never uses the override;
//  * it pauses on a latched interlock hold or an unacknowledged HIGH-priority alarm and never
//    releases holds or acknowledges alarms itself; the clinician may choose "Continue with hold latched
//    (this hold only)" — explicit, logged, never a default, limited to the hold episode latched now
//    (sim.state.interlocks.holdEpisode); a new latch or a new HIGH alarm pauses again;
//  * a GA plan whose only maintenance hypnotic is locked out (engine/plan-safety.js) blocks the
//    "Approve & start induction" gate (guided) and the full demonstration refuses to start;
//  * any manual control ends it (takeOver), and every step it takes is logged (kind 'auto');
//  * guided GA only: an early TEXT prompt while maintenance has not been started (the induction dose wearing
//    off, or a long wait at "Start maintenance"; AUTORUN_CONFIG MAINTENANCE_PROMPT_*). It pauses guided mode like
//    the HIGH-alarm pause (logged; Resume continues); it never gives, changes or stops a drug, never confirms a
//    step and never acknowledges an alarm.
// Modes:
//  'guided' — the clinician approves every transition (gate buttons); work inside a phase
//             (plan steps, start of surgery/procedure) runs automatically;
//  'full'   — demonstration: gates pass automatically on the timings in autorun-config.js.
// All conditions and timings: engine/autorun-config.js (AUTORUN_CONFIG).

import { AUTORUN_CONFIG } from './autorun-config.js';
import { CASE_ACTIONS } from './case-actions.js';
import { SEDATION_RANK } from './pd.js';
import { TIMING_CONFIG, PREMED_TO_INDUCTION_MIN_SEC, premedStatus, preIncisionItems, liveTimingChecks } from './timing.js';
import { getDrug } from './library.js';
import { roundSig } from './units.js';
import { selectProphylaxis } from './prophylaxis.js';
import { recommend } from './dosing.js';

export const AUTORUN_MODES = Object.freeze(['guided', 'full']);
export const MODE_LABELS = Object.freeze({ guided: 'Guided mode', full: 'Automatic demonstration' });
export const BANNERS = Object.freeze({
  full: 'Automatic demonstration: scripted sequence, not a closed-loop controller or a clinical recommendation',
  guided: 'Guided mode: each phase runs from your approved plan; you confirm every transition. Educational simulation — not a closed-loop controller or a clinical recommendation.',
});
/** Refusal shown when guided/automatic mode is started while interlocks are suspended (the UI shows it verbatim beside the disabled start buttons). */
export const SUSPENDED_START_MESSAGE = 'Interlocks are suspended (manual override). End the suspension, or let it expire, before starting guided or automatic mode.';
const ACTIVE = new Set(['running', 'paused']);
const T = (k) => TIMING_CONFIG[k].value;
// Clinician-only actions the runner performs ONLY when the clinician presses the matching button
// (runner.clinicianAction); the runner never calls them on its own.
export const CLINICIAN_ACTIONS = Object.freeze(['confirm_time_out', 'acknowledge_depth_below_band', 'give_prophylaxis', 'acknowledge_sedation_below_target', 'titrate_sedation', 'continue_with_hold']);
const TRIGGER_TEXT = Object.freeze({ map_low: 'MAP < 60', hr_low: 'HR < 48', sensor_fault: 'unusable sensor reading', rate_fault: 'rate above the simulation ceiling' });
const triggerText = (codes) => (codes || []).map((c) => TRIGGER_TEXT[c] || c).join(', ') || 'no active trigger';
const fmtT = (sec) => { const x = Math.max(0, Math.round(sec)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/** What the clinician must do for each kind of pause reason (shown in the paused banner). */
export function pauseAction(r) {
  if (!r) return '';
  if (r.kind === 'interlock_hold') return 'Review the cause; if appropriate press "Resume hold" (Interlocks panel), then press Resume — or press "Continue with hold latched (this hold only)" to go on with the held infusions at zero.';
  if (r.kind === 'alarm') return 'Review the patient, acknowledge the alarm (Alarms panel), then press Resume.';
  if (r.kind === 'gate_timeout') return 'Nothing has been given, changed or confirmed. Review the unmet items listed, then press Resume to keep waiting (and complete them yourself), or take over manually. This prompt is not repeated for this step.';
  if (r.kind === 'maintenance_prompt') return 'Nothing has been given or changed. Press Resume to continue; your maintenance plan starts only when you press "Enter maintenance mode". This prompt is not repeated.';
  if (r.kind === 'checklist') return 'Give guideline prophylaxis (button in this panel), then press Resume.';
  if (r.kind === 'clinician_confirm') {
    if (r.item === 'time_out') return 'Confirm the WHO time out (button in this panel), then press Resume.';
    if (r.item === 'depth') return 'Acknowledge the index below the GA band (button in this panel) or lighten the anaesthetic, then press Resume.';
    if (r.item === 'sedation') return 'Titrate within the label range, or press "Acknowledge and start procedure at current level" (buttons in this panel), then press Resume.';
    return 'Confirm the item in this panel, then press Resume.';
  }
  return 'Press Resume to continue.';
}

/**
 * Clinician titration suggestion when MAC sedation is below the plan target (never applied by the runner):
 * a running sedation-plan infusion → next step within its label rate range (AUTORUN_CONFIG.SEDATION_TITRATION_*);
 * otherwise a sedation-plan bolus agent (midazolam) at its regimen default dose after the label repeat interval.
 * -> { drugId, name, kind, from?, rate?, rateUnit?, amount?, amountUnit?, overSec?, range, sources, waitSec, label } | { none: reason }
 */
export function sedationTitration(sim, config = AUTORUN_CONFIG) {
  const t = sim.state.tSec; const tgt = sim.plan.sedationTarget || 'moderate'; const key = `sedation_${tgt}`;
  const steps = sim.plan.steps.filter((s) => s.phase === 'sedation' && !s.invalid);
  const ids = (kind) => [...new Set(steps.filter((s) => s.kind === kind).map((s) => s.drugId))];
  for (const id of ids('infusion')) {
    const ds = sim.state.drugs[id]; const drug = getDrug(sim.lib, id);
    if (!ds || !(ds.infusionRate > 0) || !drug) continue;
    const rec = recommend(sim.patient, key, id, sim.lib);
    if (rec.locked || !rec.rate || rec.rate.unit !== ds.rateUnit) continue;
    const { min, max } = rec.rate.range;
    const next = roundSig(Math.min(max, ds.infusionRate + (max - min) * config.SEDATION_TITRATION_STEP_FRACTION.value), 4);
    if (!(next > ds.infusionRate + 1e-9)) continue;
    const lastChange = (sim.doseLog || []).filter((d) => d.drugId === id && d.kind === 'infusion').pop();
    const waitSec = lastChange ? Math.max(0, Math.ceil(lastChange.tSec + config.SEDATION_TITRATION_REASSESS_SEC.value - t - 1e-9)) : 0;
    return { drugId: id, name: drug.name, kind: 'infusion', from: ds.infusionRate, rate: next, rateUnit: ds.rateUnit, range: { min, max }, sources: [...rec.sources], waitSec, regimenKey: key,
      label: `${drug.name} ${ds.infusionRate} → ${next} ${ds.rateUnit} (label range ${min}–${max})` };
  }
  for (const id of ids('bolus')) {
    const drug = getDrug(sim.lib, id); if (!drug) continue;
    const rec = recommend(sim.patient, key, id, sim.lib);
    if (rec.locked || !rec.dose || rec.kind !== 'bolus' || !(rec.dose.value > 0)) continue;
    const last = (sim.doseLog || []).filter((d) => d.drugId === id && d.kind === 'bolus').pop();
    const minGap = id === 'midazolam' ? T('MIDAZOLAM_REPEAT_MIN_SEC') : config.SEDATION_TITRATION_REASSESS_SEC.value;
    const waitSec = last ? Math.max(0, Math.ceil(last.tSec + minGap - t - 1e-9)) : 0;
    const st = steps.find((s) => s.drugId === id && s.kind === 'bolus');
    return { drugId: id, name: drug.name, kind: 'bolus', amount: rec.dose.value, amountUnit: rec.dose.unit, overSec: st && st.overSec ? st.overSec : null, range: { ...rec.dose.range }, sources: [...rec.sources], waitSec, regimenKey: key,
      label: `${drug.name} ${rec.dose.value} ${rec.dose.unit} bolus${st && st.overSec ? ` over ${Math.round(st.overSec / 60)} min` : ''} (label range ${rec.dose.range.min}–${rec.dose.range.max} ${rec.dose.unit}; repeat ≥ ${Math.round(minGap / 60)} min)` };
  }
  return { none: 'No further titration within the label range of the plan\'s sedation agents (running infusion at its range maximum and no bolus agent in the plan).' };
}

/** The step sequence for a plan mode. Exported for documentation and tests. */
export function buildSequence(planMode, config = AUTORUN_CONFIG) {
  const v = (k) => config[k].value;
  if (planMode === 'MAC') {
    return [
      { id: 'transfer_to_or', label: 'Transfer to OR', gate: true, gateLabel: 'Transfer to OR', check: 'premedInterval', fullWaitSec: v('PRE_INDUCTION_DWELL_SEC'),
        actions: [['transfer_to_or']], describe: `pre-op holding: enabled ${T('PREMED_TO_TRANSFER_SEC') / 60} min after any premedication bolus has ended (countdown shown)` },
      { id: 'start_sedation', label: 'Start sedation', gate: true, gateLabel: 'Approve & start sedation', check: 'orSetup',
        actions: [['set_fio2', v('SEDATION_FIO2')], ['start_sedation']], describe: `after OR setup (${T('OR_SETUP_SEC') / 60} min, monitors): supplemental O2 FiO2 ${v('SEDATION_FIO2')}, then sedation plan steps run at their offsets` },
      { id: 'start_procedure', label: 'Start procedure', gate: true, gateLabel: 'Start procedure', check: 'preProcedure', holdSec: v('SEDATION_TARGET_HOLD_SEC'), timeoutSec: v('SEDATION_TARGET_TIMEOUT_SEC'), actions: [['start_procedure']],
        describe: `pre-procedure verification: plan sedation target held for ${v('SEDATION_TARGET_HOLD_SEC')} s with all sedation plan steps run, antibiotic in window if indicated, and the WHO time out confirmed by the clinician (the full demonstration pauses for it)` },
      { id: 'end_procedure', label: 'End procedure → recovery', gate: true, gateLabel: 'End procedure', fullWaitSec: v('PROCEDURE_DURATION_SEC'),
        actions: [['end_procedure'], ['end_sedation']], describe: 'ends the procedure and starts recovery (plan stop steps run)' },
      { id: 'recovery', label: 'Recovery', gate: false, check: 'recovery', holdSec: v('RECOVERY_HOLD_SEC'), timeoutSec: v('RECOVERY_TIMEOUT_SEC'), actions: [], final: true,
        describe: `complete when sedation level is ${v('RECOVERY_LEVEL_MAX')} or awake` },
    ];
  }
  return [
    { id: 'transfer_to_or', label: 'Transfer to OR', gate: true, gateLabel: 'Transfer to OR', check: 'premedInterval', fullWaitSec: v('PRE_INDUCTION_DWELL_SEC'),
      actions: [['transfer_to_or']], describe: `pre-op holding: enabled ${T('PREMED_TO_TRANSFER_SEC') / 60} min after any premedication bolus has ended (countdown shown)` },
    { id: 'preoxygenate', label: 'OR setup → preoxygenation', gate: false, check: 'orSetup',
      actions: [['set_fio2', v('INDUCTION_FIO2')]], describe: `after OR setup (${T('OR_SETUP_SEC') / 60} min, monitors applied): preoxygenation FiO2 ${v('INDUCTION_FIO2')}` },
    { id: 'start_induction', label: 'Start induction', gate: true, gateLabel: 'Approve & start induction', check: 'preoxygenation',
      actions: [['mask_ventilate'], ['start_induction']], describe: `enabled after ${T('PREOXYGENATION_SEC') / 60} min of preoxygenation and at least ${PREMED_TO_INDUCTION_MIN_SEC / 60} min after the premedication ended (countdown shown); bag-mask ventilation, then induction plan steps run at their offsets` },
    { id: 'secure_airway', label: 'Secure airway', gate: true, gateLabel: 'Intubate (secure airway)', check: 'intubating', timeoutSec: v('INTUBATION_TIMEOUT_SEC'),
      actions: [['secure_airway']], describe: 'enabled when intubating conditions are met; tube + mechanical ventilation' },
    { id: 'confirm_tube', label: 'Confirm tube placement', gate: true, gateLabel: 'Confirm simulated exhaled CO₂', check: 'tubeConfirmation',
      actions: [['confirm_tube']], describe: 'wait for sustained simulated exhaled CO₂ before confirming placement' },
    { id: 'start_maintenance', label: 'Start maintenance', gate: true, gateLabel: 'Enter maintenance mode', fullWaitSec: v('MAINTENANCE_AFTER_AIRWAY_SEC'),
      actions: [['start_maintenance']], describe: 'maintenance plan steps run at their offsets; guided mode pauses once with a prompt if this is not confirmed 2 min after tube confirmation, or as the depth index rises toward the GA band limit — it never starts maintenance itself' },
    { id: 'start_surgery', label: 'Start surgery', gate: true, gateLabel: 'Start surgery (incision)', check: 'preIncision', timeoutSec: v('SURGERY_START_TIMEOUT_SEC'),
      actions: [['start_surgery']], describe: 'pre-incision verification, no time-based start: airway + ventilation, processed-EEG index in the GA band, analgesia per plan, neuromuscular block adequate, antibiotic in window (required), WHO time out confirmed by the clinician (the full demonstration waits for the state items and pauses for the clinician items; it never confirms them)' },
    { id: 'end_surgery', label: 'End surgery', gate: true, gateLabel: 'End surgery', fullWaitSec: v('SURGERY_DURATION_SEC'), actions: [['end_surgery']], describe: 'clinician-chosen end of surgery' },
    { id: 'begin_emergence', label: 'Begin emergence', gate: true, gateLabel: 'Enter emergence / extubation mode', fullWaitSec: v('CLOSING_BEFORE_EMERGENCE_SEC'),
      actions: [['begin_emergence']], describe: 'emergence plan steps run (agents off, antiemetic, reversal)' },
    { id: 'extubate', label: 'Extubate', gate: true, gateLabel: 'Extubate', check: 'readiness', holdSec: v('READINESS_HOLD_SEC'), timeoutSec: v('EXTUBATION_TIMEOUT_SEC'),
      actions: [['extubate']], describe: 'enabled only when sim.extubationReadiness() is met' },
    { id: 'observe', label: 'Observe after extubation', gate: false, minSec: v('POST_EXTUBATION_OBSERVE_SEC'), actions: [], final: true, describe: 'observation, then complete' },
  ];
}

class AutoRunner {
  constructor({ sim, plan, mode, config, actions, onEvent }) {
    if (!sim) throw new Error('createAutoRunner: sim is required');
    if (!AUTORUN_MODES.includes(mode)) throw new Error(`createAutoRunner: unknown mode '${mode}'`);
    this.sim = sim; this.mode = mode; this.config = config; this.actions = actions; this.onEvent = onEvent;
    this.planMode = (plan || sim.plan).mode === 'MAC' ? 'MAC' : 'GA';
    this.sedationTarget = (plan || sim.plan).sedationTarget || null;
    this.seq = buildSequence(this.planMode, config);
    this.state = 'idle'; this.idx = 0; this.enteredAt = null; this.metSince = null;
    this.lastCheckT = 0; this.timeoutWarned = false;
    this.maintPrompt = { depthArmed: false, depthSent: false, waitSent: false }; this.prompts = [];
    this.message = ''; this.pauseReasons = []; this.stopReason = null; this.unmetAtStop = [];
    this.history = []; this.pauses = []; this.startedAtSec = null; this.endedAtSec = null; this.manualControl = null;
    this.holdContinue = null; // clinician's "Continue with hold latched (this hold only)" choice, or null
  }

  get active() { return ACTIVE.has(this.state); }
  get current() { return this.seq[this.idx] || null; }
  _t() { return this.sim.state.tSec; }
  _v(k) { return this.config[k].value; }
  _log(msg) { this.sim.logNote('auto', `AUTO: ${msg}`); }
  _emit(type, extra = {}) { if (this.onEvent) this.onEvent({ type, message: this.message, status: this.status(), ...extra }); }

  start() {
    const S = this.sim.state;
    if (this.state !== 'idle') return { ok: false, message: 'Already started' };
    const prior = this.sim.autoRun && this.sim.autoRun !== this;
    if (S.phase !== 'premed' || S.airway.secured || prior || (S.periop && S.periop.transferAt !== null)) return { ok: false, message: 'Automatic and guided modes start from the beginning of a case; restart the case first.' };
    // An explicit interlock suspension is a manual override: guided/automatic modes never run under one
    // (the runner never suspends, ends a suspension, acknowledges or releases a hold).
    if (this.sim.core && this.sim.core.suspended) return { ok: false, refused: 'interlocks_suspended', message: SUSPENDED_START_MESSAGE };
    const gap = this._hypnoticGap();
    if (this.mode === 'full' && gap.blocking) { this._log(`Automatic demonstration refused to start: ${gap.message}`); return { ok: false, refused: 'maintenance_hypnotic', message: gap.message }; }
    this.state = 'running'; this.startedAtSec = this._t(); this.enteredAt = this._t(); this.lastCheckT = this._t();
    this.sim.autoRun = this;
    this.message = `${MODE_LABELS[this.mode]} started (${this.planMode}${this.planMode === 'MAC' ? `, target ${this.sedationTarget}` : ''}). ${this.mode === 'guided' ? 'You confirm every transition.' : 'Scripted sequence; gates pass on fixed timings.'}`;
    this._log(`${this.message} Plan doses are not changed. Banner: "${BANNERS[this.mode]}"`);
    this._emit('started');
    return { ok: true, message: this.message };
  }

  // ---------------------------------------------------------------- conditions
  /** Plan-level maintenance-hypnotic check (engine/plan-safety.js); GA only. */
  _hypnoticGap() {
    if (this.planMode !== 'GA' || typeof this.sim.maintenanceHypnoticGap !== 'function') return { blocking: false };
    return this.sim.maintenanceHypnoticGap();
  }

  _planPhaseDone(phases) {
    return this.sim.planStatus().filter((s) => phases.includes(s.phase)).every((s) => s.status !== 'pending');
  }

  /** Countdown helper: seconds remaining until `readyAt` (0 when reached). */
  _remain(readyAt) { return readyAt === null ? null : Math.max(0, Math.ceil(readyAt - this._t() - 1e-9)); }

  _check(step) {
    const sim = this.sim; const V = sim.state.vitals; const unmet = []; let items = null; let countdownSec = null;
    const per = sim.state.periop || {};
    switch (step.check) {
      case 'premedInterval': {
        const pm = premedStatus(sim);
        if (pm.pending) unmet.push(`${pm.pending} premedication step(s) still pending`);
        else if (pm.lastEndSec !== null) {
          countdownSec = this._remain(pm.lastEndSec + T('PREMED_TO_TRANSFER_SEC'));
          if (countdownSec > 0) unmet.push(`Pre-op holding: transfer ${T('PREMED_TO_TRANSFER_SEC') / 60} min after the premedication ended — ${countdownSec} s to go (owner-stated practice; midazolam label: sedation within 3–5 min [S17])`);
        }
        break;
      }
      case 'orSetup': {
        if (per.transferAt === null || per.transferAt === undefined) { unmet.push('Patient not yet transferred to the OR'); break; }
        countdownSec = this._remain(per.transferAt + T('OR_SETUP_SEC'));
        if (countdownSec > 0) unmet.push(`OR setup (monitors) — ${countdownSec} s to go (simulator convention)`);
        break;
      }
      case 'preoxygenation': {
        const pre = this.history.find((h) => h.id === 'preoxygenate');
        const pm = premedStatus(sim);
        const readyAt = Math.max(pre ? pre.tSec + T('PREOXYGENATION_SEC') : Infinity, pm.lastEndSec !== null ? pm.lastEndSec + PREMED_TO_INDUCTION_MIN_SEC : -Infinity);
        const gap = this._hypnoticGap();
        if (gap.blocking) unmet.push(gap.message);
        if (!pre) { unmet.push('Preoxygenation not started'); break; }
        countdownSec = this._remain(readyAt);
        if (countdownSec > 0) unmet.push(`Preoxygenation ${T('PREOXYGENATION_SEC') / 60} min${pm.lastEndSec !== null ? ` and ≥ ${PREMED_TO_INDUCTION_MIN_SEC / 60} min after the premedication ended` : ''} — ${countdownSec} s to go (no overlap of premedication with induction)`);
        break;
      }
      case 'intubating': {
        if (!this._planPhaseDone(['premed', 'induction'])) unmet.push('Induction plan steps still pending');
        const dMax = this._v('INTUBATION_DEPTH_MAX'); const tMax = this._v('INTUBATION_TOF_COUNT_MAX');
        if (!(V.depthIndex <= dMax)) unmet.push(`Processed-EEG depth index ${V.depthIndex} (needs ≤ ${dMax}; BIS-style, simulated)`);
        if (!(V.tofCount <= tMax)) unmet.push(`TOF count ${V.tofCount} (needs ≤ ${tMax})`);
        break;
      }
      case 'tubeConfirmation':
        if (sim.state.airway.co2Breaths < 7) unmet.push('Waiting for exhaled CO₂ over seven modeled breaths');
        break;
      case 'preIncision': case 'preProcedure': {
        let sed = null;
        if (step.check === 'preProcedure') {
          const u = [];
          const planDone = this._planPhaseDone(['premed', 'sedation']);
          if (!planDone) u.push('sedation plan steps still pending');
          const tgt = this.sedationTarget || 'moderate';
          const below = !(SEDATION_RANK[V.sedationLevel] >= SEDATION_RANK[tgt]);
          const ack = per.sedationAck || null;
          if (below && !ack) u.push(`Sedation below the planned target (${V.sedationLevel} vs ${tgt}; ASA continuum, illustrative mapping)`);
          if (SEDATION_RANK[V.sedationLevel] > SEDATION_RANK[tgt]) u.push(`Sedation deeper than planned (${V.sedationLevel} vs ${tgt}); reassess breathing`);
          sed = { met: u.length === 0, below, planDone, level: V.sedationLevel, target: tgt,
            detail: u.length ? u.join('; ') : below ? `${V.sedationLevel} (target ${tgt}) — below the target, acknowledged by the clinician at ${fmtT(ack.tSec)}` : `${V.sedationLevel} (target ${tgt})` };
        }
        items = preIncisionItems(sim, { planMode: this.planMode, sedationCheck: sed });
        // The GA band's lower edge: an index below it needs the clinician's acknowledgement (never automatic).
        const dep = items.find((x) => x.id === 'depth');
        if (dep && !dep.met) {
          const [, hi] = T('GA_DEPTH_BAND');
          if (V.depthIndex <= hi && per.depthAck) { dep.met = true; dep.detail += ' — below the band, acknowledged by the clinician'; }
          else if (V.depthIndex <= hi) { dep.clinician = true; dep.detail += ' — below the band: the clinician must acknowledge it (or lighten the anaesthetic)'; }
        }
        // Sedation below the plan target after every sedation plan step has run: a clinician item (titrate, or
        // acknowledge and start at the current level). Guided: offered at once; full demonstration: after
        // SEDATION_BELOW_TARGET_PAUSE_SEC, then it pauses — it never titrates or acknowledges on its own.
        const sedIt = items.find((x) => x.id === 'sedation');
        if (sedIt && !sedIt.met && sed && sed.below && sed.planDone) {
          const settled = this.mode === 'guided' || this._t() - this._sedationPlanEndSec() >= this._v('SEDATION_BELOW_TARGET_PAUSE_SEC') - 1e-9;
          sedIt.belowTarget = { level: sed.level, target: sed.target };
          if (settled) { sedIt.clinician = true; sedIt.detail += ' — titrate within the label range, or acknowledge and start the procedure at the current level (clinician only)'; }
        }
        for (const it of items) if (!it.met) unmet.push(`${it.label}: ${it.detail}`);
        break;
      }
      case 'readiness': {
        const r = sim.extubationReadiness();
        for (const c of r.criteria) if (!c.met) unmet.push(c.label);
        break;
      }
      case 'recovery': {
        const mx = this._v('RECOVERY_LEVEL_MAX');
        if (!(SEDATION_RANK[V.sedationLevel] <= SEDATION_RANK[mx])) unmet.push(`Sedation level ${V.sedationLevel} (needs ${mx} or awake)`);
        break;
      }
      default: break;
    }
    const clinicianUnmet = items ? items.filter((x) => !x.met && (x.clinician || x.id === 'antibiotic')) : [];
    const otherMet = items ? items.filter((x) => !x.met).every((x) => x.clinician || x.id === 'antibiotic') : unmet.length === 0;
    const abx = items ? items.find((x) => x.id === 'antibiotic' && !x.met) : null;
    return { met: unmet.length === 0, unmet, checklist: abx ? abx.detail : null, otherMet, clinicianUnmet, items, countdownSec };
  }

  /** End time of the last premed/sedation plan step (start + its "give over" time). */
  _sedationPlanEndSec() {
    let end = 0;
    for (const s of this.sim.plan.steps) {
      if (!['premed', 'sedation'].includes(s.phase) || !this.sim.executed.has(s.id)) continue;
      end = Math.max(end, this.sim.executed.get(s.id).tSec + (Number.isFinite(s.overSec) ? s.overSec : 0));
    }
    return end;
  }

  /** Reasons to pause: latched interlock hold; unacknowledged HIGH alarm active or raised since the last check. */
  blockers(sinceLast = true) {
    const S = this.sim.state; const out = [];
    // The engine core is read directly so a hold the user has just released (resume_hold) is not
    // reported as latched until the next step refreshes sim.state.interlocks.
    const latched = this.sim.core && typeof this.sim.core.holdLatched === 'boolean' ? this.sim.core.holdLatched : S.interlocks.holdLatched;
    const ep = S.interlocks.holdEpisode || null;
    // "Continue with hold latched" covers only the episode it was chosen for; it resets as soon as the hold is
    // released or a new episode begins (new trigger, newly held drug, or re-latch after recovery).
    if (this.holdContinue && (!latched || !ep || ep.id !== this.holdContinue.episodeId)) {
      this._log(`"Continue with hold latched" choice ended — ${!latched || !ep ? 'hold released' : `new hold episode (${triggerText(ep.triggers)} at ${fmtT(ep.latchedAtSec)})`}.`);
      this.holdContinue = null;
    }
    const continuing = !!(latched && ep && this.holdContinue && ep.id === this.holdContinue.episodeId);
    if (this._v('PAUSE_ON_INTERLOCK_HOLD') && latched && !continuing) {
      out.push({ kind: 'interlock_hold', episodeId: ep ? ep.id : null, headline: 'Interlock hold latched', message: `Interlock hold latched (held: ${S.interlocks.heldDrugs.join(', ') || 'no infusions running'}${ep ? `; ${triggerText(ep.triggers)}` : ''}). Automatic mode does not release holds — use "Resume hold" if appropriate, then Resume, or choose "Continue with hold latched (this hold only)".` });
    }
    const pr = this._v('PAUSE_ALARM_PRIORITIES');
    for (const a of S.alarms) {
      if (!pr.includes(a.priority) || a.acknowledged) continue;
      if (a.active || (sinceLast && a.sinceSec >= this.lastCheckT - 1e-9)) out.push({ kind: 'alarm', alarmId: a.id, headline: `${a.priority.toUpperCase()} alarm: ${a.message}`, message: `${a.priority.toUpperCase()} alarm needs a decision: ${a.message}. Automatic mode does not acknowledge alarms.` });
    }
    return out;
  }

  // ---------------------------------------------------------------- driving
  /** Call after every simulated second (sim.step(1)). */
  tick() {
    if (this.state !== 'running') return this.status();
    // A suspension started mid-run (from any caller, not only the UI) is a manual override: end the mode,
    // as the UI's takeOver does (05t audit, finding 3). The runner never suspends or ends a suspension.
    if (this.sim.core && this.sim.core.suspended) { this.takeOver('interlock suspension (manual override)'); return this.status(); }
    const t = this._t();
    const blk = this.blockers(true);
    this.lastCheckT = t;
    if (blk.length) { this._pause(blk, 'auto'); return this.status(); }
    const step = this.current;
    if (!step) return this.status();
    if (this.enteredAt === null) this.enteredAt = t;
    const el = t - this.enteredAt;
    const c = this._check(step);
    if (c.met) { if (this.metSince === null) this.metSince = t; } else this.metSince = null;
    if (step.gate && this.mode === 'guided') {
      this._maintenancePrompt(step, t, el);
      if (!c.met && step.timeoutSec && el >= step.timeoutSec && !this.timeoutWarned) {
        this.timeoutWarned = true;
        this.message = `${step.gateLabel}: conditions not met after ${Math.round(step.timeoutSec / 60)} min — ${c.unmet.join('; ')}. Still waiting; take over manually if needed.`;
        this._log(this.message); this._emit('timeout_warning', { unmet: c.unmet });
        // Pause once (2026-12): at 20x/60x a banner alone scrolls past while the clock runs on. Same pause as the
        // maintenance prompt: the clock stops, Resume continues waiting. Nothing is given, changed or confirmed.
        this.prompts.push({ tSec: t, kind: 'gate_timeout', step: step.id, depthIndex: null });
        this._pause([{ kind: 'gate_timeout', item: step.id, headline: `${step.gateLabel}: still waiting after ${Math.round(step.timeoutSec / 60)} min`, message: this.message }], 'auto');
      }
      return this.status();
    }
    const holdSec = step.holdSec || 0;
    const metHeld = c.met && t - this.metSince >= holdSec - 1e-9;
    const waitSec = Math.max(step.minSec || 0, step.gate ? step.fullWaitSec || 0 : 0);
    // Full demonstration: clinician-only items (WHO time out, an index below the GA band, missing antibiotic
    // prophylaxis) pause the sequence once every state item is met; the runner never confirms them itself.
    if (this.mode === 'full' && c.items && c.otherMet && c.clinicianUnmet.length && el >= waitSec - 1e-9) { this._pause(this._clinicianReasons(c), 'auto'); return this.status(); }
    if (metHeld && el >= waitSec - 1e-9) this._execute(step, 'auto', c);
    // (Once the conditions are met, the hold period runs to completion even past the time limit — e.g. after a
    // clinician acknowledgement given while paused; 2026-11.)
    else if (step.timeoutSec && el >= step.timeoutSec && !c.met) this._stop(`${step.label}: conditions not met within ${Math.round(step.timeoutSec / 60)} min`, c.unmet.length ? c.unmet : ['condition did not hold long enough']);
    return this.status();
  }

  _clinicianReasons(c) {
    return c.clinicianUnmet.map((x) => ({ kind: x.id === 'antibiotic' ? 'checklist' : 'clinician_confirm', item: x.id,
      headline: x.id === 'sedation' && x.belowTarget ? `Sedation below the planned target (${x.belowTarget.level} vs ${x.belowTarget.target})` : x.id === 'antibiotic' ? 'Antibiotic prophylaxis not in window' : `${x.label} — clinician needed`,
      message: x.id === 'antibiotic' ? `Antibiotic checklist needs the clinician: ${x.detail}. Automatic mode does not give or acknowledge it — give prophylaxis now, then Resume.`
        : `${x.label} needs the clinician (${x.detail}). Automatic mode never confirms it — confirm it, then Resume.` }));
  }

  /**
   * A clinician action pressed in the guided/automatic panel (does NOT end the mode; logged as the
   * clinician's): 'confirm_time_out', 'acknowledge_depth_below_band', 'give_prophylaxis' (guideline agent and dose).
   */
  clinicianAction(id) {
    if (!CLINICIAN_ACTIONS.includes(id)) return { ok: false, message: `Unknown clinician action ${id}` };
    let r;
    if (id === 'continue_with_hold') return this._continueWithHold();
    if (id === 'titrate_sedation') {
      const sug = sedationTitration(this.sim, this.config);
      if (sug.none) r = { ok: false, message: sug.none };
      else if (sug.waitSec > 0) r = { ok: false, message: `Reassess first — next titration step (${sug.label}) allowed in ${fmtT(sug.waitSec)}.` };
      else {
        const a = sug.kind === 'infusion'
          ? this.sim.administer({ drugId: sug.drugId, kind: 'infusion', rate: sug.rate, rateUnit: sug.rateUnit, regimenKey: sug.regimenKey }, { source: 'clinician' })
          : this.sim.administer({ drugId: sug.drugId, kind: 'bolus', amount: sug.amount, amountUnit: sug.amountUnit, overSec: sug.overSec || undefined, regimenKey: sug.regimenKey }, { source: 'clinician' });
        r = { ok: a.ok, message: a.ok ? `Clinician-approved sedation titration: ${sug.label} [${sug.sources.join(', ')}]` : a.reasons.join('; ') };
      }
    } else if (id === 'give_prophylaxis') {
      const sel = selectProphylaxis(this.sim.patient, this.sim.lib);
      if (!sel.drugId) return { ok: false, message: sel.reason };
      const rec = recommend(this.sim.patient, 'prophylaxis', sel.drugId, this.sim.lib);
      if (rec.locked || !rec.dose) return { ok: false, message: `${sel.drugId}: no guideline dose for this patient` };
      const a = this.sim.administer({ drugId: sel.drugId, kind: 'antibiotic', amount: rec.dose.value, amountUnit: rec.dose.unit }, { source: 'clinician' });
      r = { ok: a.ok, message: a.ok ? `Guideline prophylaxis given by the clinician (${sel.drugId} ${rec.dose.value} ${rec.dose.unit}) [${rec.sources.join(', ')}]` : a.reasons.join('; ') };
    } else r = this.actions[id] ? this.actions[id](this.sim) : this.sim.action(id);
    this._log(`clinician: ${r.message}`);
    this._emit('clinician', { action: id });
    return r;
  }

  /**
   * "Continue with hold latched (this hold only)" — pressed by the clinician while paused for an interlock hold.
   * Records the hold episode (held drugs + trigger codes + latch time) and resumes if nothing else blocks.
   * It does NOT release the hold (infusions stay held at zero) and does NOT acknowledge any alarm.
   */
  _continueWithHold() {
    const S = this.sim.state; const ep = S.interlocks.holdEpisode;
    const latched = this.sim.core ? this.sim.core.holdLatched : S.interlocks.holdLatched;
    if (this.state !== 'paused' || !this.pauseReasons.some((r) => r.kind === 'interlock_hold')) return { ok: false, message: 'Continue with hold latched is offered only while paused for an interlock hold.' };
    if (!latched || !ep) return { ok: false, message: 'No latched hold.' };
    this.holdContinue = { episodeId: ep.id, heldDrugs: [...ep.heldDrugs], triggers: [...ep.triggers], latchedAtSec: ep.latchedAtSec, chosenAtSec: this._t() };
    const message = `Clinician chose to continue with hold latched: ${ep.heldDrugs.join(', ') || 'no infusions'} held (${triggerText(ep.triggers)}; latched at ${fmtT(ep.latchedAtSec)}). This hold only — the hold is not released, held infusions stay at zero, alarms are not acknowledged.`;
    this._log(`clinician: ${message}`);
    this._emit('clinician', { action: 'continue_with_hold' });
    const res = this.resume();
    return { ok: true, message: res.ok ? message : `${message} ${res.message}`, resumed: res.ok };
  }

  /** Live timing checks (engine/timing.js) for the panel and the debrief. */
  timingChecks() { return liveTimingChecks(this.sim); }

  /** Steps the simulation and ticks, until `sec` seconds pass or the runner stops running (tests/Node use). */
  advance(sec) { for (let i = 0; i < sec && this.state === 'running'; i++) { this.sim.step(1); this.tick(); } return this.status(); }

  /**
   * Guided GA only: one-time prompts before maintenance has started, shown as a guided-mode pause. Reads state
   * only; it never calls a case action, sim.action, sim.administer or approve(). Gates covered: from "Secure airway" (induction has
   * started) to "Start maintenance".
   */
  _maintenancePrompt(step, t, el) {
    if (this.planMode !== 'GA' || !['secure_airway', 'confirm_tube', 'start_maintenance'].includes(step.id)) return;
    const P = this.maintPrompt; const idx = this.sim.state.vitals.depthIndex;
    const lim = this._v('MAINTENANCE_PROMPT_DEPTH');
    const hi = TIMING_CONFIG.GA_DEPTH_BAND.value[1];
    const gm = this.seq.find((x) => x.id === 'start_maintenance');
    const tail = `Your maintenance plan steps run only after you press "${gm ? gm.gateLabel : 'Start maintenance'}". Guided mode never starts maintenance, gives a drug or confirms a step for you.`;
    const show = Number.isFinite(idx) ? Math.round(idx) : 'unavailable';
    let msg = null; let kind = null;
    if (Number.isFinite(idx) && idx < lim) P.depthArmed = true;
    if (!P.depthSent && P.depthArmed && Number.isFinite(idx) && idx >= lim) {
      P.depthSent = true; kind = 'depth';
      msg = `Maintenance not started: the simulated depth index has risen to ${show} (GA band 40–${hi}; HIGH alarm above ${hi} for 60 s) — the induction dose is wearing off. ${step.id === 'start_maintenance' ? '' : `Next step: "${step.label}". `}${tail}`;
    } else if (!P.waitSent && step.id === 'start_maintenance' && el >= this._v('MAINTENANCE_PROMPT_WAIT_SEC') - 1e-9) {
      P.waitSent = true; kind = 'wait';
      msg = `Maintenance not started ${Math.round(el / 60)} min after tube placement was confirmed (depth index ${show}). ${tail}`;
    }
    if (!msg) return;
    this.prompts.push({ tSec: t, kind, step: step.id, depthIndex: Number.isFinite(idx) ? idx : null });
    // A pause like the HIGH-alarm pause: the clock stops so the prompt cannot scroll past at 20x/60x, and
    // Resume (not Play, which would end guided mode) continues. Nothing is given, changed or confirmed.
    this._pause([{ kind: 'maintenance_prompt', item: kind, headline: 'Maintenance not started', message: msg }], 'auto');
  }

  /** Guided mode: the clinician approves the current gate. */
  approve(gateId) {
    const step = this.current;
    if (this.mode !== 'guided') return { ok: false, message: 'Gates are approved automatically in the full demonstration' };
    if (this.state === 'paused') return { ok: false, message: `Paused: ${this.pauseReasons.map((r) => r.message).join(' ')}` };
    if (this.state !== 'running' || !step) return { ok: false, message: `Guided mode is ${this.state}` };
    if (!step.gate || step.id !== gateId) return { ok: false, message: `Current step is "${step.label}", not ${gateId}` };
    const blk = this.blockers(false);
    if (blk.length) { this._pause(blk, 'auto'); return { ok: false, message: this.message }; }
    const c = this._check(step);
    if (!c.met) return { ok: false, message: `${step.gateLabel} is not available yet: ${c.unmet.join('; ')}`, unmet: c.unmet };
    return this._execute(step, 'clinician', c);
  }

  _execute(step, by, _conditions) {
    const t = this._t();
    const n = this.seq.length; const k = this.idx + 1;
    this._log(`step ${k}/${n} — ${step.label}${by === 'clinician' ? ' (approved by the clinician)' : this.mode === 'guided' ? ' (automatic within the approved phase)' : ' (automatic demonstration)'}${step.check ? ' — conditions met' : ''}`);
    const results = [];
    for (const [name, arg] of step.actions) {
      if (name === 'mask_ventilate' && (this.sim.state.airway.maskVentilation || this.sim.state.airway.secured)) continue; // toggle: only switch on
      const fn = this.actions[name];
      const r = fn ? fn(this.sim, arg) : { ok: false, message: `Unknown case action ${name}` };
      results.push({ action: name, ...r });
      if (!r.ok) { this._stop(`${step.label}: action ${name} did not complete — ${r.message}`, r.readiness ? r.readiness.criteria.filter((x) => !x.met).map((x) => x.label) : []); return { ok: false, message: r.message }; }
    }
    if (step.id === 'start_surgery' && this.mode === 'full' && typeof this.sim.setPlannedSurgeryEnd === 'function') this.sim.setPlannedSurgeryEnd(t + this._v('SURGERY_DURATION_SEC'));
    this.history.push({ id: step.id, label: step.label, tSec: t, by });
    this.idx += 1; this.enteredAt = t; this.metSince = null; this.timeoutWarned = false;
    this.message = `${step.label} done${results.length ? `: ${results.map((r) => String(r.message).replace(/\.+$/, '')).join(' · ')}` : ''}.`;
    this._emit('step', { stepId: step.id });
    if (step.final || this.idx >= this.seq.length) this._complete();
    return { ok: true, message: this.message };
  }

  _pause(reasons, by) {
    this.state = 'paused'; this.pauseReasons = reasons;
    this.pauses.push({ tSec: this._t(), by, reasons: reasons.map((r) => r.message), resumedAtSec: null });
    this.message = by === 'user' ? reasons[0].message : `Paused — ${reasons.map((r) => r.message).join(' ')}`;
    this._log(this.message);
    this._emit('paused', { reasons });
  }

  pause(message = 'Paused by the user.') {
    if (this.state !== 'running') return { ok: false, message: `Not running (${this.state})` };
    this._pause([{ kind: 'user', message }], 'user');
    return { ok: true, message: this.message };
  }

  resume() {
    if (this.state !== 'paused') return { ok: false, message: `Not paused (${this.state})` };
    const blk = this.blockers(false);
    const ck = this.current && this.mode === 'full' ? this._check(this.current) : null;
    if (ck && ck.items && ck.otherMet && ck.clinicianUnmet.length) blk.push(...this._clinicianReasons(ck).map((r) => ({ ...r, message: `Still needed: ${r.message}` })));
    if (blk.length) { this.pauseReasons = blk; this.message = `Still paused — ${blk.map((r) => r.message).join(' ')}`; this._emit('still_paused', { reasons: blk }); return { ok: false, message: this.message }; }
    this.state = 'running'; this.pauseReasons = [];
    const p = this.pauses[this.pauses.length - 1]; if (p) p.resumedAtSec = this._t();
    this.lastCheckT = this._t() + 1e-6;
    this.message = 'Resumed by the user.';
    this._log(this.message); this._emit('resumed');
    return { ok: true, message: this.message };
  }

  /** Any manual control ends automatic/guided mode; the case continues under manual control. */
  takeOver(control = 'manual control') {
    if (!this.active) return { ok: false, message: `Not active (${this.state})` };
    this.state = 'manual'; this.manualControl = control; this.endedAtSec = this._t();
    this.message = `${MODE_LABELS[this.mode]} ended — manual control used (${control}). The case continues under manual control.`;
    this._log(this.message); this._emit('ended');
    return { ok: true, message: this.message };
  }

  _stop(reason, unmet = []) {
    this.state = 'stopped'; this.stopReason = reason; this.unmetAtStop = unmet; this.endedAtSec = this._t();
    this.message = `${MODE_LABELS[this.mode]} stopped — ${reason}${unmet.length ? `. Unmet: ${unmet.join('; ')}` : ''}. Continue manually.`;
    this._log(this.message); this._emit('stopped', { unmet });
  }

  _complete() {
    this.state = 'completed'; this.endedAtSec = this._t();
    this.message = `${MODE_LABELS[this.mode]} complete — ${this.planMode === 'GA' ? 'extubated with readiness met and observed' : 'procedure finished and recovery level reached'}.`;
    this._log(this.message); this._emit('completed');
  }

  // ---------------------------------------------------------------- readouts
  status() {
    const step = this.current; const t = this._t();
    let cur = null;
    if (step) {
      const c = this._check(step);
      const el = this.enteredAt === null ? 0 : t - this.enteredAt;
      cur = { id: step.id, label: step.label, gate: !!step.gate, gateLabel: step.gateLabel || null, index: this.idx, total: this.seq.length, describe: step.describe,
        conditionsMet: c.met, unmet: c.unmet, checklist: c.checklist, countdownSec: c.countdownSec, items: c.items ? c.items.map((x) => ({ ...x })) : null, elapsedSec: el, timedOut: !!(step.timeoutSec && el >= step.timeoutSec && !c.met),
        enabled: this.mode === 'guided' && this.state === 'running' && !!step.gate && c.met };
    }
    return { mode: this.mode, modeLabel: MODE_LABELS[this.mode], banner: BANNERS[this.mode], planMode: this.planMode, state: this.state, active: this.active, message: this.message,
      pauseReasons: this.pauseReasons.map((r) => r.message),
      pauseDetails: this.state === 'paused' ? this.pauseReasons.map((r) => ({ kind: r.kind, item: r.item || null, alarmId: r.alarmId || null, headline: r.headline || r.message, message: r.message, action: pauseAction(r) })) : [],
      titration: cur && cur.items && cur.items.some((x) => x.id === 'sedation' && !x.met && x.clinician) ? sedationTitration(this.sim, this.config) : null,
      stopReason: this.stopReason, unmetAtStop: this.unmetAtStop.slice(), current: cur,
      canContinueWithHold: this.state === 'paused' && this.pauseReasons.some((r) => r.kind === 'interlock_hold'),
      holdContinue: this.holdContinue ? { ...this.holdContinue, heldDrugs: [...this.holdContinue.heldDrugs], triggers: [...this.holdContinue.triggers] } : null,
      sequence: this.seq.map((s, i) => ({ id: s.id, label: s.label, gate: !!s.gate, gateLabel: s.gateLabel || null, describe: s.describe, done: i < this.idx, current: i === this.idx && this.active })) };
  }

  /** For sim.summary().automatic, the debrief and the session JSON. */
  record() {
    return {
      used: true, mode: this.mode, modeLabel: MODE_LABELS[this.mode], banner: BANNERS[this.mode], planMode: this.planMode,
      outcome: this.state, startedAtSec: this.startedAtSec, endedAtSec: this.endedAtSec,
      stoppedAt: this.state === 'stopped' || this.state === 'manual' || this.state === 'paused' ? { step: this.current ? this.current.label : null, tSec: this.state === 'paused' ? this._t() : this.endedAtSec } : null,
      stopReason: this.stopReason, unmet: this.unmetAtStop.slice(), manualControl: this.manualControl,
      pauseReasons: this.state === 'paused' ? this.pauseReasons.map((r) => r.message) : [],
      steps: this.history.map((h) => ({ ...h })), pauses: this.pauses.map((p) => ({ ...p, reasons: p.reasons.slice() })), prompts: (this.prompts || []).map((x) => ({ ...x })),
      note: 'Scripted sequence of the manual case actions; plan doses unchanged. Not a controller and not a clinical recommendation.',
    };
  }
}

export { AutoRunner };

export function createAutoRunner({ sim, plan = null, mode = 'full', config = AUTORUN_CONFIG, actions = CASE_ACTIONS, onEvent = null } = {}) {
  return new AutoRunner({ sim, plan, mode, config, actions, onEvent });
}

