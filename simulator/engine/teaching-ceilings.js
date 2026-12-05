// Simulator teaching ceilings (owner decision, emergency-rescue stress matrix, November 2026).
// Pure; no DOM; no imports. EDUCATIONAL SIMULATION — fictional patients — not a medical device.
//
// Where neither the drug library nor a verifiable label/guideline states a cumulative maximum, a cumulative
// TEACHING GUARD is applied: a dose that would take the running total above it is refused until the clinician
// presses "Confirm dose above the simulator teaching ceiling" (sim.action('confirm_teaching_ceiling:<key>'),
// logged). A confirmation covers ONE dose of that agent within CONFIRMATION_VALID_SEC. These values are NOT
// clinical limits and NOT sourced (provenance 'simulator_convention', sourceIds empty); the statements they are
// anchored to are named in the rationale text only. Guided and automatic modes never confirm them: a planned
// step above the guard is refused (logged) and skipped.
//
// Searched 2026-11-06 (web-search records; see EMERGENCY_STRESS.md): no cumulative maximum was found for
// intraoperative glycopyrrolate (label: 0.1 mg IV repeated as needed at 2–3 min intervals; paediatric intraoperative
// dosing is capped at 0.1 mg per single dose) or for perioperative IV epinephrine boluses (UK [S44, S45]
// perioperative-anaphylaxis guidance: titrate 50 mcg boluses, start an infusion after several doses / a poor
// response). Crystalloid has no label dose.

const CONVENTION = 'simulator_convention';
const e = (value, unit, rationale, extra = {}) => Object.freeze({ value, unit, rationale, provenance: CONVENTION, sourceIds: Object.freeze([]), ...extra });
export const FACTOR_UNIT = '× largest single dose';
const f = (factor, rationale, drugId, label) => e(factor, FACTOR_UNIT, rationale, { key: drugId, drugId, routes: Object.freeze(['IV']), label, factor });

