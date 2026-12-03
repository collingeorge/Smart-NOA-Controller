// Airway module: sourced rules and simulator conventions (design: docs/AIRWAY_MODULE_DESIGN.md).
// EDUCATIONAL SIMULATION — fictional adult patients — not a medical device, not medical advice.
//
// Provenance values:
//   'guideline'            — enforced; the `quote` is text read verbatim from the cited source.
//   'pending_source'       — the guideline sets this, but its full text has not been read yet: value is null and the
//                            engine counts/records but does NOT enforce it (enable by supplying the verified value).
//   'simulator_convention' — a modelling choice of this simulator, not a clinical standard; labelled wherever shown.
//   'illustrative'         — a model parameter that shapes the teaching physiology; not a clinical quantity.

/** Sources for the airway module. Citations were confirmed on PubMed (2 Dec 2026). `read` = what was read verbatim. */
export const AIRWAY_SOURCES = Object.freeze({
  A1: { supports: 'Primary airway algorithm: Plan A tracheal intubation → B supraglottic airway → C facemask → D emergency front-of-neck airway; continuous oxygenation; waveform capnography confirmation; progression on failure (abstract read). Attempt limits pending the full text.', cite: 'Ahmad I, El-Boghdadly K, Iliff H, et al. Difficult Airway Society 2025 guidelines for management of unanticipated difficult tracheal intubation in adults. Br J Anaesth 2026;136:283-307.', doi: '10.1016/j.bja.2025.10.006', pmid: '41203471', read: 'abstract' },
  A2: { supports: 'Companion guideline: airway assessment and planning (full text pending; sets no rule yet).', cite: 'Apfelbaum JL, Hagberg CA, Connis RT, et al. 2022 American Society of Anesthesiologists Practice Guidelines for Management of the Difficult Airway. Anesthesiology 2022;136:31-81.', doi: '10.1097/ALN.0000000000004002', pmid: '34762729', read: 'none' },
  A3: { supports: 'Tracheal intubation in critically ill adults (full text read 3 Dec 2026). Confirms waveform capnography for intubation; its attempt limits (three per device, a fourth by an expert) are recorded for that population only and are not applied to the simulator\'s elective adult patients.', cite: 'Higgs A, McGrath BA, Goddard C, et al. Guidelines for the management of tracheal intubation in critically ill adults. Br J Anaesth 2018;120:323-352.', doi: '10.1016/j.bja.2017.10.021', pmid: '29406182', read: 'full' },
  A4: { supports: 'Extubation (full text read 3 Dec 2026): train-of-four ratio of 0.9 or above before extubation, 100% oxygen before extubation, awake extubation steps. Cross-checks the case extubation checklist.', cite: 'Difficult Airway Society Extubation Guidelines Group, Popat M, Mitchell V, et al. Difficult Airway Society Guidelines for the management of tracheal extubation. Anaesthesia 2012;67:318-340.', doi: '10.1111/j.1365-2044.2012.07075.x', pmid: '22321104', read: 'full' },
  A5: { supports: 'Obstetric difficult and failed intubation (full text read 3 Dec 2026). Confirms capnographic confirmation of intubation; its attempt limits (two, a third only by an experienced colleague) are recorded for obstetric patients only and are not applied to the simulator\'s non-obstetric patients.', cite: "Mushambi MC, Kinsella SM, Popat M, et al. Obstetric Anaesthetists' Association and Difficult Airway Society guidelines for the management of difficult and failed tracheal intubation in obstetrics. Anaesthesia 2015;70:1286-1306.", doi: '10.1111/anae.13260', pmid: '26449292', read: 'full' },
  A6: { supports: 'Rapid sequence induction in critically ill adults (full text pending; sets no rule yet).', cite: 'Acquisto NM, Mosier JM, Bittner EA, et al. Society of Critical Care Medicine Clinical Practice Guidelines for Rapid Sequence Intubation in the Critically Ill Adult Patient. Crit Care Med 2023;51:1411-1430.', doi: '10.1097/CCM.0000000000006000', pmid: '37707379', read: 'none' },
  M1: { supports: 'Monitoring standards (full text read 3 Dec 2026): waveform capnography to confirm intubation and continuously while an airway device is in place; a flat capnogram means oesophageal intubation until excluded; airway pressure, tidal volume and rate during ventilation; patient-specific alarm limits; train-of-four ratio above 0.9 before awakening and extubation.', cite: 'Klein AA, Meek T, Allcock E, et al. Recommendations for standards of monitoring during anaesthesia and recovery 2021. Anaesthesia 2021;76:1212-1223.', doi: '10.1111/anae.15501', pmid: '34013531', read: 'full' },
  V1: { supports: 'Initial ventilator settings for surgical patients (full text read 3 Dec 2026): tidal volume 6–8 mL/kg predicted body weight and PEEP 5 cmH2O, PEEP individualised thereafter, zero PEEP not recommended. Used as a logged advisory, not a block: an expert-panel consensus, sponsored by a ventilator manufacturer (GE Healthcare), per the paper\'s own disclosure.', cite: 'Young CC, Harris EM, Vacchiano C, et al. Lung-protective ventilation for the surgical patient: international expert panel-based consensus recommendations. Br J Anaesth 2019;123:898-913.', doi: '10.1016/j.bja.2019.08.017', pmid: '31587835', read: 'full' },
});

