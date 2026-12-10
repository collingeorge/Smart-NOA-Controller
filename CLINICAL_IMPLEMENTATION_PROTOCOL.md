# Smart-NOA Clinical Evaluation Proposal: Implementation, Engineering Design and Trial Protocol

Collin B. George · Version 1.0, 9 December 2026 · A proposal: no study described here has been approved or started.

**[Download the paper as a PDF](docs/clinical-evaluation/Smart-NOA-Clinical-Evaluation-Proposal-v1.0.pdf)**

> **Unreviewed draft research proposal. Not clinical guidance.** This paper proposes how the Smart-NOA teaching simulator could be developed, tested and evaluated as a clinical decision-support tool. No part of it has been reviewed by a clinician, approved by an ethics board, registered or started, and no patient has been involved. The heart-rate and blood-pressure thresholds and the dose ceilings it mentions are simulator teaching values, not recommendations. Smart-NOA is an educational simulator with fictional patients: it is not a medical device, not medical advice and not clinically validated. Every clinical step described here would need ethics approval, a regulatory determination and named clinical investigators before it could start.

## Abstract

The recommended path takes Smart-NOA into the operating room as a **read-only advisory and safety-monitoring system first, never as a drug-delivery controller in this program**. The software would read the patient monitor and processed-EEG monitor (and infusion rates, where the pumps export them or the clinician enters them), apply the simulator's already-tested rules (sensor fail-safe, hemodynamic holds turned into alerts, timing checks, dose ceilings), and show prioritized alerts to the anesthesia clinician. Every drug decision and every pump stays in the clinician's hands.

The program has four stages, each with a go/no-go gate:

1. **Bench and replay (no patients):** hardware-in-the-loop tests with a vital-signs simulator, and replay of open recorded surgical cases.
2. **Shadow mode (patients, no alerts shown):** a prospective observational study that measures data quality, alert rates and false alerts while clinicians work as usual.
3. **Simulation-center usability study:** anesthesia clinicians use the live display in full-scale simulated cases.
4. **Randomized controlled trial:** advisory display versus usual care in adults receiving opioid-sparing infusions (dexmedetomidine, ketamine, lidocaine). The primary outcome is the time-weighted average of mean arterial pressure below 65 mmHg, computed by software from monitor data.

The paper gives the engineering design (block diagram, safety architecture, parts list), the engineering drawings and build sequence for a working model (section 5A), the regulatory route, the trial protocol with a sample-size estimate, and an adversarial review of the plan's weak points.

**What this paper claims, and what it does not.** It claims only properties of the design that can be tested before any trial: the system cannot act on the patient, fails visibly, keeps its alert load within set limits and leaves the patient monitor in charge; section 4.1 lists each claim with its test and its status today. It does not claim that Smart-NOA makes patients safer or improves outcomes, that its thresholds are clinically correct, or that closed-loop drug delivery is a goal of this program. Automated control would need its own evidence base, standards work (IEC 60601-1-10) and investigational device exemption, and is out of scope.

## 1. Background and rationale

The clinical problem is that opioid-sparing anesthesia with several adjunct infusions is error-prone. Its main hazards (bradycardia, hypotension, timing errors) are exactly what rule-based monitoring can detect.

**Medication error in anesthesia is common and mostly preventable.**

- In a prospective study of 277 operations, 193 of 3,671 medication administrations (5.3%) involved a medication error or adverse drug event, and 79.3% of these were judged preventable \[Nanji 2016\].
- Earlier work found one drug administration error per 133 anesthetics. The two largest categories, incorrect doses and substitutions, were 20% each \[Webster 2001\]. Human error was involved in 82% of preventable incidents \[Cooper 1978\].
- An APSF consensus conference called for a new medication-safety paradigm built on standardization, technology, prefilled or premixed drugs, and culture \[APSF 2010\].

**Opioid-free regimens carry specific hemodynamic hazards.**

- In the POFA randomized trial (dexmedetomidine-based opioid-free anesthesia versus remifentanil, both groups also given lidocaine and ketamine infusions), the study stopped early after five cases of severe bradycardia in the dexmedetomidine group.
- The primary composite outcome was more frequent with dexmedetomidine (78% versus 67%; relative risk 1.16, 95% CI 1.01 to 1.33) \[Beloeil 2021\].
- These are the agents and hazards the Smart-NOA interlock core was built around: dexmedetomidine, ketamine and lidocaine infusions, with holds on low heart rate and low mean arterial pressure (MAP).

**Intraoperative hypotension is a measurable, outcome-linked target.**

- In a large retrospective cohort, MAP below an absolute threshold of 65 mmHg was progressively associated with myocardial and kidney injury, and longer exposure carried higher odds \[Salmasi 2017\].
- A systematic review of 42 studies reached a similar conclusion but noted that the evidence is observational, so causal thresholds cannot be fixed \[Wesselink 2018\].

**One small trial reduced hypotension; a larger trial did not, and a multicenter trial did not reduce kidney injury. All three paired alerts with a protocol or algorithm, and none tested alerts alone.**

- In the HYPE trial (68 randomized, 60 analyzed, single center, unblinded), an early-warning system combined with a diagnostic and treatment protocol reduced the median time-weighted average (TWA) of hypotension from 0.44 to 0.10 mmHg (median difference 0.38 mmHg, 95% CI 0.14 to 0.43) \[Wijnberge 2020\].
- In a trial of 214 patients, alerts with a treatment algorithm did not reduce hypotension: median TWA was 0.14 mmHg in both arms (median difference 0, 95% CI −0.03 to 0.04). Half of the alerts were not followed by treatment \[Maheshwari 2020\].
- In a 28-hospital trial of 917 patients, guidance with a treatment algorithm did not reduce moderate-to-severe acute kidney injury: 6.1% (28 of 459) versus 7.0% (32 of 458); the abstract reports a risk ratio of 0.89 (95% CI 0.54 to 1.49) \[Ripollés-Melchor 2025\].
- Stage 4 of this program uses alerts with no treatment protocol, so its expected effect is smaller than in any of these trials and may be zero. Sections 9 and 11 plan for that.

**Closed-loop delivery exists in research, but it is a different and much larger undertaking.**

- A meta-analysis of 12 randomized trials (1,284 patients) found that processed-EEG-guided closed-loop propofol kept the target depth more of the time than manual control \[Pasin 2017\].
- A dual-loop propofol–remifentanil controller kept the bispectral index between 40 and 60 for 82% versus 71% of the time \[Liu 2011\].
- These were purpose-built controllers with their own validation. Smart-NOA's rules only stop, refuse or warn. That fits an advisory role, not a control role.

**Why a staged, clinician-in-the-loop path.**

- Alarm fatigue is a leading contributor to alarm-related sentinel events \[TJC 2013\], so alert burden must be measured before alerts are shown to anyone (stage 2).
- Advice that the clinician can check against the monitor keeps the clinician responsible for every action. It is also likely to fall in a lower-risk regulatory category than automated control, subject to the IRB and FDA determination (section 6).

## 2. Starting point: what Smart-NOA is today

Smart-NOA's rule logic is well specified and tested as software, but none of it has been validated against patients. The clinical program therefore reuses the rules and replaces everything that touched fictional data.

The simulator build live on collinbgeorge.com (source commit `df478bc`, 7 December 2026) has:

- **A drug library** with doses, ceilings and contraindications linked to FDA labels and guidelines.
- **A parameter inventory of 640 values.** By provenance: 428 are unvalidated author estimates; 38 come from FDA labels, 38 from a published model (Eleveld propofol), 26 from guidelines and 3 from trials or physiology studies; 97 are simulator conventions; 10 are project or owner settings.
- **A shared interlock core.** It applies a sensor fail-safe, rate ceilings, holds on heart rate below 48/min and MAP below 60 mmHg, a two-step logged release and a time-limited suspension. The same rules run in a Python reference program, and parity tests check that the two agree.
- **Automated tests:** 464 engine tests and 42 browser tests, run on every change in Chromium, Firefox and WebKit.
- **No external validation and no clinical review** so far. A 728-row clinical review worksheet is drafted, but no review has been done.

