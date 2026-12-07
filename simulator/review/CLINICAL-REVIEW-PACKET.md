# Clinical content review — reviewer packet (draft)

> **Educational simulation — fictional patients — not a medical device.** This review checks whether the simulator *teaches* correct content. It does not validate the simulator for clinical use, and a completed review must not be described that way.

**Status:** draft prepared 7 December 2026. No review has been done yet. The model card says "no expert anesthesiologist review has been recorded", and that stays true until a signed worksheet is filed (see "After the review").

## Who should review

- **Reviewer:** an attending anesthesiologist or a CRNA in current practice. A second reviewer for the palliative modules (a palliative medicine physician) is optional.
- **Independence:** the reviewer should not have helped build the simulator. Record any relationship with the author in the sign-off.
- **What the reviewer is asked for:** their professional judgement against the primary source they would use in practice. They are not asked to read code.

## What to review, in priority order

The worksheet [`clinical-review-worksheet.csv`](clinical-review-worksheet.csv) has one row per item, generated from the code by `node simulator/tools/review-worksheet.mjs`. CI fails if the worksheet falls out of step with the code, so the rows are what the simulator actually does. Open it in Excel and filter on `tier`.

| Tier | Rows | What it covers | What to do | Time (author's estimate) |
|---|---|---|---|---|
| **1** | 231 | Every drug regimen the learner is offered: doses, ranges, rates, weight basis and adjustments for age, ASA class and renal function. Also the ceilings, the contraindications and cautions, the alarm thresholds, the interlock limits, the teaching ceilings, the rescue advisory values and every value labelled FDA label, guideline, trial or published model. | Check each against the primary source. Mark **agree**, **correct** (with the right value and your source), **unsure** or **not my area**. | 3–5 h |
| **2** | 80 | Simulator conventions (timing defaults, guided-mode gates and template timing) and the 7 example cases with their plans. | Judge whether each is a reasonable teaching convention and whether each case and plan is plausible. | 1–2 h |
| **3** | 417 | Unvalidated author estimates: pharmacodynamic effect sizes, physiology constants and time constants. | Don't review these row by row. Run the example cases (step 3 below) and judge the *behaviour*. Flag a row only when a behaviour points to it. | covered by step 3 |

### Step 1: tier 1 rows against primary sources

Most sources are FDA labels (DailyMed) and named guidelines; the source IDs (S1, S2 and so on) are listed on the simulator's [clinical sources page](../sources.html) and in [SOURCES.md](../SOURCES.md).

Some entries were recorded from secondary reproductions, not the primary document, and **need a primary check first**:
- **Bratzler 2013 (S46):** antibiotic prophylaxis doses, timing and redosing were taken from secondary reproductions.
- **ASA 2022 difficult airway (S56):** recorded from secondary reproductions.
- **ASA 2018 moderate sedation (S32):** recorded from a summary only.
- **Eleveld 2018 propofol model (S42):** coefficients were checked against four open-source implementations, but not against the paper's Table 2.

The same caveats are in SOURCES.md and in [TIMING_EVIDENCE.md](../TIMING_EVIDENCE.md), line by line.

### Step 2: the timing checklist

[TIMING_EVIDENCE.md](../TIMING_EVIDENCE.md) ends with a "Clinician review" checklist of timed steps, such as fentanyl 3 min before propofol, rocuronium 60 s after propofol and the antibiotic window before incision. Mark each **Agree** or **Disagree**.

### Step 3: run the example cases and judge behaviour (covers tier 3)

Open the simulator, load each example case from "Or load an example case", and run it in **guided mode**. "Start guided case" covers the malignant hyperthermia case. For each case, record:

| Question | Answer (yes / partly / no, with a comment) |
|---|---|
| Do HR, MAP, SpO2, EtCO2 and the depth index move in the expected direction, by a plausible amount and at a plausible speed after each drug? | |
| Are the alarms, pauses and advisories the ones you would want a trainee to notice at that moment? | |
| Is anything taught that would be unsafe if a learner carried it into practice? | |
| Does the Debrief ("Instructor debrief", "Timing check", "Drug totals") draw the right lessons? | |

The 7 cases are the worksheet rows whose `section` is "example case":
- GA in a healthy adult;
- GA in an elderly patient with CAD and CKD;
- MAC in an obese patient with OSA;
- TIVA for malignant hyperthermia susceptibility;
- TIVA with remifentanil;
- antibiotic prophylaxis with a β-lactam allergy;
- difficult airway with OSA.

### Step 4: questions the author already has

These are flagged in the project's own records and need a clinician's judgement:

1. **Vancomycin redosing.** Secondary sources disagree: one reads "not applicable", others give q8–12 h. Simulated cases last about an hour, so the rule never fires. What should the text say? (TIMING_EVIDENCE row 3)
2. **MAC dexmedetomidine supplementation.** Is starting optional midazolam with the loading dose, and optional propofol at +10 min, a reasonable teaching default? (TIMING_EVIDENCE rows 46–47)
3. **Haemodynamic depth at default doses.** At label-default maintenance doses, MAP is below 65 mmHg before any scripted emergency in 7 of 12 extreme fictional patients ([EMERGENCY_STRESS.md](../EMERGENCY_STRESS.md)). Is that disclosure enough, or does it teach the wrong lesson about default dosing?
4. **Additive MAC of combined inhaled agents.** The model treats the MAC fractions of combined inhaled agents as additive, and no source has been verified for this. Is that acceptable as a teaching simplification?
5. **Teaching ceilings and repeat-dose guards.** These include cumulative IV epinephrine 0.5 mg, glycopyrrolate 1 mg, crystalloid 30 mL/kg, and repeat-dose limits of 2× the largest single dose for induction agents. They are simulator conventions with no label maximum behind them. Are they sensible limits for a teaching tool?

## How to record findings

- **Worksheet:** fill in the last four columns: verdict, correct value, your primary source and comment.
- **Severity of each "correct":**
  - **Critical:** would teach a dose, timing or decision that would be unsafe in practice.
  - **Major:** clinically wrong, but not unsafe in itself.
  - **Minor:** wording, units or presentation.
- **Return:** send the worksheet, the TIMING_EVIDENCE checklist and the step 3 table, then complete the sign-off.

## After the review

1. Each **critical** finding is fixed before anything else, in its own change with a regression test. Until it's fixed, the affected content is withdrawn or clearly marked on the site.
2. Major and minor findings are fixed in batches, each one traced to its worksheet row ID.
3. A dated audit record (`AUDIT-<date>.md`) lists every finding and its resolution. Name and credential are included only with the reviewer's written consent; otherwise "an attending anesthesiologist, name withheld".
4. Only then does the model card's "Face validity" line change, and only to describe what was reviewed. It does not say "validated".

## Sign-off

| | |
|---|---|
| Reviewer | |
| Credential and current practice | |
| Relationship to the author (if any) | |
| Date(s) of review | |
| Simulator version reviewed (Debrief → Download JSON → `buildRevision`) | |
| Worksheet rows reviewed (tiers) | |
| Consent to be named in the audit record (yes / no) | |
| Signature | |
