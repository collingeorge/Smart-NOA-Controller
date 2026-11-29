// Plan model helpers for the plan editor: step creation from recommend(), validation
// against sourced ranges, label ceilings and (when enabled) Smart NOA simulation ceilings.
// No DOM.
import { recommend, interpretCeilings, convertRateSafe, regimenKeyForPhase, evaluateWhen } from '../engine/dosing.js';
import { NOA_CONFIG, SIM_TO_PY_ID, CONTROLLED, PY_RATE_UNITS, aboveCeiling } from '../engine/interlocks.js';
import { scalarWeight } from '../engine/patient.js';
import { MIN_FIO2_WITH_N2O, FLUID_MODEL, LIDOCAINE_RULES, lidocaineLoadingDurationIssue, lidocainePretreatmentIssue, PROPOFOL_MAC_MIN_GIVE_OVER_SEC } from '../engine/sim.js';
import { selectProphylaxis } from '../engine/prophylaxis.js';
import { TEACHING_GUARDS, bolusTeachingLimit } from '../engine/teaching-ceilings.js';
import { overSecFromTiming } from '../data/scenarios.js';
import { convertAmount, roundSig } from '../engine/units.js';
import { loadingPairs } from '../engine/timing.js';
import { maintenanceHypnoticGap, tivaMaintenanceSteps, isMaintenanceHypnoticStep } from '../engine/plan-safety.js';

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function phasesFor(mode) { return mode === 'MAC' ? ['premed', 'sedation', 'emergence'] : ['premed', 'induction', 'maintenance', 'emergence']; }
export function keyForPhase(phase, target) { return regimenKeyForPhase(phase, target); }

let UID = 0;
export const newUid = () => `st${++UID}`;

/** A drug, a prophylaxis antibiotic or an IV fluid (all have id + name). */
export function getDrugById(lib, id) { return lib.DRUGS.find((d) => d.id === id) || (lib.ANTIBIOTICS || []).find((d) => d.id === id) || (lib.FLUIDS || []).find((f) => f.id === id) || null; }
export const isFluidStep = (s) => s.kind === 'fluid' || s.kind === 'fluid_bolus';
/** Antibiotic prophylaxis is indicated: explicit plan flag, else GA by default (simulator convention, PROPHYLAXIS_CONFIG.INDICATED_DEFAULT_GA). */
export function prophylaxisIndicated(plan) { const v = plan.prophylaxisByMode && plan.prophylaxisByMode[plan.mode]; return typeof v === 'boolean' ? v : plan.mode === 'GA'; }
export function setProphylaxisIndicated(plan, v) { plan.prophylaxisByMode = { ...(plan.prophylaxisByMode || {}), [plan.mode]: !!v }; }

/** Fluid step for the plan editor: maintenance (rate mL/h; 0 stops it) or a bolus (250/500 mL). */
export function makeFluidStep(c, fluidId, kind, value, phase, atSec = 0) {
  const f = (c.lib.FLUIDS || []).find((x) => x.id === fluidId);
  if (!f) return { steps: [], reason: `Unknown fluid ${fluidId}` };
  const base = { uid: newUid(), phase, atSec, drugId: f.id, fluidId: f.id, regimenKey: null, filledFor: c.patientVersion, addWarnings: [] };
  if (kind === 'fluid') return { steps: [{ ...base, kind: 'fluid', rate: isNum(value) ? value : FLUID_MODEL.MAINTENANCE_DEFAULT_ML_H, rateUnit: 'mL/h' }], reason: null };
  return { steps: [{ ...base, kind: 'fluid_bolus', amount: isNum(value) ? value : FLUID_MODEL.DEFAULT_ML, amountUnit: 'mL' }], reason: null };
}

/** Antibiotic prophylaxis step ('auto' = guideline selection for this patient). */
export function makeAntibioticStep(c, drugId, phase, atSec = 0) {
  const id = drugId === 'auto' ? selectProphylaxis(c.patient, c.lib).drugId : drugId;
  if (!id) return { steps: [], reason: 'No prophylaxis agent available for this patient.' };
  const rec = recommend(c.patient, 'prophylaxis', id, c.lib);
  if (rec.locked) return { steps: [], reason: `${getDrugById(c.lib, id).name} is locked: ${rec.lockReasons.join('; ')}` };
  return { steps: [{ uid: newUid(), phase, atSec, drugId: id, regimenKey: 'prophylaxis', kind: 'antibiotic', amount: rec.dose.value, amountUnit: rec.dose.unit, filledFor: c.patientVersion, addWarnings: rec.warnings.slice() }], reason: null };
}
export function isInhaledDrug(drug) { return !!drug && (drug.cls === 'volatile' || drug.cls === 'gas' || drug.amountUnit === '%'); }
export function isNitrousDrug(drug) { return !!drug && drug.id === 'nitrous_oxide'; }