| Component | Use in the clinical system | Reason |
| --- | --- | --- |
| Sensor fail-safe (invalid, implausible or suddenly dropping readings) | Reused as the **signal-validity layer**, retuned on real monitor data | The logic is sound: an untrusted input must never pass silently. The limits were set for simulation only. |
| HR and MAP holds | Reused as **alert rules**, not infusion stops | Thresholds must be set by the clinical protocol (section 8), not taken from the simulator. |
| Two-step acknowledge and release, logged | Reused for **alert acknowledgement and audit** | It is intended to follow IEC 60601-1-8 acknowledgement practice (to be checked against the standard's text) and gives a reconstructable record. |
| Dose ceilings, repeat intervals, contraindication lockouts | Reused as **checks on clinician-entered doses** | They need the clinical review (tier 1 of the worksheet) before any patient use. |
| Timing checks (antibiotic window, redosing) | Reused as **reminders** | The timing evidence is sourced but still needs clinician sign-off. |
| Patient, PK/PD and physiology models | **Not used** with patients; kept only to generate test cases and virtual patients in stage 1 | 428 of the parameters are unvalidated estimates. |
| Guided and automatic modes | **Not used** | They act on a simulated patient; there is no equivalent in an advisory device. |
| Browser user interface | **Redesigned** under IEC 62366-1 | A teaching interface is not an operating-room display. |

The simulator's code has been tested, not developed under a medical-device process. Under IEC 62304 it would be treated as software of unknown provenance (SOUP) or re-implemented (section 6).

## 3. System architecture

The system is a one-way pipeline from the operating-room devices to a display. The only path back to the patient runs through the clinician's hands.

![Figure 1. Block diagram: operating-room devices feed an isolated edge computer over read-only links; the edge computer feeds an advisory display; the clinician acts on the devices by hand.](docs/clinical-evaluation/fig1-architecture.jpg)

*Figure 1. System architecture. Read-only, isolated links run from the operating-room devices to the edge computer; there is no write path back. The watchdog blanks advice that is not refreshed, and the separate second channel (section 4.1) blanks it when the two calculations disagree. Illustration only: no such system has been built. The engineering drawings in section 5A govern.*

**Pipeline (stages 2–4, read-only, advisory):** operating-room devices → read-only acquisition → signal validity → rules → alert manager → display → clinician. A watchdog and log sit alongside the engine. The only path back to the patient is the clinician acting by hand.

Data flow, top to bottom:

1. **Devices.** Existing operating-room equipment: patient monitor, processed-EEG monitor, anesthesia machine and infusion pumps (the anesthesia machine is not connected in the builds in section 5A). Nothing is added to the patient.
2. **Acquisition.** A read-only interface collects time-stamped numerics every 1–2 seconds through documented vendor data-export ports, using Vital Recorder \[Lee 2018\] or an equivalent collector. Vital Recorder is a widely used free research tool. Its published report documents recording success (98.5% of cases), not accuracy against a reference, so stage 1 verifies its output. Links are electrically isolated. Waveforms are recorded for later analysis but are not used by the rules.
3. **Signal validity.** The simulator's fail-safe is extended to real data. A value that is missing, out of range, stale (older than a set age) or flagged by the device as poor quality suppresses advice for that parameter and shows "advice unavailable". It never produces a silent pass.
4. **Rules.** The Smart-NOA rule set, turned into alert rules:
   - hemodynamic alerts (low HR and low MAP while dexmedetomidine, ketamine or lidocaine runs);
   - timing reminders (antibiotic window and redosing);
   - dose-entry checks against ceilings, repeat intervals and recorded allergies.
5. **Alert manager.** It assigns priorities following IEC 60601-1-8 (this priority and latching scheme is still to be checked against the standard's text, which was not reviewed for this draft), latches high-priority alerts until a two-step acknowledgement, and rate-limits low-priority messages.
6. **Display and clinician.** A dedicated touchscreen on the anesthesia workstation shows alerts and takes dose entries. The clinician decides and acts. Pump changes are made by hand on the pump.
7. **Watchdog and log.** An independent timer blanks the advice area if the engine stops updating, so stale advice cannot persist. Every input, alert and acknowledgement is logged with a timestamp; a de-identified copy goes to the research database after the case.

![Figure 2. Seven-step pipeline from devices through acquisition, signal validity, rules, alert manager and display to the clinician, with a watchdog and log alongside.](docs/clinical-evaluation/fig2-data-flow.jpg)

*Figure 2. Data flow through the read-only advisory pipeline, steps 1 to 7 above. Data moves one way only; nothing is sent back to a device. Illustration only.*

**Operating modes by stage.**

| Stage | Display | Pump data | What the clinician sees |
| --- | --- | --- | --- |
| 1. Bench and replay | Lab screen | Simulated or recorded | Nothing (no patients) |
| 2. Shadow mode | None in the room; alerts logged only | Read only, or manual entry by a research coordinator | Nothing; usual care |
| 3. Simulation center | Full advisory display | Simulated | Alerts on a simulated patient |
| 4. Randomized trial | Full display in the intervention arm only | Read only, or clinician entry | Alerts (intervention arm); usual care (control arm) |

No stage writes to a pump. Pump read-out is used only where the pump's documented interface supports it. Otherwise doses are entered on the display, which is less complete, and that limit is measured in stage 2.

## 4. Safety architecture and hazard analysis

For an advisory device, the safe failure state is **visible absence of advice**: the display says "advice unavailable" and why. It must never fail into stale, silent or misleading advice. Every control below serves that rule or the rule that the clinician acts and the software does not.

Three design limits apply in every stage:

- **No actuation.** The software has no write path to any pump or to the anesthesia machine. This is enforced in the interface configuration and tested in stage 1.
- **No drug or dose recommendations.** Alerts state the condition (for example "MAP below 65 mmHg for 60 s; dexmedetomidine running") and the infusions in progress. The simulator's rescue suggestions (phenylephrine and ephedrine doses) are not carried over.
- **The monitor stays primary.** The device adds information on its own display. It never silences, replaces or changes the patient monitor's own alarms. Continuous presence of qualified anesthesia personnel stays the standard of care \[ASA monitoring standard\].

Risk management follows ISO 14971:2019. The initial hazard list:

| Hazard | Cause | Risk control | Verified in |
| --- | --- | --- | --- |
| Missed alert (false negative) | Artifact, disconnection, stale data, rule error | Signal-validity layer shows "advice unavailable" per parameter; rule tests against labeled replay cases; monitor alarms unaffected | Stages 1 and 2 (sensitivity against adjudicated events) |
| False alert leads to unneeded treatment | Artifact (flush, transducer height, motion) | Minimum duration before an alert (60 s for MAP, matching the HYPE definition); alerts name the condition, not a treatment | Stage 2 (positive predictive value); stage 3 (clinician response) |
| Alarm fatigue | Too many low-value alerts | Alert-burden gate before any alert is shown (section 12); low-priority messages rate-limited; no audible tone for low priority | Stage 2 gate |
| Automation bias or over-reliance | Clinician trusts the display over the monitor | Advisory wording; training; display never shows "all clear"; misses seeded in stage 3 scenarios | Stage 3 |
| Stale advice | Engine or acquisition freeze | Independent watchdog blanks the advice area after a set heartbeat timeout; data-age check on every value | Stage 1 fault injection |
| Real event hidden as artifact | A true, fast fall in MAP or HR is marked as a sudden-drop artifact | Sudden-drop suppression capped in time (section 5A.4); after the cap the value is valid and the rules run; monitor alarms unaffected | Stage 1b replay; stage 1 fault injection |
| Wrong patient or wrong room | Case not bound to the right device feed | Case start binds room, monitor and patient identifiers, shown on screen; mismatch blocks advice | Stages 1 and 3 |
| Dose-entry error | Typing or unit error on the display | Fixed units; range checks; confirmation of out-of-range entries; the anesthesia record stays the legal record | Stage 3 |
| Interference with clinical equipment | Leakage current, network load, polling outside vendor limits | ME-system design (IEC 60601-1 clause 16) with isolation; biomedical engineering acceptance test; vendor-documented polling rates only | Stage 1 |
| Cybersecurity compromise | Network exposure, unsigned updates | Isolated VLAN with no internet route; signed builds; software bill of materials; locked-down operating system | Stage 1 penetration test |
| Privacy breach | Identifiable data leaving the room | Encryption at rest; de-identification before export; access logs | Stage 2 data audit |

The simulator's interlock thresholds (HR below 48/min, MAP below 60 mmHg) were set for teaching. The clinical alert thresholds will be fixed in the protocol by the investigators before stage 2 and justified from the literature. MAP below 65 mmHg is the proposed starting point \[Salmasi 2017; Wesselink 2018\].

### 4.1 Safety case: human error, device error and what can be claimed

This section separates what Smart-NOA's design can claim before any trial from what only data can show.

**Human error is common.** Medication errors or adverse drug events occurred in 5.3% of administrations \[Nanji 2016\]. Earlier work found one drug administration error per 133 anesthetics \[Webster 2001\], and human error was involved in 82% of preventable incidents \[Cooper 1978\].

**Device error is also real, but it is counted differently.**

- FDA received about 56,000 adverse event reports associated with infusion pumps from 2005 to 2009, and firms conducted 87 pump recalls in the same period. FDA's letter to manufacturers linked many of the problems to design deficiencies \[FDA 2010\].
- The Joint Commission reviewed 98 alarm-related sentinel events from January 2009 to June 2012, 80 of them deaths. Alarm fatigue was the most common contributing factor \[Joint Commission 2013\].
- Both are counts from voluntary reporting with no denominator. Neither source supports a rate per case, so the human and device figures cannot be compared directly, and no claim that one is "safer" than the other by a given margin can be made from them.

**Where a fault can reach the patient, by type of system.**

| System type | How a fault reaches the patient | Worst credible failure | Can the logic be checked independently? |
| --- | --- | --- | --- |
| Usual care (clinician and monitor) | Directly, through the clinician's action | Wrong drug or dose; a missed event | Not applicable |
| Closed-loop drug delivery | Directly, through the controller changing delivery, unless a clinician intervenes | Under- or overdose from a sensor or software fault | Depends on the maker |
| Proprietary prediction alert | Only through a clinician acting on a false alert, or missing an event after trusting the display | False or missed alert; alarm fatigue | Depends on what the maker publishes |
| Smart-NOA | Only through a clinician acting on a false alert, or missing an event after trusting the display | False or missed alert; alarm fatigue | Yes: rules are short, deterministic and published |

Smart-NOA's advantage is architectural. It shares the advisory category with prediction alerts but has fewer hidden parts: every rule can be read, tested exhaustively and traced to a source. That makes it easier to verify, not proven safer. Whether patients are safer with it than with usual care is a stage 4 question.

**Safety case.** Before any trial, the defensible claim is that Smart-NOA adds no path to harm that bypasses the clinician. It is argued over the four ways an advisory display could contribute to harm:

| Sub-claim | What it means | Evidence, and the stage that supplies it |
| --- | --- | --- |
| 1. Cannot act | No write path to any pump or machine; receive-only wiring | Stage 1 interface and wiring tests |
| 2. Fails visibly | Bad or old data shows "advice unavailable"; the watchdog and second channel blank advice | Stage 1 fault injection |
| 3. Low alert load | Alert budget capped; PPV of at least 50% and no more than 2 alerts per case-hour before any display | Stage 2 shadow-mode gate |
| 4. Monitor first | Never silences or changes monitor alarms; never shows "all clear" | Stage 3 usability scenarios |

Not claimed before stage 4: that patients are safer with Smart-NOA than with usual care.

**Claims register.** Each claim is tied to the mechanism behind it, the test that would prove it and its status on 10 December 2026. Five claims are about the device and can be tested before any patient is enrolled; the sixth is about patients, and no test before stage 4 can support it.

| Claim | Sub-claim | Mechanism | Proof | Status |
| --- | --- | --- | --- | --- |
| C1. Cannot act on the patient | 1 | No actuation code; receive-only wiring or read-request proxy (Figure E2); anesthesia machine not connected (Figure E1) | Continuity, proxy and bypass tests (build B2); no-write-path test (stage 1a) | Designed, not built. The simulator gives no evidence here: it sets simulated infusions to zero, which the product will never do. |
| C2. Fails visibly, never silently | 2 | Signal-validity checks (section 5A.4); latched alerts (Figure E4); watchdog, blanking relay and separate panel (Figure E5) | Fault injection (build B3); blanking tests (builds B2 and B5) | Validity and latching logic shown in software (table below). Hardware designed, not built. |
| C3. Rules do what the specification says | 2 | Short deterministic state machines; independent second channel (Figure E5) | Simulator tests as oracle; model checking (build B0) | Simulator logic shown in software (table below). Product code and model checking not yet done. |
| C4. Alert load stays low | 3 | Alert budget and hourly cap; gate 3 limits | Stage 2 shadow mode: PPV of at least 50%, no more than 2 alerts per case-hour | Not measurable before stage 2. VitalDB replay (build B0) gives a first estimate. |
| C5. The monitor stays in charge | 4 | No connection to the monitor's alarm functions; no "all clear" display | No-write-path test (stage 1a); stage 3 scenarios, including a deliberately missed alert | Designed. Usability not testable before stage 3. |
| C6. Patients are safer than with usual care | none | None until tested | Randomized trial (stage 4) | Not claimed. |

**Evidence already in the simulator.** The simulator's safety functions are the test oracle for the product (section 6), so their passing tests are the only safety evidence that exists today. On 10 December 2026 all 464 engine tests and 81 Python tests passed at source commit df478bc (simulator code unchanged since). They show that the rules behave as written, with fictional patients; they do not show that the rules are clinically right, and they say nothing about hardware or real monitor data.

| Simulator safety function | Code | Passing tests (file: test) | Supports | Does not show |
| --- | --- | --- | --- | --- |
| Unusable readings (missing, not a number, implausible, sudden drop) trigger the fail-safe and are logged with the reason | `simulator/engine/interlocks.js` (`InterlockCore`); `smart_noa_controller.py` | `interlock-hardening-2026-11`: "unusable readings (invalid, implausible, sudden drop) zero ALL agents, latch, RED, logged with the reason"; `parity`: "invalid readings fail safe (NaN/None/inf/string/bool)" | C2, C3 (validity checks, section 5A.4) | Real monitor artifacts; the plausibility limits are for simulation only |
| A latched state never clears on its own | `InterlockCore` | `parity`: "valid reading after fault does not restart"; `interlock-hardening-2026-11`: "resume does not restore a rate"; `sim`: "alarm latching until acknowledged after clearing" | C2 (latching, Figure E4) | Behavior of the product's display |
| Release needs two logged steps, by a person, for the current event | `InterlockCore` | `interlock-hardening-2026-11`: "release needs an acknowledgment of THIS hold since its latest latch; stale and consumed acknowledgments refused" | C2, C5 (two-step acknowledgment, Figure E4) | Whether clinicians use it well (stage 3) |
| A suspension can never hide a fail-safe, and it expires | `InterlockCore` | `interlock-hardening-2026-11`: "suspension suppresses only HR/MAP breaches, never an existing hold, sensor fail-safe or rate faults; expires and is logged" | C2 | Product has no suspension yet; to be specified |
| Dose and rate ceilings cannot be passed, even by hostile input | `interlocks.js`; `simulator/engine/dosing.js` | `parity`: "runtime rate above ceiling is zeroed and latched"; `safety-fuzz-2026-12`: "hostile drug commands never throw, never give a non-finite dose, never pass a dose ceiling"; `repeat-dose-guards-2026-11`: RD2 to RD7 | C3 (dose-entry checks, section 4.1) | That the ceilings are clinically right (tier 1 review) |
| Repeat doses are refused inside the label interval | `simulator/engine/timing.js` | `sim`: "manual repeat rocuronium is refused before modeled peak without delivering another dose"; `repeat-dose-guards-2026-11`: RD2 | C3 (repeat-interval check) | Only doses entered on the display |
| Every event is logged with time, status and drugs; unsafe text is refused | `InterlockCore` event log | `interlock-hardening-2026-11`: "event records carry tSec, status and ordered drugs"; `audit-05t`: "control, separator and bidi characters are refused" | C2 (event log, M6) | Log integrity on real hardware |
| The JavaScript and Python implementations agree | `interlocks.js`, `smart_noa_controller.py`, `config.yaml` | `parity`: "NOA_CONFIG mirrors config.yaml"; "EXAMPLE_RESULTS exact_boundary: strict comparisons" | C3 (independent implementations, as in Figure E5) | Common-mode errors in the shared specification |

No simulator test supports C1, C4 or C5, and none can: they depend on hardware, real alert rates and clinicians.

**What Smart-NOA's checks cover, and what they miss.**

| Error type | Smart-NOA check | Limit |
| --- | --- | --- |
| Incorrect dose (20% of errors in Webster 2001) | Ceiling and range check on dose entry | Catches only doses entered on the display, and only above a ceiling |
| Substitution (20% in Webster 2001) | None with typed entry; barcode-scanned entry (below) | Needs labeled or prefilled syringes |
| Repeated dose | Repeat-interval check | Only for entered doses |
| Omission (for example antibiotic redosing) | Timing reminders | Only for scheduled drugs in the rule set |
| Unrecognized infusion effect | Drug-context hemodynamic alert | Needs infusion rates (section 8.3) |
| Sensor artifact or stale data | Signal-validity layer; watchdog | Can suppress a true alert; the monitor's own alarms remain |
| Rule or software fault | Replay tests; independent second channel (below) | Common-mode errors in the shared specification |

**Engineering commitments that would set Smart-NOA apart on safety.** None of these needs clinical data, and all are tested in stage 1.

1. **Hardware-enforced read-only path.** "No actuation" becomes a property of the wiring, not only of software settings. Where a device pushes data, the transmit line toward the device is not connected. Where its export protocol needs requests (polling), an allowlist proxy passes only the documented read requests.
2. **Independent second channel.** A separate small processor, running separately written code, recomputes the high-priority rules from the same inputs and blanks the advice area if the two disagree. This follows the diverse-redundancy pattern of safety-critical control systems.
3. **Exhaustive rule verification.** Because the rules are short deterministic state machines, they can be checked over every input combination by model checking, with full condition coverage in unit tests. This is not possible in the same way for a learned model.
4. **Explainable alerts.** Each alert names the rule, the values that triggered it and the provenance label of each threshold (FDA label, guideline or author estimate).
5. **A hard alert budget.** The software caps medium- and high-priority alerts per case-hour at the stage 2 limit and logs any alert it suppresses under the cap.
6. **Barcode-scanned dose entry (optional).** Scanning the syringe label replaces typing. In a randomized evaluation of a multimodal system with barcode verification, the composite of recording and administration errors was lower with the system (9.1 versus 11.6 per 100 administrations, P = 0.045), and most errors were recording errors. The administration-error comparison alone did not reach significance. Within the intervention arm, administration errors were lower when anesthetists consistently scanned before each administration (6.0 versus 9.7 per 100, P = 0.004); that is a comparison by adherence, not a randomized contrast \[Merry 2011\].
7. **An open safety case.** The hazard log, rule set, test suite, VitalDB replay results and stage 2 alert performance are published, so the safety argument can be checked by others.

The parts these need are added to the per-operating-room list in section 5.

## 5. Parts list (bill of materials)

The program needs no new patient-connected hardware. It reads equipment the operating room already has and adds an isolated computer, interface links and a display. Product names are examples of the required specification; any equivalent qualifies. Costs are left for vendor quotes, because institutional contract prices vary widely.

**Stage 1: bench and replay laboratory (one set)**

| Item | Purpose | Qty | Specification / example |
| --- | --- | --- | --- |
| Patient monitor, same model and software as the trial ORs | Hardware-in-the-loop source | 1 | Loan from biomedical engineering, with the data-export option enabled |
| Processed-EEG module or monitor | Depth-index feed | 1 | BIS or SedLine, matching the trial sites |
| Vital-signs patient simulator | Drives ECG, invasive and non-invasive pressure and SpO2 into the monitor, including faults | 1 | Fluke Biomedical ProSim 8 or equivalent |
| Electrical safety analyser | Leakage and earth-continuity tests of the assembled ME system | 1 | Fluke Biomedical ESA615 or equivalent (often held by biomedical engineering) |
| Replay workstation | Runs the rules on recorded cases | 1 | Standard workstation; VitalDB open dataset of 6,388 surgical cases \[Lee 2022\] |
| Edge computer and links | Pre-production unit for fault injection | 1 | Same build as stages 2–4 (below) |

**Stages 2–4: per operating room**

| Item | Purpose | Qty | Specification / example |
| --- | --- | --- | --- |
| Edge computer | Acquisition, validity layer, rules, alert manager, watchdog, log | 1 | Fanless, either IEC 60601-1 certified or IT-grade (IEC 62368-1) with ME-system isolation; TPM 2.0; encrypted SSD |
| Medical isolation transformer | Required if an IT-grade computer sits in the patient environment | 1 | Rated for the computer and display load |
| Data-interface isolators and cables | Isolated links to each device's data-export port | 1 per device (typically 3–4) | Vendor data-export cables; medical-grade serial/USB or Ethernet isolators |
| Advisory display | Alerts and dose entry (stages 3–4; none in stage 2) | 1 | 15–22 inch touchscreen, cleanable surface, medical-grade |
| Mounting arm | Places the display beside the monitor, not over it | 1 | VESA arm for the anesthesia-workstation rail |
| Uninterruptible power supply | Clean shutdown and ride-through | 1 | Sized for computer and display |
| Processed-EEG sensors | Depth index | 1 per patient | Usual clinical stock where processed EEG is standard care; otherwise a research cost |
| Receive-only links or read-request proxy | Makes "no actuation" a property of the wiring (section 4.1) | 1 per device | Push-only serial exports: cable with the transmit line toward the device not connected. Polled exports: hardware proxy that passes only the documented read requests |
| Independent safety channel | Recomputes high-priority rules with separately written code; blanks advice on disagreement | 1 | Separate low-power processor board with its own hardware watchdog, powered from the same UPS |
| Barcode scanner (optional) | Scanned dose entry in place of typing | 1 | Medical-grade, cleanable 2D scanner; needs labeled or prefilled syringes |

**Site-wide (one per hospital)**

| Item | Purpose | Specification / example |
| --- | --- | --- |
| Isolated network segment and switch | Keeps devices off the hospital network and the internet | Supplied by hospital IT; no internet route |
| Time server | One clock for devices, computers and logs | Local NTP source |
| Research database server | De-identified case data | Hospital-hosted, encrypted, access-logged |
| Electronic case report forms | Trial data capture | REDCap or the institution's validated equivalent |

**Stage 3: simulation center (rented time)**

| Item | Purpose | Specification / example |
| --- | --- | --- |
| Full-scale patient simulator | Realistic monitored patient | CAE Apollo, Laerdal SimMan 3G or the center's equivalent |
| Anesthesia workstation and monitor | Same models as the trial ORs | The center's own, or a loan |
| Advisory system | The stage 4 build | One per-OR set (above) |
| Audio-video capture | Records response times and errors | The center's debrief system |

**Software**

| Component | Source | Status |
| --- | --- | --- |
| Data collector | Vital Recorder (free research tool) \[Lee 2018\], or a vendor-supported export client | Confirm each device model against the collector's supported-device list before purchase |
| Rule engine | Smart-NOA interlock core and dose rules, ported and re-verified | To be developed under IEC 62304 (section 6) |
| Alert manager and display | New | To be developed under IEC 62304 and IEC 62366-1 |
| Operating system | Hardened, minimal build | Signed updates only |
| Statistics | R or equivalent | Analysis scripts version-controlled and fixed before unblinding |

## 5A. Building the working model: engineering design and implementation

The working model is built in six builds, B0 to B5. B4 is the first to go near a patient, in shadow mode with no display, and B5 adds the display after gate 3. Each build adds one layer to the previous one and has its own acceptance tests (section 5A.6). The figures below are the engineering drawings for that model. They are drawn as text so that they stay exact in every copy of this paper; illustrated versions may be added, but these drawings govern.

| Build | What it is | Hardware | Proves | Stage |
| --- | --- | --- | --- | --- |
| B0 | Replay engine | Workstation only | The ported rules give the same decisions as the simulator, on recorded cases | 1b |
| B1 | Bench rig | Patient simulator, real monitor, edge computer, lab screen | Live acquisition, latency and the display path work end to end | 1a |
| B2 | Safety hardware | B1 plus receive-only links or read-request proxy, independent channel, watchdog, blanking relay, UPS | No write path exists; disagreement and stalls blank the advice | 1a |
| B3 | Verification build | B2 under fault injection and a 72-hour run, on a lab replica of the isolated network | Every fault ends in "advice unavailable" or a correct alert | 1a |
| B4 | Operating-room build | B3 hardware per room, isolated network, time server, no display | Data quality and alert rates on real cases, with care unchanged | 2 |
| B5 | Display build | B4 plus the advisory display and the unavailable panel | Clinicians can use the display safely; blanking still works with it in place | 3, then 4 |

The advisory display is added only in B5, after gate 3 (stage 3 and the intervention arm of stage 4). No build has a path that can change a pump, the anesthesia machine or the patient monitor.

The numbers in this section are of three kinds. Values already set in this paper (1–2 s sampling, 60 s MAP duration, 5 s latency target) are cited to their sections. Values marked *design value* are engineering starting points proposed here and fixed by stage 1 testing. Clinical thresholds are not set here: they come from the clinical protocol (section 8) and the clinical review.

### 5A.1 Hardware block diagram (Figure E1)

Data flows one way, from the existing operating-room devices to the advisory display; the only path back to the patient is the clinician. Double lines mark isolation boundaries; arrows show the direction data is allowed to travel.

```text
Figure E1. Hardware block diagram, one operating room (builds B2 to B5; display from B5)

  OPERATING-ROOM DEVICES    ONE-WAY LINKS          ADVISORY SYSTEM
  (already in the room)     (Figure E2)            (isolated network segment, no internet route)

  +------------------+
  | Patient monitor  |--RX-only or proxy-->+
  +------------------+                     |
  +------------------+                     |     +--------------+
  | Processed-EEG    |--RX-only----------->+---->|  ISOLATORS   |
  | monitor          |                     |     | 1 per device |
  +------------------+                     |     +------+-------+
  +------------------+                     |            |
  | Infusion pumps   |--RX-only or proxy-->+            +--------------------+
  | (read-out only)  |  where supported                 |                    | same inputs
  +------------------+                                  v                    v
  +------------------+                     +------------------------+  +--------------------+
  | Anesthesia       |   not connected     | EDGE COMPUTER          |  | INDEPENDENT SAFETY |
  | machine          |                     | M1-M6 (Figure E3)      |->| CHANNEL (Fig. E5)  |
  +------------------+                     | TPM 2.0, encrypted SSD |  | compares results   |
                                           +---+---------------+----+  +---------+----------+
                                               | heartbeat     | advice          |
                                               v               |                 |
                                    +-------------------+      |                 |
                                    | HARDWARE WATCHDOG |      |                 |
                                    +---------+---------+      |                 |
                                              | blank          v                 | blank
                                              |   +--------------------------+   |
                                              +-->| ADVISORY DISPLAY         |<--+
                                                  | (after gate 3): alerts,  |
                                                  | "advice unavailable",    |
                                                  | dose entry               |
                                                  +------------+-------------+
                                                               |
                                                               v
                                                  ANESTHESIA CLINICIAN 
                                                  decides; changes pumps by hand

  Support: isolation transformer -> UPS -> all advisory hardware. Time server (NTP) for
  devices, computers and logs. De-identified log copy -> research database after each case.
```

Three properties of this drawing are acceptance criteria in stage 1, not descriptions:

- **One-way links.** Every device link is receive-only or passes through a read-request proxy (Figure E2). No cable from the edge computer can carry a command to a device.
- **Two ways to blank the advice.** The independent channel and the hardware watchdog each drive their own blank signal to the display. Either one alone removes advice from the screen.
- **The anesthesia machine is not connected.** Its data, if wanted later, would come through the patient monitor or a separate receive-only link added by a protocol amendment.

### 5A.2 Read-only wiring (Figure E2)

"No actuation" is made a property of the wiring. Which of the two designs a device gets depends on its export protocol, confirmed for each device model in build B1.

```text
Figure E2a. Push-only serial export (device sends data without being asked)

  DEVICE data-export port        ISOLATOR (medical-grade,        EDGE COMPUTER serial port
  (RS-232, DB9 shown)            galvanic)                       (USB-serial adapter)

  pin 3 TXD  device sends  ----->[ channel A ]-----------------> pin 2 RXD  computer receives
  pin 2 RXD  device receives      (no conductor)                  pin 3 TXD  computer sends
  pin 5 GND  ------------------->[ isolated ground ]-----------> pin 5 GND  isolated side

  The conductor that could carry data toward the device is absent from the cable.
  If the device needs handshake inputs (CTS, DSR, DCD) before it sends, they are jumpered
  at the device-side connector (RTS to CTS; DTR to DSR and DCD). No handshake conductor
  runs to the computer, so the computer cannot toggle a line that might reset the device.
  Pin numbers are the DB9 DTE convention; each device's manual governs its own pinout.

Figure E2b. Polled export (device answers requests, e.g. over Ethernet; most pumps)

  EDGE COMPUTER                READ-REQUEST PROXY (separate small board)             DEVICE
                               +------------------------------------------+
  read request  ------------>  | 1. parse the frame                       |
                               | 2. compare with the ALLOWLIST:           |
                               |    only the documented read and          |  ----> request
                               |    keep-alive messages for this model    |
                               | 3. allowed  -> forward unchanged         |
                               |    anything else -> drop and log         |
  data reply    <------------  | 4. replies pass back unchanged           |  <---- data
                               | 5. rate limit at the vendor's documented |
                               |    polling rate                          |
                               | allowlist in read-only memory; updated   |
                               | only by physical access + signed image   |
                               +------------------------------------------+
  The edge computer has no network route to the device except through the proxy.
```

| Check (build B2) | Method | Pass |
| --- | --- | --- |
| Serial cable | Continuity test of every conductor | Only two conductors run to the computer: device TXD to computer RXD, and isolated ground |
| Proxy allowlist | Send every message type in the vendor protocol, plus malformed and random frames | Only allowlisted read and keep-alive messages reach the device; all others dropped and logged |
| Proxy bypass | Attempt to reach the device from the edge computer by every interface | No route except through the proxy |
| Polling rate | Measure request rate at the device port for 24 h | At or below the vendor's documented rate |

### 5A.3 Software modules, data record and timing (Figure E3)

The edge software is six modules in a fixed pipeline, each a separate process that passes one record type to the next. Each module numbers its outputs in sequence. A module that fails or falls behind stops advancing its number, and the watchdog then blanks the advice (Figure E5).

```text
Figure E3. Software pipeline on the edge computer (one case)

  [M1 ACQUIRE] --> [M2 VALIDATE] --> [M3 RULES] --> [M4 ALERT MGR] --> [M5 DISPLAY]
   per-device       per-parameter     drug-context     priority,          alert list,
   adapters;        status: VALID |   hemodynamic,     latching,          "advice
   timestamps;      UNAVAILABLE       timing, dose     two-step ack,      unavailable",
   unit check       + reason          checks           rate limit, cap    dose entry
        |                |                 |                |                 |
        +----------------+--------+--------+----------------+-----------------+
                                  v
                         [M6 EVENT LOG]  append-only, every record and action,
                                         hash-chained; de-identified export after case

  A supervisor pulses the watchdog only while every module's output advanced in 3 s.
  Dose entries from M5 go back to M3 as input records; nothing leaves the edge computer
  toward a device.
```

The record passed from M1 to M2 is one value with its source and time. A proposed form:

```json
{
  "case_id": "site01-or3-000123",
  "param": "MAP",
  "value": 63,
  "unit": "mmHg",
  "source": "monitor/art1",
  "device_time": "2027-03-02T09:41:17.000Z",
  "receive_time": "2027-03-02T09:41:17.412Z",
  "device_quality": "ok",
  "seq": 4182
}
```

M2 adds `status` (`VALID` or `UNAVAILABLE`) and, if unavailable, a `reason` (`missing`, `out_of_range`, `stale`, `device_flag`, `sudden_drop`). M3 reads only records with status `VALID`; for any other status it reports "advice unavailable" for the rules that need that parameter.

| Module | Job | Source in the simulator (oracle, not shipped code) |
| --- | --- | --- |
| M1 Acquire | Device adapters, timestamps, unit normalization | None: new code. Vital Recorder \[Lee 2018\] or a vendor client supplies the device side. |
| M2 Validate | Missing, range, stale, device flag, sudden-drop checks per parameter | `simulator/engine/interlocks.js` (`isValidReading`, the sensor fail-safe in `InterlockCore`); `smart_noa_controller.py` |
| M3 Rules | HR and MAP rules with drug context; repeat-interval, ceiling and timing checks | `InterlockCore` HR and MAP holds; `simulator/engine/timing.js` (`repeatBolusHold`, `labelRepeatHold`, `liveTimingChecks`); `simulator/engine/dosing.js` |
| M4 Alert manager | Priority, latching, two-step acknowledgement, rate limit, hourly cap | `simulator/engine/alarms.js` (priority ranks); the two-step logged release in `InterlockCore` |
| M5 Display | Alert list, "advice unavailable", dose entry with fixed units | None: new code, built under IEC 62366-1 |
| M6 Event log | Append-only log, export | The simulator's audit log, as a format reference |

The simulator code is the test oracle, not the product. Names such as holds and release refer to the simulator's teaching interlocks; the product has no hold or release function and no path to a pump. Following section 6, M2 to M4 are re-implemented from a written requirements specification, and the 464 engine tests and the Python parity tests are run against the new code.

| Timing step | Budget (design value) |
| --- | --- |
| Device sampling interval | 1–2 s (section 3) |
| M1 receive and parse | 0.5 s |
| M2 + M3 + M4 evaluation | 0.1 s |
| M5 screen update | 0.5 s |
| Total, condition met to alert on screen, 95th percentile | at or below 5 s (section 7, stage 1a) |
| Stale-value limit in M2 | 5 s without a new value |
| Time without progress from any module before the watchdog blanks advice | 3 s |

The minimum durations in the rules (for example 60 s for MAP, section 4) come before this budget: the 5 s target is measured from the moment a rule's condition, including its duration, is met.

### 5A.4 Alert state machine for one rule (Figure E4)

Each rule is a small state machine with six states, run once per new value. The example is the drug-context low-MAP rule; the low-HR rule has the same shape with its own threshold and duration. Only a clinician's touch moves an alert through acknowledgement, and no state sends anything to a device.

```text
Figure E4. State machine: "MAP below threshold while dexmedetomidine, ketamine or lidocaine runs"

   T = MAP threshold (clinical protocol, section 8; 65 mmHg proposed)
   D = minimum duration (60 s, section 4)     C = clear time (60 s, design value)
   R = reminder interval (5 min, design value; to be checked against IEC 60601-1-8)
   Inputs each second: invasive MAP status (VALID or UNAVAILABLE) and infusion status
   (RUNNING, NOT RUNNING or UNKNOWN), both from M2

   from NORMAL or PENDING, when MAP is UNAVAILABLE
   or infusion status is UNKNOWN (PENDING timer resets)
          |
          v
  +--------------------+
  | UNAVAILABLE        |
  | shows "advice      |  both inputs usable again
  | unavailable" or    |---------------------+
  | "drug context      |                     |
  | unavailable" + why |                     v
  +--------------------+         +---------------+
                                 |    NORMAL     |<--------------------------------+
                                 | nothing shown |                                 |
                                 +-------+-------+                                 |
              MAP < T and infusion       |       ^  condition false                |
              RUNNING                    v       |  before D elapses               |
                                 +---------------+                                 |
                                 |    PENDING    |                                 |
                                 | timer runs;   |                                 |
                                 | nothing shown |                                 |
                                 +-------+-------+                                 |
              condition true for D       |                                         |
                                         v                                         |
                                 +---------------+                                 |
                       +-------->|    ACTIVE     |  latched; high priority         |
                       |         | names rule,   |  (proposed, pending IEC         |
                       |         | values, drugs |  60601-1-8 review); stays       |
                       |         +-------+-------+  even if MAP recovers           |
                       |  clinician touch 1:     |                                 |
                       |  "seen"                 v                                 |
                       |         +---------------+                                 |
                       |         |     SEEN      |  tone off; banner stays;        |
                       |         |               |  second touch needed            |
                       |         +-------+-------+                                 |
                       |  clinician touch 2:     |                                 |
                       |  "acknowledged"         v                                 |
                       |         +---------------+                                 |
     condition still   +---------| ACKNOWLEDGED  |  condition false for C          |
     true after R                | listed, not   |---------------------------------+
     (reminder)                  | flashing      |
                                 +---------------+

  ACTIVE, SEEN and ACKNOWLEDGED never move to UNAVAILABLE. If an input becomes unusable
  while an alert is in one of them, the alert keeps its state and is marked "data
  unavailable since hh:mm:ss" until the input is usable again.
  Every transition is written to the event log with time, values and, for touches, the user.
```

The validity checks that decide `VALID` or `UNAVAILABLE` in M2 run in a fixed order, and the first failure wins:

1. **Missing**: no value, or not a finite number.
2. **Device flag**: the device marks the value as poor quality, artifact or in calibration (for an arterial line, zeroing or flush, where the device reports it).
3. **Stale**: no new value for longer than the stale limit (5 s, design value), measured on the edge computer's monotonic clock from the time of receipt. Device time is used only for ordering and logging.
4. **Out of range**: outside plausibility limits set from the device's measurement range. The simulator's 0–300 limits are for simulation only and are not reused.
5. **Sudden drop**: a fall faster than a set rate, which in the simulator latched a hold. Here it marks the value `UNAVAILABLE` with reason `sudden_drop` until the value is stable for the stale limit, for at most 30 s (design value). After that the value is VALID again, so a real and continuing fall still reaches the rules. The drop rate is set from stage 1b replay data, not taken from the simulator.

The MAP rule runs on invasive arterial pressure only. Non-invasive MAP, measured every few minutes, cannot meet the stale limit or the 60 s duration and is out of scope. Infusion status is `UNKNOWN` unless a pump read-out or a clinician entry gives the current state, and the drug-context rules then show "drug context unavailable". Low MAP without drug context is left to the patient monitor's own alarm, which this system never changes.

### 5A.5 Independent safety channel and watchdog (Figure E5)

Two independent mechanisms can blank the advice area, and neither depends on the edge computer's software being correct. The safety channel catches wrong advice; the watchdog catches frozen advice.

```text
Figure E5. Diverse check and blanking path

  device data: push links via the isolators; polled devices via the read-request proxy
  clinician dose and infusion entries: from M5 on the edge computer (shared input)
        |                                     |
        v                                     v
  +-----------------------------+     +--------------------------------+
  | EDGE COMPUTER               |     | INDEPENDENT SAFETY CHANNEL     |
  | M1-M6, primary code         |     | separate processor board;      |
  | (language A)                |     | high-priority rules only,      |
  |                             |     | written separately from the    |
  | publishes each second its   |---->| same requirements (language B) |
  | high-priority alert states  |     | and compares results each      |
  |                             |     | second                         |
  | SUPERVISOR: pulses the      |     | pulses "agree" only while the  |
  | watchdog only while every   |     | results agree, or disagree for |
  | module's output sequence    |     | less than W (design value 3 s) |
  | number advanced in 3 s      |     |                                |
  +--------------+--------------+     +---------------+----------------+
                 | toggling pulse                     | toggling pulse
                 v                                    v
  +-----------------------------+     +--------------------------------+
  | HARDWARE WATCHDOG           |     | MISSING-PULSE DETECTOR         |
  | missing-pulse detector      |     |                                |
  +--------------+--------------+     +---------------+----------------+
                 | pulse missing                      | pulse missing
                 +-----------------+------------------+
                                   v
                 +-----------------------------------------+
                 | BLANKING RELAY (normally blank)         |
                 | advice shows only while BOTH pulses are |
                 | present; otherwise it disconnects the   |
                 | edge computer's video from the display  |
                 | and lights a separately powered panel:  |
                 | "ADVICE UNAVAILABLE - use the patient   |
                 |  monitor"                               |
                 +-----------------------------------------+

  The watchdog blanks; it does not reboot the computer automatically. After any restart,
  latched alerts are restored from the event log (M6) before advice is shown again.
```

- **Fails towards blank.** The relay is normally blank, and advice shows only while both toggling pulses arrive. A line held at a fixed level by a hung board, a cut wire or a dead board therefore blanks the display, and the blank message comes from a separately powered panel, not from the edge computer.
- **Why a window W.** The two channels read the same values a fraction of a second apart, so brief disagreement at a threshold crossing is expected. Disagreement that lasts longer than W is treated as a fault and logged with both results.
- **Scope.** The safety channel checks only the high-priority rules (drug-context HR and MAP, and signal validity for those parameters). Timing and dose-entry checks are lower risk and stay single-channel.
- **What it cannot catch.** An error in the shared requirements specification appears in both channels, and so does an error in an input both channels share: clinician dose and infusion entries reach both only through M5, and data from polled devices passes the same proxy. That is why the rules are also checked exhaustively by model checking and against blinded adjudication in stage 1b (section 4.1).

### 5A.6 Build sequence and acceptance tests

Each build starts only when the previous one has passed its tests, and each build's test record becomes part of the design history file (section 6).

**B0: replay engine (software only).**

1. Write the requirements specification for M2 to M4 from `SAFETY_DESIGN.md` and section 4, one numbered requirement per rule, threshold and state transition.
2. Re-implement M2 to M4 from that specification, not by copying simulator code.
3. Run the simulator's engine tests and Python parity cases against the new code as an oracle; investigate every difference.
4. Read recorded cases from VitalDB with its Python package (`vitaldb.load_case(caseid, track_names, interval=1)`), using tracks such as `Solar8000/ART_MBP`, `Solar8000/HR` and the dexmedetomidine pump rates `Orchestra/DEX2_RATE` and `Orchestra/DEX4_RATE` \[Lee 2022\]. VitalDB has no ketamine or lidocaine pump tracks, so replay tests those rules only for hemodynamics, not drug context.
5. Feed the cases through M2 to M4 at 1-s intervals and write every state transition to M6.

*Accept when:* identical decisions to the oracle on all shared cases; every requirement traced to a test; model checking of each state machine finds no unreachable state and no path from `UNAVAILABLE` to an alert without `VALID` data.

**B1: bench rig.**

1. Connect the vital-signs simulator to the loaned patient monitor; connect the monitor's export port to the edge computer through an isolator.
2. Write the M1 adapter for that monitor model, or configure Vital Recorder for it, after confirming the model is supported.
3. Add M5 on a lab screen (no clinical display yet).
4. Step each simulated value across its threshold and measure the time to screen.

*Accept when:* end-to-end latency meets the section 7 target over at least 500 timed threshold crossings (design value); timestamps agree with the time server to within 1 s (design value).

**B2: safety hardware.**

1. Replace the bench cables with receive-only cables or install the read-request proxy (Figure E2).
2. Add the independent safety channel, the hardware watchdog and the normally-blank display line (Figure E5).
3. Power everything through the isolation transformer and UPS.

*Accept when:* every Figure E2 check passes; holding either pulse line at a fixed level, cutting it, stalling any module or making the two channels disagree blanks the display and lights the unavailable panel within the timeouts in 5A.3 and 5A.5.

**B3: verification build.**

Run the full stage 1a table in section 7 on the B2 hardware, connected to a lab replica of the site's isolated network segment: fault injection, the no-write-path test, the 72-hour endurance run, electrical safety and the penetration test.

*Accept when:* every stage 1a criterion is met and signed. This is gate 2's engineering half.

**B4: operating-room build.**

1. Install one B3 set per room on the isolated segment, with the time server and research database (section 5).
2. Biomedical engineering acceptance test in each room.
3. Case-start binding of room, monitor and patient identifiers (section 4).
4. Run in shadow mode for stage 2: no display, logs only.

*Accept when:* the biomedical engineering acceptance test is signed for each room, and the first 10 shadow cases (design value) show valid data for each parameter before the 150-case study begins.

**B5: display build (stage 3, then the stage 4 intervention arm).**

1. Add the advisory display, its mounting arm and the separately powered unavailable panel to a B4 set.
2. Run the IEC 62366-1 formative rounds and the stage 3 summative test (section 7).
3. Repeat the B2 blanking tests and the B3 fault injection with the display connected.

*Accept when:* the summative test shows no unresolved use error on a critical task (gate 4), and every blanking and fault test passes with the display in place.

## 6. Software lifecycle and regulatory pathway

The clinical system is a medical device under U.S. law. It must be built under a device-grade process from stage 1 onward, and an FDA pre-submission should precede stage 2. This section covers the United States only; a trial in Korea or the EU would need the MFDS or MDR equivalent.

**Why it is a device.** FDA's clinical decision support guidance excludes software from the device definition only if it meets all four statutory criteria \[FDA CDS guidance, 29 January 2026\]. Smart-NOA fails at least two of them:

- it processes signals from a signal-acquisition system (the patient monitor), so it fails FDA Criterion 1, the lead-in to section 520(o)(1)(E) of the FD&C Act;
- it gives time-critical alerts that the clinician cannot independently review in the time available, so the clinician would rely on them. That fails FDA Criterion 4, section 520(o)(1)(E)(iii).

An educational disclaimer does not change this.

**Investigational device rules (21 CFR 812).**

- A significant-risk device under 21 CFR 812.3(m) includes one that presents a potential for serious risk to the health, safety or welfare of a subject. A significant-risk study needs an FDA-approved investigational device exemption (IDE).
- A non-significant-risk study runs under the abbreviated requirements of 21 CFR 812.2(b), with IRB approval.
- The IRB makes the first risk determination, and FDA can be asked for a binding one.
- **Proposed position, to be tested with FDA:**
  - Stage 2 (shadow mode, nothing shown to clinicians, no effect on care): the sponsor will propose a non-significant-risk rationale.
  - Stage 4 (alerts shown, no actuation, monitor alarms unchanged): the sponsor will propose a non-significant-risk rationale. The IRB makes the first determination, and FDA can be asked for a binding one. This paper does not assume the outcome.
  - Any future automated control would be significant risk.
- An FDA pre-submission (Q-Submission) before stage 2 settles this early and cheaply.

**Standards the build follows**

| Standard | Covers | Application here |
| --- | --- | --- |
| ISO 14971:2019 | Risk management | Hazard analysis (section 4), kept live through all stages |
| IEC 62304:2006+A1:2015 | Software life cycle | Proposed software safety class B (an alert failure could contribute to non-serious injury). Class C if the risk analysis shows a missed alert could contribute to serious injury. |
| IEC 60601-1 (clause 16, ME systems) | Electrical safety of the assembled system | Edge computer, isolation and display in the patient environment |
| IEC 60601-1-8:2006+A1:2012+A2:2020 | Alarm systems | Alert priorities, latching and acknowledgement (design to be checked against the standard's text) |
| IEC 62366-1:2015+A1:2020 | Usability engineering | Formative tests, then the summative test in stage 3 |
| IEC 60601-1-10:2007+A1:2013+A2:2020 | Physiologic closed-loop controllers | Not applicable to this program (no actuation). It becomes the governing standard if control is ever proposed. |
| FDA premarket cybersecurity guidance (February 2026) and FD&C Act section 524B | Cybersecurity of "cyber devices" | Threat model, software bill of materials, update and vulnerability plan |

**Software provenance.** The simulator's JavaScript and Python code was tested but not developed under IEC 62304. There are two options:

- treat the interlock core as software of unknown provenance, with documented requirements and full re-verification; or
- re-implement the rule set from a written requirements specification, using the 464 existing engine tests as an oracle.

The second option is cleaner and is recommended. The simulator's tests then become independent evidence that the new implementation matches the specified rules.

**Quality system.** Design controls, document control and configuration management are needed from stage 1, under the FDA quality management system regulation (21 CFR 820, which now incorporates ISO 13485) or the institution's research-device equivalent. A university sponsor-investigator should confirm the applicable scope with its IDE office.

## 7. Verification and validation before patients

Two stages run with no patients at all. Stage 1 shows that the system does what its requirements say. Stage 3 shows that clinicians can use it safely. Stage 2 (shadow mode, section 8) sits between them because stage 3 needs real alert rates to design its scenarios.

**Stage 1a: bench and hardware-in-the-loop**

| Test | Method | Pass criterion (proposed) |
| --- | --- | --- |
| Requirements coverage | Each software requirement traced to at least one test | 100% traced; all pass |
| Rule correctness | Simulator test suite reused as an oracle on the re-implemented engine | Identical decisions on all shared cases |
| End-to-end latency | Patient simulator steps a value; time to display measured | 95th percentile at or below 5 s |
| Fault injection | Disconnects, transducer flush and zeroing, frozen values, out-of-range values, clock skew, engine stall | Every fault ends in "advice unavailable" or a correct alert; no stale advice; watchdog fires within its timeout |
| No write path | Attempted commands to pumps and machine from every software layer | None reaches a device |
| Endurance | 72-hour continuous run | No crash, memory growth or data loss |
| Electrical safety | ME-system leakage and earth tests | Within IEC 60601-1 limits; signed off by biomedical engineering |
| Cybersecurity | Independent penetration test of the isolated segment | No high-severity finding open |

**Stage 1b: replay of recorded cases.** The rules run on recorded surgical cases from the open VitalDB dataset (6,388 cases with high-resolution monitor data) \[Lee 2022\], and later on the site's own shadow-mode recordings.

- Two anesthesiologists, blind to the rule output, label hypotension, bradycardia and artifact episodes. A third resolves disagreements.
- Outputs: sensitivity, positive predictive value and alerts per case-hour, each with 95% confidence intervals.
- Limit: VitalDB cases were not chosen for opioid-sparing regimens, so replay tests the signal layer and the hemodynamic rules, not the drug-specific context.

**Stage 3: simulation-center usability (IEC 62366-1)**

- **Formative rounds:** 5–8 clinicians per round, to fix the display before validation.
- **Summative validation:** at least 15 participants per distinct user group, the minimum in FDA's human factors guidance \[FDA human factors guidance 2016\]. The groups are attending anesthesiologists, nurse anesthetists and residents, giving at least 45 participants.
- **Scenarios** (full-scale simulator with the real workstation):
  1. Hypotension during a dexmedetomidine infusion.
  2. Bradycardia after a dexmedetomidine loading dose.
  3. Arterial-line flush artifact (a correct non-event).
  4. Monitor data loss ("advice unavailable").
  5. Wrong-room binding at case start.
  6. An out-of-range dose entry.
  7. A deliberately missed alert, to test whether clinicians still watch the monitor (automation bias).
- **Measures:** critical-task success, use errors, time from event to recognition, and workload (NASA-TLX).
- **Acceptance:** no unresolved use error on a critical task. Every use error has a root cause and a design response before stage 4.

## 8. Clinical trial design

Patients take part in two studies: a single-center shadow-mode study of 150 cases (stage 2), then a multicenter randomized trial (stage 4). The trial has a provisional planning size of 1,536 patients (768 per arm), pending simulation on stage 2 data; it could be as small as 306 if stage 2 measures HYPE-like outcome variance (section 9). The protocols follow SPIRIT 2025. Reports will follow STROBE for the stage 2 observational study and CONSORT 2025 for stage 4 \[Chan 2025; von Elm 2007; Hopewell 2025\]. DECIDE-AI covers early evaluation of AI-driven decision support; Smart-NOA's rules are not machine-learned, so its items are used only by analogy, where they fit \[Vasey 2022\].

Section 8.3 sets out an alternative stage 4 with a drug-context primary outcome. The steering committee chooses between the two at gate 4.

### 8.1 Stage 2: shadow-mode observational study

- **Design:** prospective, single-center, observational. The system runs in the room with no display. Clinicians see nothing, and care is unchanged.
- **Participants:** 150 consecutive eligible adults (same eligibility as stage 4).
  - 150 cases estimate the proportion of cases with at least one adjudicated event to within ±8 percentage points (95% CI half-width at a proportion of 0.5).
- **Measures:**
  - data completeness (share of case time with valid data per parameter);
  - alerts per case-hour by priority;
  - sensitivity and positive predictive value against blinded adjudication (section 7);
  - end-to-end latency;
  - device deficiencies;
  - how often doses entered by a research coordinator diverge from the anesthesia record.
- **Use:** sets the final alert thresholds and minimum durations, supplies the stage 3 scenarios and informs the stage 4 sample size. It also tests the stage 2 gate (section 12).

### 8.2 Stage 4: randomized controlled trial

**Design.**

- Multicenter (number of sites set from the eligible-case rate measured in stage 2), parallel-group, 1:1 individual randomization, stratified by site and ASA class (I–II versus III–IV).
- Allocation is concealed through the electronic case report form's randomization module.
- Clinicians cannot be blinded. The primary outcome is computed by software from monitor data under a fixed algorithm, and the analysts are blinded to allocation.

**Participants.**

| Inclusion | Exclusion |
| --- | --- |
| Age 18 or over | Emergency surgery |
| Elective noncardiac surgery under general anesthesia, expected to last 90 min or more | Cardiac, thoracic-aortic or intracranial surgery |
| Clinically indicated arterial line (as in HYPE) | Pregnancy |
| Planned intraoperative infusion of dexmedetomidine, ketamine or lidocaine | Paced or pacemaker-dependent rhythm (HR alerts not valid) |
| Written informed consent | Enrolled in another intraoperative hemodynamic trial |

**Arms.**

- **Intervention:** the advisory display is active for the whole case.
- **Control:** usual care. The same system runs in shadow mode with no display, so both arms are measured in the same way.
- **Both arms:** the institutional MAP target (at least 65 mmHg) and usual monitor alarms. No treatment protocol is mandated, so the trial tests the alerts themselves. All three prior hypotension-alert trials paired alerts with a treatment protocol or algorithm, and only one reduced hypotension \[Wijnberge 2020; Maheshwari 2020; Ripollés-Melchor 2025\]. An alert-only effect may therefore be small or absent. Adding a treatment protocol would raise the expected effect, but the trial would then test the protocol as much as the alerts. The steering committee decides between the two at gate 4.

**Outcomes.**

| Type | Outcome | Measure |
| --- | --- | --- |
| **Primary** | Intraoperative hypotension | Time-weighted average of MAP below 65 mmHg (mmHg), from induction to end of surgery, after a prespecified artifact filter |
| Secondary | Hypotension exposure | Total minutes with MAP below 65 mmHg; TWA below 60 mmHg |
| Secondary | Bradycardia | Episodes below the protocol HR threshold; anticholinergic or other treatment given for bradycardia |
| Secondary | Response time | Minutes from event onset to the first recorded intervention |
| Secondary | Process | Antibiotic given in the window; redose given when due |
| Secondary | Alert performance | Alerts per case-hour; positive predictive value; acknowledgement times |
| Exploratory (underpowered) | Organ injury | Acute kidney injury (KDIGO creatinine criteria, 7 days); myocardial injury where troponin is measured; 30-day mortality |
| Safety | Harm from responses | Serious adverse events; device deficiencies; MAP above 110 mmHg within 10 min of a vasopressor given after an alert |

**Safety oversight and stopping.**

- An independent data and safety monitoring board (DSMB) reviews safety after 25% and 50% of enrollment.
- Prespecified stopping triggers:
  - any serious adverse event that the DSMB judges probably caused by the device or by a response to a false alert;
  - a safety-outcome imbalance beyond the DSMB charter's boundary.
- There is no early stopping for efficacy. The trial is sized to estimate an effect, not to stop early.

### 8.3 Alternative stage 4: drug-context events

The stage 4 design in 8.2 tests Smart-NOA on general hypotension. Hypotension-prediction products already target that outcome, and alerts with treatment algorithms failed to improve it in two of the three prior trials (section 1). The part of Smart-NOA that no current product targets is its **drug-context rules**: low heart rate or low MAP while dexmedetomidine, ketamine or lidocaine is infusing. POFA stopped early after five cases of severe bradycardia with dexmedetomidine \[Beloeil 2021\]. This alternative tests that part directly. The steering committee chooses between 8.2 and 8.3 at gate 4, and the trial is registered with one primary outcome.

**Question.** In adults receiving a dexmedetomidine, ketamine or lidocaine infusion during surgery, does the drug-context advisory display reduce sustained hemodynamic events during the infusion, compared with usual care?

**What stays the same as 8.2.**

- Participants (the 8.2 table already requires an arterial line and a planned adjunct infusion), consent, allocation concealment, blinded analysis, the DSMB and the stopping rules.
- The display is read-only. It shows the event, which infusions are running and their rates, and the relevant warning from the drug's FDA label. It does not recommend a drug, a dose or a rate change.

**What changes.**

- **Randomization:** 1:1 individual, stratified by site and by whether dexmedetomidine is running (it carries the bradycardia signal in POFA).
- **Response guideline in both arms:** each site's anesthesia department writes its own short guideline for drug-context events (for example, review the infusion rate when heart rate falls below the threshold). It applies in both arms, so the trial tests whether the display gets the guideline used, not the guideline itself. The prior trials could not separate the two.
- **Contamination:** drug-specific advice is easier to learn than a general hypotension alert, so clinicians may carry it into control cases. The steering committee decision on cluster randomization (section 11) matters more here.

**Outcomes.**

| Type | Outcome | Measure |
| --- | --- | --- |
| **Primary** | Sustained drug-context event | At least one period of HR below 48 bpm or MAP below 60 mmHg lasting 5 minutes or more while dexmedetomidine, ketamine or lidocaine is infusing, after the prespecified artifact filter; yes or no per patient |
| Secondary | Time to response | Minutes from event onset to the first infusion change or treatment |
| Secondary | Event burden | Total minutes in drug-context events; number of events per infusion-hour |
| Secondary | Treatment given | Anticholinergic or vasopressor given during an infusion |
| Secondary | General hypotension | TWA of MAP below 65 mmHg (the 8.2 primary outcome) |
| Secondary | Data quality | Share of infusion time with recorded rates; alert PPV; alerts per case-hour |
| Safety | Harm from responses | MAP above 110 mmHg within 10 minutes of a vasopressor; HR above 120 bpm within 10 minutes of an anticholinergic; additional opioid or anesthetic within 15 minutes of an infusion being reduced or stopped |

The 48 bpm and 60 mmHg thresholds are the simulator's existing interlock values. The 5-minute duration is a design choice, not a published standard. All three need the clinical review (tier 1) and are fixed from stage 2 data before registration.

**Sample size.** The primary outcome is binary, so the rank-test inflation in section 9 does not apply. The size depends almost entirely on the control-arm event rate, which no published study reports for this definition. Stage 2 (shadow mode) measures it directly. The table shows total patients for 90% power, two-sided α = 0.05, a one-third relative reduction and 10% loss, using the two-proportion formula with pooled variance under the null hypothesis and no continuity correction. The unpooled form gives totals up to 8 patients lower (3,200; 2,032; 1,448; 1,098; 698).

| Control-arm event rate | Intervention-arm rate | Total patients |
| --- | --- | --- |
| 10% | 6.7% | 3,206 |
| 15% | 10% | 2,040 |
| 20% | 13.3% | 1,456 |
| 25% | 16.7% | 1,106 |
| 35% | 23.3% | 706 |

These are scenarios, not estimates. The alternative needs fewer patients than 8.2 once the control-arm event rate reaches about 19% (1,456 at 20%, against 1,536). If stage 2 finds a rate near 10%, it needs more patients than 8.2, and the event-burden outcome or a feasibility study becomes the better choice.

**Extra criteria at gates 3 and 4 if 8.3 is chosen.**

- Infusion rates recorded for at least 90% of infusion time in stage 2. Without them, the rules cannot tell a drug-context event from any other.
- Drug-context alerts reach the same positive predictive value target as other alerts (at least 50%).
- The measured control event rate and eligible-case rate give a size the program can fund and finish within 30 months.

**Limits.**

- The primary outcome is still a physiological surrogate, not a patient outcome.
- The design depends on infusion data. Manual entry is the weak point named in section 11; pump integration would remove it but adds a device interface.
- Fewer patients receive these infusions than have arterial lines, so recruitment is slower per site.
- No prior trial has tested a drug-context advisory, so there is no effect-size evidence either way. The one-third reduction is an assumption.

## 9. Statistical analysis plan and sample size

The provisional planning size is **1,536 patients (768 per arm)**: 90% power to detect a 30% reduction in the primary outcome if outcome variance matches the Maheshwari control arm. It comes from a log-normal approximation, which section 9.2 notes does not fit an outcome where many patients have TWA = 0. It is therefore a budgeting figure, not the registered size; that is set by zero-inflated simulation on stage 2 data before registration (section 9.2). If stage 2 shows HYPE-like variance, the size could fall to 306.

### 9.1 Planning estimate

**Assumptions.**

- **Control distribution:** the unguided arm of Maheshwari 2020, median TWA 0.14 mmHg (IQR 0.03–0.39), in adults having moderate- to high-risk noncardiac surgery with invasive arterial monitoring \[Maheshwari 2020\]. That population is the closest published match to stage 4. Treated as log-normal, it gives a standard deviation on the log scale of (ln 0.39 − ln 0.03) / 1.349 = 1.90.
- **Effect:** a 30% reduction in the geometric mean. This is an assumption, not an expectation. The prior trials (section 1) give no reliable effect size for alerts without a treatment protocol, and the true effect may be near zero.
- **Error rates:** two-sided α = 0.05, power 90%.

Sample size per arm, before inflation:

> **n per arm = 2 × (z(0.975) + z(0.90))² × σ² ÷ [ln(1 − 0.30)]²**\
> = 2 × 3.2415² × 1.901² ÷ 0.3567² ≈ **597**

Here z(0.975) + z(0.90) = 1.9600 + 1.2816 = 3.2415 (standard normal values for two-sided α = 0.05 and 90% power), σ = 1.901 is the log-scale standard deviation above, and ln(1 − 0.30) = −0.3567 is the planned 30% reduction on the log scale.

The 597 per arm (596.96 unrounded) is inflated twice. Intermediate values are carried unrounded, and each arm is rounded up once, at the end:

- **Rank-test efficiency.** The 0.864 used here is the worst-case asymptotic relative efficiency of the Wilcoxon test against the t-test, giving 690.9 per arm. Under the log-normal assumption itself the efficiency is 3/π ≈ 0.955, which would give about 1,390 in total. The worst-case value is kept deliberately as a buffer of about 146 patients.
- **Loss:** 10% (cases without usable arterial data), giving 767.7, rounded up to 768 per arm, and 1,536 in total.

**Total sample size by the reduction to be detected** (90% power, two-sided α = 0.05; log-normal approximation from the Maheshwari and HYPE control arms \[Maheshwari 2020; Wijnberge 2020\], inflated for worst-case rank-test efficiency, 0.864, and 10% loss):

| Relative reduction in TWA-MAP<65 | Total patients, Maheshwari-like variance (σ = 1.90) | Total patients, HYPE-like variance (σ = 0.846) |
| --- | --- | --- |
| 20% | 3,924 | 778 |
| 30% (planning value) | 1,536 | 306 |
| 40% | 750 | 150 |

**Lower-bound scenario.** The HYPE control arm (median 0.44 mmHg, IQR 0.23–0.72) \[Wijnberge 2020\] gives σ = 0.846 by the same method, and 306 patients (153 per arm). That estimate comes from one arm of a 60-patient, single-center trial with higher hypotension exposure. It is used only if stage 2 data show similar variance.

**Power of the planned 1,536-patient trial.**

The table uses the same normal approximation on an effective size of 768 × 0.9 × 0.864 ≈ 597 per arm, that is, after the 10% loss and the 0.864 rank-efficiency factor. Without the efficiency factor, the Maheshwari column would read 36%, 59% and 94%.

| True reduction | Power, Maheshwari-like variance (σ = 1.90) | Power, HYPE-like variance (σ = 0.846) |
| --- | --- | --- |
| 0% | 5% (the type I error rate) | 5% |
| 15% | 32% | 91% |
| 20% | 53% | over 99% |
| 30% | 90% | over 99% |

Even at 1,536 patients, a true reduction of 15% would usually be missed under Maheshwari-like variance. The trial is sized to detect a moderate effect, not a small one.

### 9.2 Final sample size

- **Model mismatch.** The log-normal model has no zeros, but the primary analysis is a rank test chosen because many patients have TWA = 0. The final size will therefore be found by simulation under a zero-inflated (hurdle) model. The zero fraction and the distribution of positive values are fitted to stage 2 data from the trial sites.
- **Internal pilot.** After about 25% of the planned patients, the pooled (blinded) zero fraction and variance are re-estimated and the size adjusted, with no comparison between arms. The rule is fixed in the analysis plan beforehand.
- **Contamination.** Clinicians may learn from the alerts and change care in the control arm, which biases the result toward no effect. The provisional size makes no allowance for this. Whether to randomize individually or by cluster (operating room or clinician) is a steering committee decision before registration (section 11). That multiplies the size by the design effect 1 + (m − 1) × ICC, where m is patients per cluster and ICC is the intracluster correlation; neither is known yet.

### 9.3 Analysis

- **Primary:** the Hodges–Lehmann median difference in TWA with its 95% CI, tested with the van Elteren test stratified by site. The rank analysis handles the many patients with no hypotension (TWA = 0), which breaks a log-scale model.
- **Population:** intention to treat (everyone randomized who had surgery with an arterial line). Per-protocol (display working for at least 90% of the case) as a sensitivity analysis.
- **Sensitivity analyses:** quantile regression adjusted for site and ASA class; alternative artifact filters; TWA below 60 mmHg; multiple imputation for missing arterial-pressure segments.
- **Secondary outcomes:** effect sizes with 95% CIs, without multiplicity-adjusted P values. They are estimates, not confirmatory tests.
- **Exploratory organ-injury outcomes:** descriptive only. The trial is far too small to detect plausible differences in kidney or myocardial injury, and the report must say so.
- **Governance:** the statistical analysis plan and the artifact-filter code are fixed and published (with a code hash) before the first patient is randomized.

## 10. Ethics, consent, data governance and oversight

Both patient studies need IRB approval, prospective registration and written consent before the first case. The device's risk determination (section 6) is part of the IRB submission.

- **Registration:** ClinicalTrials.gov before first enrollment, for both the shadow-mode study and the trial. The registered primary outcome matches section 8 word for word.
- **Consent:**
  - Patients give written informed consent before the day of surgery, so it is never obtained under pre-operative pressure.
  - Clinicians in the intervention arm give separate consent to being studied, because their responses are measured and recorded.
  - Stage 3 participants consent to video recording.
- **Clinician protections:** individual clinicians' alert responses are reported only in aggregate and are never used for performance review. This is stated in the clinician consent and enforced through data access.
- **Data:**
  - Monitor data and the event log are stored encrypted on the isolated segment and de-identified before export, with dates shifted.
  - The link key stays with the site.
  - Data sharing after publication follows the consent wording.
- **Oversight:**
  - A trial steering committee with an independent chair and at least one patient representative.
  - An independent DSMB (section 8.2).
  - Device deficiencies and serious adverse events are reported to the IRB, and to FDA as the IDE rules require.
- **Sponsor and conflicts:**
  - The trial needs an institutional sponsor and a qualified principal investigator (an attending anesthesiologist) at each site.
  - The author holds the Smart NOA trademark, and the software is under a noncommercial license. Both are declared, and a research license for the study is granted in writing before stage 1.
- **Equity:** eligibility, consent materials and the display wording are reviewed for language access. Enrollment by sex, age and race or ethnicity is reported against the surgical population at each site.

## 11. Adversarial review

The plan's biggest weakness is that its primary outcome tests the least novel part of Smart-NOA. Patient monitors already alarm on low MAP. The distinctive parts (drug-context alerts, timing and dose checks) feed only secondary outcomes. Stage 2 should be used to decide whether to change the primary outcome before stage 4 is registered.

| Weakness | Why it matters | Mitigation, or what would change the plan |
| --- | --- | --- |
| **Primary outcome tests a feature monitors already have** | A positive result may reflect a second screen and more alerts, not Smart-NOA's rules | Consider an outcome tied to drug context, such as hypotension or bradycardia during adjunct infusions, or treatment delay after the event. Decide from stage 2 data. |
| **Surrogate endpoint** | The link between TWA below 65 mmHg and organ injury is observational \[Wesselink 2018\]. Less hypotension may not mean better outcomes. | Report it as a process and physiology result. An outcome trial would need thousands of patients and is out of scope. |
| **Sample size rests on borrowed variance** | The planned 1,536 uses σ from the Maheshwari control arm, a different population and protocol from stage 4. The HYPE control arm (60 patients, one center) gives a size five times smaller. | Final size by simulation under a zero-inflated model fitted to stage 2 data, plus a blinded internal pilot (section 9.2) |
| **Contamination** | The same clinicians work in both arms and may learn from the alerts, which biases the result toward no effect | A decision for the trial steering committee before registration, not a default: individual randomization (bias toward no effect, reported as a limitation) or cluster or stepped-wedge randomization by operating room (design effect 1 + (m − 1) × ICC on 1,536). The committee records the choice and its reason in the registered protocol. |
| **Alerts may cause harm** | Responses to false alerts can bring vasopressor-induced hypertension or unneeded drugs | Safety outcome on MAP above 110 mmHg after a vasopressor; DSMB review; PPV gate before stage 4 |
| **Interfaces are vendor-dependent** | Data-export protocols differ, some need licenses, and Vital Recorder is a research tool rather than a cleared component | Treat the collector as software of unknown provenance or use vendor-supported integration. Confirm every device model in stage 1. |
| **Incomplete drug data** | Without pump read-out, drug-context rules depend on manual entry, and missed entries silently weaken them | Measure entry completeness in stage 2. Rules that need drug context state "no infusion recorded" rather than assuming none. |
| **Narrow population** | Arterial line plus an adjunct infusion may be uncommon, and slow recruitment lengthens the trial | Count eligible cases per month in stage 2 and add sites if needed. State the limit to generalisability. |
| **Regulatory determination may be stricter** | If FDA rules stage 4 significant risk, an IDE adds months | Pre-submission before stage 2; budget time for an IDE |
| **Developer conflict** | The author designed the rules and holds the trademark | Independent statistician, DSMB and adjudicators; analysis plan and code fixed before randomization |
| **Clinical content not yet reviewed** | Dose ceilings and timing rules come from the simulator's sources but have no clinician sign-off | Complete the clinical review worksheet (tier 1) before stage 1 ends; findings become requirements |

**Limitations still unresolved.** Five inputs to stage 4 are not settled: the primary outcome (8.2 or 8.3), whether a treatment protocol is added, the effect assumption, the outcome variance and the unit of randomization (contamination). Stage 2 informs all five, and gate 4 requires a decision on each before the trial is registered.

**Overall judgment.**

- **The program reaches a registered stage 4 trial within three years:** about even (40–60%). Confidence low. The main uncertainties are funding, an institutional sponsor and the regulatory determination.
- **If run as designed (alerts with no treatment protocol), the trial meets its primary outcome:** unlikely (20–35%). Confidence low.
  - Against: no treatment protocol; existing monitor alarms already cover low MAP; and in the larger of the two randomized trials of hypotension guidance with TWA as the primary outcome (214 patients; its abstract concludes "In this pilot trial, index guidance did not reduce the amount of intraoperative hypotension"), guidance with a treatment algorithm had no effect \[Maheshwari 2020\].
  - For: one small trial showed a large effect when alerts came with a protocol \[Wijnberge 2020\].
- **What would raise the second judgment:**
  - stage 2 data showing that clinicians respond late to MAP falls during adjunct infusions, which is the gap the alerts address;
  - alert positive predictive value above the gate;
  - a decision to add a simple treatment protocol.

## 12. Timeline and milestones

The program takes about 52 months from set-up to the end of trial enrollment, if every gate passes the first time. Stage 4 enrolls for 30 months, from month 22 to month 52 (months are elapsed time from the start of set-up, as in the roadmap, where 0–6 is six months). Randomizing 1,536 patients in that window needs about 52 per month across all sites (1,536 ÷ 30 = 51.2), for example six sites each randomizing about 9 per month (54 per month, a 5% margin); the number of sites is fixed once stage 2 measures the eligible-case rate. If stage 2 shows HYPE-like variance and the trial shrinks to 306 patients, 2–3 sites at about 17 per month in total could finish near month 40. Each gate can stop the program or send it back a stage. The durations are planning estimates, not commitments.

**Roadmap.** Four gates stand between set-up and the randomized trial. Months are planning estimates, and stages overlap.

| Stage | Months | Main work | Gate before the next stage |
| --- | --- | --- | --- |
| 0. Set-up | 0–6 | Sponsor, license, clinical review, FDA pre-submission | Gate 1: tier 1 review done; pre-submission held |
| 1. Bench | 3–12 | Hardware-in-the-loop and fault injection; VitalDB replay | Gate 2: all bench criteria met; IRB approval |
| 2. Shadow | 12–18 | 150 cases, no display; alert rates and PPV | Gate 3: PPV and alert-burden targets met |
| 3. Usability | 16–21 | 45 or more clinicians, 7 simulated scenarios | Gate 4: no open critical use error |
| 4. Trial | 22–52 | 1,536 patients (provisional), DSMB | — |

**Gate criteria (proposed; final values set by the steering committee before the stage starts).**

1. **Gate 1, before bench work counts as design verification:**
   - tier 1 of the clinical review worksheet is completed and signed;
   - an FDA pre-submission meeting has been held;
   - a research license and an institutional sponsor are in place.
2. **Gate 2, before any patient is enrolled:**
   - every stage 1a criterion is met;
   - replay sensitivity and PPV are reported with 95% CIs;
   - IRB approval and a risk determination are in hand, and the study is registered.
3. **Gate 3, before anything is shown to a clinician:**
   - valid data for at least 90% of case time;
   - positive predictive value of medium- and high-priority alerts of at least 50% against adjudication;
   - no more than 2 such alerts per case-hour;
   - enough eligible patients per month, across the planned sites, to randomize the registered size within 30 months (about 52 per month for 1,536).
4. **Gate 4, before randomization:**
   - the stage 3 summative test shows no unresolved use error on a critical task;
   - the primary outcome, the treatment-protocol question and the sample size (by zero-inflated simulation on stage 2 data) are decided, and the trial is registered with them. If the required size is beyond the available funding, the design changes before registration rather than running underpowered;
   - the DSMB charter is signed and the analysis code is fixed.

**People the program needs (not hardware).** A principal investigator at each site, a clinical research coordinator, a software engineer working under IEC 62304, biomedical engineering support, a human-factors specialist for stage 3, an independent statistician, and two or three anesthesiologist adjudicators.

## Disclosure of AI assistance

AI tools were used to assist with source retrieval and verification and with data synthesis. Figures 1 and 2 were produced with an AI image tool from the author's description of the architecture and checked against the text. The study design, analysis, judgments and text are the author's, and the author is responsible for the content and any errors.

## 13. References

Verification key:

- **(P)** checked against the PubMed record (abstract and bibliographic data) on 9 December 2026; each can be rechecked at pubmed.ncbi.nlm.nih.gov followed by the PMID;
- **(R)** checked during the simulator's 7 November 2026 source audit (`SAFETY_DESIGN.md`, section 5). For journal articles this means the abstract or full text; for paywalled standards it confirms **title and edition only**, and their content has not been reviewed;
- **(S)** title, edition or date confirmed through the publisher's or regulator's page as returned by a search, full text not opened;
- **(U)** unverified; confirm before submission.

**Clinical evidence**

1. Beloeil H, Garot M, Lebuffe G, et al. Balanced opioid-free anesthesia with dexmedetomidine versus balanced anesthesia with remifentanil for major or intermediate noncardiac surgery. *Anesthesiology*. 2021;134(4):541–551. [doi:10.1097/ALN.0000000000003725](https://doi.org/10.1097/ALN.0000000000003725). PMID 33630043. (P)
2. Cooper JB, Newbower RS, Long CD, McPeek B. Preventable anesthesia mishaps: a study of human factors. *Anesthesiology*. 1978;49(6):399–406. [doi:10.1097/00000542-197812000-00004](https://doi.org/10.1097/00000542-197812000-00004). PMID 727541. (P)
3. Eichhorn JH. APSF hosts medication safety conference. *APSF Newsletter*. 2010;25(1). [apsf.org](https://www.apsf.org/article/apsf-hosts-medication-safety-conference/). Page numbers not retrieved. (R)
4. Lee HC, Jung CW. Vital Recorder — a free research tool for automatic recording of high-resolution time-synchronised physiological data from multiple anaesthesia devices. *Sci Rep*. 2018;8(1):1527. [doi:10.1038/s41598-018-20062-4](https://doi.org/10.1038/s41598-018-20062-4). PMID 29367620. (P)
5. Lee HC, Park Y, Yoon SB, Yang SM, Park D, Jung CW. VitalDB, a high-fidelity multi-parameter vital signs database in surgical patients. *Sci Data*. 2022;9(1):279. [doi:10.1038/s41597-022-01411-5](https://doi.org/10.1038/s41597-022-01411-5). PMID 35676300. (P)
6. Liu N, Chazot T, Hamada S, et al. Closed-loop coadministration of propofol and remifentanil guided by bispectral index: a randomized multicenter study. *Anesth Analg*. 2011;112(3):546–557. [doi:10.1213/ANE.0b013e318205680b](https://doi.org/10.1213/ANE.0b013e318205680b). PMID 21233500. (P)
7. Maheshwari K, Shimada T, Yang D, et al. Hypotension Prediction Index for prevention of hypotension during moderate- to high-risk noncardiac surgery. *Anesthesiology*. 2020;133(6):1214–1222. [doi:10.1097/ALN.0000000000003557](https://doi.org/10.1097/ALN.0000000000003557). PMID 32960954. (P)
8. Merry AF, Webster CS, Hannam J, et al. Multimodal system designed to reduce errors in recording and administration of drugs in anaesthesia: prospective randomised clinical evaluation. *BMJ*. 2011;343:d5543. [doi:10.1136/bmj.d5543](https://doi.org/10.1136/bmj.d5543). PMID 21940742. (P)
9. Nanji KC, Patel A, Shaikh S, Seger DL, Bates DW. Evaluation of perioperative medication errors and adverse drug events. *Anesthesiology*. 2016;124(1):25–34. [doi:10.1097/ALN.0000000000000904](https://doi.org/10.1097/ALN.0000000000000904). PMID 26501385. (P)
10. Pasin L, Nardelli P, Pintaudi M, et al. Closed-loop delivery systems versus manually controlled administration of total IV anesthesia: a meta-analysis of randomized clinical trials. *Anesth Analg*. 2017;124(2):456–464. [doi:10.1213/ANE.0000000000001394](https://doi.org/10.1213/ANE.0000000000001394). PMID 28099320. (R)
11. Ripollés-Melchor J, Tomé-Roca JL, Zorrilla-Vaca A, et al. Hemodynamic management guided by the Hypotension Prediction Index in abdominal surgery: a multicenter randomized clinical trial. *Anesthesiology*. 2025;142(4):639–654. [doi:10.1097/ALN.0000000000005355](https://doi.org/10.1097/ALN.0000000000005355). PMID 39746186. (P)
12. Salmasi V, Maheshwari K, Yang D, et al. Relationship between intraoperative hypotension, defined by either reduction from baseline or absolute thresholds, and acute kidney and myocardial injury after noncardiac surgery. *Anesthesiology*. 2017;126(1):47–65. [doi:10.1097/ALN.0000000000001432](https://doi.org/10.1097/ALN.0000000000001432). PMID 27792044. (P; abstract only, cohort details not checked against the full text)
13. Webster CS, Merry AF, Larsson L, McGrath KA, Weller J. The frequency and nature of drug administration error during anaesthesia. *Anaesth Intensive Care*. 2001;29(5):494–500. [doi:10.1177/0310057X0102900508](https://doi.org/10.1177/0310057X0102900508). PMID 11669430. (P)
14. Wesselink EM, Kappen TH, Torn HM, Slooter AJC, van Klei WA. Intraoperative hypotension and the risk of postoperative adverse outcomes: a systematic review. *Br J Anaesth*. 2018;121(4):706–721. [doi:10.1016/j.bja.2018.04.036](https://doi.org/10.1016/j.bja.2018.04.036). PMID 30236233. (P)
15. Wijnberge M, Geerts BF, Hol L, et al. Effect of a machine learning-derived early warning system for intraoperative hypotension vs standard care on depth and duration of intraoperative hypotension during elective noncardiac surgery: the HYPE randomized clinical trial. *JAMA*. 2020;323(11):1052–1060. [doi:10.1001/jama.2020.0592](https://doi.org/10.1001/jama.2020.0592). PMID 32065827. (P)

**Reporting guidelines**

16. Chan AW, Boutron I, et al. SPIRIT 2025 statement: updated guideline for protocols of randomised trials. *BMJ*. 2025;389:e081477. [doi:10.1136/bmj-2024-081477](https://doi.org/10.1136/bmj-2024-081477). PMID 40294953. (P)
17. Hopewell S, Chan AW, et al. CONSORT 2025 statement: updated guideline for reporting randomised trials. *BMJ*. 2025;389:e081123. [doi:10.1136/bmj-2024-081123](https://doi.org/10.1136/bmj-2024-081123). PMID 40228833. (P)
18. Vasey B, Nagendran M, Campbell B, et al. Reporting guideline for the early-stage clinical evaluation of decision support systems driven by artificial intelligence: DECIDE-AI. *BMJ*. 2022;377:e070904. [doi:10.1136/bmj-2022-070904](https://doi.org/10.1136/bmj-2022-070904). PMID 35584845. (P)
19. von Elm E, Altman DG, Egger M, et al. The Strengthening the Reporting of Observational Studies in Epidemiology (STROBE) statement: guidelines for reporting observational studies. *Lancet*. 2007;370(9596):1453–1457. [doi:10.1016/S0140-6736(07)61602-X](<https://doi.org/10.1016/S0140-6736(07)61602-X>). PMID 18064739. (P)

**Standards, regulations and guidance**

20. American Society of Anesthesiologists. Standards for Basic Anesthetic Monitoring (last amended 15 October 2025). [asahq.org](https://www.asahq.org/standards-and-practice-parameters/standards-for-basic-anesthetic-monitoring). (R)
21. The Joint Commission. Sentinel Event Alert 50: Medical device alarm safety in hospitals. 8 April 2013. (R)
22. U.S. FDA. Clinical Decision Support Software: guidance for industry and FDA staff. Issued 29 January 2026, superseding the version issued 6 January 2026. [fda.gov](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software). (S)
23. U.S. FDA. Cybersecurity in Medical Devices: Quality Management System Considerations and Content of Premarket Submissions. February 2026 (supersedes June 2025). [fda.gov](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/cybersecurity-medical-devices-quality-management-system-considerations-and-content-premarket). Verified through secondary sources; confirm on fda.gov before submission. (S)
24. U.S. FDA. Applying Human Factors and Usability Engineering to Medical Devices. 3 February 2016. [fda.gov](https://www.fda.gov/media/80481/download). The 15-participant minimum per distinct user group is from this guidance, as quoted in FDA's own presentation and transcript; the guidance text itself was not opened. (S)
25. 21 CFR 812.2(b) and 812.3(m), investigational device exemptions. [law.cornell.edu](https://www.law.cornell.edu/cfr/text/21/812.3). eCFR was unreachable from this session. (S)
26. U.S. FDA. Medical Devices; Quality System Regulation Amendments. Final rule. *Federal Register*. 2 February 2024;89:7496–7525. Document 2024-01709. Effective 2 February 2026; incorporates ISO 13485:2016 by reference. [federalregister.gov](https://www.federalregister.gov/documents/2024/02/02/2024-01709/medical-devices-quality-system-regulation-amendments). (S)
27. ISO 14971:2019, Medical devices — Application of risk management to medical devices. (R: title and edition only)
28. IEC 62304:2006+AMD1:2015, Medical device software — Software life cycle processes. (R: title and edition only)
29. IEC 60601-1-8:2006+AMD1:2012+AMD2:2020, Alarm systems in medical electrical equipment and systems. (R: title and edition only)
30. IEC 62366-1:2015+AMD1:2020, Application of usability engineering to medical devices. [IEC webstore](https://webstore.iec.ch/publication/67220). (S: title and edition only)
31. IEC 60601-1-10:2007+AMD1:2013+AMD2:2020, Requirements for the development of physiologic closed-loop controllers; a second edition is in preparation. (S: title and edition only)
32. IEC 60601-1, Medical electrical equipment — General requirements for basic safety and essential performance (clause 16, ME systems). Edition to be fixed with the test house. (U)
33. U.S. FDA. Infusion Pump Improvement Initiative and white paper. April 2010. [fda.gov](https://www.fda.gov/medical-devices/infusion-pumps/white-paper-infusion-pump-improvement-initiative). The 56,000 reports and 87 recalls (2005–2009) were confirmed through search results; the page was not opened. (S)

**Project records**

34. Smart-NOA simulator, source commit df478bc (7 December 2026): `simulator/MODEL_CARD.md`, `SAFETY_DESIGN.md`, `simulator/review/CLINICAL-REVIEW-PACKET.md`. [collinbgeorge.com/simulator](https://collinbgeorge.com/simulator/).