/**
 * Verbatim excerpts from sources read in full (3 Dec 2026). Each was checked character for character against text
 * extracted from the PDF (ligatures normalised: "ﬁ" → "fi", "ﬂ" → "fl"); symbols the extraction lost (≤, ≥, en dash) were
 * checked against the rendered page. `population` is who the statement applies to; `use` says what the simulator does with it.
 */
export const SOURCE_EXCERPTS = Object.freeze({
  V1: Object.freeze([
    { where: 'Summary', population: 'Surgical patients (expert-panel consensus)', use: 'Ventilator advisory', quote: 'The ventilator should initially be set to a tidal volume of 6–8 ml kg−1 predicted body weight and positive end-expiratory pressure (PEEP) 5 cm H2O. PEEP should be individualised thereafter.' },
    { where: 'Table 1, Q1.2 (86% consensus; moderate-quality evidence; strong)', population: 'Surgical patients', use: 'Ventilator advisory (zero PEEP)', quote: 'Use a low-tidal-volume protective-ventilation strategy (6–8 ml kg−1 PBW). ZEEP is not recommended.' },
    { where: 'Table 1, Q3.3 (100% consensus; very-low-quality evidence; weak)', population: 'Surgical patients', use: 'Shown for teaching; not enforced', quote: 'After intubation, FIO2 should be set to ≤0.4. Thereafter, use the lowest possible FIO2 to achieve SpO2 ≥94%.' },
    { where: 'Table 1, Q3.4', population: 'Surgical patients', use: 'Both volume and pressure control are offered', quote: 'No specific mode of controlled mechanical ventilation is recommended.' },
  ]),
  M1: Object.freeze([
    { where: 'Capnography: during tracheal intubation', population: 'All patients', use: 'Tube confirmation needs a CO2 waveform', quote: 'Waveform capnography is the gold standard and should be used routinely for detecting correct tracheal intubation' },
    { where: 'Capnography: detecting accidental oesophageal intubation', population: 'All patients', use: '"No CO2 trace" alarm; the airway is not secured without CO2', quote: 'A flat capnogram after attempted tracheal intubation should be considered to indicate oesophageal intubation until this has been excluded' },
    { where: 'Recommendation 2', population: 'General anaesthesia', use: 'The capnogram runs until extubation', quote: 'Capnography should be continued until any artificial airway is removed and a response to verbal contact re-established.' },
    { where: 'Monitoring devices', population: 'Mechanical ventilation', use: 'Ventilator readout', quote: 'Airway pressure, tidal volume and respiratory rate during mechanical ventilation' },
    { where: 'Recommendation 9', population: 'All anaesthesia', use: 'Alarm limits and mode targets are entered by the clinician; none is pre-filled', quote: 'Alarm limits for all equipment should be set to patient-specific values before use.' },
    { where: 'Monitoring of neuromuscular blockade', population: 'Whenever neuromuscular blocking drugs are used', use: 'Case extubation checklist (TOF ratio)', quote: 'Adequacy of recovery (ToF ratio > 0.9) should be demonstrated and documented before patient awakening and extubation.' },
  ]),
  A4: Object.freeze([
    { where: 'Step 2: prepare for extubation', population: 'Adults, elective perioperative extubation', use: 'Case extubation checklist (TOF ratio)', quote: 'The use of a peripheral nerve stimulator to ensure a train-of-four ratio of 0.9 or above is recommended' },
    { where: 'Oxygen stores', population: 'Adults, extubation', use: 'Shown for teaching', quote: 'pre-oxygenation with a FIO2 of 1.0 is recommended' },
    { where: 'Table 2, low-risk awake extubation', population: 'Adults, low-risk airway', use: 'Case extubation checklist (awake)', quote: 'Allow emergence to an awake state of eye-opening and obeying commands' },
  ]),
  A3: Object.freeze([
    { where: 'Plan A: confirmation of intubation', population: 'Critically ill adults', use: 'Tube confirmation needs a CO2 waveform', quote: 'It is mandatory to use waveform capnography to confirm intubation.' },
    { where: 'Plan A: confirmation of intubation', population: 'Critically ill adults', use: '"No CO2 trace" alarm', quote: 'Absence of a recognizable waveform trace indicates failed intubation unless proven otherwise.' },
    { where: 'Plan A: laryngoscopy', population: 'Critically ill adults only', use: 'Recorded; not applied to elective adults', quote: 'Failure after a maximum of three attempts should prompt the declaration, “This is a failed intubation.” Move to Plan B/C. A fourth attempt may be considered by a suitable expert.' },
    { where: 'Plan B/C', population: 'Critically ill adults only', use: 'Recorded; not applied to elective adults', quote: 'After intubation fails, a maximum of three SGA insertion attempts should be made' },
    { where: 'Plan B/C', population: 'Critically ill adults only', use: 'Recorded; not applied to elective adults', quote: 'After failed intubation is declared, a maximum of three facemask ventilation attempts are permitted' },
    { where: 'Plan D', population: 'Critically ill adults', use: 'Front-of-neck access is never gated on an SpO2 number', quote: 'There is no specific threshold oxygen saturation for transition' },
  ]),
  A5: Object.freeze([
    { where: 'Failed intubation', population: 'Obstetric patients', use: 'Tube confirmation needs a CO2 waveform', quote: 'A sustained capnographic trace is the most reliable method of confirming tracheal intubation.' },
    { where: 'Master algorithm', population: 'Obstetric patients only', use: 'Recorded; not applied (no obstetric patients in the simulator)', quote: 'maximum 2 intubation attempts; 3rd intubation attempt only by experienced colleague' },
    { where: 'Algorithm 2', population: 'Obstetric patients only', use: 'Recorded; not applied', quote: 'we recommend a maximum of only two insertion attempts.' },
  ]),
});