/** Same weight the engine uses for rate conversions (first rate regimen with a scalar). */
export function rateWeightFor(drug, p) {
  const regs = drug.regimens || {};
  for (const k of ['maintenance', 'sedation_moderate', 'sedation_deep', 'sedation_minimal', ...Object.keys(regs)]) if (regs[k] && regs[k].rate && regs[k].scalar) return scalarWeight(p, regs[k].scalar).weightKg;
  return p.weightKg;
}

/** Smart NOA (Python config.yaml) simulation rate ceiling expressed in `unit`, or null if the drug is not controlled. */
export function interlockCeiling(drug, unit, patient) {
  const py = SIM_TO_PY_ID[drug.id];
  if (!py || !CONTROLLED.includes(py)) return null;
  const ceil = NOA_CONFIG.simulation_rate_ceilings[py]; const pyUnit = PY_RATE_UNITS[py];
  const w = rateWeightFor(drug, patient);
  const v = unit === pyUnit ? ceil : convertRateSafe(ceil, pyUnit, unit, w);
  if (!isNum(v)) return null;
  // Display value: 4 significant figures, but never above the ceiling once converted back.
  let shown = unit === pyUnit ? ceil : roundSig(v);
  if (unit !== pyUnit && aboveCeiling(convertRateSafe(shown, unit, pyUnit, w), ceil)) { const p = Math.pow(10, 3 - Math.floor(Math.log10(Math.abs(v)))); shown = Math.floor(v * p) / p; }
  return { value: shown, unit, pyValue: ceil, pyUnit, weightKg: w };
}

/** Same comparison as the engine (sim.js admission and InterlockCore.rateFaults): in the Python unit, shared tolerance. */
export function exceedsInterlockCeiling(drug, rate, unit, patient) {
  const ic = interlockCeiling(drug, unit, patient);
  if (!ic || !isNum(rate)) return false;
  const pyRate = convertRateSafe(rate, unit, ic.pyUnit, ic.weightKg);
  return pyRate === null || aboveCeiling(pyRate, ic.pyValue);
}

export function interlockNote(rec, ic) {
  const r = rec.rate.range;
  return `Label range ${r.min ?? 0}–${r.max ?? '?'} ${rec.rate.unit} (default ${rec.rate.value}); Smart NOA simulation ceiling ${ic.pyValue} ${ic.pyUnit} applies in every mode, so the ceiling was pre-filled.`;
}

/** Steps for a drug + regimen (an infusion with a loading dose gives two steps). Returns { steps, reason }. */
export function makeSteps({ lib, patient, interlocks, patientVersion }, drugId, regimenKey, phase, atSec = 0) {
  const drug = getDrugById(lib, drugId);
  const rec = recommend(patient, regimenKey, drugId, lib);
  if (rec.locked) return { steps: [], reason: `${drug.name} is locked: ${rec.lockReasons.join('; ')}` };
  if (!rec.available) return { steps: [], reason: rec.warnings.join('; ') };
  const base = { phase, atSec, drugId, regimenKey, filledFor: patientVersion, addWarnings: rec.warnings.slice() };
  const out = [];
  if (rec.kind === 'bolus' && rec.dose) {
    out.push({ ...base, uid: newUid(), kind: 'bolus', amount: rec.dose.value, amountUnit: rec.dose.unit, overSec: rec.route && rec.route !== 'IV' ? null : overSecFromTiming(rec.timing), route: rec.route || null });
  } else if (rec.kind === 'infusion' && rec.rate) {
    // Loading dose, then the maintenance infusion when the loading ends (label sequence; engine/timing.js).
    let infAt = atSec;
    if (rec.loading && isNum(rec.loading.value)) {
      const ov = rec.loading.overSec || null;
      out.push({ ...base, uid: newUid(), kind: 'bolus', loading: true, amount: rec.loading.value, amountUnit: rec.loading.unit, overSec: ov });
      if (ov) infAt = atSec + ov;
    }
    const st = { ...base, atSec: infAt, uid: newUid(), kind: 'infusion', rate: rec.rate.value, rateUnit: rec.rate.unit, labelDefault: rec.rate.value };
    if (infAt !== atSec) {
      const why = { text: `Loading over ${Math.round((infAt - atSec) / 6) / 10} min, then maintenance: the infusion starts when the loading dose ends (label sequence).`, provenance: 'label', sources: [...(rec.sources || [])] };
      out[out.length - 1].timingRationale = why; st.timingRationale = why; st.afterLoadingOf = drugId;
    }
    const ic = interlockCeiling(drug, rec.rate.unit, patient);
    if (interlocks && ic && exceedsInterlockCeiling(drug, rec.rate.value, rec.rate.unit, patient)) { st.rate = ic.value; st.prefillNote = interlockNote(rec, ic); }
    out.push(st);
  } else if (rec.kind === 'inhaled' && rec.rate) {
    out.push({ ...base, uid: newUid(), kind: 'inhaled', rate: rec.rate.value, rateUnit: '%' });
  } else {
    return { steps: [], reason: `No sourced value for ${drug.name} (${regimenKey}).` };
  }
  return { steps: out, reason: null };
}

