# Smart-NOA Clinical Evaluation Proposal: Implementation, Engineering Design and Trial Protocol

Collin B. George · Version 1.9.5, 18 December 2026 · A proposal: no study described here has been approved or started.

**[Download the paper as a PDF](docs/clinical-evaluation/Smart-NOA-Clinical-Evaluation-Proposal-v1.9.5.pdf)**

*Changes from version 1.0 (9 December 2026), in response to an external methodological review: the drug-context event trial is now the primary design and general hypotension the prespecified fallback (sections 8.4 to 8.6); a sensitivity floor, a minimum event count and infusion-data completeness are added to gate 3; the adjudication process, the safety outcomes, the TWA definition and the statistical estimands are specified; a responsibility matrix, a requirements traceability table and a claim-to-reference audit are added; wording that implied compliance with standards verified by title only is corrected. Version 1.1.1 (same day) moves the traceability table in section 4.1 to its intended place, replaces secondary-source verification of the FDA guidance and 21 CFR 812 citations with the primary documents (section 13), adds a SPIRIT 2025 item-to-section map (Appendix A) and a version history, and states the superiority framework in section 8.3. Version 1.2 (17 December 2026) responds to a second, hostile external review: the primary outcome window is fixed from the first qualifying infusion to the end of surgery so that the intervention cannot shorten its own denominator (section 8.4); outcomes are derived offline by statistician-owned code independent of the rule engine (sections 8.3, 9.3); the gate 4 revision of the event definition is restricted to a prespecified candidate set (section 8.4); the blinded internal pilot is firewalled and upward-only (section 9.1); the fallback design has one primary estimand (section 9.3); the TWA65 denominator follows the Maheshwari trial's published protocol (section 8.5); adverse events of special interest, 21 CFR 812.150 reporting and an example harm boundary are added (sections 8.7, 10); the IEC 62304 classification is made per software item (section 6); a gap-bridging rule for the duration timer is specified and tested (sections 5A.4, 7, 8.4); and the first probability judgment is lowered (section 11). Version 1.3 (17 December 2026) responds to a third review, a source-verification pass on version 1.2: randomization is moved to the start of the first qualifying infusion, so that no patient is excluded from the analysis after randomization (sections 8.3, 8.4, 9.3); the choice of primary outcome and the one permitted revision of the event definition move from gate 4 to gate 3 (sections 8.4, 8.6, 12); the replay plan is rewritten around the VitalDB track inventory queried on 17 December 2026, which holds dexmedetomidine pump rates for 10 cases and no ketamine or lidocaine rates (sections 5A.6, 7); the device argument in section 6 is rebuilt on the signal-acquisition criterion, with 21 CFR 812.3(m)(1)–(4), 812.66 and 812.150(b)(9) added; reference standards for sensitivity and PPV, line-handling logging, a missing-outcome method, a type I error simulation, a fallback power simulation with its code, a multi-site trigger, a co-intervention outcome and an alert-burden stopping trigger are added (sections 8.1 to 8.5, 9.1 to 9.3); and two intervals and three quotations are corrected against the sources (sections 2, 5, 8.1, 13). Version 1.4 (17 December 2026) responds to the author's internal review of version 1.3 and to a second source-verification pass: the stage 3 summative scenarios are scripted only after gate 3, so that the roadmap obeys the gate order (sections 7, 8.6, 12); the outcome window opens at the recorded infusion start and randomization is executed at that time stamp, with the allocation latency reported (sections 8.3, 8.4); recruitment is restated in consented patients (section 12); stage 2 may run at more than one site (section 8.1); the fallback denominator's dependence on recording is stated for registration and compared by arm (section 8.5); a stratified (van Elteren) run is added to the fallback simulation (section 9.2); the Joint Commission, FDA example 11, guidance-history and APSF wordings are corrected against the sources; and the claims register, the SAF table order, the SPIRIT map, the audit table and the disclosure of AI assistance are updated. Version 1.5 (17 December 2026) responds to a further external source check: the statement that FDA's risk determination is final, which 21 CFR 812.2(b)(1)(ii) does not make, is re-sourced to FDA's 2006 information sheet guidance on significant and nonsignificant risk device studies (section 6); the Wesselink conclusion is quoted rather than paraphrased and the HYPE confidence interval is marked as printed (section 1); the two variance columns of the fallback sample-size table are marked as alternatives, not a comparison (section 9.2); and the VitalDB count is restated with the published track totals beside it and a reproducible count script added as a project record (section 13). Version 1.6 (17 December 2026) responds to a fourth external review, of version 1.5: the abstract's outcome statement is aligned with the fixed outcome window; the difference between the display rule, which alerts only while an infusion is RUNNING, and the outcome rule, which counts events at any status, is stated with its direction of bias (sections 5A.4, 8.4, 11); the cluster-randomization option is withdrawn and individual randomization at infusion start is fixed, with contamination handled as a limitation and a clinician-exposure analysis (sections 8.3, 9.1, 9.3, 10, 11, 12); the trial statistician and the re-estimation statistician are made two people (sections 8.3, 9.1, 9.3, 10, 12); the allocation latency is given a target and a limit, and its dilution of the effect is carried into the sample size (sections 8.1, 8.3, 9.1); the artifact filter is defined from the section 5A.4 validity checks (section 8.4); sensitivity and PPV are stated in adjudicated alert-condition episodes, with minimum counts and a proposed sensitivity floor at gate 3 (sections 8.1, 8.2, 12); the stage 3 summative round is tied to gate 3 (section 12); the TWA denominator wording is corrected (section 8.5); the Webster, Cooper and APSF sentences are qualified (section 1); and the VitalDB figures are labelled as the author's count, with the script output added as Appendix B (sections 5A.6, 13). Version 1.7 (17 December 2026) responds to a fifth external review, of version 1.6: the sudden-drop hold is exempted from the gap reset in the rule engine and the offline derivation, with a stage 1a test (sections 4, 5A.4, 7, 8.4); the direction of the display-rule mismatch is no longer asserted (sections 8.4, 11); the blinded re-estimation method is named and what the pooled rate reveals is stated (section 9.1); the allocation time stamp and the pre-allocation share are defined (sections 8.1, 8.3, 9.1, 12); a fallback for the episode and alert minimums is added (section 8.1); the TWA denominator is stated as the author's choice (section 8.5); the eCFR read date is clarified (section 13); and two statistical references are added, with the project records renumbered 39 to 41. Version 1.8 (17 December 2026) responds to a sixth external review, of version 1.7: the sudden-drop exception is written into the Figure E4 transitions, so that a hold keeps the rule in PENDING with the timer paused, and SAF-013 and the stage 1a tests exclude it (sections 4, 5A.4, 7); the stage 2 cap is one number, 600 cases across sites with the first site capped at 400, and section 8.6 states what happens if the minimums are still unmet (sections 8.1, 8.6, 12); the re-estimation packet is specified and the upward-only comparison stays inside it (sections 9.1, 10); the pipeline text and Figure 2 caption name the sudden-drop hold (section 2); the verification key and reference 27 state their dates and name the review that checked the eCFR (section 13); and the disclosure is split into two sentences without change of content. Version 1.9 (17 December 2026) responds to a seventh external review, of version 1.8: the 60 s alert duration is renamed A in Figure E4, section 5A.4 and the stage 1a tests, so that D means only the 5-minute outcome duration (sections 5A, 7, 8.2); the gate 3 sensitivity is split into a fidelity metric against threshold-defined episodes and a clinical metric against episodes adjudicators label without seeing the rule, with the 80% floor on the clinical metric (sections 7, 8.1, 8.2, 8.6, 11, 12); the fallback re-estimation rule is stated, with Kieser and Friede 2003 added as reference 39 and the project records renumbered 40 to 42 (sections 9.2, 13); the blinded-pilot paragraph states what the registration makes public and what the firewall protects, and drops the claim that excluding the control rate from the packet hides anything (sections 9.1, 10); and the sensitivity-analysis denominator in section 9.3 is stated by cross-reference to section 8.5. Version 1.9.1 (17 December 2026) responds to an eighth external review, of version 1.9: Appendix A row 19 states what the registered protocol and analysis plan disclose, and section 9.1 and the responsibility matrix cite that row rather than asserting it (sections 9.1, 10, Appendix A); the stage 2 cap is 600 cases unless extended once under section 8.6, and the extension is capped at 200 (sections 8.1, 8.6); section 8.4 states why the alert threshold and duration differ from the outcome threshold and duration, and section 4 points there instead of to section 8.2 (sections 4, 8.4); the Ripollés-Melchor risk ratio is marked as the abstract's, with the crude ratio from the printed counts beside it (sections 1, 13); the HYPE one-minute definition is checked against the abstract and given an audit row (section 13); a leftover "60 s duration" in section 5A.4 reads A; and the planning effect size is given an owner in the responsibility matrix (section 10). Version 1.9.2 (18 December 2026) responds to a ninth external review, of version 1.9.1: the paragraph that proposes T as 65 mmHg is at the end of section 4, not in section 1, so the section 8.4 bullet, this note and the version 1.9.1 history row now cite section 4 (sections 4, 8.4); no other text changed. Version 1.9.3 (18 December 2026): a second wrong pointer in the same section 8.4 bullet, "section 1 and this section", reads section 4 (section 8.4); and the disclosure states, at the author's instruction, that the author's operating-room experience is observational. Version 1.9.4 (18 December 2026), after a primary-source verification of version 1.9.2: the section 1 summary of the alert trials covers a second small randomized trial and two 2026 pooled analyses, and a pooled-evidence sentence on dexmedetomidine joins the opioid-free list, with five references added and the project records renumbered 45 to 47 (sections 1, 13); section 9.2 states that the pre-registration simulation includes the fallback re-estimation step; four audit rows record a reviewer's full-text readings as reported and the author's reading of the Federal Register text (section 13); and the disclosure states, at the author's instruction, the author's credentials and first application cycle. Version 1.9.5 (18 December 2026) adds an Acknowledgements section after the disclosure, at the author's instruction; no other text changed.*

> **Unreviewed draft research proposal. Not clinical guidance.** This paper proposes how the Smart-NOA teaching simulator could be developed, tested and evaluated as a clinical decision-support tool. No part of it has been reviewed by a clinician, approved by an ethics board, registered or started, and no patient has been involved. The heart-rate and blood-pressure thresholds and the dose ceilings it mentions are simulator teaching values, not recommendations. Smart-NOA is an educational simulator with fictional patients: it is not a medical device, not medical advice and not clinically validated. Every clinical step described here would need ethics approval, a regulatory determination and named clinical investigators before it could start.

## Abstract

The recommended path takes Smart-NOA into the operating room as a **read-only advisory and safety-monitoring system first, never as a drug-delivery controller in this program**. The software would read the patient monitor and processed-EEG monitor (and infusion rates, where the pumps export them or the clinician enters them), apply the simulator's already-tested rules (sensor fail-safe, hemodynamic holds turned into alerts, timing checks, dose ceilings), and show prioritized alerts to the anesthesia clinician. Every drug decision and every pump stays in the clinician's hands.

The program has four stages, each with a go/no-go gate:

1. **Bench and replay (no patients):** hardware-in-the-loop tests with a vital-signs simulator, and replay of open recorded surgical cases.
2. **Shadow mode (patients, no alerts shown):** a prospective observational study that measures data quality, alert rates and false alerts while clinicians work as usual.
3. **Simulation-center usability study:** anesthesia clinicians use the live display in full-scale simulated cases.
4. **Randomized controlled trial:** advisory display versus usual care in adults receiving opioid-sparing infusions (dexmedetomidine, ketamine, lidocaine). The primary outcome is a sustained low heart rate or low blood pressure in a fixed window from the recorded start of the first of those infusions to the end of surgery, whatever the infusion's later status, derived offline from the archived monitor and infusion data by statistician-owned code and checked by blinded adjudication. General hypotension (time-weighted average of mean arterial pressure below 65 mmHg) is a secondary outcome and a prespecified fallback design.

The paper gives the engineering design (block diagram, safety architecture, parts list), the engineering drawings and build sequence for a working model (section 5A), the regulatory route, the trial protocol with a sample-size estimate, and an adversarial review of the plan's weak points.

**What this paper claims, and what it does not.** It claims only properties of the design that can be tested before any trial: the system cannot act on the patient, fails visibly, keeps its alert load within set limits and leaves the patient monitor in charge; section 4.1 lists each claim with its test and its status today. It does not claim that Smart-NOA makes patients safer or improves outcomes, that its thresholds are clinically correct, or that closed-loop drug delivery is a goal of this program. Automated control would need its own evidence base, standards work (IEC 60601-1-10) and investigational device exemption, and is out of scope.

## 1. Background and rationale

The clinical problem is that opioid-sparing anesthesia with several adjunct infusions is error-prone. Its main hazards (bradycardia, hypotension, timing errors) are exactly what rule-based monitoring can detect.

**Medication error in anesthesia is common and mostly preventable.**

- In a prospective study of 277 operations, 193 of 3,671 medication administrations (5.3%) involved a medication error or adverse drug event, and 79.3% of these were judged preventable \[Nanji 2016\].
- Earlier work, from anesthetists' anonymous self-reports on 7,794 study forms returned for 10,806 anesthetics at two hospitals (a 72% response), found one reported drug administration error per 133 anesthetics; the two largest categories, incorrect doses and substitutions, were 20% each \[Webster 2001\]. A self-reported rate and the observed rate above are not comparable. Human error was involved in 82% of preventable incidents in Cooper's critical-incident study, which counted every disconnection as human error \[Cooper 1978\].
- An APSF consensus conference called for a new medication-safety paradigm built on four elements it listed as standardization, technology, pharmacy/prefilled/premixed, and culture \[APSF 2010\].

**Opioid-free regimens carry specific hemodynamic hazards.**

- In the POFA randomized trial (dexmedetomidine-based opioid-free anesthesia versus remifentanil, both groups also given lidocaine and ketamine infusions), the study stopped early after five cases of severe bradycardia in the dexmedetomidine group.
- The primary composite outcome was more frequent with dexmedetomidine (78% versus 67%; relative risk 1.16, 95% CI 1.01 to 1.33) \[Beloeil 2021\].
- Pooled randomized evidence outside opioid-free regimens points the same way. Intravenous dexmedetomidine as an adjunct to general anesthesia raised the risk of bradycardia (risk ratio 3.21, 95% CI 2.41 to 4.28) and hypotension (2.17, 1.50 to 3.14) across 25 trials in gynecologic surgery \[Hung 2023\], and of hypotension (1.42, 1.08 to 1.86) and bradycardia (1.66, 1.23 to 2.26) across 24 trials in noncardiac, non-neurosurgical patients \[Wang 2024\].
- These are the agents and hazards the Smart-NOA interlock core was built around: dexmedetomidine, ketamine and lidocaine infusions, with holds on low heart rate and low mean arterial pressure (MAP).

**Intraoperative hypotension is a measurable, outcome-linked target.**

- In a large retrospective cohort, MAP below an absolute threshold of 65 mmHg was progressively associated with myocardial and kidney injury, and longer exposure carried higher odds \[Salmasi 2017\].
- A systematic review of 42 articles reached a similar conclusion, but its authors wrote that, "given the retrospective observational design of the studies reviewed", "solid conclusions on which blood pressures under which circumstances are truly too low cannot be drawn" \[Wesselink 2018\].

**Small open-label trials reduced hypotension exposure; the larger trials did not, and the pooled evidence shows less exposure without a clear patient-outcome benefit. All of these trials paired alerts with a protocol or algorithm, and none tested alerts alone.**

- In the HYPE trial (68 randomized, 60 analyzed, single center, unblinded), an early-warning system combined with a diagnostic and treatment protocol reduced the median time-weighted average (TWA) of hypotension from 0.44 to 0.10 mmHg (median difference 0.38 mmHg, 95% CI 0.14 to 0.43, as printed in the report; the interval is not symmetric about the point estimate) \[Wijnberge 2020\].
- In a single-center trial of 99 patients randomized 1:1 to HPI guidance with a goal-directed treatment protocol or to standard care, median TWA was 0.16 mmHg (IQR 0.01 to 0.32) versus 0.50 mmHg (IQR 0.11 to 0.97; median difference −0.28 mmHg, 95% CI −0.48 to −0.09). The intervention group spent more time above 100 mmHg and received more phenylephrine, which the authors attributed to overtreatment \[Tsoumpa 2021\].
- In a trial of 214 patients, alerts with a treatment algorithm did not reduce hypotension: median TWA was 0.14 mmHg in both arms (median difference 0, 95% CI −0.03 to 0.04). Half of the alerts were not followed by treatment \[Maheshwari 2020\].
- In a 28-hospital trial of 917 patients, guidance with a treatment algorithm did not reduce moderate-to-severe acute kidney injury: 6.1% (28 of 459) versus 7.0% (32 of 458); the abstract reports a risk ratio of 0.89 (95% CI 0.54 to 1.49), while the printed counts give a crude ratio of about 0.87; the abstract does not say how its ratio was estimated, so the adjustment is to be confirmed in the full text \[Ripollés-Melchor 2025\].
- Two 2026 pooled analyses agree on less exposure and give no clear outcome benefit. A meta-analysis of eight randomized trials (1,534 patients) in abdominal surgery found less hypotension (area under the 65 mmHg threshold, standardized mean difference −0.83; TWA, −0.25, about 20 minutes less below 65 mmHg) but no difference in acute kidney injury (odds ratio 0.85, 95% CI 0.64 to 1.13), postoperative complications (1.10, 0.83 to 1.46) or mortality (0.96, 0.32 to 2.83), and its authors cite the lack of blinding and a high risk of bias \[Ripollés-Melchor 2026\]. A second meta-analysis of 12 randomized and 7 retrospective studies (2,570 patients) reports a single pooled risk ratio of 0.79 (95% CI 0.69 to 0.90) for "intraoperative hypotension and associated major complications"; the abstract does not separate the exposure from the outcomes, so the full text must be read before that ratio counts as outcome evidence \[Liu 2026\].
- Stage 4 of this program uses alerts with no treatment protocol, so its expected effect is smaller than in any of these trials and may be zero. Sections 9 and 11 plan for that.

**Closed-loop delivery exists in research, but it is a different and much larger undertaking.**

- A meta-analysis of 12 randomized trials (1,284 patients) found that processed-EEG-guided closed-loop propofol kept the target depth more of the time than manual control \[Pasin 2017\].
- A dual-loop propofol–remifentanil controller kept the bispectral index between 40 and 60 for 82% versus 71% of the time \[Liu 2011\].
- These were purpose-built controllers with their own validation. Smart-NOA's rules only stop, refuse or warn. That fits an advisory role, not a control role.

**Why a staged, clinician-in-the-loop path.**

- Alarm fatigue is a leading contributor to alarm-related sentinel events \[Joint Commission 2013\], so alert burden must be measured before alerts are shown to anyone (stage 2).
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
3. **Signal validity.** The simulator's fail-safe is extended to real data. A value that is missing, out of range, stale (older than a set age), flagged by the device as poor quality or held after a sudden drop suppresses advice for that parameter and shows "advice unavailable". It never produces a silent pass. A sudden-drop hold pauses a running alert timer rather than resetting it (section 5A.4).
4. **Rules.** The Smart-NOA rule set, turned into alert rules:
   - hemodynamic alerts (low HR and low MAP while dexmedetomidine, ketamine or lidocaine runs);
   - timing reminders (antibiotic window and redosing);
   - dose-entry checks against ceilings, repeat intervals and recorded allergies.