export const TEACHING_CEILINGS = Object.freeze({
  EPINEPHRINE_IV_BOLUS_TOTAL: e(0.5, 'mg',
    'Teaching guard, not a clinical limit: total IV epinephrine BOLUSES in the session (infusion not counted; it has its label rate ceiling). 0.5 mg = 10 × the 50-microgram perioperative-anaphylaxis titration step of the rescue_iv regimen (UK guidance [S44, S45], which advises an infusion if several doses are needed) and equals the label per-injection IM maximum (0.5 mg [S40]). No guideline or label states an IV cumulative maximum.',
    { key: 'epinephrine_iv', drugId: 'epinephrine', routes: Object.freeze(['IV']), label: 'epinephrine IV boluses' }),
  GLYCOPYRROLATE_BOLUS_TOTAL: e(1, 'mg',
    'Teaching guard, not a clinical limit: total glycopyrrolate boluses in the session (any phase). 1 mg = 10 × the 0.1 mg intraoperative rescue dose [S8] and the top of the emergence regimen range in the library (0.2 mg per 1 mg neostigmine applied to the 5 mg neostigmine label maximum [S7, S8]). The label states no cumulative intraoperative maximum (the FDA pharmacology review of a prefilled-syringe product, NDA 214919, calculated a maximum daily dose of 1.0 mg/day from the reference label — seen in a web-search record, 2026-11-06; a reviewer calculation, not a label limit).',
    { key: 'glycopyrrolate', drugId: 'glycopyrrolate', routes: Object.freeze(['IV']), label: 'glycopyrrolate boluses' }),
  CRYSTALLOID_TOTAL_ML_PER_KG: e(30, 'mL/kg TBW',
    'Teaching guard, not a clinical limit: total crystalloid (boluses + maintenance, any fluid type) per kg total body weight. A bolus that would take the total above it needs the confirmation; a running maintenance infusion is not stopped. 30 mL/kg is the Surviving Sepsis Campaign 2021 initial resuscitation volume for sepsis-induced hypoperfusion (already shown as context by the fluid model, FLUID_MODEL.SEPSIS_CONTEXT_ML_PER_KG) reused as a "stop and think" point; fluid overload is not modelled.',
    { key: 'crystalloid', label: 'crystalloid (boluses + maintenance)' }),
  // Repeat-dose teaching guards (owner request, 29 Nov 2026). An independent audit found that these agents had no
  // cumulative bolus limit at all: six full propofol induction doses in five minutes passed the plan check and the
  // engine. Each guard is a multiple of the LARGEST single bolus (or loading dose) the simulator allows THIS patient
  // across the drug's regimens, so it scales with the same weight scalar and patient adjustments as the dose itself.
  // Simulator convention, not clinical limits; the same confirmation flow as the guards above.
  PROPOFOL_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total propofol boluses (induction, top-ups, sedation loading; infusion not counted) up to 2 × the largest single propofol bolus for this patient, i.e. one full induction dose plus one equal top-up.',
    'propofol', 'propofol boluses'),
  ETOMIDATE_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total etomidate up to 2 × the largest single induction dose for this patient. Etomidate is an induction agent; repeated doses are outside the simulated regimen.',
    'etomidate', 'etomidate boluses'),
  KETAMINE_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total ketamine boluses up to 2 × the largest single ketamine bolus for this patient (one induction dose plus one equal supplement).',
    'ketamine', 'ketamine boluses'),
  DEXMEDETOMIDINE_LOAD_TOTAL: f(2, 'Teaching guard, not a clinical limit: total dexmedetomidine loading doses up to 2 × the single loading dose for this patient (the label describes one loading infusion; infusion not counted).',
    'dexmedetomidine', 'dexmedetomidine loading doses'),
  MIDAZOLAM_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total midazolam boluses up to 2 × the largest single titration dose for this patient (5 mg for a standard adult). Anchored to the label statement for adult sedation that a total dose above 5 mg is not usually necessary [S17]; the label repeat interval still applies.',
    'midazolam', 'midazolam boluses'),
  FENTANYL_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total fentanyl boluses up to 2 × the largest single fentanyl bolus for this patient (one induction dose at the top of its range plus an equal amount of supplements).',
    'fentanyl', 'fentanyl boluses'),
  REMIFENTANIL_BOLUS_TOTAL: f(3, 'Teaching guard, not a clinical limit: total remifentanil boluses (initial dose at induction plus supplemental boluses; infusion not counted) up to 3 × the largest single remifentanil bolus for this patient. The label allows 1 mcg/kg supplements every 2 to 5 min [S57]; past an initial dose and two supplements the learner confirms, and the label advises raising the infusion rate or the other agents instead.',
    'remifentanil', 'remifentanil boluses'),
  ROCURONIUM_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total rocuronium boluses up to 2 × the largest single rocuronium dose for this patient (intubating dose plus maintenance top-ups).',
    'rocuronium', 'rocuronium boluses'),
  SUCCINYLCHOLINE_BOLUS_TOTAL: f(2, 'Teaching guard, not a clinical limit: total succinylcholine up to 2 × the largest single intubating dose for this patient (one dose plus one repeat).',
    'succinylcholine', 'succinylcholine boluses'),
  DEXAMETHASONE_TOTAL: f(1, 'Teaching guard, not a clinical limit: one antiemetic dose of dexamethasone per case (1 × the largest single dose for this patient). Repeat dosing is outside the simulated PONV regimen.',
    'dexamethasone', 'dexamethasone doses'),
  ONDANSETRON_TOTAL: f(1, 'Teaching guard, not a clinical limit: one ondansetron dose per case (1 × the single dose for this patient). Repeat dosing is outside the simulated PONV regimen.',
    'ondansetron', 'ondansetron doses'),
  NALOXONE_BOLUS_TOTAL: f(10, 'Teaching guard, not a clinical limit: total naloxone up to 10 × the largest single titration increment for this patient (2 mg for 0.2 mg increments). Small repeated increments are expected; past this point the learner must stop and reassess, and confirm explicitly to continue.',
    'naloxone', 'naloxone boluses'),
  CONFIRMATION_VALID_SEC: e(60, 's',
    'A clinician confirmation covers one dose (or one fluid bolus) of that agent given within this time; it is then used up. Simulator convention.'),
});

/** The guards as a list: [{ name, key, drugId?, routes?, label, value, unit, factor? }]. */
export const TEACHING_GUARDS = Object.freeze(Object.entries(TEACHING_CEILINGS).filter(([, x]) => x.key).map(([name, x]) => Object.freeze({ name, ...x })));
export const teachingGuard = (key) => TEACHING_GUARDS.find((g) => g.key === key) || null;

/**
 * The guard's limit in the drug's amount unit for one patient. Fixed guards return their value. Factor guards return
 * factor × the largest single bolus or loading-dose maximum across the drug's regimens, read through `recFor(regimenKey)`
 * (the caller's recommend()); null when no maximum in the drug's amount unit is available (the guard then does not apply).
 */
export function bolusTeachingLimit(guard, drug, recFor) {
  if (!guard) return null;
  if (!guard.factor) return guard.value;
  if (!drug) return null;
  let max = 0;
  for (const [key, reg] of Object.entries(drug.regimens || {})) {
    let rec = null;
    try { rec = recFor(key); } catch { rec = null; }
    if (!rec) continue;
    for (const d of [reg.kind === 'bolus' ? rec.dose : null, rec.loading]) {
      if (d && d.unit === drug.amountUnit && Number.isFinite(d.range?.max) && d.range.max > max) max = d.range.max;
    }
  }
  return max > 0 ? guard.factor * max : null;
}