/** Re-fill an existing step's dose/rate from recommend() (keeps timing/order). */
export function refillStep(c, step) {
  if (step.kind === 'stop') return step;
  if (isFluidStep(step)) { step.filledFor = c.patientVersion; return step; }
  if (step.kind === 'antibiotic') {
    const r = recommend(c.patient, 'prophylaxis', step.drugId, c.lib);
    step.filledFor = c.patientVersion; step.addWarnings = r.warnings.slice();
    if (!r.locked && r.dose) { step.amount = r.dose.value; step.amountUnit = r.dose.unit; }
    return step;
  }
  const rec = recommend(c.patient, step.regimenKey, step.drugId, c.lib);
  const drug = getDrugById(c.lib, step.drugId);
  step.filledFor = c.patientVersion; step.addWarnings = rec.warnings.slice(); delete step.prefillNote;
  if (!rec.available || rec.locked) return step;
  if (step.kind === 'bolus') {
    const d = step.loading ? rec.loading : rec.dose;
    if (d && isNum(d.value)) { step.amount = d.value; step.amountUnit = d.unit; step.overSec = step.loading ? (d.overSec || null) : rec.route && rec.route !== 'IV' ? null : overSecFromTiming(rec.timing); step.route = step.loading ? null : rec.route || null; }
  } else if (rec.rate) {
    step.rate = step.kind === 'inhaled' ? rec.rate.value : rec.rate.value; step.rateUnit = rec.rate.unit; step.labelDefault = rec.rate.value;
    if (step.kind === 'infusion') {
      const ic = interlockCeiling(drug, rec.rate.unit, c.patient);
      if (ic && exceedsInterlockCeiling(drug, rec.rate.value, rec.rate.unit, c.patient)) { step.rate = ic.value; step.prefillNote = interlockNote(rec, ic); }
    }
  }
  return step;
}

/** Convert an engine plan (from buildPlan) into editor steps. */
export function stepsFromBuiltPlan(c, plan, { preserveRates = false } = {}) {
  return plan.steps.map((s) => {
    const st = { uid: newUid(), phase: s.phase, atSec: s.atSec || 0, drugId: s.drugId, regimenKey: s.regimenKey || null, kind: s.kind, filledFor: c.patientVersion, addWarnings: [], ...(s.addedBy ? { addedBy: s.addedBy } : {}),
      ...(s.timingRationale ? { timingRationale: s.timingRationale } : {}), ...(isNum(s.beforeEndSec) ? { beforeEndSec: s.beforeEndSec } : {}), ...(s.afterLoadingOf ? { afterLoadingOf: s.afterLoadingOf } : {}) };
    if (s.kind === 'fluid') return { ...st, fluidId: s.fluidId, rate: s.rate, rateUnit: s.rateUnit ?? 'mL/h' };
    if (s.kind === 'fluid_bolus') return { ...st, fluidId: s.fluidId, amount: s.amount, amountUnit: s.amountUnit ?? 'mL' };
    if (s.kind === 'antibiotic') return { ...st, amount: s.amount, amountUnit: s.amountUnit, route: s.route || null, addWarnings: recommend(c.patient, 'prophylaxis', s.drugId, c.lib).warnings.slice() };
    if (s.kind === 'bolus') Object.assign(st, { amount: s.amount, amountUnit: s.amountUnit, overSec: s.overSec || null, loading: !!s.loading, route: s.route || null });
    if (s.kind === 'infusion' || s.kind === 'inhaled') Object.assign(st, { rate: s.rate, rateUnit: s.rateUnit, labelDefault: s.rate });
    if (s.kind !== 'stop') {
      const rec = recommend(c.patient, st.regimenKey, st.drugId, c.lib);
      st.addWarnings = rec.warnings.slice();
      if (s.kind === 'infusion' && !preserveRates) {
        const ic = interlockCeiling(getDrugById(c.lib, s.drugId), s.rateUnit, c.patient);
        if (ic && exceedsInterlockCeiling(getDrugById(c.lib, s.drugId), s.rate, s.rateUnit, c.patient) && rec.rate) { st.rate = ic.value; st.prefillNote = interlockNote(rec, ic); }
      }
      if (s.kind === 'inhaled' && rec.rate && rec.rate.ageAdjustedMac && Math.abs(s.rate - rec.rate.ageAdjustedMac.value) < 1e-9) st.dialNote = `Example plan dial = 1.0 × age-adjusted MAC (${rec.rate.ageAdjustedMac.value} %), clamped to the label range.`;
    }
    return st;
  });
}

/**
 * Validate one step. Returns { errors:[{text, fix?}], warnings:[text], rec }.
 * fix: { label, apply(step) } quick-fix offered next to an error.
 */