// Verbatim from the A1 abstract (PubMed record 41203471, read 2 Dec 2026).
const A1_PLANS = 'We maintain the concept of a linear algorithm encompassing tracheal intubation (Plan A); supraglottic airway device ventilation (Plan B); facemask ventilation (Plan C); and emergency front-of-neck airway (Plan D).';
const A1_PRIORITIES = 'The recommendations prioritise continuous oxygen delivery throughout airway management; maximising the likelihood of successful tracheal intubation at the first attempt; confirmation of ventilation with waveform capnography; progressing through the algorithm in the event of failure; multidisciplinary teamwork; and ongoing education and training.';

export const PLAN_LABELS = Object.freeze({ A: 'Plan A: tracheal intubation', B: 'Plan B: supraglottic airway device ventilation', C: 'Plan C: facemask ventilation', D: 'Plan D: emergency front-of-neck airway' });

export const AIRWAY_RULES = Object.freeze({
  PLAN_ORDER: { value: Object.freeze(['A', 'B', 'C', 'D']), provenance: 'guideline', sourceIds: ['A1'], quote: A1_PLANS },
  PROGRESS_ON_FAILURE: { value: true, provenance: 'guideline', sourceIds: ['A1'], quote: A1_PRIORITIES, note: 'Moving to the next plan needs an explicit, logged declaration of failure.' },
  CAPNOGRAPHY_CONFIRMATION: { value: true, provenance: 'guideline', sourceIds: ['A1', 'M1', 'A3', 'A5'], quote: A1_PRIORITIES, note: 'An airway is not "secured" until ventilation is confirmed with waveform capnography.' },
  CONTINUOUS_OXYGEN: { value: true, provenance: 'guideline', sourceIds: ['A1'], quote: A1_PRIORITIES },
  // Numbers set by the guideline but not yet read in full text: counted and recorded, never enforced while null.
  // Other populations' limits are recorded (byPopulation) but never applied: the simulator's patients are elective,
  // non-obstetric adults, and their limit comes from A1 (DAS 2025), whose full text has not been read.
  MAX_INTUBATION_ATTEMPTS: { value: null, provenance: 'pending_source', sourceIds: ['A1'], note: 'Attempt limit for Plan A in elective adults: to be taken verbatim from the A1 full text.',
    byPopulation: Object.freeze({ critically_ill_adults: { value: 3, plusExpert: 1, sourceId: 'A3' }, obstetric: { value: 2, plusExpert: 1, sourceId: 'A5' } }) },
  MAX_SGA_ATTEMPTS: { value: null, provenance: 'pending_source', sourceIds: ['A1'], note: 'Attempt limit for Plan B in elective adults: to be taken verbatim from the A1 full text.',
    byPopulation: Object.freeze({ critically_ill_adults: { value: 3, sourceId: 'A3' }, obstetric: { value: 2, sourceId: 'A5' } }) },
  MAX_FACEMASK_ATTEMPTS: { value: null, provenance: 'pending_source', sourceIds: ['A1'], note: 'Attempt limit for Plan C in elective adults: to be taken verbatim from the A1 full text.',
    byPopulation: Object.freeze({ critically_ill_adults: { value: 3, sourceId: 'A3' } }) },
  // Simulator conventions (labelled as such wherever shown).
  CAPNO_CONFIRM_BREATHS: { value: 3, unit: 'consecutive breaths', provenance: 'simulator_convention', sourceIds: [], note: 'Breaths with a CO2 waveform needed before the simulator counts ventilation as confirmed. A modelling choice, not a guideline number.' },
  NO_TRACE_BREATHS: { value: 3, unit: 'breaths', provenance: 'simulator_convention', sourceIds: [], note: 'Ventilated breaths without a CO2 waveform after which the simulator raises "no CO2 trace".' },
});

