# Testing and audit record — Smart NOA simulator

> Fictional-patient educational simulator. Not a medical device and not validated for clinical use. This page lists every automated and manual test that covers the simulator and its website, what each one checks, the latest results, the audit history and what remains untested. The web version is the simulator's **Testing & audit** page (`/simulator/audit`).

Last updated: 30 November 2026. Live release: collinbgeorge.com Cloudflare version `e8b06eb4`.

## How to verify these results yourself

- **Automated runs:** every push to `main` runs the workflow [`.github/workflows/simulator-tests.yml`](../.github/workflows/simulator-tests.yml). Results, with full logs, are public on the repository's [Actions tab](https://github.com/collingeorge/Smart-NOA-Controller/actions/workflows/simulator-tests.yml).
- **Run locally:** `cd simulator && node --test tests/*.test.mjs` (Node 18 or later, no dependencies); `node tools/emergency-stress-report.mjs` for the stress matrix; `python3 -m unittest discover -p "test_*.py"` in the repository root for the Python controller.
- **Website build checks:** the site is built by the [CM-2026 workflow](https://github.com/collingeorge/CM-2026/actions/workflows/full-html-site.yml), which verifies every pinned source file before publishing (see below).

## Current results

| Area | What runs | Latest result |
|---|---|---|
| Regression (web simulator) | `node --test tests/*.test.mjs`: 384 tests in 30 suites | 384 passed, 0 failed (CI run `46330786453`, 30 Nov 2026) |
| Browser end-to-end | `tests/ui.smoke.mjs` (Playwright 1.49.1 + Chromium): 37 tests | 37 passed |
| Syntax of every browser module | `tests/syntax-check.test.mjs` (`node --check`, 48 files) | Pass |
| Documentation consistency | `tools/model-card-tables.mjs --check`, `tools/safety-diagrams.mjs --check` | Model card and safety diagrams match the code |
| Static analysis, JavaScript | ESLint 9 (`eslint.config.mjs`: security-relevant rules such as `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`, plus the project rule against native DOM `append`) | 0 problems (17 found when first run in CI on 29 Nov; all fixed, behaviour-neutral) |
| Python reference controller | `python3 -m unittest`: 81 tests in 6 files | 81 passed (first run in CI on 29 Nov) |
| Static analysis, Python | ruff 0.8.4 (rule sets E, W, F, B, UP, I, SIM, C4, S including flake8-bandit security rules) | All checks passed (UP038 recorded as an accepted style exception) |
| Security analysis, Python | bandit 1.8.0 | No issues identified (0 low, 0 medium, 0 high) in 1,933 lines |
| Emergency stress matrix | `tools/emergency-stress-report.mjs`: 1,812 deterministic runs | 0 safety violations, 0 exceptions; 330 runs stopped correctly at an engine set-up refusal ([report](EMERGENCY_STRESS.md)) |
| Website build | CM-2026 `prepare.py`, `check-site.py`, `security-validate.py` | Pass: every pinned source file SHA-256 verified (419 files, 9 repositories), dependencies SHA-512 verified, links and anchors checked, security validation passed |
| Live site (after each deployment) | Byte-for-byte comparison of every published file; response headers; live re-run of hostile imports | 792 of 792 checkable files match (`e8b06eb4`); headers present; no hostile import runnable |

## Test catalog

### Regression and functional tests (`simulator/tests/*.test.mjs`)

| Suite | Tests | What it checks |
|---|---:|---|
| `sim.test.mjs` | 45 | Core engine: dose limits, oxygen-monitor and MAP-alarm blocks, apnoea and ventilation physiology, airway and phase rules, multiple drug libraries |
| `additions-2026-11.test.mjs` | 35 | Lidocaine pretreatment, IV fluids, antibiotic prophylaxis timing, templates and other November additions |
| `parity.test.mjs` | 31 | Identical decisions and messages to the Python reference controller (`smart_noa_controller.py`, `config.yaml`) |
| `timing-2026-11.test.mjs` | 25 | Loading to maintenance, induction order, premedication to induction, live timing checks of complete runs |
| `audit-2026-11.test.mjs` | 21 | Regressions for the November clinical and code audits |
| `autorun.test.mjs` | 20 | Guided and automatic modes: gates, pauses, never acting for the clinician |
| `palliative.test.mjs` | 18 | Palliative pain and end-of-life modules: dosing, renal rules, reviews, sedation documentation gate, exclusions |
| `final-check-2026-11.test.mjs` | 17 | Maintenance-hypnotic lockout gap and other final-check fixes |
| `interlock-hardening-2026-11.test.mjs` | 16 | Interlock holds: release, plausibility and sudden-drop checks, suspension, audit log |
| `rescue-2026-11.test.mjs` | 16 | Advisory haemodynamic rescue: never gives a vasopressor by itself |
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
| `debrief-pdf.test.mjs` | 3 | Debrief PDF structure, reviewer fields, module worksheets |
| `depth-advisory-full-2026-11.test.mjs` | 2 | Depth advisory in full automatic runs |
| `monitor-summary.test.mjs` | 1 | Time-weighted monitor statistics |
| `published-paths.test.mjs` | 1 | No build-machine paths in published files |
| `syntax-check.test.mjs` | 1 | Every browser module parses |
| **Total** | **384** | |

### Safety tests

Safety behaviour is tested at three levels.

- **Engine rules** (in the suites above): dose and rate ceilings in every unit, repeat-dose teaching limits that need a logged one-dose confirmation, label repeat intervals, contraindication locks, interlock holds that never restart on their own, guided and automatic modes that never confirm an override, extubation blocked until readiness is met.
- **Combinatorial and stress testing:**
  - the [07e audit](AUDIT-07E.md): all 1,081 pairs of 47 patient flags across 42 regimens (45,402 checks), and 28,896 ordered action pairs;
  - the [stress matrix](EMERGENCY_STRESS.md): 1,812 emergency runs across patients, rescue policies and fault or hold combinations, including deliberately abusive dosing.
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
| 29–30 Nov 2026 | [AUDIT-2026-11-29.md](AUDIT-2026-11-29.md) | Regression, safety and penetration-style testing of the live release. 7 findings fixed, including no limit on repeated doses for 11 drugs. CI added for browser, Python and static-analysis checks |
| 27 Nov 2026 | [AUDIT_2026-11.md](AUDIT_2026-11.md) (Review of 06b) | Repeated IV lidocaine loading accepted; overlap message double-counted; both fixed |
| 26 Nov 2026 | AUDIT_2026-11.md (External audit fixes) | Three findings fixed |
| Release 07e | [AUDIT-07E.md](AUDIT-07E.md) | Pairwise flag and action-order audit; no tracked bypass reproduced |
| November 2026 | AUDIT_2026-11.md (05l, 05r, 05t audits; interlock hardening; stress matrix; timing review) | Code and clinical audits with their regression tests |

## Not yet tested or reviewed

- **Clinical review:** no clinician or instructor has reviewed the repeat-dose limits, the palliative worksheet criteria or the simulator's dosing.
- **Combinations:** three or more interacting patient flags, and action sequences longer than pairs, are not exhaustively tested.
- **Stress coverage:** 330 stress runs end at a correct set-up refusal, so the ASA 4, sepsis and beta-blocker patients have fewer emergency runs.
- **Browsers and accessibility:** automated browser tests use Chromium only. Firefox, Safari and a screen-reader audit have not been done.
- **Sources:** 21 source pages behind publisher bot checks were not re-opened in the last link check.
- **bandit coverage:** bandit reported 8 skipped files in its first CI run. Which files, and why, has not yet been confirmed from the log.
- **Penetration testing:** none independent. The checks above are scoped to the published files, headers and the simulator's inputs. Anyone can alter their own copy of a static page with browser developer tools.
