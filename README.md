# Smart NOA: educational rule-checking simulation

[Reader’s guide](START_HERE.md) · [How the safety logic works](SAFETY_DESIGN.md) · [Clinical evaluation proposal (unreviewed draft)](CLINICAL_IMPLEMENTATION_PROTOCOL.md) · [Testing & audit record](simulator/TESTING.md) · [Authorship & review status](AUTHORSHIP_AND_REVIEW.md) · [Disclaimer](DISCLAIMER.md) · [Portfolio home](https://collingeorge.github.io/CM-2026/)

> **Educational work by a pre-medical student — not medical advice.** Not a clinical protocol, prescription, or patient handout, and not for patient care. See [DISCLAIMER](DISCLAIMER.md).
This Python program updates in-memory values using fictional profiles and randomly generated vital signs. It has no device interface, patient monitoring input, clinical validation, or basis for recommending doses. It is not an operational safety supervisor.

## Web simulator

**[Launch the educational web simulator](simulator/index.html)**: enter a fictional patient, choose general anesthesia or MAC sedation, review sourced auto-filled doses, then run and adjust the case on a live monitor. Doses and their sources are listed in [simulator/SOURCES.md](simulator/SOURCES.md), and every model parameter with its provenance is in [simulator/MODEL_CARD.md](simulator/MODEL_CARD.md). It is an educational, label-calibrated simulation with fictional patients: not a medical device, not validated, and not for clinical decisions or dosing.

**Testing and audit:** every regression, safety and software-security test, the latest results, the audit history and what remains untested are listed in [simulator/TESTING.md](simulator/TESTING.md) and on the simulator's [Testing & audit page](https://collinbgeorge.com/simulator/audit). Every push runs the [automated tests](https://github.com/collingeorge/Smart-NOA-Controller/actions/workflows/simulator-tests.yml).

## Run and inspect

Use Python 3.10 or later. From this directory:

```sh
python -m pip install -r requirements.txt
python -m unittest discover -v
python smart_noa_controller.py
```

`python smart_noa_controller.py` runs three **scripted** scenarios (fixed, hand-written fictional vital signs, so every run is identical): a high-risk profile whose falling MAP latches a hold, a healthy adult whose dexmedetomidine model concentration rises until a gradual fall in heart rate latches a hold, and a heart-rate sensor fault that fails safe. It runs instantly; add `--realtime` for one second per simulated second. `monitor_and_control()` accepts optional `vitals` (scripted `(hr, map)` pairs), `sleep_sec` and `log_every`; without `vitals` it keeps its original random readings. Do not enter patient information, connect equipment, or interpret printed values as clinical advice.

## Paired examples and decision flow

Read [the synthetic male and female walkthroughs](GUIDELINE_INFORMED_EXAMPLES.md) for literature-supported dosing context, explicit unit arithmetic, actual software traces, decision flows, and the limits of each implemented safeguard. Four profiles and exact-threshold behavior are reproducible with `python example_walkthrough.py`; see [the recorded outputs](EXAMPLE_RESULTS.json). These examples do not change the control logic or authorize administration.

## Anesthesia options and procedure cases

[Compare anesthesia options, standards and twelve synthetic adult cases](ANESTHESIA_OPTIONS_AND_CASES.md): general, regional, procedural sedation/MAC and local anesthesia, with six male/female pairs, medication roles/routes, individualized alternatives and two discussion flows. This companion guide describes clinical concepts outside the implemented controller; it does not add drug or device capabilities.

## Safety design

[How the safety logic works, and why these design principles reduce risk](SAFETY_DESIGN.md) explains the hold, release, fail-safe and suspension rules with diagrams generated from `config.yaml`, and what published evidence and standards say about these principles in real anaesthesia practice. It makes no claim that this simulation reduces clinical risk, liability or insurance costs. The earlier [architecture figure](smartnoa_architecture.jpg) is from 29 October 2026 (the commit that added it); it predates the November 2026 interlock hardening; see the current diagram in SAFETY_DESIGN.md.

[Clinical evaluation proposal](CLINICAL_IMPLEMENTATION_PROTOCOL.md) ([PDF](docs/clinical-evaluation/Smart-NOA-Clinical-Evaluation-Proposal-v1.9.5.pdf)) is an unreviewed draft research proposal (version 1.9.5, 18 December 2026) for how the rules could be tested as a read-only clinical advisory: bench and replay testing, a shadow-mode study, simulation-center usability testing and a randomized trial, each behind a go/no-go gate. No clinician has reviewed it, no ethics board has approved it, nothing is registered or running, and its thresholds and dose ceilings are simulator teaching values, not recommendations.

## Implementation and limitations

- Reads illustrative values from config.yaml using PyYAML.
- Applies an incomplete set of example lockouts. No lockout does **not** mean a drug is safe. Unrecognized drugs return “unassessed.”
- Uses one central compartment and an effect-site state with an explicit Euler update. This is not a three-compartment model or target-controlled infusion implementation. Concentration units are numerically equivalent mcg/L and ng/mL. Parameters are unvalidated.
- Sets simulated values to zero at configured low-HR or low-MAP events. A hold remains latched; a subsequent normal reading does not restart values, and an agent zeroed by a hold (or hard-locked for the profile) is re-zeroed every iteration even if its in-memory rate is overwritten. No automated recovery policy is implemented.
- Releasing a hold takes two explicit, logged steps: `acknowledge_hold(by, note)` and then `resume_hold(by)`. The release is refused unless the current hold was acknowledged after its most recent latch event (a new trigger or a newly held agent cancels the acknowledgment; each acknowledgment is used once). Held values stay at zero after the release; nothing is restored. In a real supervisory system a licensed clinician would do this; here it is a simulated action. The hold keeps its trigger reasons (with times) until it is released, and a non-blocking note is logged every 10 simulated minutes while it stays latched.
- Fails safe on an unusable vital-sign value: all simulated values are zeroed and the hold latches. Unusable means missing, non-numeric, NaN, infinite or boolean; outside the `sensor_plausibility` limits in config.yaml (HR and MAP 0–300); or a one-second **drop** larger than 40 /min (HR) or 30 mmHg (MAP). These are simulation limits, not clinical standards; a sudden rise is not checked, and stale data and signal quality are **not** assessed.
- `suspend_interlocks(duration_sec, by, reason)` (1–300 s, `interlock_suspension_max_sec`; reason required) suppresses only the HR/MAP holds for a limited time: each breach is still logged as suppressed, and the suspension expires on its own (`end_suspension(by)` ends it early). The sensor fail-safe, rate ceilings, lockouts and any hold already latched are never suspended. A new controller is not suspended; a second suspension while one is active is refused.
- Every automatic zeroing, latch, acknowledgment, release, suspension start/end/expiry and suppressed breach is recorded in `controller.events` (simulated time, code, status, agents, exact reason), and the demo prints a short event log after each scenario. The web simulator reproduces the same codes and messages (parity test against `EXAMPLE_RESULTS.json`).
- Rejects configured starting values above `simulation_rate_ceilings`, and zeroes and latches any in-memory rate that is negative, non-finite or above its ceiling. These are software ceilings, not clinical maximum doses.
- Contraindication matching is case-insensitive substring matching against short illustrative lists; it is not a terminology service (e.g., an "Ibuprofen" allergy entry is not recognized as NSAID cross-reactivity).

Passing tests does not establish clinical efficacy or patient safety. The program does not model drug interactions, sensor failure modes beyond unusable, out-of-range or suddenly dropping values, clinical workflows, all contraindications, or physiologic responses to the simulated values. High heart rate or blood pressure is not monitored. Doses use total body weight with no dosing-weight scalar. Random vital signs do not depend on drug concentrations. Validation covers the fields used by this simulation; it does not establish clinical plausibility or suitability for safety-critical use.

No rate, threshold, or age adjustment is endorsed as a clinical recommendation. The former “100% prevention” statement is not retained. This project provides no evidence that it prevents adverse events.

## Regulatory and publication boundaries

[Current FDA CDS guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software) distinguishes software functions by intended use and statutory criteria. An educational disclaimer does not determine device status, exempt future clinical functionality, or establish a regulatory pathway.

[PUBLICATION_REVIEW.md](PUBLICATION_REVIEW.md) records unresolved review items. The PDF is rebuilt from [MANUSCRIPT.md](MANUSCRIPT.md); its filename (`…Deterministic_Closed_Loop_Safety_Controller.pdf`) is historical and kept so existing links work. The software is a rule-checking simulation, not a closed-loop safety controller.

## What this took

A record of the build, dated 18 December 2026, with the full figures and their basis on the [What this took](https://collinbgeorge.com/projects/smart-noa/build-record) page.

- **What exists.** Repository created 27 November 2025; 304 commits and 76 pull requests to 18 December 2026, 246 of them in the seven weeks from 1 November 2026. About 26,000 lines of JavaScript (engine, UI and tests) and 2,600 of Python; 464 engine tests in 39 suites and 81 Python parity tests; a library of 25 drugs, 3 antibiotics and 2 IV fluids with sourced parameters; 7,100 lines of documentation across 35 files; and a 67-page, 47-reference clinical evaluation proposal that went through 14 versions and 12 external review passes between 9 and 18 December 2026.
- **What it took.** One author, about 300 hours of active work over about six weeks, Claude Code as the assistant, and about $300 in AI tooling by the author's account. Drafting, source retrieval and much of the implementation were AI-assisted under the author's direction; the design decisions, review responses and responsibility for errors are the author's.
- **What a conventional build would have needed.** A raw estimate, which the author regards as conservative, puts the simulator at six months for two software engineers and a physician. With the proposal added, that is 21 to 23 person-months over 9 to 11 calendar months, and roughly $500k to $800k at salaried rates or $600k to $1.1M contracted, including overheads.

| Measure | Conventional team, estimated | This build, as recorded |
| --- | --- | --- |
| Effort | 21 to 23 person-months | about 300 hours of one person |
| Calendar time | 9 to 11 months | about six weeks active, inside a 13-month span |
| Labor cost | $500k to $1.1M | about $300 in AI tooling; the author's time unpaid |

The team figures are estimates on stated assumptions, not money spent. None of this changes the project's standing: an educational simulator with fictional patients, not a medical device, nothing clinically validated, and a proposal for studies that have not been approved or started.

## Acknowledgements

The author thanks the University of Washington and the UW Medicine Department of Anesthesiology & Pain Medicine, whose physicians allowed a pre-medical student to observe in the operating room and the critical-care units; the observational hours stated in the proposal's disclosure come from that shadowing. No institutional endorsement or review of this work is claimed or implied.

The author also thanks the makers of ChatGPT (OpenAI) and Claude Code (Anthropic). The simulator, the proposal and this record were drafted, checked and built with those tools under the author's direction, as the proposal's disclosure of AI assistance states. The design decisions, the review responses and the responsibility for errors remain the author's.

A hand-off prompt for presenting this record on the website is at [docs/build-record/HANDOFF_PROMPT.md](docs/build-record/HANDOFF_PROMPT.md).

## License and author

Copyright © 2025–2026 Collin B. George. The software is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE): free for study, teaching and noncommercial research; commercial use needs a separate licence from the author. Documentation and other written content are under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). "Smart NOA" is the author's trademark. Versions up to commit `b79ed40` (29 November 2026) were released under MIT. Details, attribution requirements and commercial licensing: [NOTICE.md](NOTICE.md). Third-party material retains its own rights.

Collin B. George, pre-medical student. Independent educational project; no institutional endorsement is claimed.

## Portfolio-wide applied learning

The [example format and verification standard](CASE_EXAMPLE_STANDARD.md) and [clinical example index](CLINICAL_EXAMPLE_INDEX.md) connect this simulation to the topic-specific casebooks across the clinical education portfolio. The shared format documents reasoning and evidence applicability; it does not validate the simulator or turn its outputs into clinical doses.