/**
 * Ventilator setting limits: SIMULATOR plausibility limits (what the model accepts), not clinical recommendations.
 * lungProtectiveDefaults is V1's initial setting for surgical patients. It is a logged advisory, never a block and never
 * pre-filled: the learner still enters every setting (V1 gives a range, not one number, and PEEP is to be individualised).
 */
export const VENT_LIMITS = Object.freeze({
  vtMlPerKgPbw: { min: 2, max: 15, unit: 'mL/kg PBW', provenance: 'simulator_convention' },
  rr: { min: 4, max: 40, unit: '/min', provenance: 'simulator_convention' },
  peep: { min: 0, max: 20, unit: 'cmH2O', provenance: 'simulator_convention' },
  fio2: { min: 0.21, max: 1, unit: 'fraction', provenance: 'simulator_convention' },
  ieRatio: { min: 0.25, max: 1, unit: 'I:E as I/E', provenance: 'simulator_convention' },
  pInsp: { min: 5, max: 40, unit: 'cmH2O above PEEP', provenance: 'simulator_convention' },
  pAlarmHigh: { min: 15, max: 60, unit: 'cmH2O', provenance: 'simulator_convention' },
  lungProtectiveDefaults: { value: Object.freeze({ vtMlPerKgPbw: Object.freeze([6, 8]), peep: 5 }), provenance: 'guideline', sourceIds: ['V1'], quote: 'The ventilator should initially be set to a tidal volume of 6–8 ml kg−1 predicted body weight and positive end-expiratory pressure (PEEP) 5 cm H2O. PEEP should be individualised thereafter.',
    note: 'Advisory only (expert-panel consensus for surgical patients): settings outside it are accepted and the advisory is logged. Zero PEEP is advised against ("ZEEP is not recommended").' },
});