5. **Alert manager.** It assigns priorities following IEC 60601-1-8 (this priority and latching scheme is still to be checked against the standard's text, which was not reviewed for this draft), latches high-priority alerts until a two-step acknowledgement, and rate-limits low-priority messages.
6. **Display and clinician.** A dedicated touchscreen on the anesthesia workstation shows alerts and takes dose entries. The clinician decides and acts. Pump changes are made by hand on the pump.
7. **Watchdog and log.** An independent timer blanks the advice area if the engine stops updating, so stale advice cannot persist. Every input, alert and acknowledgement is logged with a timestamp; a de-identified copy goes to the research database after the case.

![Figure 2. Seven-step pipeline from devices through acquisition, signal validity, rules, alert manager and display to the clinician, with a watchdog and log alongside.](docs/clinical-evaluation/fig2-data-flow.jpg)

*Figure 2. Data flow through the read-only advisory pipeline, steps 1 to 7 above. Data moves one way only; nothing is sent back to a device. Step 3 shows only that valid data proceeds; the sudden-drop hold, which pauses rather than resets the alert timer, is in section 5A.4 and the text governs. Illustration only.*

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

Risk management will be run under ISO 14971:2019 (the standard has been verified by title and edition only; its requirements have not yet been reviewed, section 13). The initial hazard list:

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

The simulator's interlock thresholds (HR below 48/min, MAP below 60 mmHg) were set for teaching. The clinical alert thresholds will be fixed in the protocol by the investigators before stage 2 and justified from the literature. MAP below 65 mmHg is the proposed starting point for the alert threshold T \[Salmasi 2017; Wesselink 2018\]; it is not the outcome threshold M of section 8.4, which starts at 60 mmHg; section 8.4 states why the alert and the outcome use different thresholds and durations.

### 4.1 Safety case: human error, device error and what can be claimed

This section separates what Smart-NOA's design can claim before any trial from what only data can show.

**Human error is common.** Medication errors or adverse drug events occurred in 5.3% of administrations \[Nanji 2016\]. Earlier self-report work found one reported drug administration error per 133 anesthetics \[Webster 2001\], and human error was involved in 82% of preventable incidents \[Cooper 1978\].

**Device error is also real, but it is counted differently.**

- FDA received about 56,000 adverse event reports associated with infusion pumps from 2005 to 2009, and firms conducted 87 pump recalls in the same period. FDA's letter to manufacturers linked many of the problems to design deficiencies \[FDA 2010\].
- The Joint Commission reviewed 98 alarm-related sentinel events from January 2009 to June 2012, 80 of them deaths. The factors counted in its database were an absent or inadequate alarm system (30), improper settings (21), signals not audible in all areas (25) and signals inappropriately turned off (36). Alarm fatigue appears in the alert's separate list of other contributing factors, where it is described as "the most common contributing factor"; no count is attached to it \[Joint Commission 2013\].
- Both are counts from voluntary reporting with no denominator. Neither source supports a rate per case, so the human and device figures cannot be compared directly, and no claim that one is "safer" than the other by a given margin can be made from them.

**Where a fault can reach the patient, by type of system.**

| System type | How a fault reaches the patient | Worst credible failure | Can the logic be checked independently? |
| --- | --- | --- | --- |
| Usual care (clinician and monitor) | Directly, through the clinician's action | Wrong drug or dose; a missed event | Not applicable |
| Closed-loop drug delivery | Directly, through the controller changing delivery, unless a clinician intervenes | Under- or overdose from a sensor or software fault | Depends on the maker |
| Proprietary prediction alert | Only through a clinician acting on a false alert, or missing an event after trusting the display | False or missed alert; alarm fatigue | Depends on what the maker publishes |
| Smart-NOA | Only through a clinician acting on a false alert, or missing an event after trusting the display | False or missed alert; alarm fatigue | Yes: rules are short, deterministic and published |

Smart-NOA's advantage is architectural. It shares the advisory category with prediction alerts but has fewer hidden parts: every rule can be read, tested exhaustively and traced to a source. That makes it easier to verify, not proven safer. Whether patients are safer with it than with usual care is a stage 4 question.

The second channel deserves one more caution. It has hardware independence and implementation independence (separately written code on a separate board), but not independence of clinical requirements: both channels are built from the same specification and read the same inputs. It can catch an implementation fault. It cannot tell whether the clinical rule itself is right; only the clinical review and the trial can.

**Safety case.** Before any trial, the defensible claim is that Smart-NOA adds no path to harm that bypasses the clinician. It is argued over the four ways an advisory display could contribute to harm:

| Sub-claim | What it means | Evidence, and the stage that supplies it |
| --- | --- | --- |
| 1. Cannot act | No write path to any pump or machine; receive-only wiring | Stage 1 interface and wiring tests |
| 2. Fails visibly | Bad or old data shows "advice unavailable"; the watchdog and second channel blank advice | Stage 1 fault injection |
| 3. Low alert load | Alert budget capped; lower 95% bound of PPV at or above 50% and no more than 2 alerts per case-hour before any display | Stage 2 shadow-mode gate |
| 4. Monitor first | Never silences or changes monitor alarms; never shows "all clear" | Stage 3 usability scenarios |

Not claimed before stage 4: that patients are safer with Smart-NOA than with usual care.

**Claims register.** Each claim is tied to the mechanism behind it, the test that would prove it and its status on 10 December 2026. Five claims are about the device and can be tested before any patient is enrolled; the sixth is about patients, and no test before stage 4 can support it.

| Claim | Sub-claim | Mechanism | Proof | Status |
| --- | --- | --- | --- | --- |
| C1. Cannot act on the patient | 1 | No actuation code; receive-only wiring or read-request proxy (Figure E2); anesthesia machine not connected (Figure E1) | Continuity, proxy and bypass tests (build B2); no-write-path test (stage 1a) | Designed, not built. The simulator gives no evidence here: it sets simulated infusions to zero, which the product will never do. |
| C2. Fails visibly, never silently | 2 | Signal-validity checks (section 5A.4); latched alerts (Figure E4); watchdog, blanking relay and separate panel (Figure E5) | Fault injection (build B3); blanking tests (builds B2 and B5) | Validity and latching logic shown in software (table below). Hardware designed, not built. |
| C3. Rules do what the specification says | 2 | Short deterministic state machines; independent second channel (Figure E5) | Simulator tests as oracle; model checking (build B0) | Simulator logic shown in software (table below). Product code and model checking not yet done. |
| C4. Alert load stays low | 3 | Alert budget and hourly cap; gate 3 limits | Stage 2 shadow mode: lower 95% bound of PPV at or above 50%, no more than 2 alerts per case-hour | Not measurable before stage 2. VitalDB replay (build B0) gives a first estimate. |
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
| Unrecognized infusion effect | Drug-context hemodynamic alert | Needs infusion rates (section 8.4) |
| Sensor artifact or stale data | Signal-validity layer; watchdog | Can suppress a true alert; the monitor's own alarms remain |
| Rule or software fault | Replay tests; independent second channel (below) | Common-mode errors in the shared specification |

**Engineering commitments that would set Smart-NOA apart on safety.** None of these needs clinical data, and all are tested in stage 1.

1. **Hardware-enforced read-only path.** "No actuation" becomes a property of the wiring, not only of software settings. Where a device pushes data, the transmit line toward the device is not connected. Where its export protocol needs requests (polling), an allowlist proxy passes only the documented read requests.
2. **Independent second channel.** A separate small processor, running separately written code, recomputes the high-priority rules from the same inputs and blanks the advice area if the two disagree. This follows the diverse-redundancy pattern of safety-critical control systems.
3. **Exhaustive rule verification.** Because the rules are short deterministic state machines, they can be checked over every input combination by model checking, with full condition coverage in unit tests. This is not possible in the same way for a learned model.
4. **Explainable alerts.** Each alert names the rule, the values that triggered it and the provenance label of each threshold (FDA label, guideline or author estimate).
5. **A hard alert budget.** The software caps medium- and high-priority alerts per case-hour at the stage 2 limit and logs any alert it suppresses under the cap.
6. **Barcode-scanned dose entry (optional).** Scanning the syringe label replaces typing. In a randomized evaluation of a multimodal system with barcode verification, the composite of recording and administration errors was lower with the system (9.1 versus 11.6 per 100 administrations, P = 0.045), and most errors were recording errors. The administration-error comparison alone did not reach significance. Within the intervention arm, administration errors were lower in cases where the anesthetist both scanned the label before each administration and kept the voice prompt switched on (6.0 versus 9.7 per 100, P = 0.004); the authors present that as a non-randomised comparison by compliance, not a randomized contrast \[Merry 2011\].
7. **An open safety case.** The hazard log, rule set, test suite, VitalDB replay results and stage 2 alert performance are published, so the safety argument can be checked by others.

The parts these need are added to the per-operating-room list in section 5.

**Requirements traceability.** Each safety requirement is traced from its hazard to the test that verifies it and the evidence that will be filed. This is the index of the design history file (section 6); the full matrix, one row per numbered requirement, is written in build B0.

| ID | Hazard (section 4) | Requirement | Verification | Acceptance | Evidence |
| --- | --- | --- | --- | --- | --- |
| SAF-001 | Unauthorized actuation | No write path to any device (Figures E1, E2) | Continuity, allowlist, bypass and polling tests (build B2); no-write-path test (stage 1a) | No command of any kind reaches a device from any software layer | B2 and stage 1a test reports |
| SAF-002 | Stale advice | Independent watchdog and normally-blank relay (Figure E5) | Fault injection: stall each module, hold and cut each pulse line (builds B2, B3, B5) | Display blanks and the panel lights within 3 s | Fault-injection reports |
| SAF-003 | Invalid measurement passes | Validity checks in fixed order; UNAVAILABLE never feeds a rule (section 5A.4) | Boundary tests; model checking (build B0); fault injection (build B3) | No path from UNAVAILABLE to an alert without VALID data | B0 verification report; B3 report |
| SAF-004 | Rule executes wrongly | Rules as short deterministic state machines (Figure E4) | Simulator tests as oracle; model checking; replay against adjudication (stage 1b) | Identical decisions to the oracle; no unreachable state; replay sensitivity and PPV with CIs | B0 report; stage 1b report |
| SAF-005 | Common-mode software fault | Independent second channel (Figure E5) | Make the channels disagree (build B2); diverse-implementation review | Disagreement longer than W blanks advice; code provenance documented | B2 report; design review record |
| SAF-006 | Real event hidden as artifact | Sudden-drop suppression capped at 30 s, and the hold pauses rather than resets the duration timer (section 5A.4) | Replay on labeled fast falls (stage 1b); stage 1a hold test; fault injection | Every labeled true fall reaches the rules within the cap, and no hold resets a running timer | Stage 1a and 1b reports |
| SAF-007 | Missed event (false negative) | Validity layer shows unavailability; monitor alarms unchanged; sensitivity gate | Stage 1b replay; stage 2 adjudication | Gate 3 sensitivity floor met on the lower confidence bound | Stage 2 report |
| SAF-008 | Alarm fatigue | Alert budget and hourly cap | Stage 2 shadow mode | PPV and alert-rate gates met | Stage 2 report |
| SAF-009 | Unknown infusion read as absent | UNKNOWN infusion state (Figure E4); drug-context rules show "drug context unavailable" | Unit tests; model checking (build B0) | No drug-context alert or event is computed from UNKNOWN status | B0 report |
| SAF-010 | Wrong patient or room | Case-start binding shown on screen; mismatch blocks advice | Stage 1 tests; stage 3 scenario 5 | Advice blocked on any mismatch | Test and usability reports |
| SAF-011 | Over-reliance on the display | No "all clear"; advisory wording; seeded misses | Stage 3 scenario 7 | Clinicians detect the seeded miss from the monitor | Usability report |
| SAF-012 | Electrical or network interference | ME-system isolation; vendor polling limits | Electrical safety test; polling measurement (build B2) | Within IEC 60601-1 limits; polling at or below the documented rate | Biomedical engineering sign-off |
| SAF-013 | Real event hidden by intermittent data gaps | Gap-bridging rule for the duration timer (Figure E4): gaps shorter than G pause the timer, gaps of G or longer reset it, except a sudden-drop hold, which pauses it for the hold (SAF-006) | Unit tests; model checking (build B0); fault injection with flickering validity and infusion status around G (build B3); stage 1a intermittent-input and sudden-drop tests | Timer survives every gap shorter than G and resets at every gap of G or longer that is not a sudden-drop hold; no alert from a condition that was false on either side of a bridged gap | Test reports; model-checking report |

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
   A = alert duration (60 s, section 4)       C = clear time (60 s, design value)
   R = reminder interval (5 min, design value; to be checked against IEC 60601-1-8)
   Inputs each second: invasive MAP status (VALID or UNAVAILABLE) and infusion status
   (RUNNING, NOT RUNNING or UNKNOWN), both from M2

   from NORMAL or PENDING, when MAP is UNAVAILABLE for any reason
   other than a sudden_drop hold, or infusion status is UNKNOWN,
   for G or longer (gap bridging and its exception, below)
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
              RUNNING                    v       |  before A elapses               |
                                 +---------------+                                 |
                                 |    PENDING    |                                 |
                                 | timer runs;   |                                 |
                                 | nothing shown |                                 |
                                 +-------+-------+                                 |
              condition true for A       |                                         |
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
  Gap bridging: a gap in MAP validity or infusion status shorter than G (10 s, design value)
  does not reset the PENDING timer. The timer pauses during the gap and resumes if the
  condition is still true when the input returns; the gap itself is not counted toward A.
  A gap of G or longer resets the timer and moves the rule to UNAVAILABLE. Without this rule
  an input that flickers every few seconds could keep a real A-second alert from ever being
  shown (hazard SAF-013). Exception: a sudden_drop hold does not move PENDING to UNAVAILABLE.
  The rule stays in PENDING with the timer paused for the whole hold, up to its 30 s cap,
  because a real fast fall is exactly what that hold can mask (hazard SAF-006); the parameter's
  own "advice unavailable" indicator (section 5A.4) still shows during the hold. The G clock
  starts only when a gap that is not a sudden_drop hold begins, including a gap that follows
  a hold with no VALID sample between them; the other four reasons keep G. From NORMAL a hold
  is an ordinary gap, since there is no timer to keep. Version 1.7 stated this exception
  only in this note while the transition above still read "for G or longer"; the drawn
  machine therefore reset the timer, and the stage 1a sudden-drop test would have failed
  against it. The same rule, with the same exception, is written into the offline outcome
  derivation (section 8.4).
  Every transition is written to the event log with time, values and, for touches, the user.
```

The validity checks that decide `VALID` or `UNAVAILABLE` in M2 run in a fixed order, and the first failure wins:

1. **Missing**: no value, or not a finite number.
2. **Device flag**: the device marks the value as poor quality, artifact or in calibration (for an arterial line, zeroing or flush, where the device reports it).
3. **Stale**: no new value for longer than the stale limit (5 s, design value), measured on the edge computer's monotonic clock from the time of receipt. Device time is used only for ordering and logging.
4. **Out of range**: outside plausibility limits set from the device's measurement range. The simulator's 0–300 limits are for simulation only and are not reused.
5. **Sudden drop**: a fall faster than a set rate, which in the simulator latched a hold. Here it marks the value `UNAVAILABLE` with reason `sudden_drop` until the value is stable for the stale limit, for at most 30 s (design value). After that the value is VALID again, so a real and continuing fall still reaches the rules. Version 1.6 let a hold longer than G (10 s) reset the duration timer, which could delay a real fall's alert by a further A (the 60 s alert duration of Figure E4; D is the 5-minute outcome duration of section 8.4); from version 1.7 the hold pauses the timer without resetting it, and from version 1.8 Figure E4's transitions say so: the rule stays in PENDING for the hold (Figure E4 gap bridging; section 8.4). The drop rate is set from stage 1b replay data, not taken from the simulator.

The MAP rule runs on invasive arterial pressure only. Non-invasive MAP, measured every few minutes, cannot meet the stale limit or the alert duration A (60 s) and is out of scope. Infusion status is `UNKNOWN` unless a pump read-out or a clinician entry gives the current state, and the drug-context rules then show "drug context unavailable". Low MAP without drug context is left to the patient monitor's own alarm, which this system never changes. The drug-context rules alert only while an infusion is RUNNING (Figure E4); section 8.4 states how that differs from the trial's outcome window, and why the difference is accepted.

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
- **What it cannot catch.** An error in the shared requirements specification appears in both channels, and so does an error in an input both channels share: clinician dose and infusion entries reach both only through M5, and data from polled devices passes the same proxy. That is why the rules are also checked exhaustively by model checking and against blinded adjudication in stage 1b (section 4.1). The channel detects implementation faults; it does not establish that the clinical rule is correct.

### 5A.6 Build sequence and acceptance tests

Each build starts only when the previous one has passed its tests, and each build's test record becomes part of the design history file (section 6).

**B0: replay engine (software only).**

1. Write the requirements specification for M2 to M4 from `SAFETY_DESIGN.md` and section 4, one numbered requirement per rule, threshold and state transition.
2. Re-implement M2 to M4 from that specification, not by copying simulator code.
3. Run the simulator's engine tests and Python parity cases against the new code as an oracle; investigate every difference.
4. Read recorded cases from VitalDB with its Python package (`vitaldb.load_case(caseid, track_names, interval=1)`), using the monitor tracks `Solar8000/ART_MBP`, `Solar8000/HR` and their neighbours \[Lee 2022\]. VitalDB's drug data are thinner than version 1.2 implied. By the author's count of its track list, read from the public API on 17 December 2026 (486,449 rows, against 486,451 in the Sci Data paper), pump-rate tracks (`Orchestra/*`) occur in 4,919 of 6,388 cases, `Orchestra/DEX2_RATE` in 6 cases and `Orchestra/DEX4_RATE` in 4 (10 distinct cases, 5 of them with invasive MAP), and there is no ketamine or lidocaine track of any kind. These are the author's figures, not published ones; the script in reference 47 re-runs the count and lists the case ids, and its output is reproduced in Appendix B. Ten cases cannot test a drug-context rule. Replay therefore tests the signal layer and the hemodynamic rules on real data, and tests the drug-context logic by overlaying synthetic infusion status (RUNNING, NOT RUNNING and UNKNOWN, with rate changes, overlaps and gaps) on real VitalDB hemodynamics. The overlay shows whether the rules reach the specified decision for a given infusion state; it says nothing about how often those states occur with those hemodynamics in practice. The site's own shadow-mode recordings (stage 2) are the first real drug-context data the rules meet.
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

**Why it is a device.** FDA's clinical decision support guidance excludes software from the device definition only if it meets all four criteria of section 520(o)(1)(E) of the FD&C Act \[FDA CDS guidance, 29 January 2026\]. Failing one is enough. Version 1.2 rested the argument on two criteria and quoted a time-critical sentence whose status in the guidance is uncertain; the argument now rests on Criterion 1, which is not in doubt, and the time-critical point is secondary.

- **Criterion 1 (signal acquisition).** The criterion excludes software intended to acquire, process or analyze "a pattern or signal from a signal acquisition system". The guidance interprets a pattern as "multiple, sequential, or repeated measurements of a signal or from a signal acquisition system", as distinct from "discrete, episodic, or intermittent point-in-time physiological measurements" such as vital signs taken at clinic visits (page 8). Smart-NOA reads a continuous stream of MAP and heart rate from the patient monitor at 1-second intervals and runs duration timers on it. That is a pattern from a signal acquisition system, and the software processes and analyzes it, so Criterion 1 is not met. The guidance's own examples point the same way: a function that "predicts intraoperative or in-hospital mortality based on near real-time physiologic measurements and is intended to guide immediate escalation of care" is "a device software function that would remain the focus of FDA's oversight" (page 12).
- **Criterion 4 (independent review), secondary.** The guidance says that FDA considers "the (a) level of software automation and (b) time-critical nature of the HCP's decision making" when judging whether a clinician can independently review the basis for a recommendation (page 15), and page 14 states that FDA "does not consider software functions intended for a critical, time-sensitive task or decision to meet Criterion 4". The guidance history on page 27 records a correction, dated January 2026, deleting a reference to time-critical decision-making from pages 13 and 14; it does not say which words were deleted, and the sentence quoted is in the published text. The guidance's example 11 (page 23) classes a function that analyzes patient-specific information to detect a life-threatening condition and "generate an alarm or an alert to notify an HCP" as a device function because it fails Criterion 3 or 4, "including an alarm which supports time-critical decision-making". Smart-NOA's intraoperative alerts are time-sensitive, so Criterion 4 is probably also unmet, but the paper does not depend on it.

An educational disclaimer does not change this. The determination is FDA's, and the pre-submission below asks for it.

**Investigational device rules (21 CFR 812).**

- A significant-risk device under 21 CFR 812.3(m) is one that (1) is intended as an implant and presents a potential for serious risk to the health, safety or welfare of a subject; (2) is purported or represented to be for a use in supporting or sustaining human life and presents such a potential; (3) is for a use of substantial importance in diagnosing, curing, mitigating or treating disease, or otherwise preventing impairment of human health, and presents such a potential; or (4) otherwise presents a potential for serious risk. Smart-NOA is not an implant and is not represented as life-supporting, so the question is (3) and (4): whether a read-only advisory that a clinician may act on, in a setting where the wrong action can cause serious harm, "presents a potential for serious risk". The paper's proposed answer is below, and it is a proposal.
- A significant-risk study needs an approved investigational device exemption (IDE). Under 812.30(a) the investigation may not begin until 30 days after FDA receives the application, unless FDA says it may not begin, or until FDA approves the IDE by order.
- A non-significant-risk study runs under the abbreviated requirements of 21 CFR 812.2(b), with IRB approval.
- The mechanics, under 21 CFR 812.2(b)(1)(ii): the sponsor presents the reviewing IRB with a brief explanation of why the device is not a significant-risk device, and the IRB makes the risk determination. The regulation does not say who has the last word. FDA's information sheet guidance on significant and nonsignificant risk device studies does: FDA "is the final arbiter as to whether a device study is SR or NSR and makes the determination when an IDE is submitted to FDA or if asked by the sponsor, clinical investigator, or IRB", and where FDA has already made the determination for a study, "the agency's determination is final" \[FDA SR/NSR guidance 2006\]. The sponsor proposes, the IRB decides, and FDA can overrule either way. Version 1.4 attributed the finality to the regulation itself; a source check corrected it.
- If the IRB decides that the device is significant risk, 812.66 requires it to notify the investigator and, where appropriate, the sponsor, and the sponsor may not begin the investigation except as provided in 812.30(a). Under 812.150(b)(9) the sponsor then reports the IRB's determination to FDA within 5 working days of learning of it. A significant-risk finding at the IRB therefore costs the program an IDE and the 812.30(a) clock, not only a form.
- **Proposed position, to be tested with FDA:**
  - Stage 2 (shadow mode, nothing shown to clinicians, no effect on care): the sponsor will propose a non-significant-risk rationale.
  - Stage 4 (alerts shown, no actuation, monitor alarms unchanged): the sponsor will propose a non-significant-risk rationale. The IRB makes the first determination, and FDA can be asked for a binding one. This paper does not assume the outcome.
  - Any future automated control would be significant risk.
- An FDA pre-submission (Q-Submission) before stage 2 settles this early and cheaply.

**Standards the build will be developed under.** Each has been verified by title and edition only (section 13). Naming a standard here is a commitment to work under it, not a claim of conformity; conformity is shown by the records listed under "Quality system" below.

| Standard | Covers | Application here |
| --- | --- | --- |
| ISO 14971:2019 | Risk management | Hazard analysis (section 4), kept live through all stages |
| IEC 62304:2006+A1:2015 | Software life cycle | Software safety class assigned per software item from the hazard analysis (table below), not one class for the whole system. Proposed: class C for every item whose failure could contribute to a missed, wrong or stale alert on which a clinician acts; class A for the event log. |
| IEC 60601-1 (clause 16, ME systems) | Electrical safety of the assembled system | Edge computer, isolation and display in the patient environment |
| IEC 60601-1-8:2006+A1:2012+A2:2020 | Alarm systems | Alert priorities, latching and acknowledgement (design to be checked against the standard's text) |
| IEC 62366-1:2015+A1:2020 | Usability engineering | Formative tests, then the summative test in stage 3 |
| IEC 60601-1-10:2007+A1:2013+A2:2020 | Physiologic closed-loop controllers | Not applicable to this program (no actuation). It becomes the governing standard if control is ever proposed. |
| FDA premarket cybersecurity guidance (February 2026) and FD&C Act section 524B | Cybersecurity of "cyber devices" | Threat model, software bill of materials, update and vulnerability plan |

**Proposed software safety classification by item.** IEC 62304 assigns a safety class to each software system and software item from the worst harm its failure could contribute to, before risk control by means outside the software: class A where no injury is possible, class B where non-serious injury is possible, class C where death or serious injury is possible. Version 1.1 proposed a single class B for the whole system, which is not how the standard is applied. The table maps the modules of Figure E3 to the hazards of section 4.1 and proposes a class for each; the risk management file makes the binding assignment, and the class definitions above are as commonly summarized, since the standard's text has not been opened (section 13).

| Software item (Figure E3) | Hazards (section 4.1) | Failure mode | Worst credible harm before external risk control | Proposed class |
| --- | --- | --- | --- | --- |
| M2 Validate and M3 Rules | SAF-003, SAF-004, SAF-006, SAF-007, SAF-013 | Missed, wrong or hidden event; artifact passed as real | A clinician acts on a wrong alert, or relies on a quiet display and misses an event; serious injury is credible | C |
| M3 infusion-state logic | SAF-009 | UNKNOWN read as absent or as running | Wrong drug-context advice, with the same consequence | C |
| Independent safety channel and watchdog (Figure E5) | SAF-002, SAF-005 | Fails to blank stale or disagreeing advice | Stale advice acted on; serious injury is credible | C |
| M4 Alert manager and M5 Display | SAF-008, SAF-011 | Wrong priority, alert not shown, over-reliance | Delayed response to a real event | C, unless the risk analysis shows the monitor's own alarms bound the harm, in which case B |
| M1 Acquire and the interface adapters | SAF-001, SAF-012 | A write path opened; electrical or network interference | Actuation of a device; serious injury | C, with the receive-only hardware path (Figure E2) as the primary risk control |
| Case binding (M1, M5) | SAF-010 | Wrong patient or room | Advice for the wrong patient; serious injury | C |
| M6 Event log | — | Lost or corrupted log | No direct patient harm; loss of evidence | A |

The proposal is deliberately conservative. The standard allows a lower class where the risk analysis shows that the harm is controlled by means outside the software item, such as the monitor's own alarms or the receive-only wiring; that argument is made item by item in the risk management file, and this paper does not assume it. Class C brings the standard's full life-cycle requirements, including detailed design and unit verification for every item in that class, and the build sequence in section 5A.6 is costed on that basis.

**Software provenance.** The simulator's JavaScript and Python code was tested but not developed under IEC 62304. There are two options:

- treat the interlock core as software of unknown provenance, with documented requirements and full re-verification; or
- re-implement the rule set from a written requirements specification, using the 464 existing engine tests as an oracle.

The second option is cleaner and is recommended. The simulator's tests then become independent evidence that the new implementation matches the specified rules.

**Quality system.** Design controls, document control and configuration management are needed from stage 1, under the FDA quality management system regulation (21 CFR 820, which now incorporates ISO 13485 and took effect on 2 February 2026 \[FDA QMSR 2024\]) or the institution's research-device equivalent. A university sponsor-investigator should confirm the applicable scope with its IDE office. The deliverables, each a controlled document in the design history file:

- software requirements specification (one numbered requirement per rule, threshold and transition; build B0);
- software architecture document (sections 5A.1 to 5A.5, formalized);
- requirements traceability matrix (section 4.1, completed);
- software verification and validation plan and reports (builds B0 to B5; stage 1a and 1b);
- configuration management and change-control records, with signed builds;
- defect management log;
- risk management file (ISO 14971), kept live;
- usability engineering file (IEC 62366-1);
- cybersecurity file: threat model, software bill of materials, update and vulnerability plan;
- post-deployment monitoring plan for stages 2 and 4.

**What the pre-submission is, and is not.** An FDA pre-submission is a request for feedback. It is not a clearance, an approval or a risk determination. The determinations that matter are separate: whether the software is a device (section 520(o)), the investigational risk determination (21 CFR 812, first by the IRB), whether an IDE is needed, IRB approval, and the quality-system obligations. This paper treats them separately and assumes none of their outcomes.

## 7. Verification and validation before patients

Two stages run with no patients at all. Stage 1 shows that the system does what its requirements say. Stage 3 shows that clinicians can use it safely. Stage 2 (shadow mode, section 8) sits between them because stage 3 needs real alert rates to design its scenarios.

**Stage 1a: bench and hardware-in-the-loop**

| Test | Method | Pass criterion (proposed) |
| --- | --- | --- |
| Requirements coverage | Each software requirement traced to at least one test | 100% traced; all pass |
| Rule correctness | Simulator test suite reused as an oracle on the re-implemented engine | Identical decisions on all shared cases |
| End-to-end latency | Patient simulator steps a value; time to display measured | 95th percentile at or below 5 s |
| Fault injection | Disconnects, transducer flush and zeroing, frozen values, out-of-range values, clock skew, engine stall | Every fault ends in "advice unavailable" or a correct alert; no stale advice; watchdog fires within its timeout |
| No write path | Attempted commands to pumps and machine from every software layer; malformed, out-of-sequence and oversized frames fuzzed against the inbound parser | None reaches a device; every malformed frame is dropped and logged, with no crash and no state change |
| Intermittent inputs | Validity and infusion status flickered with gaps just below and just above G, during true and false conditions | Gap-bridging rule behaves as specified: no sustained event missed, no alert from a bridged false condition, timer resets at G for every gap that is not a sudden-drop hold |
| Sudden-drop hold during a true condition | A real fall faster than the drop rate, held for 15 s and for the 30 s cap, starting before and during a PENDING period; the same hold on a false condition | Timer pauses and does not reset; the alert is shown within A (60 s) plus the hold; the false condition raises no alert |
| Endurance | 72-hour continuous run | No crash, memory growth or data loss |
| Electrical safety | ME-system leakage and earth tests | Within IEC 60601-1 limits; signed off by biomedical engineering |
| Cybersecurity | Independent penetration test of the isolated segment | No high-severity finding open |

**Stage 1b: replay of recorded cases.** The rules run on recorded surgical cases from the open VitalDB dataset (6,388 cases with high-resolution monitor data) \[Lee 2022\], and later on the site's own shadow-mode recordings.

- Adjudication follows section 8.2: two anesthesiologists, blind to the rule output, label hypotension, bradycardia and artifact episodes; a third resolves disagreements; agreement is reported as kappa.
- Outputs: for the hemodynamic rules, fidelity sensitivity, clinical sensitivity and positive predictive value against the section 8.2 reference standards, and alerts per case-hour, each with 95% confidence intervals; for the drug-context rules under the synthetic overlay (section 5A.6, B0), the share of overlay scenarios that end in the specified decision, a logic result reported without a confidence interval.
- Limit: VitalDB was not collected for this purpose. Its cases were not chosen for opioid-sparing regimens, it holds dexmedetomidine pump rates for 10 of 6,388 cases and no ketamine or lidocaine rates, so replay cannot validate the drug-context rules against real infusion data. Version 1.2 said that replay tested those rules "only for hemodynamics, not drug context"; the plain statement is that it does not test them against real drug data at all. Gate 2 therefore asks replay for hemodynamic performance and overlay logic only, and gate 3 carries drug-context sensitivity and PPV (section 12).

**Stage 3: simulation-center usability (IEC 62366-1)**

- **Formative rounds:** 5–8 clinicians per round, to fix the display before validation. They may start before gate 3 and run on both alert sets, since their purpose is the display, not the outcome.
- **Summative validation:** scripted only after gate 3, once the primary outcome is chosen (section 8.6), so that the scenarios test the alerts the trial will use. At least 15 participants per distinct user population, the minimum in FDA's human factors guidance \[FDA human factors guidance 2026\]. The groups are attending anesthesiologists, nurse anesthetists and residents, giving at least 45 participants.
- **Scenarios** (full-scale simulator with the real workstation; the summative set is fixed after gate 3 and may drop or add scenarios to match the chosen primary outcome):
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

Patients take part in two studies: a shadow-mode study of at least 150 cases (stage 2), then a multicenter randomized trial (stage 4).

**The primary research question is the drug-context one.** Does a display that recognizes heart-rate and blood-pressure events during dexmedetomidine, ketamine or lidocaine infusions improve how those events are caught and handled? No current product targets that question (section 1). General hypotension, which patient monitors already alarm on, is a secondary outcome. A general-hypotension design (section 8.5) is kept only as a fallback. It is triggered by prespecified feasibility rules (section 8.6), never by results.

The trial has a provisional planning size of **1,456 patients (728 per arm)**, assuming a control-arm event rate of 20%. No published study reports that rate for this event definition, so stage 2 measures it and the registered size is set from it (section 9.1).

**Reporting.**

- The protocols follow SPIRIT 2025, and a completed SPIRIT checklist is appended to the registered protocol.
- Reports will follow STROBE for the stage 2 observational study and CONSORT 2025 for stage 4 \[Chan 2025; von Elm 2007; Hopewell 2025\]. CONSORT 2025 integrated items from the CONSORT Harms extension, so harms are reported under it.
- The intervention is described with TIDieR, so that another site could reproduce it \[Hoffmann 2014\].
- DECIDE-AI covers early evaluation of AI-driven decision support. Smart-NOA's rules are not machine-learned, so DECIDE-AI items are used only by analogy, where they fit \[Vasey 2022\].

### 8.1 Stage 2: shadow-mode observational study

- **Design:** prospective, observational, at one site or more (a second site is added under the rule below). The system runs in the room with no display. Clinicians see nothing, and care is unchanged. No treatment effect can be estimated from stage 2, and none is computed.
- **Participants:** at least 150 consecutive eligible adults (same eligibility as stage 4). Enrollment continues until at least **60 adjudicated drug-context events** have been recorded and, for the gate 3 sensitivity and PPV criteria, at least 100 adjudicated clinically significant episodes (section 8.2) and 100 medium- or high-priority alerts, up to one cap of 600 cases across sites, of which the first site contributes at most 400; the cap can be extended once, by at most 200 cases, under section 8.6. An event is counted per patient (a patient with at least one adjudicated event counts once), which is the unit of the primary outcome; the number of episodes per patient is reported separately.
  - 150 cases estimate the proportion of cases with at least one adjudicated event to within ±8 percentage points (95% CI half-width at a proportion of 0.5).
  - Clinical sensitivity is measured against adjudicated clinically significant episodes (section 8.2), so its precision depends on the number of such episodes, not on cases or on outcome events. At a true sensitivity of 85%, the 95% Wilson interval is about 68% to 94% with 30 episodes, 74% to 92% with 60, 77% to 91% with 100 and 78% to 90% with 150. A lower bound of 80%, the floor proposed in section 12, needs about 250 episodes at a true sensitivity of 85%, or a point estimate near 90% with 100. For PPV, 100 alerts with 60 true positives give a lower bound of 50%, the proposed gate.
  - If 600 cases across sites give fewer than 60 events, the event rate is itself too low for the primary design (section 8.6, condition 2); 60 of 600 is a 10% rate, and at 10% the trial needs about 3,200 patients (section 11), so condition 3 of section 8.6 is likely to apply first.
  - Below a 15% event rate, 400 cases at one site cannot yield 60 events (60 ÷ 400 = 15%). If the rate after the first 150 cases is below 15%, a second shadow-mode site is added, so that the eligible-case rate and the event rate are both measured at more than one site before the switch rule is applied, and the first site stops at 400 cases.
  - If the first site's 400 cases yield fewer than 100 adjudicated clinically significant episodes or fewer than 100 medium- or high-priority alerts, the same second-site rule applies, and stage 2 continues at the added site until all three minimums are met or the 600-case cap is reached. Version 1.7 gave a 400-case maximum and a 600-case cap in the same bullet; the 600 is the only cap, unless stage 2 is extended once under section 8.6, which adds at most 200 cases. What happens if a minimum is still unmet at 600 is stated in section 8.6.
- **Measures**, each reported overall and by infusion agent:
  - data availability by parameter (share of case time with valid data);
  - infusion-data completeness (share of infusion time with a known RUNNING or NOT RUNNING status and a recorded rate);
  - the control event rate for the primary outcome definition and window (section 8.4), measured from the first qualifying infusion start to the end of surgery, the key input to the sample size; a rate measured over any other window does not apply to the section 9 table;
  - alerts per case-hour by priority;
  - fidelity sensitivity, clinical sensitivity and positive predictive value against the section 8.2 reference standards, each with a 95% CI;
  - missed events per case-hour;
  - detection latency (event onset to alert);
  - end-to-end latency;
  - device deficiencies;
  - how often doses entered by a research coordinator diverge from the anesthesia record;
  - how often pump read-out and manual entry disagree on infusion status or rate, and the share of infusion time that disagreement places in UNKNOWN;
  - the interval from the recorded start of the first qualifying infusion to its entry in the case report form; in stage 4 the allocation latency runs from the recorded start to the time stamp at which the randomization module returns the allocation (section 8.3), and stage 2, which has no randomization, uses the entry time stamp in its place;
  - the **pre-allocation share**: among patients with an adjudicated event, the proportion whose first event begins before that time stamp. It is a share of patients, not of episodes, because the primary outcome is counted per patient, and it is the dilution input to section 9.1;
  - recording capture (cases with a usable recording), partial loss and gap minutes per case, so that stage 4 can compare them by arm (section 9.3). For scale, the Vital Recorder development report captured 98.5% of cases (4,272 of 4,335), with partial loss in 3.4% of captured cases \[Lee 2018\].
- **Use:**
  - tests the gate 3 criteria (section 12);
  - supplies the stage 3 scenarios, the summative set being scripted after gate 3;
  - gives the inputs for the gate 3 decision on the primary outcome (section 8.6) and for the gate 4 decision on the sample size, including the allocation latency and the pre-allocation share (sections 8.3, 9.1).

### 8.2 Event adjudication

Every sensitivity, positive predictive value and outcome event in stages 1b, 2 and 4 is judged against the same adjudication process.

- **Reviewers:** two anesthesiologists review each case independently, using a written event-classification manual that is fixed before adjudication starts. They are independent of the developer and the sponsor.
- **Blinding:** reviewers are blind to the rule output in stages 1b and 2, and to allocation in stage 4.
- **Two questions per candidate episode:**
  - *Physiologically real:* is the value a true patient value, or an artifact?
  - *Clinically actionable:* would a competent anesthesiologist reassess or act?
  - A low reading can be real without needing action. The gate 3 PPV is computed against real events, and PPV against actionable events is reported beside it.
- **Reference standards for sensitivity and PPV.** The alert condition and the outcome event are different things, and version 1.2 did not say which one sensitivity and PPV are measured against. The hemodynamic rule fires when MAP is below the alert threshold T (65 mmHg proposed) or heart rate below its alert threshold for the alert duration A of 60 seconds (section 4, Figure E4); the primary outcome is MAP below M or heart rate below H for D minutes (section 8.4), with M and H set by the investigators and D of 5 minutes proposed. Versions 1.2 to 1.8 measured sensitivity against adjudicated episodes of the alert condition, that is, against episodes defined by the same T and A the rule uses. That comparison is circular: it tests whether the engine applies its own definition, which the stage 1b replay already tests (section 7), and a rule that fires on every threshold crossing scores 100% on it whatever its clinical worth. From version 1.9 two sensitivities are reported in stages 1b and 2.
  - *Fidelity sensitivity:* the share of threshold-defined episodes (MAP below T, or heart rate below its threshold, for A or longer, derived offline from the recorded waveform with the section 8.4 artifact filter) for which a high-priority alert was raised. It tests the engine and the live pipeline against the offline derivation and is expected to be near 100%; a shortfall is an engineering defect, not a clinical finding.
  - *Clinical sensitivity:* the share of adjudicated clinically significant hypotension or bradycardia episodes for which a high-priority alert was raised. Adjudicators label these episodes from the full record, blind to the rule output and without being told T, the heart-rate threshold or A. The labelling criterion is written into the adjudication manual before stage 2 and is owned by the clinical investigators, not the developer. This paper proposes as the starting criterion an episode that a competent anesthesiologist, seeing the record, would reassess or treat, for the investigators to confirm or change. An alert at 60 seconds for an episode that resolves at 3 minutes is a true positive for either metric if the episode meets that metric's definition, and is not an outcome event.
  - The gate 3 floor of 80% applies to clinical sensitivity. Fidelity sensitivity is reported beside it with its own confidence interval and no floor, because it is a test the engine passes or fails, not a clinical judgment (section 12). PPV is measured against adjudicated episodes that are physiologically real, with PPV against actionable episodes beside it. The share of adjudicated D-minute outcome events preceded by an alert is reported separately as event sensitivity. Gate 3 requires at least 100 adjudicated clinically significant episodes and 100 medium- or high-priority alerts before the floors are judged (sections 8.1, 12).
- **Line handling.** Arterial-line flushes, blood sampling and transducer re-zeroing produce low-pressure artifacts that look like hypotension, and an alert may make the intervention arm handle the line differently, for example by checking the transducer after an alert. In stages 2 and 4 every flush, sample and re-zeroing is logged with a time stamp, from the anesthesia record or by the coordinator, in both arms. Adjudicators review candidate episodes blind to arm, with the waveform where it is recorded, and the artifact filter's agreement with their labels is reported. Section 9.3 adds a sensitivity analysis that excludes events starting within 2 minutes of a logged line event, and the rate of logged line events per window-hour is reported by arm.
- **Disagreement and agreement:**
  - A third reviewer resolves disagreements.
  - Agreement before resolution is reported as Cohen's kappa with a 95% CI.
  - If kappa falls below the level set in the manual, the manual is revised and a sample of cases is re-adjudicated before gate 3.

### 8.3 Stage 4: common design

**Design.**

- Multicenter, parallel-group, 1:1, superiority. The number of sites is set from the eligible-case rate measured in stage 2.
- **Randomization at the start of the first qualifying infusion.** Consented patients are enrolled before surgery, but a patient is randomized only when the first qualifying infusion (dexmedetomidine, ketamine or lidocaine) is started. The start time is the pump's recorded start, or the entered start time where there is no pump read-out; the research coordinator enters it in the electronic case report form at once, and the randomization module returns the allocation and activates or withholds the display. The outcome window (section 8.4) opens at the recorded start time, not at the moment of allocation, so the question in section 8.4 and the window agree. The interval from the recorded start to the time stamp at which the randomization module returns the allocation, the allocation latency, is logged and reported as a process measure, with a target of 2 minutes or less and a limit equal to D (5 minutes, section 8.4): a site whose median latency exceeds the target in any month is retrained, and a case whose latency exceeds the limit is recorded as a protocol deviation and kept in the primary analysis. Events in that interval are inside the window in both arms, and no display can have influenced them because none was active; they therefore dilute the effect toward the null; the pre-allocation share defined in section 8.1 measures this, and section 9.1 states how the sample size accounts for it. Until allocation the display is blank in every room and the system runs in shadow mode for every patient. Consented patients in whom no qualifying infusion is started during surgery are never randomized; they are reported as screen failures, with the reason, in the trial flow diagram. Version 1.2 left the timing of randomization unstated, described the display as active for the whole case and excluded never-infused patients from the analysis population. A general hypotension alert shown before any infusion was started could in principle have changed whether one was started, so that exclusion was a selection after randomization. The review was right. Randomizing at infusion start removes the question: every randomized patient has an outcome window (section 8.4) and is in the primary analysis (section 9.3).
- Randomization is stratified by site, ASA class (I–II versus III–IV) and whether the agent started at randomization is dexmedetomidine. Dexmedetomidine carries the bradycardia signal in POFA \[Beloeil 2021\].
- Allocation is concealed through the electronic case report form's randomization module.
- Clinicians cannot be blinded. Outcomes are derived offline, after each case, from the archived monitor and infusion record by code that the trial statistician's team (section 9.3) writes from the written event definition, frozen and hashed before the first patient is randomized and written without reuse of the rule engine's code. The rule engine's own event log is not the outcome source: its agreement with the offline derivation is reported as a device-performance result. Candidate events are checked by blinded adjudication (section 8.2). The analysts are blinded to allocation.

**Unit of randomization: individual patients.** Version 1.5 left a choice between individual patients, operating rooms and clinicians to gate 4. The choice was not open. Allocation is executed at the start of the first qualifying infusion, an event that happens to one patient; a room- or clinician-level cluster would need its allocation fixed before any patient's infusion is started, which reopens the selection problem that version 1.3 closed, or would hold every patient of that room or clinician in one arm for the whole trial, a different design that this paper does not propose. The trial randomizes individual patients, and the cluster option is withdrawn. The cost is contamination: the same clinicians work in both arms and may learn from the alerts, and drug-specific advice is easier to learn than a general hypotension alert, so the bias toward no effect is larger in the primary design than it would be in the fallback. It is handled as a limitation, not removed. Each case records the attending anesthesiologist (coded) and that clinician's prior count of intervention-arm cases; a prespecified secondary analysis stratifies the primary estimate by tertile of that count (section 9.3); and the report states that any learning biases the primary estimate toward the null. Intracluster correlation is no longer an input to the sample size (section 9.1).

**Participants.**

| Inclusion | Exclusion |
| --- | --- |
| Age 18 or over | Emergency surgery |
| Elective noncardiac surgery under general anesthesia, expected to last 90 min or more | Cardiac, thoracic-aortic or intracranial surgery |
| Clinically indicated arterial line (as in HYPE) | Pregnancy |
| Planned intraoperative infusion of dexmedetomidine, ketamine or lidocaine | Paced or pacemaker-dependent rhythm (HR alerts not valid) |
| Written informed consent | Enrolled in another intraoperative hemodynamic trial |

**Arms.**

- **Intervention:** the advisory display is active from randomization, at the start of the first qualifying infusion, to the end of surgery. It is read-only. It shows the event, which infusions are running and their rates, and the relevant warning from the drug's FDA label. It does not recommend a drug, a dose or a rate change.
- **Control:** usual care. The same system runs in shadow mode with no display, so both arms are measured in the same way.
- **Both arms:**
  - the institutional MAP target (at least 65 mmHg) and the usual monitor alarms;
  - each site's written response guideline for drug-context events, for example: review the infusion rate when heart rate falls below the threshold.
- **Why a guideline in both arms:** all three prior hypotension-alert trials paired alerts with a treatment protocol or algorithm, so they could not tell the alert's effect from the protocol's \[Wijnberge 2020; Maheshwari 2020; Ripollés-Melchor 2025\]. With the guideline in both arms, this trial tests whether the display gets the guideline used, not the guideline itself.

**Safety oversight and stopping.**

- An independent data and safety monitoring board (DSMB) reviews the safety outcomes (section 8.7) after 25% and 50% of enrollment.
- Prespecified stopping triggers:
  - any serious adverse event that the DSMB judges probably caused by the device or by a response to a false alert;
  - a safety-outcome imbalance beyond the DSMB charter's boundary;
  - an alert burden in the intervention arm above the charter's ceiling (proposed: a running mean above 2 medium- or high-priority alerts per case-hour, the gate 3 limit, over any 50 consecutive cases at a site), which pauses the display at that site pending review of the rule configuration.
- There is no early stopping for efficacy. The trial is sized to estimate an effect, not to stop early.

### 8.4 Primary design: drug-context events

**Question.** In adults receiving a dexmedetomidine, ketamine or lidocaine infusion during surgery, does the drug-context advisory display reduce sustained hemodynamic events from the start of the infusion to the end of surgery, compared with usual care?

**Primary event definition.** At least one period lasting D minutes or more inside the outcome window, with either:

- heart rate below H, or
- invasive MAP below M,

after the prespecified artifact filter. The outcome is yes or no per patient.

**Artifact filter.** The filter is the five validity checks of section 5A.4 (missing, device flag, stale, out of range, sudden drop), with the same design values (5 s stale limit; sudden-drop hold of at most 30 s), re-implemented in the offline derivation from the written definitions and not from the rule engine's code. A sample that fails any check is treated as a gap and falls under the gap rule below, with the sudden-drop exception stated there. The drop rate and the plausibility limits are the values fixed from stage 1b replay (section 5A.4); those values and the filter code's hash are recorded at gate 4 (section 12). Logged arterial-line events (section 8.2) are not removed by the filter in the primary analysis; the section 9.3 sensitivity analysis removes events that start within 2 minutes of one. Stage 2 reports the share of samples each check removes, by parameter, and stage 4 reports it by arm, since an alert can change how the intervention arm handles the line.

**Outcome window.** The window opens at the recorded start of the first qualifying infusion (dexmedetomidine, ketamine or lidocaine), from pump read-out or entry, which is also the time stamp at which randomization is executed (section 8.3), and closes at the end of surgery. Once open it is fixed: it does not shorten if an infusion is later reduced, paused or stopped. This is a treatment-policy strategy for infusion changes. Version 1.1 counted events only while the infusion was RUNNING, and the hostile review pointed out the flaw: the display can lead a clinician to stop the infusion, so the intervention could remove at-risk time from its own denominator and look better by stopping treatment. With a fixed window, a patient whose infusion is stopped after an alert and who then has sustained hypotension is still an event. Because randomization is executed at the same time stamp at which the window opens, every randomized patient has a window and is in the primary analysis population (section 9.3), and no patient is excluded after randomization. Infusion stops, pauses and reductions after an alert are secondary and safety outcomes (section 8.7).

- **The starting values are not clinical thresholds.** H = 48 bpm and M = 60 mmHg are the simulator's teaching values, and D = 5 minutes is a design choice, not a published standard.
- **Why the alert and the outcome differ.** The alert threshold T (65 mmHg proposed, section 4) and the alert duration A (60 s, Figure E4) are set so that an alert comes before an outcome event, not at it. T sits above M and A is shorter than D, so a fall that will become an event crosses T before it crosses M and is shown after 60 s rather than after 5 minutes. The outcome uses the lower threshold and the longer duration because it is meant to count hypotension severe and sustained enough to matter to the trial, not every excursion a display should warn about. Version 1.3 to 1.9 said that section 8.2 explained this; section 8.2 only defines the two pairs and measures the display against both. The investigators fix T and the heart-rate alert threshold together with H, M and D before stage 2 (section 4 and this section); A stays at 60 s unless they change it, and the two pairs are reviewed as one design choice.
- **The clinical investigators set H, M and D before stage 2 starts.** They do so through tier 1 of the clinical review and the steering committee (section 10), so that stage 2 measures the event rate for the definition the trial will use. At the same time they name a short candidate set of alternative values (for example H of 45 or 50 bpm, M of 55 or 65 mmHg, D of 3 or 10 minutes), fixed before stage 2 starts. At gate 3 they may replace the primary definition once with one from that set, on blinded stage 2 nuisance data only (event rate, adjudication agreement, artifact burden), never on any comparison. Stage 2 has no intervention arm, so no effect estimate exists to steer the choice; the restriction is there so that the choice cannot later be mistaken for one. If the definition changes, the stage 2 cases are re-adjudicated under the new definition before the sample size is set, and the change and its reason are filed with the registration.
- **The developer does not set these values.**

**Event rules.**

- **At-risk time** is the outcome window above, whatever the infusion's status at the time of the event. Version 1.1 defined it as RUNNING time; that definition was dropped because the display can change infusion status. Time with an infusion RUNNING, and events during RUNNING time, are reported as secondary outcomes. The display rule is different by design: Figure E4 alerts only while an infusion is RUNNING, because the advice concerns the running drug, whereas the outcome counts events at any status inside the window. An event that begins after a clinician stops the infusion in response to an alert therefore counts against the intervention arm although its display was silent by then. Under the treatment-policy estimand those events are part of the intervention's effect, not a bias: the display cannot prevent them directly, and whether stopping an infusion raises or lowers later events is unknown, so this paper states no direction. Version 1.6 called the mismatch a bias toward the null; that was asserted, not shown. The mismatch is accepted as the price of a denominator the intervention cannot shorten. Events are reported by infusion status at onset (RUNNING, NOT RUNNING or UNKNOWN) and by arm as a secondary breakdown; a display that also alerted after a stop would be a different intervention and is not proposed.
- **UNKNOWN status** is never counted as "not running". For the primary outcome, unknown time stays inside the window. It is counted against infusion-data completeness, with a minimum set at gate 3, and it is excluded from the secondary RUNNING-time analyses.
- **Overlapping infusions:** an event is attributed to every agent that had been started before it. Analyses by agent use any exposure to that agent.
- **Gaps:** a gap in valid MAP or heart rate shorter than G (10 s, design value, section 5A.4) does not break a period; the gap is not counted toward D. A gap of G or longer ends the period, with one exception: samples the artifact filter removes under the sudden-drop check pause the period without ending it for the whole hold, up to its 30 s cap, because that check can hold a real fast fall for longer than G, and version 1.6 would have reset the period when it did (section 5A.4). The same rule and exception are written into the offline outcome-derivation code (section 8.3), and the rule engine's handling of both is tested in stage 1a.

**Outcomes.**

| Type | Outcome | Measure |
| --- | --- | --- |
| **Primary** | Sustained drug-context event | As defined above; yes or no per patient |
| Key secondary | Components | Sustained bradycardia and sustained hypotension inside the outcome window, each analyzed separately |
| Secondary | Events during RUNNING time | The version 1.1 definition: events while an infusion's status is RUNNING, with RUNNING time as the denominator; reported beside the primary so that the two can be compared |
| Secondary | Events by infusion status at onset | Primary events split by whether an infusion was RUNNING, NOT RUNNING or UNKNOWN at event onset, by arm; the share that follow an alert-driven stop in the intervention arm is reported (section 8.4) |
| Secondary | Infusion changes | An infusion stopped, paused or reduced within 15 minutes of an alert (intervention arm) or of an event onset (both arms); also a safety outcome (section 8.7) |
| Secondary | Co-interventions | Vasopressor dose (norepinephrine-equivalent), fluid volume, anticholinergic doses and infusion rate changes per window-hour, by arm. These are the routes by which an alert changes care, and a difference in them is expected, not a bias |
| Secondary | Time to response | Minutes from event onset to the first documented response (infusion change, drug given or charted assessment), both arms |
| Secondary | Time to acknowledgement | Minutes from alert to acknowledgement (intervention arm only; a process measure) |
| Secondary | Brief severe events | Deeper thresholds held for a shorter time; values set by the clinical review |
| Secondary | Recurrent events | Episodes per window-hour (the primary counts a patient once; this counts episodes) |
| Secondary | Baseline-relative events | Fall from the pre-induction baseline, following the relative definitions in Salmasi 2017; thresholds set by the clinical review |
| Secondary | Appropriate intervention | Share of events with an adjudicated appropriate response |
| Secondary | General hypotension | TWA of MAP below 65 mmHg (definition in section 8.5) |
| Secondary | Data quality | Infusion-data completeness; alert PPV against the section 8.2 reference standard; alerts per case-hour; recording capture, partial loss and gap minutes by arm; pump read-out versus entered-value disagreement rate |
| Safety | See section 8.7 | |

Results are reported by infusion agent as prespecified subgroups. The three drugs act differently, and a composite can hide that.

**Sample size.** The primary outcome is binary. The size depends almost entirely on the control-arm event rate, which stage 2 measures directly.

The table shows total patients for:

- 90% power and two-sided α = 0.05;
- a one-third relative reduction. No prior trial has tested a drug-context advisory, so this is an assumption;
- 10% loss;
- the two-proportion formula with pooled variance under the null hypothesis and no continuity correction;
- each arm rounded up to a whole patient after the loss inflation, then doubled. Rounding the total once instead gives one patient fewer in four of the five rows.

The unpooled form gives totals up to 8 patients lower (3,200; 2,032; 1,448; 1,098; 698).

| Control-arm event rate | Intervention-arm rate | Total patients |
| --- | --- | --- |
| 10% | 6.7% | 3,206 |
| 15% | 10% | 2,040 |
| 20% (planning value) | 13.3% | 1,456 |
| 25% | 16.7% | 1,106 |
| 35% | 23.3% | 706 |

These are scenarios, not estimates. At a rate near 10% the trial needs about 3,200 patients, which is why section 8.6 keeps a fallback.

**Limits.**

- The primary outcome is a physiological surrogate, not a patient outcome.
- The design depends on infusion data. Manual entry is the weak point named in section 11; pump integration would remove it but adds a device interface.
- Fewer patients receive these infusions than have arterial lines, so recruitment is slower per site.

### 8.5 Fallback design: general hypotension

This design is used only if a rule in section 8.6 is triggered. Participants, arms, randomization and oversight are as in section 8.3.

**Primary outcome: time-weighted average of MAP below 65 mmHg (TWA65), in mmHg.**

> **TWA65 = (1 ÷ T) × Σ max(0, 65 − MAP(t)) × Δt**

- The sum runs over valid invasive MAP samples t, each of duration Δt.
- T is the duration of observation in minutes: the time, from induction to the end of surgery, over which invasive MAP was recorded. This adopts the formula in the published protocol of the Maheshwari trial, which states that its area under the curve equals TWA-MAP multiplied by the duration of observation \[Maheshwari 2019\]; the protocol does not define the duration of observation further, and taking it as the monitored time is the author's choice, not the protocol's. Version 1.1 used the HYPE denominator, depth below 65 mmHg multiplied by time below it, divided by the total duration of the operation \[Wijnberge 2020\]. It is changed so that the outcome definition and the variance borrowed for the planning size (section 9.2) come from the same trial.
- Samples removed by the prespecified artifact filter add nothing to the sum but stay in T. Time in which no MAP was recorded at all is not in T; each case's unrecorded time is reported, and the unrecorded fraction of the operation is compared by arm, because a display could change how a line is handled. The registration states in the outcome definition that T depends on recording.
- Cases whose observed share of the operation falls below a threshold fixed in the analysis plan are excluded from the per-protocol analysis.
- Sensitivity analyses use total operation time, induction to end of surgery, as T (the HYPE denominator), and multiple imputation for the unrecorded segments.
- A further sensitivity analysis removes MAP samples within 2 minutes of a logged arterial-line flush, blood draw or re-zeroing (section 8.2) from the sum and from T.
- **Residual check before registration.** The protocol fixes the denominator, and the main report's abstract gives the control-arm distribution used for σ \[Maheshwari 2020\]. Whether the published analysis applied the protocol definition unchanged can be confirmed only in the full report, which was not reachable from the drafting environment (section 13).

| Type | Outcome | Measure |
| --- | --- | --- |
| **Primary** | Intraoperative hypotension | TWA65 as defined above |
| Secondary | Hypotension exposure | Any MAP below 65 mmHg (yes or no); total minutes below 65 mmHg; TWA below 60 mmHg |
| Secondary | Drug-context events | The section 8.4 primary outcome |
| Secondary | Bradycardia | Episodes below the protocol HR threshold; treatment given for bradycardia |
| Secondary | Response time | Minutes from event onset to the first documented response |
| Secondary | Process | Antibiotic given in the window; redose given when due |
| Secondary | Alert performance | Alerts per case-hour; positive predictive value; acknowledgement times |
| Exploratory (underpowered) | Organ injury | Acute kidney injury (KDIGO creatinine criteria, 7 days); myocardial injury where troponin is measured; 30-day mortality |
| Safety | See section 8.7 | |

### 8.6 Prespecified rule for choosing the primary outcome

The primary design is section 8.4. The steering committee decides at gate 3, before anything is shown to a clinician and before the stage 3 summative scenarios are scripted, whether to switch to the fallback in section 8.5. Version 1.2 placed the decision at gate 4, which was inconsistent: condition 4 below is a gate 3 result, the stage 3 usability scenarios depend on which alerts the trial tests, and the sample size cannot be set until the outcome is known. The committee switches only if one or more of these conditions holds:

1. infusion rates or status are known for less than 90% of infusion time in stage 2;
2. 600 stage 2 cases across sites give fewer than 60 adjudicated drug-context events;
3. the measured control event rate gives a required size the program cannot fund and finish within 30 months;
4. drug-context alerts fail the gate 3 sensitivity or PPV criteria while general-hypotension alerts pass them;
5. the clinical investigators cannot agree a valid event definition.

If the 600-case cap is reached with 60 events recorded but fewer than 100 adjudicated clinically significant episodes or fewer than 100 medium- or high-priority alerts, the sensitivity and PPV criteria are not judged on fewer. The steering committee then either extends stage 2 once, by a number of cases of at most 200 that it fixes and records before the extension starts, so that stage 2 never exceeds 800 cases, or stops the program; it does not switch to the fallback on that ground alone, because the fallback's own alerts would need the same minimums. The choice and its reasons are recorded at gate 3. The 200 is a design value, chosen so that the extension cannot become open-ended enrollment: a minimum still unmet at 800 cases means an episode or alert rate below one in eight cases, and the committee decides on that rate, not on more enrollment. Version 1.8 wrote "the 600 is the only cap" in section 8.1 and an unbounded extension here; both now say the same thing.

Selection of the primary outcome is based only on these feasibility, data-quality, clinical-validity and statistical criteria. Stage 2 shows no alerts to clinicians, so it gives no treatment-effect estimate, and none is computed. The decision, the data behind it and the reasons are documented at gate 3 and filed with the trial registration before the first patient is randomized. Gate 4 confirms the decision and does not reopen it. The trial is registered with one primary outcome.

### 8.7 Safety outcomes (both designs)

An alert that leads to an unnecessary intervention is counted as a safety event even when the patient comes to no harm.

**Adverse events of special interest.** Severe bradycardia and asystole are adverse events of special interest in both arms, because POFA was stopped early after five severe bradycardias in its dexmedetomidine-based arm \[Beloeil 2021\]. Proposed definitions, for the clinical investigators to set: heart rate below 40 bpm for more than one minute, or any bradycardia treated with atropine, glycopyrrolate, epinephrine or pacing; and asystole of any duration. Sites report them to the sponsor's safety lead within 24 hours, and the DSMB sees them by arm and by infusion agent at every meeting and on request.

**Reporting under 21 CFR 812.** An unanticipated adverse device effect is any serious adverse effect on health or safety, or any life-threatening problem or death, caused by or associated with the device and not previously identified in nature, severity or degree of incidence in the investigational plan, or any other unanticipated serious problem that relates to the rights, safety or welfare of subjects (21 CFR 812.3(s)). The investigator reports one to the sponsor and the reviewing IRB as soon as possible and within 10 working days of first learning of it (812.150(a)(1)). The sponsor evaluates it immediately (812.46(b)(1)) and reports the evaluation to FDA, all reviewing IRBs and participating investigators within 10 working days of first notice (812.150(b)(1)). If the sponsor finds that the effect presents an unreasonable risk, it terminates the affected investigation within 5 working days of that finding and within 15 working days of first notice (812.46(b)(2)). These duties apply under the abbreviated requirements as well: 812.2(b)(1)(iv) to (vi) carry 812.46 and the relevant parts of 812.150 into non-significant-risk studies. Whether an alert-driven clinical action that harms a patient is "associated with" the device is decided case by case by the site investigator and the DSMB, and the trial's safety manual says in advance that it is presumed to be until shown otherwise.

**Harm boundary (example).** The DSMB charter fixes the rule before the first patient; the form below is an example, not the rule. Enrollment pauses for DSMB review if, at any interim look, the posterior probability that the rate of adverse events of special interest is higher in the intervention arm exceeds 0.90 under a neutral prior, or if any death or asystole is adjudicated as probably related to an action taken because of an alert. The charter also names the rate of adjudicated unnecessary interventions above which the display is suspended at a site pending review.

| Domain | Measure |
| --- | --- |
| Serious adverse events | All serious adverse events, with the DSMB's causality assessment |
| Adverse events of special interest | Severe bradycardia and asystole as defined above, by arm and by infusion agent, reported within 24 hours |
| Hypertension after a vasopressor | MAP above 110 mmHg within 10 minutes of a vasopressor, with magnitude and duration |
| Tachycardia after an anticholinergic | HR above 120 bpm within 10 minutes of an anticholinergic, with magnitude and duration |
| Infusion-related harm | An infusion stopped, paused or reduced within 15 minutes of an alert (secondary outcome, section 8.4); additional opioid or anesthetic within 15 minutes of an infusion being reduced or stopped; unnecessary reduction or interruption (adjudicated) |
| Medication-related harm | A drug given after an alert later adjudicated false |
| Alert-related harm | Delayed or inappropriate response after an alert (adjudicated) |
| Device-related harm | Incorrect, missed or stale alerts; display blanking episodes; device deficiencies |
| Workflow harm | Distraction or interference with monitoring, from a short post-case clinician questionnaire |

## 9. Statistical analysis plan and sample size

The provisional planning size is **1,456 patients (728 per arm)** for the primary design (section 8.4), at a control-arm event rate of 20%. That rate is a scenario, not an estimate: no published study reports it for this event definition, and stage 2 measures it over the same window, from the first infusion start to the end of surgery (section 8.1). The size is therefore a budgeting figure. The registered size is set from stage 2 data before registration, by the trial statistician (section 9.3), under the rules in section 9.1. The fallback design (section 8.5) has its own planning estimate in section 9.2.

### 9.1 Primary design: sample size

- **Inputs from stage 2:** the control-arm event rate for the definition the investigators fixed before stage 2, infusion-data completeness, the eligible-case rate per site, and the pre-allocation share (section 8.1).
- **Effect:** a one-third relative reduction. No prior trial has tested a drug-context advisory, so there is no effect-size evidence either way. The steering committee may set a smaller effect at gate 4 if stage 2 shows that responses to such events are already prompt.
- **Formula:** the two-proportion comparison in section 8.4, with 90% power, two-sided α = 0.05 and 10% loss, computed for the diluted effect. Events that begin before allocation cannot differ between arms (section 8.3). If s is the pre-allocation share in the control arm, the proportion of patients with an event whose first event began before allocation (section 8.1), the achievable relative reduction is (1 − s) × one-third, and the size is computed for that reduction; stage 2 measures s. For scale, at a 20% control rate: s = 7% makes the reduction 31% and raises the size from 1,456 to about 1,700 (851 per arm); s = 13% makes it 29% and about 1,960 (982 per arm). The section 8.4 table keeps the undiluted figures as the planning case, and the registered size uses the measured s.
- **Blinded internal pilot.** After about 25% of the planned patients, the pooled event rate across both arms is re-estimated and the size is adjusted by a rule fixed in the analysis plan. The re-estimation can only increase the sample size, never reduce it. The method is Gould's: the overall event rate across both arms is used, without unblinding, to recheck the power and raise the size \[Gould 1992\]; Friede and Kieser review internal pilot designs of this kind \[Friede 2006\]. Versions 1.5 to 1.8 said that keeping the stage 2 control rate out of the re-estimation packet kept the intervention-arm rate from being inferred. That was wrong, because the control rate is public. Under Appendix A row 5 the protocol and the analysis plan are published with a code hash before randomization, and under row 19 they state the sample-size assumptions: the stage 2 control rate, the planned diluted effect and the initial size, with the re-estimated size registered as an amendment. Version 1.9 cited the two rows for this when row 19 said only "covered"; the row now says it. Anyone can therefore recover, to the extent the registered size change reveals it, the pooled rate the rule saw and the intervention-arm rate that pooled rate implies under the planned effect. What that implication is worth is stated so that it is not mistaken for a leak: the pooled rate is consistent with any split between the arms, so it discloses the observed effect only if the planned effect is assumed, which is what the trial is testing. No registration sequence hides this, and this paper no longer claims one does. What the firewall protects is the interim counts themselves, from everyone who conducts the trial or writes the outcome code. The trial statistician sets the initial size from the stage 2 control rate, writes the analysis plan and the outcome code, and never sees arm-level or pooled interim counts. A separate re-estimation statistician, named in the analysis plan, outside the trial team, with no other role and bound by the charter, receives a packet fixed in the analysis plan and returns one number, the final size. The packet holds the pooled event count and the number randomized at the pilot, the planned diluted effect, α, power, the loss allowance, the rule and the initial size, and nothing else; the upward-only comparison is made inside it. The packet is kept minimal not to hide the control rate, which it cannot, but so that the holder sees no arm-level count and no other interim result. Arm-level counts are seen by no one until the final analysis. Neither the trial statistician nor the developer sees the packet. Version 1.5 described one firewalled statistician, which cannot work when the same person set the initial size from the control rate. The analysis plan states the method and cites it, and the re-estimation is reported with the trial.
- **Type I error and power by simulation.** Before registration, the analysis plan reports a simulation of the whole primary analysis, including the stratified model and the re-estimation rule, under control event rates from 5% to 30% and under imbalance across strata, giving the type I error rate under the null and the power under the planning effect. An adjusted model for a binary outcome with small strata can inflate the type I error or fail to converge, and the Cochran–Mantel–Haenszel test can be conservative; the simulation shows which, and the plan fixes the primary analysis accordingly. The simulation code is published with the plan.
- **Minimum events in stage 2.** The sample size is not set until stage 2 has recorded at least 60 adjudicated events (section 8.1). Fewer than that, and the rate's confidence interval is too wide to size the trial.

### 9.2 Fallback design: planning estimate

The fallback design (TWA65, section 8.5) has a provisional planning size of **1,536 patients (768 per arm)**: 90% power to detect a 30% reduction in the primary outcome if outcome variance matches the Maheshwari control arm. It comes from a log-normal approximation, which does not fit an outcome where many patients have TWA = 0 (section 9.3). If the fallback is chosen, the final size is set by zero-inflated simulation on stage 2 data. If stage 2 shows HYPE-like variance, the size could fall to 306.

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

**Lower-bound scenario.** The HYPE control arm (median 0.44 mmHg, IQR 0.23–0.72) \[Wijnberge 2020\] gives σ = 0.846 by the same method, and 306 patients (153 per arm). That estimate comes from one arm of a 60-patient, single-center trial with higher hypotension exposure. It is used only if stage 2 data show similar variance. The two columns of the table are alternatives, not a comparison between the trials: HYPE defined TWA over total operation time and the Maheshwari protocol over the duration of observation (section 8.5), so their control-arm medians are not directly comparable, and the stage 2 variance replaces both.

**Power of a 1,536-patient trial.**

The table uses the same normal approximation on an effective size of 768 × 0.9 × 0.864 ≈ 597 per arm, that is, after the 10% loss and the 0.864 rank-efficiency factor. Without the efficiency factor, the Maheshwari column would read 36%, 59% and 94%.

| True reduction | Power, Maheshwari-like variance (σ = 1.90) | Power, HYPE-like variance (σ = 0.846) |
| --- | --- | --- |
| 0% | 5% (the type I error rate) | 5% |
| 15% | 32% | 91% |
| 20% | 53% | over 99% |
| 30% | 90% | over 99% |

Even at 1,536 patients, a true reduction of 15% would usually be missed under Maheshwari-like variance. The trial is sized to detect a moderate effect, not a small one.

**Final size for the fallback.** The log-normal model has no zeros, but many patients have TWA = 0, and the primary test for the fallback is a rank test on the whole distribution (section 9.3), not a comparison of log-means. To show what the zeros do to the 1,536 figure, the author ran a simulation: 2,000 trial replicates per cell; a two-sided Mann–Whitney test at α = 0.05, unstratified; positive values log-normal with σ = 1.901 and a control median of 0.14 mmHg; a 30% reduction in the geometric mean of positive values in the intervention arm; and the probabilistic index (section 9.3) reported as the mean of the Mann–Whitney estimate. The code, its seed and its output are in the repository \[project record, reference 46\].

| Control zero fraction | Intervention zero fraction | Power at 768 per arm | Power at 1,000 per arm | Probabilistic index |
| --- | --- | --- | --- | --- |
| 0% | 0% | 95% | 98% | 0.55 |
| 10% | 10% | 84% | 92% | 0.54 |
| 20% | 20% | 65% | 75% | 0.53 |
| 30% | 30% | 42% | 53% | 0.53 |
| 10% | 15% | 99% | over 99% | 0.57 |
| 20% | 25% | 98% | 99% | 0.56 |
| 30% | 35% | 92% | 97% | 0.55 |

The primary fallback test is the van Elteren test stratified by site (section 9.3), not the unstratified test above. A second run with six equal sites, 768 per arm and 2,000 replicates per cell compared the two, with and without a site effect on TWA65 (standard deviation 0.5 on the log scale) \[project record, reference 46\]:

| Control zero fraction | Intervention zero fraction | Site effect | Mann–Whitney | van Elteren |
| --- | --- | --- | --- | --- |
| 0% | 0% | none | 96% | 96% |
| 0% | 0% | 0.5 | 94% | 95% |
| 20% | 20% | none | 63% | 63% |
| 20% | 20% | 0.5 | 62% | 64% |
| 20% | 25% | none | 97% | 97% |
| 20% | 25% | 0.5 | 97% | 97% |

Under the null with 20% zeros and the site effect, the type I error was 5.4% for the unstratified test and 5.3% for van Elteren. The two tests agree within simulation error, and stratification gains about two points only when sites differ, so the first table stands as the planning picture.

The 1,536 total holds only if few patients have TWA65 of zero, or if the display also prevents hypotension altogether in some patients (a higher zero fraction in the intervention arm). If a fifth or more of control patients have TWA65 of zero and the display only reduces hypotension once it has started, 768 per arm has about two-thirds power or less. The planning number is therefore not registered. The final size is found by simulation under a two-part (hurdle) model, with the zero fraction and the distribution of positive values fitted to stage 2 data from the trial sites and the van Elteren test stratified by site as the test. The blinded internal pilot of section 9.1 applies to the fallback under the following rule, which versions 1.2 to 1.8 left unstated. After about 25% of the planned patients, the re-estimation statistician refits the two-part model to the pooled interim data, blind to arm: the pooled zero fraction and the pooled standard deviation of log TWA65 among the positive values. The registered power simulation is re-run with those two parameters, the planned effect, α, power and the loss allowance, and the size can only increase, never decrease. The pre-registration simulation of section 9.1 includes this re-estimation step for the fallback as well, so that the type I error reported is that of the whole procedure, re-estimation included, not of the final test alone. The packet has the same structure as in section 9.1, with the two pooled parameters and the number randomized in place of the pooled event count, and the same person holds it. The leak is the continuous analogue of the binary case: both pooled parameters move with any difference between the arms, so the holder could, under the planned-effect assumption, infer the arm-level distributions; the firewall of section 9.1 answers it in the same way. Kieser and Friede show that simple blind variance estimators do not affect the type I error rate of the t-test, and that a procedure based on a permutation test maintains the significance level under any blind recalculation strategy \[Kieser 2003\]; the van Elteren test is a rank test, and the analysis plan will state whether it relies on that result or reports a permutation p-value beside it.

### 9.3 Analysis

**Primary design (section 8.4).**

- **Estimand:** the difference in the proportion of patients with a sustained drug-context event, intervention minus control, in all randomized patients, whatever happened to the display or to the infusion after randomization (a treatment-policy strategy for both). Randomization occurs at the start of the first qualifying infusion (section 8.3), so every randomized patient has an infusion, and an arterial line is a condition of eligibility; a line that fails or is removed makes the outcome missing, which the missing-outcome rule below handles. No patient is excluded after randomization.
- **Primary analysis:** risk difference and relative risk with 95% CIs from a model adjusted for the stratification factors (site, ASA class, dexmedetomidine). The Cochran–Mantel–Haenszel test stratified by site is the hypothesis test. A prespecified secondary analysis stratifies the estimate by tertile of the attending clinician's prior count of intervention-arm cases, as a check on contamination (section 8.3).
- **Components and subgroups:** bradycardia and hypotension events separately; each infusion agent separately. These are prespecified and reported with CIs; the trial is powered only for the composite.
- **Missing primary outcome.** The primary outcome is missing when the arterial-pressure or heart-rate recording covers too little of the outcome window to apply the definition, below a threshold fixed in the analysis plan. Version 1.2 said how the rule engine treats unknown infusion status but not how the analysis treats a missing binary outcome. Primary analysis: multiple imputation under a missing-at-random assumption, with the stratification factors, the agent, the window duration and the observed hemodynamic summaries as predictors. Sensitivity: a tipping-point analysis that shifts the imputed event probability in the intervention arm until the conclusion changes, reported as the shift required; a complete-case analysis; and a worst case in which missing outcomes count as events in the intervention arm only. The share of missing outcomes and the recording capture, partial-loss and gap minutes are reported by arm, because a difference by arm would itself be a finding.

**Fallback design (section 8.5).**

- **Why not a single median shift.** TWA65 has a spike of patients at exactly zero and a long right tail. A shift estimate such as the Hodges–Lehmann median difference assumes that one arm's distribution is the other's moved sideways, which a spike at zero breaks. It is not the primary effect measure.
- **Primary estimand:** the probabilistic index, the probability that a randomly chosen intervention patient has a lower TWA65 than a randomly chosen control patient, with ties (both zero) counted as one half, stratified by site. It is estimated by a stratified Mann–Whitney estimator with a 95% CI, and the hypothesis test is the van Elteren test stratified by site on the whole distribution, zeros included. The test and the reported effect then measure the same quantity. A value of 0.5 means no effect. Version 1.1 presented a two-part estimand and the probabilistic index side by side, leaving the primary effect measure ambiguous; there is now one.
- **Secondary decomposition, descriptive:** the difference in the proportion of patients with any MAP below 65 mmHg (TWA65 greater than zero), and the ratio of geometric mean TWA65 among patients with any hypotension from a log-scale model adjusted for site and ASA class. These separate preventing hypotension from reducing it once it occurs. They are reported with CIs and are not confirmatory; the second conditions on a post-randomization quantity and is read as such.
- **Sensitivity analyses:** quantile regression adjusted for site and ASA class; alternative artifact filters; TWA below 60 mmHg; T as total operation time, induction to end of surgery, instead of the time with invasive MAP recorded, as section 8.5 defines both; multiple imputation for unrecorded arterial-pressure segments.

**Both designs.**

- **Population:** intention to treat as above. Per-protocol (display working for at least 90% of the outcome window in the intervention arm, and no display shown in the control arm) as a sensitivity analysis.
- **Line-handling sensitivity:** events (primary design) or MAP samples (fallback design) within 2 minutes of a logged arterial-line flush, blood draw or re-zeroing are excluded (section 8.2), and the rate of logged line events per window-hour is compared by arm.
- **Secondary outcomes:** effect sizes with 95% CIs, without multiplicity-adjusted P values. They are estimates, not confirmatory tests.
- **Exploratory organ-injury outcomes:** descriptive only. The trial is far too small to detect plausible differences in kidney or myocardial injury, and the report must say so.
- **Governance:** the trial statistician, independent of the developer and of the sponsor's device team, writes the statistical analysis plan; the re-estimation statistician (section 9.1) has no other role. The plan and the outcome-derivation code (event definition, outcome window, gap rule and artifact filter), written by the statistician's team from the written definitions and not from the rule engine's code, are fixed and published (with a code hash) before the first patient is randomized. Agreement between the offline derivation and the rule engine's own event log is reported as a device-performance result, never used as the outcome. The developer has no role in the analysis.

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
  - An independent DSMB (section 8.3).
  - Unanticipated adverse device effects are reported by the investigator to the sponsor and the IRB within 10 working days, and by the sponsor to FDA, all reviewing IRBs and investigators within 10 working days of first notice (21 CFR 812.150(a)(1) and (b)(1); section 8.7). Device deficiencies and serious adverse events follow the same route.
- **Sponsor and conflicts:**
  - The trial needs an institutional sponsor and a qualified principal investigator (an attending anesthesiologist) at each site.
  - The author holds the Smart NOA trademark, and the software is under a noncommercial license. Both are declared, and a research license for the study is granted in writing before stage 1.
  - The author designed the rules. Under the responsibility matrix below, the author has no vote on clinical thresholds, event definitions, adjudication or analysis, and does not see unblinded data.
- **Equity:** eligibility, consent materials and the display wording are reviewed for language access. Enrollment by sex, age and race or ethnicity is reported against the surgical population at each site.

**Responsibility matrix.** Who decides what, and who cannot.

| Responsibility | Accountable party | Excluded |
| --- | --- | --- |
| Clinical rule approval (which rules run in patients) | Clinical steering committee | Developer |
| Thresholds, durations and event definitions (H, M, D; brief and baseline-relative definitions) | Anesthesiologist investigators, through tier 1 of the clinical review | Developer |
| Primary-outcome rule (section 8.6), documented at gate 3 | Trial steering committee | Developer; anyone with access to arm-level data |
| Device safety and design history file | Sponsor's device safety lead | — |
| Adverse-event assessment and reporting | Site principal investigator | Developer |
| Independent safety monitoring and stopping | DSMB | Sponsor, investigators, developer |
| Event adjudication (section 8.2) | Independent anesthesiologists | Developer; site investigators for their own cases |
| Statistical analysis plan, outcome-derivation code, sample size and analysis | Trial statistician | Developer; the rule engine's code and log are not used as the outcome source; interim counts |
| Planning effect size (section 9.1), and any smaller effect set at gate 4 | Trial steering committee, on the trial statistician's advice, before registration | Developer |
| Blinded sample-size re-estimation (section 9.1) | Re-estimation statistician, from the fixed packet | Trial statistician, developer, steering committee chair and trial team see no interim count; the packet holds the pooled count and the registered inputs and no arm-level count; the stage 2 control rate and the initial size are public under Appendix A row 19 |
| Regulatory compliance, IRB and FDA correspondence | Institutional sponsor | — |
| Software requirements, verification and the engineering builds (sections 5A to 7) | Developer and software engineer, under the sponsor's quality system | — |

## 11. Adversarial review

The plan's biggest weakness has moved. Version 1.0 tested the least novel part of Smart-NOA, general hypotension, as its primary outcome. Version 1.1 tests the drug-context rules instead, which is what the architecture is for, but that trades a known outcome with a published variance for an event definition that no study has validated and whose rate is unknown. The fallback and the prespecified rule for using it (section 8.6) are the mitigation, and they do not remove the risk.

| Weakness | Why it matters | Mitigation, or what would change the plan |
| --- | --- | --- |
| **Unvalidated primary event definition** | The thresholds and the 5-minute duration are simulator values and a design choice. If the investigators set them badly, the trial measures the wrong thing. | The investigators set them before stage 2 (section 8.4); stage 2 measures the resulting rate; components and brief-but-severe events are secondary outcomes; one revision allowed at gate 3, restricted to a candidate set named before stage 2 and chosen on blinded nuisance data only (section 8.4). |
| **Unknown control event rate** | The sample size depends almost entirely on it. At 10% the trial needs about 3,200 patients. | Stage 2 enrolls until 60 events; the fallback rule (section 8.6, condition 3) triggers if the size cannot be funded. |
| **Outcome-selection bias** | Having two designs invites choosing the one that looks better. | Stage 2 has no intervention, so no effect can be estimated; the switch rule is prespecified, feasibility-based and filed with the registration (section 8.6). |
| **Surrogate endpoint** | Both designs measure physiology, not patient outcomes. The link between hypotension and organ injury is observational \[Wesselink 2018\]. | Report it as a process and physiology result. An outcome trial would need thousands of patients and is out of scope. |
| **Fallback sample size rests on borrowed variance** | The 1,536 uses σ from the Maheshwari control arm, a different population and protocol. Its TWA denominator is now taken from that trial's published protocol, but whether the published analysis applied it unchanged is confirmed only by the full report, which was not reachable. The HYPE control arm (60 patients, one center) gives a size five times smaller. | Confirm in the Maheshwari full report; final size by simulation under a zero-inflated log-normal model fitted to stage 2 data; blinded internal pilot (section 9.2). |
| **Contamination** | The same clinicians work in both arms and may learn from the alerts. Drug-specific advice is easier to learn than a general hypotension alert, so this matters more in the primary design. | Individual randomization at infusion start is fixed and the cluster option withdrawn, because allocation at an individual-level event cannot be clustered without reopening the selection problem (section 8.3). Clinician exposure to intervention-arm cases is recorded and a prespecified analysis by exposure is reported (section 9.3); the bias is toward the null and is stated in the report. |
| **Alerts may cause harm** | Responses to false alerts can bring vasopressor-induced hypertension, tachycardia after anticholinergics, or an infusion stopped that should have run. | Safety outcomes in section 8.7, including unnecessary intervention after a false alert; adverse events of special interest reported within 24 hours; an example harm boundary for the DSMB charter; 21 CFR 812.150 reporting; sensitivity and PPV gates before stage 4. |
| **The intervention could have shortened its own denominator** | Version 1.1 counted events only while the infusion was running, and the display can lead a clinician to stop the infusion. An alert that stops treatment would have removed at-risk time from the intervention arm. | Fixed outcome window from first infusion start to end of surgery, treatment-policy strategy, infusion changes as secondary outcomes (section 8.4). The weakness is recorded here because it survived one external review. |
| **Display rule and outcome rule differ** | Figure E4 alerts only while an infusion is RUNNING; the outcome counts events at any status inside the window. An event that begins after an alert-driven stop counts against the intervention arm although its display could not have prevented it. | Accepted as the price of a denominator the intervention cannot shorten. The direction of its effect on the estimate is unknown and is not asserted; events are reported by infusion status at onset as a prespecified secondary breakdown (section 8.4). A display that also alerted after a stop would be a different intervention and is not proposed. |
| **Post-randomization selection (version 1.2)** | Version 1.2 randomized before surgery, left the display active for the whole case and excluded never-infused patients from the analysis. A hypotension alert shown before any infusion could in principle have changed whether one was started. | Randomization moved to the start of the first qualifying infusion, display blank until then, every randomized patient analyzed (sections 8.3, 9.3). Recorded because it survived two reviews. |
| **Replay cannot test drug context** | VitalDB holds dexmedetomidine pump rates for 10 of 6,388 cases and no ketamine or lidocaine rates, so stage 1b validates the hemodynamic rules only. The drug-context rules meet real infusion data for the first time in stage 2. | Synthetic infusion overlays test the logic (section 5A.6); gate 3, not gate 2, carries drug-context sensitivity and PPV; version 1.2 overstated what replay could do. |
| **Sensitivity is hard to measure** | A sensitivity floor needs adjudicated episodes, and until version 1.6 this paper proposed no number for the floor. Until version 1.8 it measured sensitivity against episodes defined by the rule's own threshold and duration, which tests the engine, not the display's clinical worth. | Two metrics from version 1.9: fidelity sensitivity against threshold-defined episodes, and clinical sensitivity against episodes adjudicators label without seeing the rule, with the labelling criterion owned by the clinical investigators (section 8.2). Minimum of 60 adjudicated events and 100 clinically significant episodes before gate 3; a proposed floor of 80% on the lower confidence bound of clinical sensitivity, for the investigators to confirm or change (sections 8.1, 12). |
| **Interfaces are vendor-dependent** | Data-export protocols differ, some need licenses, and Vital Recorder is a research tool rather than a cleared component. | Treat the collector as software of unknown provenance or use vendor-supported integration. Confirm every device model in stage 1. |
| **Incomplete drug data** | Without pump read-out, drug-context rules depend on manual entry, and missed entries silently weaken them. | UNKNOWN status is never read as "not running" (sections 5A.4 and 8.4); completeness is a gate 3 criterion and a fallback trigger, not a descriptive measure. |
| **Narrow population** | Arterial line plus an adjunct infusion may be uncommon, and slow recruitment lengthens the trial. | Count eligible cases per month in stage 2 and add sites if needed. State the limit to generalisability. |
| **Regulatory determination may be stricter** | If FDA rules stage 4 significant risk, an IDE adds months. | Pre-submission before stage 2; budget time for an IDE. |
| **Developer conflict** | The author designed the rules and holds the trademark. | Responsibility matrix (section 10): the developer is excluded from thresholds, adjudication, the outcome rule and the analysis. |
| **Clinical content not yet reviewed** | Dose ceilings, timing rules and the event thresholds come from the simulator's sources but have no clinician sign-off. | Complete the clinical review worksheet (tier 1) before stage 2 starts; findings become requirements. |

**Limitations still unresolved.** Three inputs to stage 4 are not settled: the event definition (H, M, D), the control event rate and with it the sample size, and the effect assumption. Stage 2 informs all three; the event definition and the primary-outcome rule are settled at gate 3, and the effect assumption and the size at gate 4, before the trial is registered. A fifth, whether the site response guideline is enough of a treatment protocol, is settled by design: it runs in both arms, so the trial tests the display, not the guideline.

**Overall judgment.**

- **The program reaches a registered stage 4 trial within three years:** unlikely (25–40%). Confidence low. Lowered from about even (40–60%) in version 1.1, on the hostile review's point that no sponsor, funder or clinical investigator is yet identified, and that stages 1 to 3, a regulatory determination and the gate decisions all sit before registration; three years leaves little slack for any of them to slip. What would raise it: a named institutional sponsor and principal investigator, or a funded stage 1.
- **If run as designed, the primary trial meets its primary outcome:** unlikely to about even (30–50%). Confidence low. This is higher than the version 1.0 judgment for the general-hypotension design (20–35%), for one reason: the drug-context events are ones the monitor's own alarms do not frame, so the display adds information rather than a second copy of an existing alarm.
  - Against: no prior trial of any drug-context advisory; the event rate is unknown; a response guideline in both arms may already close most of the gap; contamination.
  - For: POFA shows the events occur and matter \[Beloeil 2021\]; the alert names the running infusion, which a monitor alarm does not.
- **What would raise the second judgment:**
  - stage 2 data showing that clinicians respond late to events during adjunct infusions, which is the gap the display addresses;
  - sensitivity and positive predictive value above the gates with narrow confidence intervals;
  - a control event rate of 20% or more.

## 12. Timeline and milestones

The program takes about 52 months from set-up to the end of trial enrollment, if every gate passes the first time. Stage 4 enrolls for 30 months, from month 22 to month 52 (months are elapsed time from the start of set-up, as in the roadmap, where 0–6 is six months). Randomizing 1,456 patients in that window needs about 49 randomized per month across all sites (1,456 ÷ 30 = 48.5), for example six sites each randomizing about 9 per month (54 per month, an 11% margin). Because only patients who start a qualifying infusion are randomized (section 8.3), the number to consent is higher: 49 divided by the share of consented eligible patients in whom an infusion is started, which stage 2 measures. If that share is 70%, about 70 consents a month are needed, and the roughly 21 per month who never start an infusion are reported as screen failures in the flow diagram. The number of sites is fixed once stage 2 measures the eligible-case rate and the infusion-start share. If the control event rate is near 10%, the size rises to about 3,200 and the fallback rule applies (section 8.6). Stage 2 may run past month 18 if 60 events take longer to collect or if a second site is needed to reach the minimums (section 8.1). The stage 3 summative round is scheduled within three months after gate 3, and stages 3 and 4 move with it: the months below assume gate 3 at month 18, and a gate 3 at month 24 would put the summative round by month 27 and the start of the trial near month 28, not 22. Each gate can stop the program or send it back a stage. The durations are planning estimates, not commitments.

**Roadmap.** Four gates stand between set-up and the randomized trial. Months are planning estimates, and stages overlap.

| Stage | Months | Main work | Gate before the next stage |
| --- | --- | --- | --- |
| 0. Set-up | 0–6 | Sponsor, license, clinical review (event definition fixed), FDA pre-submission | Gate 1: tier 1 review done; pre-submission held |
| 1. Bench | 3–12 | Hardware-in-the-loop and fault injection; VitalDB replay | Gate 2: all bench criteria met; IRB approval |
| 2. Shadow | 12–18 or longer | At least 150 cases and 60 events, no display; event rate, sensitivity, PPV, infusion-data completeness | Gate 3: sensitivity, PPV, alert-burden and data targets met; primary outcome chosen |
| 3. Usability | 16–21; summative round within 3 months after gate 3 | Formative rounds from month 16; summative validation of 45 or more clinicians on scenarios scripted after gate 3 | Gate 4: no open critical use error; size set; outcome confirmed |
| 4. Trial | 22–52 | 1,456 patients (provisional), DSMB | — |

**Gate criteria (proposed; final values set by the steering committee before the stage starts).**

1. **Gate 1, before bench work counts as design verification:**
   - tier 1 of the clinical review worksheet is completed and signed, including the primary event definition (H, M, D) and the brief-event and baseline-relative definitions;
   - an FDA pre-submission meeting has been held;
   - a research license and an institutional sponsor are in place.
2. **Gate 2, before any patient is enrolled:**
   - every stage 1a criterion is met;
   - replay sensitivity and PPV for the hemodynamic rules are reported with 95% CIs, and every drug-context overlay scenario ends in the specified decision (section 7);
   - the adjudication manual is written and the adjudicators appointed;
   - IRB approval and a risk determination are in hand, and the study is registered.
3. **Gate 3, before anything is shown to a clinician.** Each criterion is reported overall and by infusion agent, with 95% CIs, and is judged on the confidence bound, not the point estimate:
   - at least 60 adjudicated drug-context events in stage 2, and at least 100 adjudicated clinically significant episodes and 100 medium- or high-priority alerts, so that the two criteria below are judged on usable intervals (section 8.1);
   - clinical sensitivity of high-priority alerts for adjudicated clinically significant episodes (section 8.2): the lower 95% bound at or above a floor set by the clinical investigators before stage 2. This paper proposes 80% as the starting value, for the same reason it proposes 50% for PPV: a number the investigators can confirm or change is more useful than none. The floor remains a clinical judgment about how many real episodes a safety display may miss, not an engineering value, and the investigators own it. Fidelity sensitivity against threshold-defined episodes is reported beside it with its own interval and no floor; a value below 100% is explained as an engineering defect before the gate is judged;
   - positive predictive value of medium- and high-priority alerts against adjudicated physiologically real episodes: lower 95% bound at or above 50%, with PPV against actionable events reported beside it. The 50% is a proposed engineering gate for alert burden, not a clinical safety threshold, and the clinical investigators confirm or change it;
   - no more than 2 medium- or high-priority alerts per case-hour;
   - valid data for at least 90% of case time, for each parameter the rules use;
   - infusion status known, and the rate recorded, for at least 90% of infusion time;
   - inter-rater agreement at or above the level set in the adjudication manual;
   - enough eligible patients per month, across the planned sites, to randomize the registered size within 30 months;
   - the primary outcome is chosen under the section 8.6 rule, and any revision of H, M or D is made from the prespecified candidate set (section 8.4) and recorded with its reason.
4. **Gate 4, before randomization:**
   - the stage 3 summative test shows no unresolved use error on a critical task;
   - the primary outcome chosen at gate 3 is confirmed without being reopened, and the sample size is set by the trial statistician from stage 2 data, including the measured allocation latency and the pre-allocation share (section 9.1). The trial is registered with them. If the required size is beyond the available funding, the design changes before registration rather than running underpowered;
   - the statistical analysis plan, the event-definition code and the artifact-filter code, with the filter's parameter values (section 8.4), are fixed and their hashes recorded, and the re-estimation statistician is named;
   - the DSMB charter is signed.

**People the program needs (not hardware).** A principal investigator at each site, a clinical research coordinator, a software engineer working under IEC 62304, biomedical engineering support, a human-factors specialist for stage 3, a trial statistician and a separate re-estimation statistician, and two or three anesthesiologist adjudicators.

## Version history

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 9 December 2026 | First public draft. General hypotension (TWA65) as the primary outcome; 1,536-patient planning size. |
| 1.1 | 12 December 2026 | Response to an external methodological review. Drug-context events become the primary design with general hypotension as a prespecified fallback (sections 8.4 to 8.6); adjudication, safety outcomes, the TWA definition, the switching rule, the analysis plan, the responsibility matrix and the gate criteria are rewritten; a requirements traceability table and a claim-to-reference audit are added. |
| 1.1.1 | 12 December 2026 | Editorial and verification release. Traceability table moved to its intended place in section 4.1; FDA guidance and 21 CFR 812 citations verified against the primary documents and the audit table updated; superiority framework stated in section 8.3; SPIRIT 2025 map added as Appendix A; this history added. No change to the design, the outcomes, the sample sizes or the judgments. |
| 1.2 | 17 December 2026 | Response to a second, hostile external review. Primary outcome window fixed from first infusion start to end of surgery (treatment-policy strategy); offline, statistician-owned outcome derivation; gate 4 revision restricted to a prespecified candidate set; firewalled, upward-only blinded re-estimation; one primary estimand for the fallback design; TWA65 denominator taken from the Maheshwari protocol, with that protocol added as a reference; adverse events of special interest, 21 CFR 812.150 reporting and an example harm boundary; per-item IEC 62304 classification; gap-bridging rule and test, with hazard SAF-013 added to the safety table; event counting unit and rounding convention stated; first probability judgment lowered. Sample sizes unchanged. |
| 1.3 | 17 December 2026 | Response to a source-verification review of version 1.2. Randomization moved to the start of the first qualifying infusion, removing the post-randomization exclusion (sections 8.3, 8.4, 9.3); primary-outcome switch and the one permitted event-definition revision moved from gate 4 to gate 3 (sections 8.4, 8.6, 11, 12); replay plan rewritten around the VitalDB track inventory (10 dexmedetomidine cases, no ketamine or lidocaine) with synthetic infusion overlays (sections 5A.6, 7); section 6 rebuilt on CDS Criterion 1, with 812.3(m)(1)–(4), 812.30(a), 812.66 and 812.150(b)(9) added; reference standards for sensitivity and PPV, line-handling logging and sensitivity analyses, a missing-outcome method, a type I error simulation, a 15% multi-site trigger, a co-intervention outcome and an alert-burden stopping trigger added (sections 8.1 to 8.5, 9.1, 9.3); fallback power simulation with code added (section 9.2); Wilson interval, Merry 2011 and Joint Commission wording corrected; references 4 and 9 verified against the full texts. Sample-size table unchanged. |
| 1.4 | 17 December 2026 | Response to the author's internal review of version 1.3 and a second source-verification pass. Stage 3 summative scenarios scripted after gate 3 so the roadmap obeys the gate order (sections 7, 8.6, 12); outcome window opens at the recorded infusion start, with randomization executed at that time stamp and the allocation latency reported (sections 8.1, 8.3, 8.4); recruitment restated in consented patients (section 12); stage 2 at one site or more (section 8.1); fallback denominator's dependence on recording stated for registration and compared by arm (section 8.5); van Elteren run added to the fallback simulation with its code (section 9.2); arterial-line wording in the estimand corrected (section 9.3); claims register aligned with the gate 3 PPV bound; SAF table reordered; SPIRIT items 20 and 28b marked partly; Joint Commission, FDA example 11, guidance-history and APSF wordings corrected against the sources; audit rows added for Cooper 1978, APSF 2010, Liu 2011, Pasin 2017, Ripollés-Melchor 2025 and the VitalDB row count; disclosure of AI assistance rewritten. Sample-size table unchanged. |
| 1.5 | 17 December 2026 | Response to a further external source check. The finality of FDA's risk determination re-sourced from 21 CFR 812.2(b)(1)(ii), which does not state it, to FDA's 2006 significant-risk information sheet, added as reference 36 (section 6); Wesselink 2018 quoted verbatim and the HYPE interval marked as printed (section 1); the two variance columns of the fallback table marked as alternatives (section 9.2); VitalDB count restated with the published track totals, and a reproducible count script added as reference 39 (now 47), with the project records renumbered; audit rows added for the guidance, Wesselink 2018 and Beloeil 2021. No change to the design, the outcomes, the sample sizes or the judgments. |
| 1.6 | 17 December 2026 | Response to a fourth external review, of version 1.5. Abstract aligned with the fixed outcome window; display rule (RUNNING only) versus outcome rule (any status) stated with its bias toward the null and a secondary breakdown by infusion status (sections 5A.4, 8.4, 11); cluster option withdrawn, individual randomization at infusion start fixed, clinician-exposure analysis added (sections 8.3, 9.1, 9.3, 10, 11, 12); trial statistician and re-estimation statistician separated (sections 8.3, 9.1, 9.3, 10, 12); allocation latency given a 2-minute target and a 5-minute limit, with its dilution of the effect carried into the sample size (sections 8.1, 8.3, 9.1); artifact filter defined from the section 5A.4 checks (section 8.4); sensitivity and PPV restated in adjudicated alert-condition episodes, minimum counts of 100 episodes and 100 alerts and a proposed 80% sensitivity floor added to gate 3 (sections 8.1, 8.2, 11, 12); stage 3 summative round tied to gate 3 (section 12); TWA denominator wording corrected (section 8.5); Webster, Cooper and APSF sentences qualified (section 1); VitalDB figures labelled as the author's count, audit row corrected, script output added as Appendix B (sections 5A.6, 13). Planning sample-size table unchanged; the registered size will use the measured dilution. |
| 1.7 | 17 December 2026 | Response to a fifth external review, of version 1.6. Sudden-drop hold exempted from the gap reset in the rule engine and the offline derivation, with a stage 1a test and SAF-006 updated (sections 4, 5A.4, 7, 8.4); direction of the display-rule mismatch no longer asserted (sections 8.4, 11); blinded re-estimation method named (Gould 1992; Friede 2006) and what the pooled rate reveals stated (section 9.1); allocation time stamp and pre-allocation share defined, per patient (sections 8.1, 8.3, 9.1, 12); fallback for the episode and alert minimums (section 8.1); TWA denominator stated as the author's choice (section 8.5); eCFR read date clarified (reference 27); statistical references added as 37 and 38 and the project records renumbered 39 to 41. Disclosure unchanged. Sample-size table unchanged. |
| 1.8 | 17 December 2026 | Response to a sixth external review, of version 1.7. Sudden-drop exception written into the Figure E4 transitions, with the rule staying in PENDING and the G clock starting only at a non-hold gap, and SAF-013 and the stage 1a rows exclude the hold (sections 4, 5A.4, 7); one stage 2 cap of 600 cases across sites, first site at most 400, 8.6 condition 2 at 600 and an extend-or-stop rule for unmet minimums (sections 8.1, 8.6, 12); re-estimation packet specified, comparison kept inside it, responsibility matrix updated (sections 9.1, 10); pipeline step 3 and Figure 2 caption name the sudden-drop hold (section 2); stray punctuation in section 8.5 removed; verification key dates and reference 27 corrected, audit rows for Gould and Friede name E-utilities (section 13); disclosure split into two sentences, content unchanged. Sample-size table unchanged. |
| 1.9 | 17 December 2026 | Response to a seventh external review, of version 1.8. The 60 s alert duration renamed A in Figure E4, section 5A.4 and the stage 1a sudden-drop row, so that D is only the 5-minute outcome duration (sections 5A, 7, 8.2); gate 3 sensitivity split into fidelity sensitivity against threshold-defined episodes and clinical sensitivity against episodes adjudicators label without seeing the rule, with the labelling criterion owned by the clinical investigators and the 80% floor on the clinical metric (sections 7, 8.1, 8.2, 8.6, 11, 12); fallback re-estimation rule stated, with Kieser and Friede 2003 added as reference 39 and the project records renumbered 40 to 42 (sections 9.2, 13); the blinded-pilot paragraph states what Appendix A rows 5 and 19 make public and what the firewall protects, and drops the claim that excluding the control rate from the packet hides anything (sections 9.1, 10); sensitivity-analysis denominator in section 9.3 stated by cross-reference to section 8.5. Sample-size table unchanged. |
| 1.9.1 | 17 December 2026 | Response to an eighth external review, of version 1.9. Appendix A row 19 states what the registered protocol and analysis plan disclose; section 9.1 and the responsibility matrix cite row 19 instead of asserting it (sections 9.1, 10, Appendix A); stage 2 cap of 600 unless extended once under section 8.6, extension capped at 200 so that stage 2 never exceeds 800 (sections 8.1, 8.6); new section 8.4 bullet on why T and A differ from M and D, with section 4 pointing there (sections 4, 8.4); Ripollés-Melchor ratio marked as the abstract's with the crude 0.87 beside it, audit row updated (sections 1, 13); HYPE one-minute definition verified against the abstract, audit row added (section 13); section 5A.4 "60 s duration" reads A; planning effect size given an owner in the responsibility matrix (section 10). Disclosure unchanged. Sample-size table unchanged. |
| 1.9.2 | 18 December 2026 | Response to a ninth external review, of version 1.9.1. The section 8.4 bullet, the front-matter changes note and the 1.9.1 history row cited section 1 for the proposed alert threshold T of 65 mmHg; the paragraph that proposes it ends section 4, and all three now say so (sections 4, 8.4). The review's second item, that the HYPE audit row overstates its check, is declined: the PubMed abstract states the one-minute definition in full. Disclosure unchanged. Sample-size table unchanged. |
| 1.9.3 | 18 December 2026 | The last sentence of the section 8.4 bullet on why T and A differ from M and D cited "section 1 and this section" for where the investigators fix the alert thresholds; the statement is in section 4, and the pointer now says so. The error was introduced in version 1.9.1 and missed in version 1.9.2 (section 8.4). The disclosure gains two sentences, at the author's instruction, stating that the author is a pre-medical student whose operating-room experience is observational and that the clinical premise awaits clinical reading. Sample-size table unchanged. |
| 1.9.4 | 18 December 2026 | Response to a primary-source verification of version 1.9.2 and the author's final instructions. The section 1 summary of the alert trials rewritten to cover a second small randomized trial (Tsoumpa 2021) and two 2026 pooled analyses, which show less hypotension exposure and no clear patient-outcome benefit; a pooled-evidence sentence on dexmedetomidine bradycardia and hypotension added to the opioid-free list (section 1); five references added after the statistical methods, with the project records renumbered 45 to 47 and their mentions updated (sections 5A.6, 9.2, 13, Appendix B); section 9.2 states that the pre-registration simulation includes the fallback re-estimation step; the Maheshwari 2020, Ripollés-Melchor 2025 and IEC 60601-1-8 audit rows record a reviewer's full-text readings as reported, not as the author's check, and the QMSR row and reference 28 record the author's reading of the Federal Register text on govinfo.gov (section 13). The disclosure states, at the author's instruction, the author's credentials, clinical role and first medical-school application cycle. Sample-size table unchanged. |
| 1.9.5 | 18 December 2026 | Acknowledgements section added after the disclosure of AI assistance, at the author's instruction, thanking the University of Washington and the UW Medicine Department of Anesthesiology & Pain Medicine and the makers of ChatGPT and Claude Code. No other text changed. Disclosure unchanged. Sample-size table unchanged. |

Once a protocol is registered, amendments are numbered, dated, and communicated to the IRB, the registry, the sites and the DSMB under the sponsor's amendment procedure (SPIRIT 2025 item 31).

## Disclosure of AI assistance

AI tools were used to retrieve and check sources and to draft and edit text under the author's direction; all of it was checked against the sources and the text. Separately, AI tools ran the section 9.2 simulations and the section 8.1 and 9.1 interval and sample-size arithmetic from the author's specification, and drew Figures 1 and 2 from the author's description of the architecture and the pipeline in section 2. The study design, the analysis choices, the judgments and the responsibility for the content and any errors are the author's. The author is a pre-medical student, not a clinician, and will apply to medical school for the first time in the 2027 cycle. The author works in patient care at an academic medical center as a Washington State-certified medical assistant-phlebotomist and as a clinical laboratory technician; the author's operating-room experience is observational, about 20 to 40 hours shadowing anesthesiologists within about 300 hours of physician shadowing, and the author has never administered an anesthetic. The clinical premise of sections 1, 8.2 and 8.4 is taken from the literature and awaits the clinical reading that the first page says the paper lacks.

## Acknowledgements

The author thanks the University of Washington and the UW Medicine Department of Anesthesiology & Pain Medicine, whose physicians allowed a pre-medical student to observe in the operating room and the critical-care units; the observational hours stated in the proposal's disclosure come from that shadowing. No institutional endorsement or review of this work is claimed or implied.

The author also thanks the makers of ChatGPT (OpenAI) and Claude Code (Anthropic). The simulator, the proposal and this record were drafted, checked and built with those tools under the author's direction, as the proposal's disclosure of AI assistance states. The design decisions, the review responses and the responsibility for errors remain the author's.

## 13. References

Verification key:

- **(P)** checked against the PubMed record (abstract and bibliographic data) on 9 December 2026 unless the entry gives a later date; each can be rechecked at pubmed.ncbi.nlm.nih.gov followed by the PMID;
- **(R)** checked during the simulator's 7 November 2026 source audit (`SAFETY_DESIGN.md`, section 5). For journal articles this means the abstract or full text; for paywalled standards it confirms **title and edition only**, and their content has not been reviewed;
- **(S)** title, edition or date confirmed through the publisher's or regulator's page as returned by a search, full text not opened;
- **(F)** checked against the full primary document, the guidance PDF, the regulation text on eCFR or the full article, on 12 December 2026 unless the entry gives another date;
- **(U)** unverified; confirm before submission.

**Clinical evidence**

1. Beloeil H, Garot M, Lebuffe G, et al. Balanced opioid-free anesthesia with dexmedetomidine versus balanced anesthesia with remifentanil for major or intermediate noncardiac surgery. *Anesthesiology*. 2021;134(4):541–551. [doi:10.1097/ALN.0000000000003725](https://doi.org/10.1097/ALN.0000000000003725). PMID 33630043. (P)
2. Cooper JB, Newbower RS, Long CD, McPeek B. Preventable anesthesia mishaps: a study of human factors. *Anesthesiology*. 1978;49(6):399–406. [doi:10.1097/00000542-197812000-00004](https://doi.org/10.1097/00000542-197812000-00004). PMID 727541. (P)
3. Eichhorn JH. APSF hosts medication safety conference. *APSF Newsletter*. 2010;25(1). [apsf.org](https://www.apsf.org/article/apsf-hosts-medication-safety-conference/). Page numbers not retrieved. (R)
4. Lee HC, Jung CW. Vital Recorder — a free research tool for automatic recording of high-resolution time-synchronised physiological data from multiple anaesthesia devices. *Sci Rep*. 2018;8(1):1527. [doi:10.1038/s41598-018-20062-4](https://doi.org/10.1038/s41598-018-20062-4). PMID 29367620. (F: full text read through PubMed Central; the 98.5% capture and 3.4% partial-loss figures in section 8.1 are from it)
5. Lee HC, Park Y, Yoon SB, Yang SM, Park D, Jung CW. VitalDB, a high-fidelity multi-parameter vital signs database in surgical patients. *Sci Data*. 2022;9(1):279. [doi:10.1038/s41597-022-01411-5](https://doi.org/10.1038/s41597-022-01411-5). PMID 35676300. (P)
6. Liu N, Chazot T, Hamada S, et al. Closed-loop coadministration of propofol and remifentanil guided by bispectral index: a randomized multicenter study. *Anesth Analg*. 2011;112(3):546–557. [doi:10.1213/ANE.0b013e318205680b](https://doi.org/10.1213/ANE.0b013e318205680b). PMID 21233500. (P)
7. Maheshwari K, Shimada T, Fang J, et al. Hypotension Prediction Index software for management of hypotension during moderate- to high-risk noncardiac surgery: protocol for a randomized trial. *Trials*. 2019;20(1):255. [doi:10.1186/s13063-019-3329-0](https://doi.org/10.1186/s13063-019-3329-0). PMID 31053082. PMC6499972. The full text was read through the PubMed Central E-utilities; it states that AUC-MAP equals TWA-MAP multiplied by the duration of observation and that the primary outcome is tested by Wilcoxon–Mann–Whitney. (F)
8. Maheshwari K, Shimada T, Yang D, et al. Hypotension Prediction Index for prevention of hypotension during moderate- to high-risk noncardiac surgery. *Anesthesiology*. 2020;133(6):1214–1222. [doi:10.1097/ALN.0000000000003557](https://doi.org/10.1097/ALN.0000000000003557). PMID 32960954. (P)
9. Merry AF, Webster CS, Hannam J, et al. Multimodal system designed to reduce errors in recording and administration of drugs in anaesthesia: prospective randomised clinical evaluation. *BMJ*. 2011;343:d5543. [doi:10.1136/bmj.d5543](https://doi.org/10.1136/bmj.d5543). PMID 21940742. (F: full text read through PubMed Central; the 6.0 versus 9.7 figure is the authors' non-randomised comparison by compliance with both label scanning and the voice prompt)
10. Nanji KC, Patel A, Shaikh S, Seger DL, Bates DW. Evaluation of perioperative medication errors and adverse drug events. *Anesthesiology*. 2016;124(1):25–34. [doi:10.1097/ALN.0000000000000904](https://doi.org/10.1097/ALN.0000000000000904). PMID 26501385. (P)
11. Pasin L, Nardelli P, Pintaudi M, et al. Closed-loop delivery systems versus manually controlled administration of total IV anesthesia: a meta-analysis of randomized clinical trials. *Anesth Analg*. 2017;124(2):456–464. [doi:10.1213/ANE.0000000000001394](https://doi.org/10.1213/ANE.0000000000001394). PMID 28099320. (R)
12. Ripollés-Melchor J, Tomé-Roca JL, Zorrilla-Vaca A, et al. Hemodynamic management guided by the Hypotension Prediction Index in abdominal surgery: a multicenter randomized clinical trial. *Anesthesiology*. 2025;142(4):639–654. [doi:10.1097/ALN.0000000000005355](https://doi.org/10.1097/ALN.0000000000005355). PMID 39746186. (P)
13. Salmasi V, Maheshwari K, Yang D, et al. Relationship between intraoperative hypotension, defined by either reduction from baseline or absolute thresholds, and acute kidney and myocardial injury after noncardiac surgery. *Anesthesiology*. 2017;126(1):47–65. [doi:10.1097/ALN.0000000000001432](https://doi.org/10.1097/ALN.0000000000001432). PMID 27792044. (P; abstract only, cohort details not checked against the full text)
14. Webster CS, Merry AF, Larsson L, McGrath KA, Weller J. The frequency and nature of drug administration error during anaesthesia. *Anaesth Intensive Care*. 2001;29(5):494–500. [doi:10.1177/0310057X0102900508](https://doi.org/10.1177/0310057X0102900508). PMID 11669430. (P)
15. Wesselink EM, Kappen TH, Torn HM, Slooter AJC, van Klei WA. Intraoperative hypotension and the risk of postoperative adverse outcomes: a systematic review. *Br J Anaesth*. 2018;121(4):706–721. [doi:10.1016/j.bja.2018.04.036](https://doi.org/10.1016/j.bja.2018.04.036). PMID 30236233. (P)
16. Wijnberge M, Geerts BF, Hol L, et al. Effect of a machine learning-derived early warning system for intraoperative hypotension vs standard care on depth and duration of intraoperative hypotension during elective noncardiac surgery: the HYPE randomized clinical trial. *JAMA*. 2020;323(11):1052–1060. [doi:10.1001/jama.2020.0592](https://doi.org/10.1001/jama.2020.0592). PMID 32065827. (P)

**Reporting guidelines**

17. Chan AW, Boutron I, et al. SPIRIT 2025 statement: updated guideline for protocols of randomised trials. *BMJ*. 2025;389:e081477. [doi:10.1136/bmj-2024-081477](https://doi.org/10.1136/bmj-2024-081477). PMID 40294953. PMCID PMC12035670. (P; F for the checklist items in Appendix A, taken from the full text)
18. Hopewell S, Chan AW, et al. CONSORT 2025 statement: updated guideline for reporting randomised trials. *BMJ*. 2025;389:e081123. [doi:10.1136/bmj-2024-081123](https://doi.org/10.1136/bmj-2024-081123). PMID 40228833. (P)
19. Vasey B, Nagendran M, Campbell B, et al. Reporting guideline for the early-stage clinical evaluation of decision support systems driven by artificial intelligence: DECIDE-AI. *BMJ*. 2022;377:e070904. [doi:10.1136/bmj-2022-070904](https://doi.org/10.1136/bmj-2022-070904). PMID 35584845. (P)
20. von Elm E, Altman DG, Egger M, et al. The Strengthening the Reporting of Observational Studies in Epidemiology (STROBE) statement: guidelines for reporting observational studies. *Lancet*. 2007;370(9596):1453–1457. [doi:10.1016/S0140-6736(07)61602-X](<https://doi.org/10.1016/S0140-6736(07)61602-X>). PMID 18064739. (P)
21. Hoffmann TC, Glasziou PP, Boutron I, et al. Better reporting of interventions: template for intervention description and replication (TIDieR) checklist and guide. *BMJ*. 2014;348:g1687. [doi:10.1136/bmj.g1687](https://doi.org/10.1136/bmj.g1687). PMID 24609605. (P)

**Standards, regulations and guidance**

22. American Society of Anesthesiologists. Standards for Basic Anesthetic Monitoring (last amended 15 October 2025). [asahq.org](https://www.asahq.org/standards-and-practice-parameters/standards-for-basic-anesthetic-monitoring). (R)
23. The Joint Commission. Sentinel Event Alert 50: Medical device alarm safety in hospitals. 8 April 2013. Verified against a copy of the alert on 17 December 2026: page 1 gives the 98 events, 80 deaths and the January 2009 to June 2012 period, with a footnote that reporting is voluntary and no frequency conclusions should be drawn; page 2 lists the four database-derived factors with counts and, in a separate list of other factors, "Alarm fatigue – the most common contributing factor" without a count. (F)
24. U.S. FDA. Clinical Decision Support Software: guidance for industry and FDA staff. Issued 29 January 2026; its cover page states that it supersedes the version issued 6 January 2026. Docket FDA-2017-D-6569. [fda.gov](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software); [guidance PDF](https://www.fda.gov/media/109618/download). The Criterion 1 (signal acquisition system) and Criterion 4 (time-critical decision) wording used in section 6 is taken from the PDF; the Criterion 4 sentence quoted is on page 14. The PDF's guidance history (page 27) records a minor correction to pages 13 and 14 deleting a reference to time-critical decision-making for alignment with the 6 January 2026 update; the quoted sentence remains in the 29 January 2026 text as published. (F)
25. U.S. FDA. Cybersecurity in Medical Devices: Quality Management System Considerations and Content of Premarket Submissions. February 2026. [fda.gov](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/cybersecurity-medical-devices-quality-management-system-considerations-and-content-premarket). The FDA page states that it supersedes the final guidance of the same title issued 27 June 2025. (F: regulator's page; the guidance PDF itself not opened)
26. U.S. FDA. Applying Human Factors and Usability Engineering to Medical Devices: guidance for industry and FDA staff. Issued 3 August 2026; originally issued 3 February 2016. Docket FDA-2011-D-0469. [fda.gov](https://www.fda.gov/media/80481/download). The main text states that validation testing should include at least 15 participants from each distinct user population (printed page 22). The "practical minimum" phrase is in Appendix A (printed page 31), which the document's own revision history says was removed; the appendix is nonetheless present in the PDF as published. (F)
27. 21 CFR part 812, Investigational Device Exemptions: §812.2(b), abbreviated requirements; §812.3(m), significant risk device; §812.3(s), unanticipated adverse device effect; §812.30(a), when an investigation under an IDE application may begin; §812.46(b), sponsor evaluation and termination; §812.66, IRB significant-risk determinations; §812.150(a)(1) and (b)(1), investigator and sponsor reports; §812.150(b)(9), report of an IRB significant-risk determination. eCFR, read 9 December 2026, when title 21 was shown as current to that date; the source-verification review of version 1.3 (version history, 1.3 row) read the eCFR on 15 December 2026, reported title 21 up to date as of that day and quoted the cited sections unchanged; the author re-reads it before registration. [ecfr.gov](https://www.ecfr.gov/current/title-21/chapter-I/subchapter-H/part-812). Annual edition: [govinfo.gov](https://www.govinfo.gov/content/pkg/CFR-2025-title21-vol8/html/CFR-2025-title21-vol8-sec812-3.htm). (F)
28. U.S. FDA. Medical Devices; Quality System Regulation Amendments. Final rule. *Federal Register*. 2 February 2024;89:7496–7525. Document 2024-01709. Effective 2 February 2026; incorporates ISO 13485:2016 by reference. [federalregister.gov](https://www.federalregister.gov/documents/2024/02/02/2024-01709/medical-devices-quality-system-regulation-amendments); text read at [govinfo.gov](https://www.govinfo.gov/app/details/FR-2024-02-02/2024-01709). (F: 18 December 2026)
29. ISO 14971:2019, Medical devices — Application of risk management to medical devices. (R: title and edition only)
30. IEC 62304:2006+AMD1:2015, Medical device software — Software life cycle processes. (R: title and edition only)
31. IEC 60601-1-8:2006+AMD1:2012+AMD2:2020, Alarm systems in medical electrical equipment and systems. (R: title and edition only)
32. IEC 62366-1:2015+AMD1:2020, Application of usability engineering to medical devices. [IEC webstore](https://webstore.iec.ch/publication/67220). (S: title and edition only)
33. IEC 60601-1-10:2007+AMD1:2013+AMD2:2020, Requirements for the development of physiologic closed-loop controllers; a second edition is in preparation. (S: title and edition only)
34. IEC 60601-1, Medical electrical equipment — General requirements for basic safety and essential performance (clause 16, ME systems). Edition to be fixed with the test house. (U)
35. U.S. FDA. White Paper: Infusion Pump Improvement Initiative. April 2010. [fda.gov](https://www.fda.gov/medical-devices/infusion-pumps/white-paper-infusion-pump-improvement-initiative). The page states that from 2005 through 2009 FDA received approximately 56,000 adverse-event reports associated with infusion pumps and that 87 infusion pump recalls were conducted in that period. (F: regulator's page)
36. U.S. FDA. Information Sheet Guidance for IRBs, Clinical Investigators, and Sponsors: Significant Risk and Nonsignificant Risk Medical Device Studies. January 2006. [fda.gov](https://www.fda.gov/media/75459/download). States that FDA "is the final arbiter as to whether a device study is SR or NSR" (printed pages 4 and 8) and that where FDA has already made the determination, "the agency's determination is final" (printed page 3). Read in full on 17 December 2026. (F)

**Claim-to-reference audit.** The claims in this paper that rest on a single source, with the level at which that source was checked and what remains to be done before submission.

| Claim | Reference | Checked | Before submission |
| --- | --- | --- | --- |
| 5.3% of administrations involved an error or adverse drug event; 79.3% preventable | Nanji 2016 | PubMed abstract | Confirm the denominators in the full text |
| One reported error per 133 anesthetics, from anonymous self-report forms (7,794 returned for 10,806 anesthetics, 72%); 20% incorrect dose, 20% substitution | Webster 2001 | PubMed abstract, re-read 17 December 2026 | Confirm the category percentages in the full text |
| MAP below 65 mmHg associated with myocardial and kidney injury | Salmasi 2017 | PubMed abstract | Full text, including the relative definitions used for the baseline-relative secondary outcomes |
| 42 articles; observational design, so no solid conclusion on which pressures are too low | Wesselink 2018 | PubMed abstract (E-utilities), read 17 December 2026; quoted verbatim | None |
| POFA composite 78% versus 67% (122 of 156 versus 105 of 156), relative risk 1.16 (1.01–1.33) | Beloeil 2021 | PubMed abstract (E-utilities), read 17 December 2026 | None |
| HYPE: TWA 0.44 to 0.10 mmHg; median difference 0.38, 95% CI 0.14 to 0.43, quoted as printed; TWA defined over total operation time | Wijnberge 2020 | PubMed abstract (definition is in the abstract) | None; the interval is asymmetric about the point estimate and is not to be "corrected" |
| HYPE defined hypotension as MAP below 65 mmHg for at least 1 minute, the basis of the 60 s alert duration | Wijnberge 2020 | PubMed abstract (E-utilities), read 17 December 2026 | None |
| Maheshwari: median TWA 0.14, IQR 0.03–0.39, used for σ = 1.90 | Maheshwari 2020 | PubMed abstract (the publisher's site was not reachable from the drafting environment). A reviewer's reading of the full text, reported to the author on 18 December 2026 and not the author's own check, gives 213 of 214 patients analyzed, TWA defined in the Methods as the area under 65 mmHg divided by the time from the first to the last MAP reading, and "surgical duration" in the sample-size paragraph | Full text, by the author: confirm the control-arm distribution, the denominator wording and that the protocol definition was applied unchanged |
| Maheshwari protocol: AUC-MAP = TWA-MAP × duration of observation; primary outcome by Wilcoxon–Mann–Whitney | Maheshwari 2019 | Full text (PubMed Central, E-utilities) | None |
| 812.3(s) definition; 812.150(a)(1) and (b)(1) 10-working-day reports; 812.46(b)(2) 5- and 15-working-day termination; 812.2(b)(1)(ii) brief explanation to the IRB | 21 CFR 812 | eCFR text, opened | None |
| FDA is the final arbiter of significant- or nonsignificant-risk status, and a determination FDA has already made is final; 812.2(b)(1)(ii) itself says nothing about finality | FDA SR/NSR guidance 2006 | Guidance PDF read in full 17 December 2026, printed pages 3, 4 and 8 | None |
| 812.3(m)(1)–(4) definition; 812.30(a) 30-day clock; 812.66 IRB notification; 812.150(b)(9) 5-working-day report | 21 CFR 812 | eCFR text, opened | None |
| Merry: 9.1 versus 11.6 per 100 (P = 0.045); 6.0 versus 9.7 per 100 within the intervention arm is a non-randomised comparison by compliance | Merry 2011 | Full text (PubMed Central, E-utilities) | None |
| Vital Recorder captured 98.5% of cases (4,272 of 4,335), with partial loss in 3.4% (147) | Lee 2018 | Full text (PubMed Central, E-utilities) | None |
| VitalDB: 6,388 cases; 4,919 cases with any track whose name begins Orchestra/; DEX2_RATE in 6 cases (188, 1578, 2070, 3337, 6108, 6323) and DEX4_RATE in 4 (397, 775, 4398, 5687), 10 distinct, 5 with Solar8000/ART_MBP; no track name containing KET, LIDO or XYLO among 196 names | VitalDB public API track list (486,449 rows; the Sci Data paper gives 486,451 tracks and the website 557,622) and case list, 17 December 2026, counted three times on the same day, the last by the script in reference 47 | API output, counted by case with reference 47 | Re-run reference 47 before stage 1b. The 4,919 equals the website's Orchestra device count; the Sci Data paper gives 4,927, and the author cannot explain the difference of 8 cases from the public API. The figures in this paper are the author's count, with the script output reproduced in Appendix B |
| 98 alarm-related sentinel events, 80 deaths, January 2009 to June 2012; four database-derived factors with counts; alarm fatigue "the most common contributing factor" in the list of other factors, without a count | Joint Commission 2013 | Copy of the alert, read 17 December 2026 | None |
| Human error in 82% of preventable incidents | Cooper 1978 | Abstract and the 2002 reprint, read 17 December 2026; the authors counted every disconnection as human error | None |
| APSF paradigm: standardization, technology, pharmacy/prefilled/premixed, culture | APSF 2010 | APSF article page and newsletter, read 17 December 2026 | None |
| Dual-loop control kept BIS 40–60 for 82% versus 71% of the time | Liu 2011 | Abstract, read 17 December 2026: 196 randomized, 167 analyzed | None |
| 12 trials, 1,284 patients; closed-loop kept the target depth more of the time | Pasin 2017 | Abstract, read 17 December 2026; pooled estimate has I² of 83%, which is why the paper quotes no pooled number | None |
| Moderate-to-severe AKI 6.1% versus 7.0%, risk ratio 0.89 (0.54–1.49) | Ripollés-Melchor 2025 | Abstract (E-utilities), re-read 17 December 2026; the counts give a crude ratio of about 0.87, and the abstract's mortality ratio shows the same gap (1.35 printed against 1.25 crude), so its ratios are model-based. A reviewer's reading of the full text, reported 18 December 2026 and not the author's own check, gives a mixed-effects logistic regression with institution as a random intercept; the covariates were not reported | Full text, by the author: confirm the model and its covariates |
| Tsoumpa: 99 patients randomized 1:1, median TWA 0.16 versus 0.50 mmHg, more hypertension and phenylephrine with HPI guidance | Tsoumpa 2021 | Abstract (E-utilities), read 18 December 2026 | Full text: confirm the analyzed numbers and the treatment protocol |
| Eight randomized trials, 1,534 patients; AUT SMD −0.83; no difference in AKI, complications or mortality | Ripollés-Melchor 2026 | Abstract (E-utilities), read 18 December 2026 | Full text: confirm the included trials and the risk-of-bias judgments |
| Pooled RR 0.79 for intraoperative hypotension and associated major complications, 12 randomized and 7 retrospective studies | Liu 2026 | Abstract (E-utilities), read 18 December 2026 | Full text: establish how the composite was defined and whether outcome events were pooled separately from hypotension |
| Dexmedetomidine: bradycardia RR 3.21 and hypotension RR 2.17 in gynecologic surgery; hypotension RR 1.42 and bradycardia RR 1.66 in noncardiac surgery | Hung 2023; Wang 2024 | Abstracts (E-utilities), read 18 December 2026 | Full text: confirm how the pooled trials defined bradycardia and hypotension |
| Fallback power at 768 per arm falls from 95% to 42% as the control zero fraction rises from 0 to 30% | Author's simulation (reference 46) | Code and output in the repository | Re-run with the stage 2 zero fraction and variance |
| POFA stopped early after five severe bradycardias | Beloeil 2021 | PubMed abstract | None |
| 56,000 pump reports and 87 recalls, 2005–2009 | FDA 2010 | FDA page, opened | None |
| CONSORT 2025 integrated the Harms extension items | Hopewell 2025 | PubMed abstract | None |
| 15 participants per user population | FDA human factors guidance 2026 | Guidance text (3 August 2026 issue), main text printed page 22; the Appendix A anomaly is noted in reference 26 | None |
| Risk management, software life cycle, alarms, usability, closed-loop standards | ISO 14971; IEC 62304; IEC 60601-1-8; IEC 62366-1; IEC 60601-1-10 | Title and edition only. For IEC 60601-1-8, a reviewer's reading of preview pages of the 2006 text, reported 18 December 2026 and not the author's own check, gives the alarm-signal definitions and states that alarm reset applies only when no alarm condition exists; the reminder-signal interval was not confirmed | Obtain and review each standard; until then the paper claims only that the build will be developed under them |
| Significant-risk definition and abbreviated requirements | 21 CFR 812.3(m), 812.2(b) | eCFR current text and the govinfo annual edition | None |
| Smart-NOA fails CDS Criterion 1 (pattern from a signal acquisition system, page 8; near real-time physiologic example, page 12); Criterion 4 secondary (pages 14 and 15; example 11 on page 23 fails Criterion 3 or 4; the page 27 history entry is dated January 2026 and the issue date comes from the cover) | FDA CDS guidance 2026 | Guidance PDF (29 January 2026 issue), pages cited; quotations re-verified 17 December 2026 | None; the determination itself remains FDA's |
| Cybersecurity guidance of February 2026 supersedes the June 2025 guidance | FDA cybersecurity guidance 2026 | FDA page | Open the guidance PDF when the cybersecurity file is written |
| QMSR effective 2 February 2026 | Federal Register 2024-01709 | Federal Register text on govinfo.gov (89 FR 7496–7525), read 18 December 2026 | None |
| Blinded re-estimation from the overall response rate, without unblinding, for binomial outcomes | Gould 1992 | PubMed record (abstract) via E-utilities, read 17 December 2026 | Full text before the analysis plan is written |
| Internal pilot designs reviewed | Friede 2006 | PubMed record (abstract) via E-utilities, read 17 December 2026 | Full text before the analysis plan is written |
| Simple blind variance estimators leave the t-test type I error rate unchanged; a permutation-test procedure holds the level under any blind recalculation | Kieser 2003 | PubMed record (abstract) via E-utilities, read 17 December 2026 | Full text before the analysis plan is written; whether the result carries to the van Elteren test is to be checked |

**Statistical methods**

37. Gould AL. Interim analyses for monitoring clinical trials that do not materially affect the type I error rate. *Statistics in Medicine*. 1992;11(1):55–66. [doi:10.1002/sim.4780110107](https://doi.org/10.1002/sim.4780110107). PMID 1557576. The abstract describes a method based on the overall response rate for binomial outcomes, without unblinding the treatment assignments; checked against the PubMed record on 17 December 2026. (P)
38. Friede T, Kieser M. Sample size recalculation in internal pilot study designs: a review. *Biometrical Journal*. 2006;48(4):537–555. [doi:10.1002/bimj.200510238](https://doi.org/10.1002/bimj.200510238). PMID 16972704. Checked against the PubMed record on 17 December 2026. (P)
39. Kieser M, Friede T. Simple procedures for blinded sample size adjustment that do not affect the type I error rate. *Statistics in Medicine*. 2003;22(23):3571–3581. [doi:10.1002/sim.1585](https://doi.org/10.1002/sim.1585). PMID 14652861. The abstract states that simple blind variance estimators do not affect the type I error rate of the t-test, and that a procedure assuming a permutation test maintains the significance level for any blind sample-size recalculation strategy; checked against the PubMed record on 17 December 2026. (P)

**Clinical evidence added in version 1.9.4**

40. Tsoumpa M, Kyttari A, Matiatou S, et al. The use of the Hypotension Prediction Index integrated in an algorithm of goal directed hemodynamic treatment during moderate and high-risk surgery. *Journal of Clinical Medicine*. 2021;10(24):5884. [doi:10.3390/jcm10245884](https://doi.org/10.3390/jcm10245884). PMID 34945177. PMC8707257. Checked against the PubMed record on 18 December 2026. (P)
41. Ripollés-Melchor J, Zorrilla-Vaca A, Espinosa ÁV, et al. Impact of hypotension prediction index-guided management on intraoperative hypotension and postoperative outcomes in abdominal surgery: a meta-analysis of randomized controlled trials. *Anaesthesia Critical Care & Pain Medicine*. 2026;45(2):101656. Published online 30 October 2025. [doi:10.1016/j.accpm.2025.101656](https://doi.org/10.1016/j.accpm.2025.101656). PMID 41175934. Checked against the PubMed record on 18 December 2026. (P)
42. Liu Y, Liu B, Xiong W, et al. Hypotension prediction index in the prediction of better outcomes: a systematic review and meta-analysis. *Korean Journal of Anesthesiology*. 2026;79(2):169–181. Published online 18 August 2025. [doi:10.4097/kja.25249](https://doi.org/10.4097/kja.25249). PMID 40825561. Checked against the PubMed record on 18 December 2026. (P)
43. Hung TY, Lin YC, Wang YL, Lin MC. Efficacy and safety of intravenous dexmedetomidine as an adjuvant to general anesthesia in gynecological surgeries: a systematic review and meta-analysis of randomized controlled trials. *Taiwanese Journal of Obstetrics and Gynecology*. 2023;62(2):239–251. [doi:10.1016/j.tjog.2022.11.010](https://doi.org/10.1016/j.tjog.2022.11.010). PMID 36965890. The PubMed record lists an erratum (2024;63(1):138), not read. Checked against the PubMed record on 18 December 2026. (P)
44. Wang D, Liu Z, Zhang W, Zu G, Tao H, Bi C. Intravenous infusion of dexmedetomidine during the surgery to prevent postoperative delirium and postoperative cognitive dysfunction undergoing non-cardiac surgery: a meta-analysis of randomised controlled trials. *European Journal of Medical Research*. 2024;29(1):239. [doi:10.1186/s40001-024-01838-z](https://doi.org/10.1186/s40001-024-01838-z). PMID 38637853. Checked against the PubMed record on 18 December 2026. (P)

**Project records**

45. Smart-NOA simulator, source commit df478bc (7 December 2026): `simulator/MODEL_CARD.md`, `SAFETY_DESIGN.md`, `simulator/review/CLINICAL-REVIEW-PACKET.md`. [collinbgeorge.com/simulator](https://collinbgeorge.com/simulator/).
46. Fallback power simulations for section 9.2: `docs/clinical-evaluation/fallback-power-simulation.py` (unstratified Mann–Whitney) and `docs/clinical-evaluation/fallback-power-simulation-stratified.py` (van Elteren against Mann–Whitney, six sites), with their outputs in the matching `.txt` files, run 17 December 2026 with NumPy and SciPy (seed 20261217).
47. VitalDB track count for sections 5A.6 and 7 and the audit table: `docs/clinical-evaluation/vitaldb-track-count.py`, standard library only, which downloads the public track list and case list from api.vitaldb.net and prints the counts and case ids quoted; its output from the run of 17 December 2026 is in `vitaldb-track-count.txt`.

## Appendix A. SPIRIT 2025 item-to-section map

SPIRIT 2025 \[Chan 2025\] lists 34 items that a trial protocol should report. This paper is a proposal, not the registered protocol, so the map below shows where each item is addressed now and which items are deferred to the registered protocol. *Covered* means the item is addressed in substance; *partly* means it is addressed in principle but details remain to be fixed; *deferred* means the item depends on decisions that have not been taken (sponsor, funding, sites, registration). The item wording is abbreviated from the published checklist (PMC12035670).

| Item | Topic | Where in this paper | Status |
| --- | --- | --- | --- |
| 1a | Title: design, population, interventions | Title page; section 8.3 | Partly: the registered title will state the design and population |
| 1b | Structured summary | Abstract | Partly: WHO Trial Registration Data Set items at registration |
| 2 | Protocol version | Header; version history | Covered |
| 3a | Contributors' names, affiliations, roles | Section 10 responsibility matrix (roles) | Partly: names once the team is appointed |
| 3b | Sponsor name and contact | Section 10 | Deferred: no sponsor yet |
| 3c | Role of sponsor and funders | Section 10 | Partly |
| 3d | Committees and oversight groups | Sections 8.2, 8.3, 10 | Covered |
| 4 | Trial registration | Section 10 | Deferred: ClinicalTrials.gov before first enrollment |
| 5 | Access to protocol and statistical analysis plan | Section 9.3, governance | Covered in principle: published with a code hash before randomization |
| 6 | Data sharing | Section 10, data | Partly: location of data dictionary and code to be fixed |
| 7a | Funding | Not stated | Deferred |
| 7b | Conflicts of interest | Section 10, sponsor and conflicts | Partly: the author's are declared; investigators' at appointment |
| 8 | Dissemination | Section 4.1 item 7 (open safety case); section 10 | Partly: participant and public communication to be specified |
| 9a | Background and rationale | Sections 1, 2 | Covered |
| 9b | Choice of comparator | Section 8.3, arms | Covered |
| 10 | Objectives | Sections 8, 8.4, 8.7 | Covered |
| 11 | Patient and public involvement | Section 10, oversight (patient representative) | Partly |
| 12 | Trial design | Section 8.3 | Covered: multicenter, parallel-group, 1:1, superiority |
| 13 | Setting | Sections 8.3, 12 | Partly: sites and countries not fixed |
| 14a | Eligibility criteria | Section 8.3, participants | Covered |
| 14b | Site and clinician eligibility | Sections 5, 7 (device models), 10 (clinician consent) | Partly |
| 15a | Intervention and comparator in replicable detail | Sections 4, 5A, 8.3; TIDieR | Covered |
| 15b | Discontinuing or modifying the intervention | Section 5A.5 (advice blanking) | Partly: per-participant withdrawal rules to be written |
| 15c | Adherence | Sections 8.1 (display uptime), 9.3 (per-protocol definition) | Covered |
| 15d | Concomitant care | Section 8.3, both arms | Covered |
| 16 | Outcomes | Sections 8.4, 8.5 | Covered |
| 17 | Harms | Section 8.7 | Covered |
| 18 | Participant timeline | Sections 10 (consent), 8.4, 8.5 (intraoperative and 7-day, 30-day exploratory) | Partly: no schematic yet |
| 19 | Sample size | Sections 8.4, 9 | Covered: the registered protocol and analysis plan state the assumptions, including the stage 2 control rate, the planned diluted effect and the initial size, and the re-estimated size is registered as an amendment (section 9.1) |
| 20 | Recruitment | Section 12 | Partly: sites not fixed; consent-to-randomization share measured in stage 2 |
| 21a | Sequence generation | Section 8.3 | Partly: who generates the sequence to be named |
| 21b | Type of randomization and stratification | Section 8.3 | Covered; blocking details withheld from enrolling staff |
| 22 | Allocation concealment | Section 8.3 | Covered |
| 23 | Implementation | Section 8.3 | Partly |
| 24a | Who is blinded | Sections 8.2, 8.3 | Covered |
| 24b | How blinding is achieved | Section 8.2 | Covered for adjudicators and analysts; clinicians cannot be blinded |
| 24c | Unblinding | Not stated | Deferred |
| 25a | Data collection | Sections 4, 5, 8.1, 8.2 | Covered |
| 25b | Retention and follow-up | Section 9.3 (loss) | Partly: outcomes are intraoperative; follow-up limited to exploratory outcomes |
| 26 | Data management | Section 10, data | Covered |
| 27a | Statistical methods | Section 9.3 | Covered |
| 27b | Analysis populations | Section 9.3 | Covered |
| 27c | Missing data | Sections 8.4 (UNKNOWN status), 9.3 (multiple imputation, tipping point) | Covered |
| 27d | Additional analyses | Section 9.3 | Covered |
| 28a | Data monitoring committee | Sections 8.3, 10 | Covered; charter at gate 4 |
| 28b | Interim analyses and stopping | Sections 8.3, 8.7, 9.1 | Partly: stopping boundaries are examples until the DSMB charter is written |
| 29 | Trial monitoring | Section 6 (post-deployment monitoring plan); 21 CFR 812.46 | Partly |
| 30 | Ethics approval | Section 10 | Covered |
| 31 | Protocol amendments | Version history | Partly |
| 32a | Consent | Section 10 | Partly: who obtains consent to be named |
| 32b | Ancillary studies consent | Not applicable | Not applicable |
| 33 | Confidentiality | Section 10, data | Covered |
| 34 | Ancillary and post-trial care, compensation | Not stated | Deferred |

## Appendix B: VitalDB track count, output of reference 47

The script in reference 47 was run against the VitalDB public API on 17 December 2026. Its output is reproduced unchanged. The figures are the author's count; re-running the script may give different numbers if the dataset is edited, and the stage 1b plan re-runs it before replay (section 13).

```text
VitalDB track count, run 2026-12-17
track list: https://api.vitaldb.net/trks (486,449 rows)
case list: https://api.vitaldb.net/cases (6,388 rows)
cases in case list: 6,388
cases with at least one track: 6,388
distinct track names: 196
Orchestra/ track names: 51
cases with any Orchestra/ track: 4,919 (77.0% of cases)
Orchestra/DEX2_RATE cases: 6 [188, 1578, 2070, 3337, 6108, 6323]
Orchestra/DEX4_RATE cases: 4 [397, 775, 4398, 5687]
either dexmedetomidine rate track: 10 [188, 397, 775, 1578, 2070, 3337, 4398, 5687, 6108, 6323]
of which with Solar8000/ART_MBP: 5 [397, 775, 4398, 5687, 6323]
track names containing KET, LIDO or XYLO: 0 []
```
