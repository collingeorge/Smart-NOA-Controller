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
  A3: { supports: 'Second release: tracheal intubation in critically ill adults (full text pending; sets no rule yet).', cite: 'Higgs A, McGrath BA, Goddard C, et al. Guidelines for the management of tracheal intubation in critically ill adults. Br J Anaesth 2018;120:323-352.', doi: '10.1016/j.bja.2017.10.021', pmid: '29406182', read: 'none' },
  A4: { supports: 'Extubation planning (full text pending; sets no rule yet).', cite: 'Difficult Airway Society Extubation Guidelines Group, Popat M, Mitchell V, et al. Difficult Airway Society Guidelines for the management of tracheal extubation. Anaesthesia 2012;67:318-340.', doi: '10.1111/j.1365-2044.2012.07075.x', pmid: '22321104', read: 'none' },
  A5: { supports: 'Second release: obstetric difficult and failed intubation (available in PubMed Central; to be read; sets no rule yet).', cite: "Mushambi MC, Kinsella SM, Popat M, et al. Obstetric Anaesthetists' Association and Difficult Airway Society guidelines for the management of difficult and failed tracheal intubation in obstetrics. Anaesthesia 2015;70:1286-1306.", doi: '10.1111/anae.13260', pmid: '26449292', read: 'none' },
  A6: { supports: 'Rapid sequence induction in critically ill adults (full text pending; sets no rule yet).', cite: 'Acquisto NM, Mosier JM, Bittner EA, et al. Society of Critical Care Medicine Clinical Practice Guidelines for Rapid Sequence Intubation in the Critically Ill Adult Patient. Crit Care Med 2023;51:1411-1430.', doi: '10.1097/CCM.0000000000006000', pmid: '37707379', read: 'none' },
  M1: { supports: 'Monitoring standards, including capnography (full text pending; sets no rule yet).', cite: 'Klein AA, Meek T, Allcock E, et al. Recommendations for standards of monitoring during anaesthesia and recovery 2021. Anaesthesia 2021;76:1212-1223.', doi: '10.1111/anae.15501', pmid: '34013531', read: 'none' },
  V1: { supports: 'Ventilator defaults: tidal volume per kg predicted body weight and PEEP (full text pending; no default is pre-filled until read).', cite: 'Young CC, Harris EM, Vacchiano C, et al. Lung-protective ventilation for the surgical patient: international expert panel-based consensus recommendations. Br J Anaesth 2019;123:898-913.', doi: '10.1016/j.bja.2019.08.017', pmid: '31587835', read: 'none' },
});

// Verbatim from the A1 abstract (PubMed record 41203471, read 2 Dec 2026).
const A1_PLANS = 'We maintain the concept of a linear algorithm encompassing tracheal intubation (Plan A); supraglottic airway device ventilation (Plan B); facemask ventilation (Plan C); and emergency front-of-neck airway (Plan D).';
const A1_PRIORITIES = 'The recommendations prioritise continuous oxygen delivery throughout airway management; maximising the likelihood of successful tracheal intubation at the first attempt; confirmation of ventilation with waveform capnography; progressing through the algorithm in the event of failure; multidisciplinary teamwork; and ongoing education and training.';

export const PLAN_LABELS = Object.freeze({ A: 'Plan A: tracheal intubation', B: 'Plan B: supraglottic airway device ventilation', C: 'Plan C: facemask ventilation', D: 'Plan D: emergency front-of-neck airway' });

export const AIRWAY_RULES = Object.freeze({
  PLAN_ORDER: { value: Object.freeze(['A', 'B', 'C', 'D']), provenance: 'guideline', sourceIds: ['A1'], quote: A1_PLANS },
  PROGRESS_ON_FAILURE: { value: true, provenance: 'guideline', sourceIds: ['A1'], quote: A1_PRIORITIES, note: 'Moving to the next plan needs an explicit, logged declaration of failure.' },
  CAPNOGRAPHY_CONFIRMATION: { value: true, provenance: 'guideline', sourceIds: ['A1'], quote: A1_PRIORITIES, note: 'An airway is not "secured" until ventilation is confirmed with waveform capnography.' },
  CONTINUOUS_OXYGEN: { value: true, provenance: 'guideline', sourceIds: ['A1'], quote: A1_PRIORITIES },
  // Numbers set by the guideline but not yet read in full text: counted and recorded, never enforced while null.
  MAX_INTUBATION_ATTEMPTS: { value: null, provenance: 'pending_source', sourceIds: ['A1'], note: 'Attempt limit for Plan A: to be taken verbatim from the A1 full text.' },
  MAX_SGA_ATTEMPTS: { value: null, provenance: 'pending_source', sourceIds: ['A1'], note: 'Attempt limit for Plan B: to be taken verbatim from the A1 full text.' },
  // Simulator conventions (labelled as such wherever shown).
  CAPNO_CONFIRM_BREATHS: { value: 3, unit: 'consecutive breaths', provenance: 'simulator_convention', sourceIds: [], note: 'Breaths with a CO2 waveform needed before the simulator counts ventilation as confirmed. A modelling choice, not a guideline number.' },
  NO_TRACE_BREATHS: { value: 3, unit: 'breaths', provenance: 'simulator_convention', sourceIds: [], note: 'Ventilated breaths without a CO2 waveform after which the simulator raises "no CO2 trace".' },
});

/**
 * Ventilator setting limits: SIMULATOR plausibility limits (what the model accepts), not clinical recommendations.
 * Lung-protective defaults and ranges are pending V1 (full text not read); until then nothing is pre-filled as
 * "recommended" and settings are entered by the learner.
 */
export const VENT_LIMITS = Object.freeze({
  vtMlPerKgPbw: { min: 2, max: 15, unit: 'mL/kg PBW', provenance: 'simulator_convention' },
  rr: { min: 4, max: 40, unit: '/min', provenance: 'simulator_convention' },
  peep: { min: 0, max: 20, unit: 'cmH2O', provenance: 'simulator_convention' },
  fio2: { min: 0.21, max: 1, unit: 'fraction', provenance: 'simulator_convention' },
  ieRatio: { min: 0.25, max: 1, unit: 'I:E as I/E', provenance: 'simulator_convention' },
  pInsp: { min: 5, max: 40, unit: 'cmH2O above PEEP', provenance: 'simulator_convention' },
  pAlarmHigh: { min: 15, max: 60, unit: 'cmH2O', provenance: 'simulator_convention' },
  lungProtectiveDefaults: { value: null, provenance: 'pending_source', sourceIds: ['V1'], note: 'Tidal volume per kg PBW and PEEP defaults to be taken verbatim from V1.' },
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
 * target is pre-filled; the clinician sets every target and bound. Lung-protective and monitoring targets stay pending
 * sources V1 and M1.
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