export function checkStep(c, step, allSteps) {
  const errors = []; const warnings = [];
  const drug = getDrugById(c.lib, step.drugId);
  if (!drug) return { errors: [{ text: `Unknown drug ${step.drugId}` }], warnings, rec: null };
  const isFluid = (c.lib.FLUIDS || []).some(({ id }) => id === step.drugId);
  const isAntibiotic = (c.lib.ANTIBIOTICS || []).some(({ id }) => id === step.drugId);
  if (isFluid !== isFluidStep(step) || isAntibiotic !== (step.kind === 'antibiotic')) {
    return { errors: [{ text: `${drug.name}: this administration method does not match the selected item.` }], warnings, rec: null };
  }
  if (step.atSec === null || !isNum(step.atSec) || step.atSec < 0) errors.push({ text: 'Time offset must be mm:ss or h:mm:ss (e.g. 01:30).' });
  if (isFluidStep(step)) {
    if (step.kind === 'fluid' && step.rateUnit !== 'mL/h') errors.push({ text: 'Use mL/h for fluid maintenance.' });
    if (step.kind === 'fluid_bolus' && step.amountUnit !== 'mL') errors.push({ text: 'Use mL for fluid boluses.' });
    if (step.kind === 'fluid' && (!isNum(step.rate) || step.rate < 0 || step.rate > FLUID_MODEL.MAINTENANCE_MAX_ML_H)) errors.push({ text: `Maintenance rate must be 0–${FLUID_MODEL.MAINTENANCE_MAX_ML_H} mL/h (0 stops the infusion).` });
    if (step.kind === 'fluid_bolus' && !FLUID_MODEL.ALLOWED_ML.includes(step.amount)) errors.push({ text: `Fluid bolus must be ${FLUID_MODEL.ALLOWED_ML.join(' or ')} mL.` });
    for (const ci of drug.cautions || []) if (evaluateWhenSafe(ci.when, c.patient)) warnings.push(ci.message);
    return { errors, warnings, rec: null };
  }
  if (step.kind === 'antibiotic') {
    const rec = recommend(c.patient, 'prophylaxis', step.drugId, c.lib);
    if (step.route && step.route.toUpperCase() !== 'IV') errors.push({ text: `${drug.name}: the simulator supports intravenous prophylaxis only.` });
    if (rec.locked) errors.push({ text: `Locked for this patient: ${rec.lockReasons.join('; ')}` });
    else if (!isNum(step.amount) || step.amount <= 0) errors.push({ text: 'Dose must be a positive number.' });
    else {
      try {
        const amount = convertAmount(step.amount, step.amountUnit || drug.amountUnit, drug.amountUnit);
        if (!isNum(amount) || amount <= 0) errors.push({ text: 'Dose is unusable after unit conversion.' });
        else if (!isNum(rec.dose?.range?.max)) errors.push({ text: 'No simulator prophylaxis dose limit is available.' });
        else if (amount > rec.dose.range.max + 1e-9) errors.push({ text: `${drug.name}: dose exceeds the simulator prophylaxis maximum of ${rec.dose.range.max} ${drug.amountUnit} for this patient.` });
        else if (amount < rec.dose.range.min - 1e-9) warnings.push(`Dose is below the guideline dose of ${rec.dose.range.min} ${drug.amountUnit} for this patient.`);
      } catch (e) { errors.push({ text: e.message }); }
    }
    return { errors, warnings, rec };
  }
  if (step.kind === 'stop') {
    const started = allSteps.some((s) => s.drugId === step.drugId && (s.kind === 'infusion' || s.kind === 'inhaled'));
    if (!started) warnings.push(`No ${drug.name} infusion or dial setting earlier in the plan; this stop does nothing.`);
    if (step.beforeEndSec !== null && step.beforeEndSec !== undefined && (!isNum(step.beforeEndSec) || step.beforeEndSec < 0)) errors.push({ text: '“Before end of surgery” must be a number of minutes ≥ 0 (blank = not anchored).' });
    else if (isNum(step.beforeEndSec) && step.phase !== 'maintenance') errors.push({ text: '“Before end of surgery” applies only to a stop in the maintenance phase.' });
    return { errors, warnings, rec: null };
  }
  const rec = recommend(c.patient, step.regimenKey, step.drugId, c.lib);
  if (rec.locked) { errors.push({ text: `Locked for this patient: ${rec.lockReasons.join('; ')}` }); return { errors, warnings, rec }; }
  if (!rec.available) { errors.push({ text: `No sourced ${step.regimenKey} regimen for ${drug.name}. Remove this step.` }); return { errors, warnings, rec }; }
  const regimen = drug.regimens?.[step.regimenKey];
  const loading = step.kind === 'bolus' && !!regimen?.loading;
  if (!regimen || (regimen.kind !== step.kind && !loading) || (step.loading && !loading)) {
    errors.push({ text: `${drug.name}: select a regimen that supports this administration method.` });
    return { errors, warnings, rec };
  }
  const limits = interpretCeilings(drug, c.patient).filter((L) => !L.route || L.route === (step.route || rec.route || 'IV'));
  // Surgery-timing runtime rules (e.g. ketorolac) shown at plan time for the phases they concern.
  for (const r of drug.runtimeRules || []) if (Array.isArray(r.planPhases) && r.planPhases.includes(step.phase)) warnings.push(r.message);
  if (step.drugId === 'lidocaine') { const w = lidocaineOverlapWarning(c, allSteps); if (w) warnings.push(w); }
  if (step.kind === 'infusion') { const w = loadingOverlapWarning(step, allSteps, drug); if (w) warnings.push(w); }
  if (step.kind === 'bolus') {
    const routes = drug.bolusRoutes?.length ? drug.bolusRoutes : ['IV'];
    if (step.route && !routes.includes(step.route.toUpperCase())) errors.push({ text: `${drug.name}: this bolus route is unsupported.` });
    let amount = null;
    if (!isNum(step.amount) || step.amount <= 0) errors.push({ text: 'Dose must be a positive number.' });
    else {
      const d = loading ? rec.loading : rec.dose;
      try {
        amount = convertAmount(step.amount, step.amountUnit || drug.amountUnit, drug.amountUnit);
        if (!isNum(amount) || amount <= 0) errors.push({ text: 'Dose is unusable after unit conversion.' });
        else if (d && amount > d.range.max + 1e-9) errors.push({ text: `${drug.name}: dose exceeds the simulator maximum of ${d.range.max} ${d.unit} for this regimen.` });
        else if (d && amount < d.range.min - 1e-9) warnings.push(`Dose is below the sourced range ${d.range.min}–${d.range.max} ${d.unit}.`);
      } catch (e) { errors.push({ text: e.message }); }
      for (const L of limits) {
        if (L.type === 'bolus' && amount > L.absolute + 1e-9) errors.push({ text: `Blocked: single dose above ${L.label} (${roundSig(L.absolute)} ${drug.amountUnit} for this patient).`, fix: { label: `Use ${roundSig(L.absolute)} ${drug.amountUnit}`, apply: (s) => { s.amount = roundSig(L.absolute); s.amountUnit = drug.amountUnit; } } });
        if (L.type === 'cumulative') {
          const total = allSteps.filter((s) => s.drugId === step.drugId && s.kind === 'bolus' && isNum(s.amount) && s.amount > 0).reduce((sum, s) => {
            try { return sum + convertAmount(s.amount, s.amountUnit || drug.amountUnit, drug.amountUnit); }
            catch { return sum; } // The invalid step reports its own unit error.
          }, 0);
          if (total > L.absolute + 1e-9) errors.push({ text: `Blocked: planned total ${roundSig(total)} ${drug.amountUnit} exceeds ${L.label} (${roundSig(L.absolute)} ${drug.amountUnit} for this patient${L.daily ? '; daily limit applied to the session' : ''}).` });
        }
      }
      // Simulator teaching ceiling (engine/teaching-ceilings.js): a planned step is never confirmed, so a plan whose
      // bolus total is above the guard would be refused at run time. Block it here instead (29 Nov 2026).
      const route = (step.route || 'IV').toUpperCase();
      const tg = TEACHING_GUARDS.find((g) => g.drugId === step.drugId && g.routes.includes(route));
      const tgLimit = tg && isNum(amount) && amount > 0 ? bolusTeachingLimit(tg, drug, (key) => recommend(c.patient, key, step.drugId, c.lib)) : null;
      if (tgLimit !== null && isNum(tgLimit)) {
        const total = allSteps.filter((s) => s.drugId === step.drugId && s.kind === 'bolus' && (s.route || 'IV').toUpperCase() === route && isNum(s.amount) && s.amount > 0).reduce((sum, s) => {
          try { return sum + convertAmount(s.amount, s.amountUnit || drug.amountUnit, drug.amountUnit); }
          catch { return sum; } // The invalid step reports its own unit error.
        }, 0);
        if (total > tgLimit + 1e-9) errors.push({ text: `Blocked: planned ${tg.label} total ${roundSig(total)} ${drug.amountUnit} exceeds the simulator teaching ceiling of ${roundSig(tgLimit)} ${drug.amountUnit} for this patient${tg.factor ? ` (${tg.value} ${tg.unit})` : ''}. This is a teaching guard, not a clinical limit; planned doses never pass it. Give any further dose manually during the run, where it needs your explicit confirmation.` });
      }
    }
    // IV lidocaine analgesic loading: planned total ≤ 1.5 mg/kg IBW per case (S1; one allowance per case is a simulator convention).
    if (step.drugId === 'lidocaine' && step.regimenKey === LIDOCAINE_RULES.PRETREATMENT_REGIMEN && isNum(amount) && amount > 0) {
      const issue = lidocainePretreatmentIssue(drug, amount);
      if (issue) errors.push({ text: issue });
      if (step.overSec) errors.push({ text: 'Lidocaine pretreatment is an IV injection before propofol in this exercise [S11].' });
      if (allSteps.some((s) => s !== step && s.drugId === 'lidocaine' && s.kind === 'bolus' && s.regimenKey === LIDOCAINE_RULES.PRETREATMENT_REGIMEN)) {
        errors.push({ text: 'Simulator rule: only one lidocaine pretreatment is allowed per case [S11].' });
      }
    }
    if (step.drugId === 'lidocaine' && step.regimenKey !== LIDOCAINE_RULES.PRETREATMENT_REGIMEN) {
      const issue = lidocaineLoadingDurationIssue(step.overSec);
      if (issue) errors.push({ text: issue, fix: { label: 'Set duration to 10 min', apply(s) { s.overSec = LIDOCAINE_RULES.MIN_LOAD_SEC; } } });
      const lr = recommend(c.patient, 'induction', 'lidocaine', c.lib);
      const lim = lr && lr.dose ? lr.dose.range.max : null;
      const total = allSteps.filter((s) => s.drugId === 'lidocaine' && s.kind === 'bolus' && s.regimenKey !== LIDOCAINE_RULES.PRETREATMENT_REGIMEN && isNum(s.amount)).reduce((a, s) => {
        try {
          const amount = convertAmount(s.amount, s.amountUnit || drug.amountUnit, drug.amountUnit);
          return isNum(amount) && amount > 0 ? a + amount : a;
        } catch { return a; } // The invalid step reports its own unit error.
      }, 0);
      if (isNum(lim) && total > lim + 1e-9) errors.push({ text: `Blocked: planned IV lidocaine loading totals ${roundSig(total)} mg, above the consensus limit of 1.5 mg/kg ideal body weight = ${roundSig(lim)} mg for this patient (one loading allowance per case is a simulator convention).` });
    }
    // Propofol in MAC for elderly/debilitated/ASA III–IV: no rapid bolus (label S11); the engine refuses one given over < 3 min.
    const isMac = step.phase === 'sedation' || allSteps.some((s) => s.phase === 'sedation');
    const pf = c.patient.flags || [];
    if (step.drugId === 'propofol' && isMac && (pf.includes('elderly') || pf.includes('asa3plus') || pf.includes('debilitated') || c.patient.asa >= 3) && (step.route || 'IV') === 'IV' && !(isNum(step.overSec) && step.overSec >= PROPOFOL_MAC_MIN_GIVE_OVER_SEC))
      errors.push({ text: `Blocked: propofol in MAC for an elderly, debilitated or ASA III–IV patient must not be a rapid bolus (label). Give it over at least ${PROPOFOL_MAC_MIN_GIVE_OVER_SEC / 60} min (label: over 3–5 min).`, fix: { label: `Give over ${PROPOFOL_MAC_MIN_GIVE_OVER_SEC / 60} min`, apply: (s) => { s.overSec = PROPOFOL_MAC_MIN_GIVE_OVER_SEC; } } });
    if (step.overSec !== null && step.overSec !== undefined && (!isNum(step.overSec) || step.overSec < 0)) errors.push({ text: '“Give over” must be a number of minutes (blank or 0 = push).' });
    else if (isNum(step.overSec) && step.overSec > 0 && step.overSec < 60) errors.push({ text: '“Give over” under 1 min is not modelled: leave it blank for a push, or use 1 min or more.', fix: { label: 'Make it a push', apply: (s) => { s.overSec = null; } } });
  } else {
    if (!isNum(step.rate) || step.rate < 0) errors.push({ text: 'Rate must be zero or a positive number.' });
    else if (rec.rate) {
      const r = rec.rate.range;
      const rate = step.rateUnit === rec.rate.unit ? step.rate : convertRateSafe(step.rate, step.rateUnit, rec.rate.unit, rateWeightFor(drug, c.patient));
      if (!isNum(rate)) errors.push({ text: `${drug.name}: use a rate unit compatible with ${rec.rate.unit}.` });
      else if (rate > r.max + 1e-9) errors.push({ text: `${drug.name}: rate exceeds the simulator maximum of ${r.max} ${rec.rate.unit} for this regimen.` });
      else if (rate > 0 && rate < r.min - 1e-9) warnings.push(`Rate is below the sourced range ${r.min}–${r.max} ${rec.rate.unit}.`);
      for (const L of limits) {
        if (L.type === 'rate' && step.kind === 'infusion') {
          const cap = convertRateSafe(L.value, L.rateUnit, step.rateUnit, L.weightKg ?? rateWeightFor(drug, c.patient));
          if (cap !== null && step.rate > cap + 1e-9) errors.push({ text: `Blocked: rate above ${L.label} (${roundSig(cap)} ${step.rateUnit} for this patient).`, fix: { label: `Use ${roundSig(cap)}`, apply: (s) => { s.rate = roundSig(cap); } } });
        }
        if (L.type === 'dial' && step.kind === 'inhaled' && step.rate > L.value + 1e-9) errors.push({ text: `Blocked: dial above ${L.label}.`, fix: { label: `Use ${L.value} %`, apply: (s) => { s.rate = L.value; } } });
      }
      if (step.kind === 'infusion') {
        const ic = interlockCeiling(drug, step.rateUnit, c.patient);
        if (ic) {
          if (exceedsInterlockCeiling(drug, step.rate, step.rateUnit, c.patient)) errors.push({ text: `Blocked in every mode: above the Smart NOA simulation ceiling ${ic.pyValue} ${ic.pyUnit} (config.yaml). Label range ${rec.rate.range.min ?? 0}–${rec.rate.range.max} ${rec.rate.unit}.`, fix: { label: `Use ceiling ${ic.value}`, apply: (s) => { s.rate = ic.value; s.prefillNote = interlockNote(rec, ic); } } });
        }
      }
      if (step.kind === 'inhaled' && isNitrousDrug(drug)) {
        const maxO2 = 1 - step.rate / 100;
        if (maxO2 < MIN_FIO2_WITH_N2O - 1e-9) errors.push({ text: `Blocked: N2O ${step.rate} % would leave FiO2 ${maxO2.toFixed(2)} < ${MIN_FIO2_WITH_N2O}.` });
        else warnings.push(`N2O ${step.rate} % caps FiO2 at ${maxO2.toFixed(2)} (O2 + N2O ≤ 1).`);
      }
    }
  }
  return { errors, warnings, rec };
}