/**
 * Settings that need an explicit, logged clinician confirmation (simulator convention, not a clinical threshold): the
 * model's own predicted alveolar ventilation for the entered settings, as a fraction of its illustrative reference
 * ventilation (VENT_MODEL.REFERENCE_ALV_VENT_ML_PER_KG_MIN). Outside this band the settings are accepted only when confirmed.
 */
export const VENT_CONFIRM = Object.freeze({ LOW_FRACTION: 0.5, HIGH_FRACTION: 1.8, provenance: 'simulator_convention' });

/**
 * Ventilation modes (engine/vent-modes.js): timing and step sizes for guided proposals and automatic correction, and the
 * plausibility limits for the targets a clinician enters. All simulator conventions, not clinical recommendations: no
 * target is pre-filled; the clinician sets every target and bound (M1: "Alarm limits for all equipment should be set to
 * patient-specific values before use."). V1's initial tidal volume and PEEP are shown beside the bounds as guidance.
 */
export const VENT_AUTO = Object.freeze({
  EVAL_EVERY_SEC: 30, SETTLE_SEC: 90, SPO2_HANDBACK_SEC: 30,
  STEP: Object.freeze({ rr: 2, vtMlPerKgPbw: 0.5, pInsp: 2, fio2: 0.1 }),
  TARGET_LIMITS: Object.freeze({ etco2: { min: 20, max: 80, unit: 'mmHg' }, spo2Floor: { min: 80, max: 99, unit: '%' }, peakMax: { min: 15, max: 60, unit: 'cmH2O' } }),
  provenance: 'simulator_convention',
});

/** Illustrative model parameters (teaching physiology; not clinical quantities). */
export const AIRWAY_MODEL = Object.freeze({
  // Probability that an attempt places the tube in the trachea, by laryngoscopy view grade 1-4 (illustrative).
  TRACHEA_SUCCESS_BY_VIEW: Object.freeze([0.98, 0.9, 0.5, 0.15]),
  // Of unsuccessful attempts, the fraction that end in an unrecognised oesophageal placement (illustrative).
  OESOPHAGEAL_SHARE_OF_FAILURES: 0.35,
  ENDOBRONCHIAL_SHARE_OF_SUCCESS: 0.04,
  SGA_SUCCESS: 0.85,
  FACEMASK_SUCCESS_ONE_PERSON: 0.6,
  FACEMASK_SUCCESS_TWO_PERSON: 0.85,
  FONA_SUCCESS: 0.95,
  // Normal lung mechanics for an adult (illustrative): compliance mL/cmH2O, resistance cmH2O/L/s.
  COMPLIANCE_NORMAL: 50, RESISTANCE_NORMAL: 8,
  ENDOBRONCHIAL_COMPLIANCE_FACTOR: 0.5,
  SGA_LEAK_FRACTION: 0.1,
  // Perioperative case: airway resistance multiplier at full intensity of a bronchospasm-type event (illustrative),
  // so the airway-pressure trace rises when the simulated case develops bronchospasm or anaphylaxis.
  BRONCHOSPASM_RESISTANCE_FACTOR: 8,
});

/** Device improvements to the laryngoscopy view (illustrative grade improvement, never below grade 1). */
export const DEVICE_VIEW_GAIN = Object.freeze({ direct: 0, video: 1, bougie: 0 });
