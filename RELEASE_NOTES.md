# 2026.10-rc2 - educational review candidate

> **Educational work by a pre-medical student — not medical advice.** Not a clinical protocol, prescription, or patient handout, and not for patient care. See [DISCLAIMER](DISCLAIMER.md).

Revised 27 October 2026 after the rc1 PRs were merged.

This pass corrects newly identified source and software defects and deliberately narrows unsupported clinical/methodological content. Earlier versions remain recoverable in Git history. See PUBLICATION_REVIEW.md for the precise scope and limitations, PROVENANCE.md for author statements, and RELEASE_MANIFEST.json for current-file hashes.

The candidate is not a clinical protocol, validated controller, systematic/scoping review certification, or legal opinion. No repository visibility change is included.

## Teaching supplement — 27 October 2026
Added paired fictional male/female software walkthroughs and higher-risk variants, DOI-linked clinical context, unit arithmetic, decision flows, actual output records and an executable reproduction harness. Existing controller logic, manuscript text and PDF exports are retained. The supplement documents incomplete hold behavior rather than claiming a comprehensive shutdown. All 31 existing tests pass and the four traces plus exact-boundary example reproduce. Repository visibility is now public at the author request.

## Multimodal anesthesia options — 28 October 2026
Added an educational comparison of four anesthesia options, six synthetic male/female case pairs (12 cases), two decision flows and a DOI source map. Corrected IV maintenance, MAC/sedation-depth, blocker reversal and regional-adjuvant distinctions. Existing manuscript/PDF content, controller logic and configuration are retained; no new controller capability or clinical validation is claimed.

## Clinical example rollout — 28 October 2026
Added shared documentation standard and portfolio case index; existing model walkthroughs, code, configuration, manuscript and PDFs retained.


## 29 October 2026 — Portfolio presentation and reading path

Added a concise reader’s guide, explicit AI-assistance/authorship scope and review-status notes. Linked the portfolio home and corrected navigation wording. This presentation pass preserves substantive manuscripts, casebooks, code and existing exports. Repository visibility is unchanged.

## Safety-hardening pass — November 2026 (local branch, pending owner review)
An adversarial simulation of 34 scenarios found software defects that contradicted the documentation. They are fixed below; behavior for valid inputs is unchanged, and `EXAMPLE_RESULTS.json` reproduces exactly.
- **Unusable sensor values now fail safe.** A NaN reading had passed every `<` comparison and displayed GREEN, and a missing value crashed the loop with infusions still set. All values are now zeroed and the hold latches.
- **Lockouts and latched holds are enforced every iteration.** Previously they applied only when starting rates were generated, so a directly written rate bypassed them, and HOLD could display while an agent was running.
- **Added `simulation_rate_ceilings` to the configuration.** Starting values above a ceiling are rejected at load. Negative, non-finite or over-ceiling runtime rates are zeroed and the hold latches.
- **Contraindication matching is now case-insensitive substring matching.** Previously, "heart block", "Complete heart block" and "nsaid" were missed. "Mobitz" was added to the illustrative cardiac list.
- **Ages above 120 are rejected.** Duplicate ketorolac lock entries were removed.
- **Tests:** 44 tests pass (31 existing plus 13 new in `test_safety_hardening.py`).
- **Not changed (owner decisions):**
  - which agents each hold stops
  - high HR/MAP monitoring
  - the dosing-weight scalar
  - NSAID cross-reactivity terms
  - ketamine and lidocaine rules
  - stale-data detection
  - PK parameters: the implied dexmedetomidine half-life is about 17 min vs about 2 h in labeling
- **The PDF has not been rebuilt** to reflect these changes.

## November 2026 — accuracy and governance review
- Added DISCLAIMER.md and the standard banner. The author is described as a pre-medical student, and the "unauthorized shadowing" wording is replaced. AI assistance is disclosed in AUTHORSHIP_AND_REVIEW.md.
- Corrected the ASA capnography wording ("shall") in the shared anesthesia guide.
- Rebuilt the manuscript PDF from MANUSCRIPT.md; DOCUMENT_BUILD.json records the method. The PDF filename is historical.
- Regenerated the manifest hashes.

## 29 November 2026 — Independent safety audit and repeat-dose guards
- An independent audit of the live web simulator (fictional patients only) reran the regression suite and tested hostile case files and direct engine commands. Import handling, dose ceilings, unit conversion, patient validation and the palliative bounds were sound.
- Fixed: 11 agents had no cumulative bolus limit (six full propofol induction doses in five minutes were accepted). Each now has a repeat-dose teaching guard (a multiple of the patient's largest single dose; simulator convention) that needs the clinician's logged confirmation, and the plan check blocks Run when planned doses exceed it. Details: `simulator/AUDIT_2026-11.md`.
- Tests: 382 passing (8 new in `simulator/tests/repeat-dose-guards-2026-11.test.mjs`). `simulator/MODEL_CARD.md` and `SAFETY_DESIGN.md` regenerated; `simulator/SOURCES.md` records a direct link check of all 77 source URLs and a direct re-check of the midazolam label (S17).
- Open: the Playwright browser smoke test was not run on the audit machine; the emergency stress driver predates later engine gates and needs updating before `EMERGENCY_STRESS.md` can be regenerated.
- Added: the palliative pain management and end-of-life care debrief PDFs now include an instructor assessment worksheet with five module-specific criteria (the perioperative PDF already had one). Tests: 383 passing.
- Checked by hand on the live site: full guided cases, debrief PDFs, dose guards, import and export with real files, and both palliative modules (details in `simulator/AUDIT_2026-11.md`).
- Fixed: the emergency stress driver and report handle the newer engine gates again (1,812 runs, 0 safety violations, 0 exceptions; set-up refusals listed separately). `simulator/EMERGENCY_STRESS.md` regenerated.
- Added: a suggested instructor rubric on the palliative debrief screens; the palliative debrief PDF now includes the medication record and event log.
- Added: GitHub Actions workflow `simulator-tests.yml` (regression suite, documentation checks and the browser smoke test on every push).
- Fixed: the browser smoke test (`simulator/tests/ui.smoke.mjs`) follows the current induction, airway and incision sequence and now runs in CI: 37 of 37 pass on GitHub Actions. Added a syntax check of every browser module (384 tests in the suite).
