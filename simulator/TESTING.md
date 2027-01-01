# Testing and audit record — Smart NOA simulator

> Fictional-patient educational simulator. Not a medical device and not validated for clinical use. This page lists every automated and manual test that covers the simulator and its website, what each one checks, the latest results, the audit history and what remains untested. The web version is the simulator's **Testing & audit** page (`/simulator/audit`).

Last updated: 1 January 2027. Latest changes: a repeat regression audit corrected alarm text that could state a false comparison, the failing Python checks and several descriptions ([AUDIT-2027-01-01.md](AUDIT-2027-01-01.md)). Earlier: guided mode's early maintenance prompt; the side-by-side Run view, the manual clock stop on a new HIGH alarm and the guided timeout pause, with a visible-browser click-through of every example case ([AUDIT-2026-12-05.md](AUDIT-2026-12-05.md), both sections). The latest full audit, with every command used, is [AUDIT-2026-12-03.md](AUDIT-2026-12-03.md).

## How to verify these results yourself

- **Automated runs:** every pull request and every push to `main` runs the workflow [`.github/workflows/simulator-tests.yml`](../.github/workflows/simulator-tests.yml). Results, with full logs, are public on the repository's [Actions tab](https://github.com/collingeorge/Smart-NOA-Controller/actions/workflows/simulator-tests.yml).
- **Run locally:** `cd simulator && node --test tests/*.test.mjs` (Node 18 or later, no dependencies); `FUZZ_SCALE=10` (or `25`) `node --test tests/safety-fuzz-2026-12.test.mjs` for the extended safety stress run; `node tools/emergency-stress-report.mjs` for the stress matrix; `python3 -m unittest discover -p "test_*.py"` in the repository root for the Python controller.
- **Website build checks:** the site is built by the [CM-2026 workflow](https://github.com/collingeorge/CM-2026/actions/workflows/full-html-site.yml), which verifies every pinned source file before publishing (see below).

## Current results

| Area | What runs | Latest result |
|---|---|---|
| Regression (web simulator) | `node --test tests/*.test.mjs`: 464 tests in 39 suites | 464 passed, 0 failed (1 Jan 2027) |
| Browser end-to-end | `tests/ui.smoke.mjs` in three engines (CI: Chromium on Playwright 1.49.1; Firefox and WebKit, the engine behind Safari, on Playwright 1.65.1; `SMOKE_BROWSER` selects the engine): 42 tests, including WCAG 2.2 AA text-contrast checks on both airway screens and (5 Dec 2026) the side-by-side Run view, its sticky toolbar, the manual clock stop on a new HIGH alarm and the usability-review layout (guided start on the first screen, read-only Run summary strip whose links move keyboard focus, pause labels, Debrief exports first), (7 Dec 2026) keyboard-only HIGH alarm acknowledgment in guided mode, and the "Skip to alarms" link next to the Run heading (one Tab from the heading; 7 Dec 2026, [AUDIT-2026-12-07c.md](AUDIT-2026-12-07c.md)) | 42 passed in each of Chromium, Firefox and WebKit (7 Dec 2026; [AUDIT-2026-12-07b.md](AUDIT-2026-12-07b.md)). In CI this suite failed on every push on 3 Dec 2026; fixed in PR #44 ([AUDIT-2026-12-03.md](AUDIT-2026-12-03.md), Finding 1) |
| Syntax of every browser module | `tests/syntax-check.test.mjs` (`node --check`) | Pass |
| Safety stress, seeded | `tests/safety-fuzz-2026-12.test.mjs`; also `FUZZ_SCALE=10` and `25` | Pass: at twenty-five times its size, 30,000 hostile drug commands, 75,000 ventilator settings, 10,000 ventilation-mode limits, 100 automatic runs of 40 min with random emergencies, 45,000 airway actions |
| Dependencies | `npm audit` (runtime and development) | 0 vulnerabilities (1 Jan 2027, after updating js-yaml, a linter dependency) |
| Text contrast, whole site | All 395 built pages against WCAG 2.2 SC 1.4.3, Level AA | Pass, apart from one exempt decorative arrow |
| Documentation consistency | `tools/model-card-tables.mjs --check`, `tools/safety-diagrams.mjs --check`, `tools/review-worksheet.mjs --check` | Model card, safety diagrams and the clinical review worksheet match the code |
| Static analysis, JavaScript | ESLint 9 (`eslint.config.mjs`: security-relevant rules such as `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`, plus the project rule against native DOM `append`) | 0 problems (17 found when first run in CI on 29 Nov; all fixed, behaviour-neutral) |
| Python reference controller | `python3 -m unittest`: 81 tests in 6 files | 81 passed (first run in CI on 29 Nov) |
| Static analysis, Python | ruff 0.8.4 in CI; 0.16.9 locally (rule sets E, W, F, B, UP, I, SIM, C4, S including flake8-bandit security rules) | All checks passed (1 Jan 2027; failed on `main` from 18 Dec 2026 until this fix). UP038 recorded as an accepted style exception |
| Security analysis, Python | bandit 1.9.4 (CI fails if any file is skipped) | No issues identified (0 low, 0 medium, 0 high) in 2,096 lines, 0 files skipped (1 Jan 2027). Until 3 Dec 2026, bandit 1.8.0 in CI skipped all 8 files under Python 3.14 ([AUDIT-2026-12-03.md](AUDIT-2026-12-03.md), Finding 2) |
| Emergency stress matrix | `tools/emergency-stress-report.mjs`: 1,812 deterministic runs | 0 safety violations, 0 exceptions; 330 runs stopped correctly at an engine set-up refusal ([report](EMERGENCY_STRESS.md)) |
| Website build | CM-2026 `prepare.py`, `check-site.py`, `security-validate.py` | Pass: every pinned source file SHA-256 verified (440 files), dependencies SHA-512 verified, links and anchors checked, security validation passed |
| Live site (after each deployment) | Byte-for-byte comparison of every published file; response headers; 24 engine checks in the live browser console | 846 of 846 checkable files match (`6d14cf5c`); headers present; 24 of 24 pass |

## Test catalog

### Regression and functional tests (`simulator/tests/*.test.mjs`)

| Suite | Tests | What it checks |
|---|---:|---|
| `sim.test.mjs` | 45 | Core engine: dose limits, oxygen-monitor and MAP-alarm blocks, apnoea and ventilation physiology, airway and phase rules, multiple drug libraries |
| `additions-2026-11.test.mjs` | 35 | Lidocaine pretreatment, IV fluids, antibiotic prophylaxis timing, templates and other November additions |
| `parity.test.mjs` | 31 | Identical decisions and messages to the Python reference controller (`smart_noa_controller.py`, `config.yaml`) |
| `timing-2026-11.test.mjs` | 25 | Loading to maintenance, induction order, premedication to induction, live timing checks of complete runs |
| `audit-2026-11.test.mjs` | 21 | Regressions for the November clinical and code audits |
| `autorun.test.mjs` | 22 | Guided and automatic modes: gates, pauses, never acting for the clinician |
| `palliative.test.mjs` | 18 | Palliative pain and end-of-life modules: dosing, renal rules, reviews, sedation documentation gate, exclusions |
| `maintenance-prompt-2026-12.test.mjs` | 23 | Guided mode: early prompt (a pause) before the depth alarm when maintenance has not been started; never gives a drug, changes the phase, confirms a step or acknowledges an alarm |
| `final-check-2026-11.test.mjs` | 17 | Maintenance-hypnotic lockout gap and other final-check fixes |
| `interlock-hardening-2026-11.test.mjs` | 16 | Interlock holds: release, plausibility and sudden-drop checks, suspension, audit log |
| `rescue-2026-11.test.mjs` | 16 | Advisory haemodynamic rescue: never gives a vasopressor by itself |
| `airway-engine.test.mjs` | 13 | Airway plans A→B→C→D, capnography confirmation gate, ventilator equations and alarms, waveforms, oxygenation |
| `airway-safety.test.mjs` | 11 | No airway action on an awake patient; front-of-neck access only after CICO; CICO never blocked but flagged without a rescue attempt; source reading status; only read text sets a number |
| `vent-modes.test.mjs` | 8 | Guided and automatic ventilation: clinician-entered bounds, approval of each guided change, hand-back, never touches the airway |
| `airway-periop.test.mjs` | 6 | Airway monitor and ventilator inside a perioperative case |
| `safety-fuzz-2026-12.test.mjs` | 4 | Seeded random and hostile inputs against the drug, ventilator, ventilation-mode and airway engines (`FUZZ_SCALE` for longer runs) |
| `dosing.test.mjs` | 13 | Dosing rules: weight scalars, adjustments, locks and warnings |
| `models.test.mjs` | 13 | Pharmacokinetic models (Eleveld, Marsh and others) against published values |
| `drugs.test.mjs` | 12 | Drug-library schema and source registry integrity |
| `depth-advisory-2026-11.test.mjs` | 11 | Text-only depth-low advisory |
| `case-files.test.mjs` | 11 | Case-file import and export: round trips, imported doses still pass every plan guard |
| `lidocaine-06c.test.mjs` | 10 | IV lidocaine loading guard and overlap message |
| `audit-1126.test.mjs` | 9 | External audit of 26 Nov 2026 |
| `emergency-stress-2026-11.test.mjs` | 9 | A deterministic subset of the stress matrix; teaching ceilings |
| `patient.test.mjs` | 9 | Body-weight formulas, derived patient values, PONV risk |
| `repeat-dose-guards-2026-11.test.mjs` | 8 | Repeat-dose limits and hostile case files (29 Nov 2026 audit) |
| `review-1127.test.mjs` | 7 | Review of 27 Nov 2026 |
| `audit-05t.test.mjs` | 6 | 05t code audit |
| `no-regimen-05r.test.mjs` | 6 | A drug and method with no sourced regimen is refused |
| `audit-05l.test.mjs` | 4 | 05l code audit |
| `safety-diagrams-05r.test.mjs` | 4 | Safety-design diagrams are generated from the engine configuration |
| `tiva-realism-2026-12.test.mjs` | 2 | TIVA example (MH-susceptible): premedication, lidocaine 10 s before propofol, fentanyl increment, two antiemetics, doses within label ranges, no volatile or succinylcholine; a guided run gives them in order and completes |
| `gate-timeout-pause-2026-12.test.mjs` | 3 | Guided mode: a transition still waiting after its time limit pauses once (MAC "Start procedure" × 3 seeds); the pause acts on nothing and confirms no clinician item; Resume keeps waiting; the full demonstration is unchanged |
| `debrief-pdf.test.mjs` | 3 | Debrief PDF structure, reviewer fields, module worksheets |
| `depth-advisory-full-2026-11.test.mjs` | 2 | Depth advisory in full automatic runs |
| `monitor-summary.test.mjs` | 1 | Time-weighted monitor statistics |
| `published-paths.test.mjs` | 1 | No build-machine paths in published files |
| `syntax-check.test.mjs` | 1 | Every browser module parses |
| `remifentanil-fluids-2026-12.test.mjs` | 8 | Minto 1997 reproduces the published reference values and the label's ≈2.5 ng/mL per 0.1 mcg/kg/min and 3–6 min effect-site half-time; remifentanil label doses, >65 y and IBW adjustments; refusal rules (MAC, pre-op, mask ventilation, bolus phase and speed, 2-min repeat); plan and live checks (analgesia before stop, awareness with propofol ≤ 75 mcg/kg/min); the remifentanil TIVA example completes; every example plan runs lactated Ringer's maintenance |
| **Total** | **464** | |

### Safety tests

Safety behaviour is tested at three levels.

- **Engine rules** (in the suites above): dose and rate ceilings in every unit, repeat-dose teaching limits that need a logged one-dose confirmation, label repeat intervals, contraindication locks, interlock holds that never restart on their own, guided and automatic modes that never confirm an override, extubation blocked until readiness is met.
- **Combinatorial and stress testing:**
  - the [07e audit](AUDIT-07E.md): all 1,081 pairs of 47 patient flags across 42 regimens (45,402 checks), and 28,896 ordered action pairs;
  - the [stress matrix](EMERGENCY_STRESS.md): 1,812 emergency runs across patients, rescue policies and fault or hold combinations, including deliberately abusive dosing.
  - the seeded safety stress test (`safety-fuzz-2026-12`), run at ten and twenty-five times its size on 3 Dec 2026: hostile drug, ventilator and ventilation-mode inputs, long automatic-ventilation runs with random emergencies, and random airway action sequences ([AUDIT-2026-12-03.md](AUDIT-2026-12-03.md)).
- **Airway and ventilation:** plans cannot be skipped or reversed; front-of-neck access only after a CICO declaration, which is never blocked but is flagged without a rescue attempt; a tube is secured only with sustained exhaled CO2; ventilator settings predicting marked hypo- or hyperventilation need a logged confirmation; guided and automatic ventilation stay inside the clinician's bounds and never extubate.
- **Parity with the Python controller:** the same interlock decisions in both implementations (`parity.test.mjs` and the 81 Python tests).

### Software security tests

| Check | Where | Result |
|---|---|---|
| Hostile case files: 1,650 oversized doses and unit tricks, 200-repeat files for every drug, `__proto__`/`constructor` keys, forged approvals and run state, 17 implausible patients, degenerate timing | `repeat-dose-guards-2026-11.test.mjs`, `case-files.test.mjs`; re-run on the live site (462 imports) | All refused or blocked; no prototype pollution |
| Direct engine commands bypassing the screens (absurd, negative, NaN and wrong-unit doses) | `repeat-dose-guards-2026-11.test.mjs`, `sim.test.mjs` | All refused |
| Every rendered string uses `textContent`, not HTML | `ui/dom.js` design; ESLint project rule | Enforced |
| No `eval`, implied eval, `new Function` or `javascript:` URLs | ESLint | 0 findings |
| Python security rules | bandit; ruff `S` rules | 0 findings |
| No build-machine paths published | `published-paths.test.mjs` | Pass |
| Website: hostile HTML sanitised, security headers present, first-party JavaScript parses | CM-2026 `security-validate.py`, run in every site build | Pass |
| Website: every published file matches its pinned, hashed source | CM-2026 `prepare.py` (SHA-256 for 419 files; SHA-512 for dependencies) | Pass |
| Live headers | Checked on the live site | `Content-Security-Policy` (`script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'none'`), `X-Frame-Options: DENY`, `nosniff`, HSTS 1 year, COOP, `Permissions-Policy`, `Referrer-Policy` |
| Production test hooks | Checked on the live site | `window.__smartNoa` absent (enabled only on localhost with `?test=1`) |

Site-level security is also recorded in the CM-2026 [website security review](https://github.com/collingeorge/CM-2026/blob/main/WEBSITE_SECURITY_REVIEW.md).

### Manual checks on the live site

On 3 December 2026, after deploying builds 06l and 06m: the 24 engine checks in the live console; the CICO flag in the Airway module; the ventilator advisory and mode dropdown in a case; a guided-ventilation proposal approved in a case; the contrast of the ventilation-mode panel, proposal box and ticked steps; no sideways scrolling at 390 px; the Sources page.

On 29 November 2026 the following were done by hand in a browser:
- two full guided general-anaesthesia cases;
- the debrief PDF with its instructor rubric and worksheet;
- manual propofol dosing up to the repeat-dose limit and its one-dose confirmation;
- the induction timing gate;
- six real files through the import dialog;
- export and re-import;
- the palliative pain module over six simulated days;
- the end-of-life sedation gate.

Details are in [AUDIT_2026-11.md](AUDIT_2026-11.md).

## Audit history

| Date | Record | Summary |
|---|---|---|
| 1 Jan 2027 | [AUDIT-2027-01-01.md](AUDIT-2027-01-01.md) | Repeat regression audit: all functional suites pass; alarm text that could state a false comparison, failing Python checks, sensor-fault wording and two build-record figures corrected; the workflow now runs on pull requests |
| 7 Dec 2026 | [AUDIT-2026-12-07.md](AUDIT-2026-12-07.md) | External audit follow-up: keyboard-only HIGH alarm acknowledgment test; focus fell to the page body after the last acknowledgment, fixed; live security headers checked; screen-reader check still open |
| 5 Dec 2026 | [AUDIT-2026-12-05.md](AUDIT-2026-12-05.md) (third section) | TIVA example realism review: midazolam premedication, dexamethasone, lidocaine pretreatment before propofol, fentanyl increment; no timed rocuronium top-up (response-guided); 2 new tests |
| 5 Dec 2026 | [AUDIT-2026-12-05.md](AUDIT-2026-12-05.md) (second section) | Run screen side by side (default); manual clock stop with a message on a new HIGH alarm; "no infusion · last bolus" rate text; guided mode pauses once when a transition waits past its time limit; every example case clicked through in a visible browser (4 defects found and fixed); 3 new tests |
| 5 Dec 2026 | [AUDIT-2026-12-05.md](AUDIT-2026-12-05.md) | Guided mode: early maintenance prompt (pause; Resume continues) 2 min after tube confirmation or as the induction dose wears off; never acts; HIGH depth alarm unchanged; 19 new tests |
| 3 Dec 2026 | [AUDIT-2026-12-03.md](AUDIT-2026-12-03.md) | Five passes. Audit 1 (build 06k): CICO before any rescue attempt now flagged; development-tool advisory fixed; seeded safety stress tests added. 06l deploy check: unreadable airway text, including an invisible guided-ventilation proposal, fixed in 06m with a contrast test. Audit 2 (build 06m): safety stress at ten times its size and a whole-site contrast scan, both clean; two CI problems fixed (a browser test failing on every push; a Python security scan that skipped every file). Audit 3 (build 06n): all suites pass, safety stress at twenty-five times its size, no findings. Audit 4 (build 07a, live): all suites pass again; 846 of 846 live files identical and 24 of 24 live engine checks; no findings |
| 29–30 Nov 2026 | [AUDIT-2026-11-29.md](AUDIT-2026-11-29.md) | Regression, safety and penetration-style testing of the live release. 7 findings fixed, including no limit on repeated doses for 11 drugs. CI added for browser, Python and static-analysis checks |
| 27 Nov 2026 | [AUDIT_2026-11.md](AUDIT_2026-11.md) (Review of 06b) | Repeated IV lidocaine loading accepted; overlap message double-counted; both fixed |
| 26 Nov 2026 | AUDIT_2026-11.md (External audit fixes) | Three findings fixed |
| Release 07e | [AUDIT-07E.md](AUDIT-07E.md) | Pairwise flag and action-order audit; no tracked bypass reproduced |
| November 2026 | AUDIT_2026-11.md (05l, 05r, 05t audits; interlock hardening; stress matrix; timing review) | Code and clinical audits with their regression tests |

## Not yet tested or reviewed

- **Clinical review:** no clinician or instructor has reviewed the repeat-dose limits, the palliative worksheet criteria or the simulator's dosing.
- **Combinations:** three or more interacting patient flags, and action sequences longer than pairs, are not exhaustively tested.
- **Stress coverage:** 330 stress runs end at a correct set-up refusal, so the ASA 4, sepsis and beta-blocker patients have fewer emergency runs.
- **Browsers and accessibility:** automated browser tests use Chromium only. Firefox, Safari and a screen-reader audit (NVDA or VoiceOver, for alarm announcement and acknowledgment) have not been done. Keyboard-only use is tested for the Run and Debrief section links and HIGH alarm acknowledgment. Text contrast is the only accessibility property measured.
- **CI failure cause:** the 3 Dec browser-test failure in CI was fixed but not reproduced outside GitHub.
- **Airway attempt limits:** the elective-adult limits stay unset until the full text of the DAS 2025 guideline (A1) is read.
- **Sources:** 21 source pages behind publisher bot checks were not re-opened in the last link check.
- **Penetration testing:** none independent. The checks above are scoped to the published files, headers and the simulator's inputs. Anyone can alter their own copy of a static page with browser developer tools.