function evaluateWhenSafe(when, patient) { try { return evaluateWhen(when, patient).value; } catch { return false; } }

/**
 * Foo 2021 overlap check at plan time (simulator mapping, LIDOCAINE_RULES): lidocaine pretreatment
 * and an IV lidocaine analgesic regimen in the same plan (a case is shorter than the 4-h window).
 * Also flags pretreatment + loading boluses above the Foo loading limit (perKg max × IBW).
 */
export function lidocaineOverlapWarning(c, allSteps) {
  const lido = allSteps.filter((s) => s.drugId === 'lidocaine' && s.kind !== 'stop');
  const pre = lido.filter((s) => s.regimenKey === LIDOCAINE_RULES.PRETREATMENT_REGIMEN);
  const ana = lido.filter((s) => s.regimenKey !== LIDOCAINE_RULES.PRETREATMENT_REGIMEN);
  if (!pre.length || !ana.length) return null;
  const rec = recommend(c.patient, 'induction', 'lidocaine', c.lib);
  const bol = lido.filter((s) => s.kind === 'bolus' && isNum(s.amount)).reduce((a, s) => a + s.amount, 0);
  const lim = rec.dose && isNum(rec.dose.range.max) ? rec.dose.range.max : null;
  return `Lidocaine pretreatment and an IV lidocaine analgesic regimen are both planned (within ${LIDOCAINE_RULES.OVERLAP_WINDOW_SEC / 3600} h): every dose counts toward the cumulative lidocaine total (Foo 2021: loading ≤ 1.5 mg/kg IBW, infusion ≤ 1.5 mg/kg/h IBW, ≤ 120 mg/h) [S1]. Planned lidocaine boluses ${roundSig(bol)} mg${lim !== null ? `${bol > lim + 1e-9 ? ' EXCEED' : ' vs'} the loading limit ${lim} mg for this patient` : ''}. Consider omitting the pretreatment.`;
}

/**
 * Loading → maintenance overlap (timing review): a maintenance infusion scheduled before its loading
 * dose ends (same phase), or in a later phase without the "after loading" anchor.
 */
export function loadingOverlapWarning(step, allSteps, drug) {
  const p = loadingPairs(allSteps).find((x) => x.infusion === step);
  if (!p) return null;
  const end = (p.loading.atSec || 0) + (p.loading.overSec || 0);
  const mmss = (v) => `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;
  if (drug.id === 'lidocaine' && ((p.samePhase && p.overlapSec > 0) || (!p.samePhase && !p.anchored))) {
    return 'Timing: IV lidocaine maintenance waits until any running loading infusion has finished [S1]. Schedule maintenance after loading in the plan.';
  }
  if (p.samePhase && p.overlapSec > 0) return `Timing: the ${drug.name} maintenance infusion (+${mmss(step.atSec || 0)}) overlaps its loading dose, which runs until +${mmss(end)}. Label sequence: loading dose, then maintenance — set the infusion to +${mmss(end)}.`;
  if (!p.samePhase && !p.anchored) return `Timing: the ${drug.name} loading dose is in another phase; this infusion may start before the loading dose ends.`;
  return null;
}

/** Engine plan (SPEC §5) from the editor model. */
export function exportPlan(plan) {
  const phases = phasesFor(plan.mode);
  const steps = []; let order = 0;
  for (const ph of phases) {
    for (const s of plan.steps.filter((x) => x.phase === ph)) {
      const o = { id: s.uid, phase: s.phase, atSec: s.atSec || 0, order: order++, drugId: s.drugId, kind: s.kind, regimenKey: s.regimenKey, ...(s.addedBy ? { addedBy: s.addedBy } : {}),
        ...(s.timingRationale ? { timingRationale: s.timingRationale } : {}), ...(s.kind === 'stop' && isNum(s.beforeEndSec) ? { beforeEndSec: s.beforeEndSec } : {}), ...(s.afterLoadingOf ? { afterLoadingOf: s.afterLoadingOf } : {}) };
      if (s.kind === 'bolus') Object.assign(o, { amount: s.amount, amountUnit: s.amountUnit, overSec: isNum(s.overSec) && s.overSec > 0 ? s.overSec : null, loading: !!s.loading, ...(s.route ? { route: s.route } : {}) });
      if (s.kind === 'infusion' || s.kind === 'inhaled') Object.assign(o, { rate: s.rate, rateUnit: s.rateUnit });
      if (s.kind === 'fluid') Object.assign(o, { fluidId: s.fluidId, rate: s.rate, rateUnit: 'mL/h' });
      if (s.kind === 'fluid_bolus') Object.assign(o, { fluidId: s.fluidId, amount: s.amount, amountUnit: 'mL' });
      if (s.kind === 'antibiotic') Object.assign(o, { amount: s.amount, amountUnit: s.amountUnit, ...(s.route ? { route: s.route } : {}) });
      steps.push(o);
    }
  }
  const removed = lockoutRemoved(plan);
  return { mode: plan.mode, sedationTarget: plan.mode === 'MAC' ? plan.sedationTarget : null, steps, prophylaxisIndicated: prophylaxisIndicated(plan), ...(plan.template ? { template: { ...plan.template } } : {}),
    ...(removed.length ? { lockoutRemoved: removed.map((x) => ({ ...x })) } : {}) };
}

// ---------------------------------------------------------------- lockout removed the maintenance hypnotic (final-check fixes)
/** Steps of the current mode that were dropped (example/template build) or deleted because the drug is locked. */
export function lockoutRemoved(plan) { return (plan.lockoutRemovedByMode && plan.lockoutRemovedByMode[plan.mode]) || []; }
export function setLockoutRemoved(plan, list) { plan.lockoutRemovedByMode = { ...(plan.lockoutRemovedByMode || {}), [plan.mode]: (list || []).map((x) => ({ ...x })) }; }
/** Record a deleted step whose drug is locked for this patient (so deleting a locked volatile cannot hide the gap). */
export function noteLockedDeletion(c, plan, step) {
  const rec = step && step.kind !== 'stop' && step.regimenKey ? recommend(c.patient, step.regimenKey, step.drugId, c.lib) : null;
  if (!rec || !rec.locked || !isMaintenanceHypnoticStep(c.lib, step)) return;
  setLockoutRemoved(plan, [...lockoutRemoved(plan), { drugId: step.drugId, reason: rec.lockReasons.join('; '), phase: step.phase, kind: step.kind, regimenKey: step.regimenKey }]);
}
/** engine/plan-safety.js maintenanceHypnoticGap for the editor plan. */
export function hypnoticGap(c, plan) { return maintenanceHypnoticGap(exportPlan(plan), c.patient, { library: c.lib }); }
/**
 * "Add propofol TIVA maintenance" (clinician-applied): appends the propofol maintenance regimen from recommend()
 * (via engine/plan-safety.js tivaMaintenanceSteps) and its stop at emergence. Never called automatically.
 * -> { ok, added:[editor steps], message }
 */
export function addTivaMaintenance(c, plan) {
  if (plan.mode !== 'GA') return { ok: false, added: [], message: 'TIVA maintenance applies to a general-anaesthesia plan.' };
  const { steps, skipped } = tivaMaintenanceSteps(c.patient, c.lib);
  if (!steps.length) return { ok: false, added: [], message: `Propofol maintenance is not available for this patient: ${skipped.map((x) => x.reason).join('; ') || 'no regimen'}` };
  const add = stepsFromBuiltPlan(c, { steps: steps.filter((s) => !(s.kind === 'stop' && plan.steps.some((x) => x.kind === 'stop' && x.drugId === s.drugId && x.phase === s.phase))) });
  plan.steps.push(...add);
  const inf = add.find((x) => x.kind === 'infusion');
  return { ok: true, added: add, message: `Clinician added propofol TIVA maintenance: ${inf ? `${inf.rate} ${inf.rateUnit} at maintenance +0:00` : 'propofol infusion'} (propofol maintenance regimen, recommend()) and its stop at emergence. Review it before approving.` };
}

export function planIssues(c, plan) {
  let errors = 0, warnings = 0; const firstError = { uid: null };
  for (const s of plan.steps) {
    const r = checkStep(c, s, plan.steps);
    if (r.errors.length && !firstError.uid) firstError.uid = s.uid;
    errors += r.errors.length; warnings += r.warnings.length;
  }
  // A lockout that leaves the GA plan without a maintenance hypnotic is a blocking plan issue.
  const gap = hypnoticGap(c, plan);
  if (gap.blocking) errors += 1;
  return { errors, warnings, firstError: firstError.uid, hypnoticGap: gap.blocking ? gap : null };
}
