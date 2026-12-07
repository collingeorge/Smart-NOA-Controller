# Manual screen-reader check — script (draft)

> **Educational simulation — fictional patients — not a medical device.**

**Status:** draft prepared 7 December 2026; not yet done. The automated browser tests cover keyboard paths, focus, accessible names and live-region text in Chromium, Firefox and WebKit. They cannot tell whether a screen reader *speaks* those things usefully; this check fills that gap. The audit records list it as open until a filled-in copy is filed.

## Setup

Use at least one desktop combination. Both is better.

| Screen reader | Browser | Platform |
|---|---|---|
| NVDA (current release) | Firefox or Chrome | Windows |
| VoiceOver | Safari | macOS |
| *Optional:* VoiceOver | Safari | iPhone |

- **Site:** https://collinbgeorge.com/simulator/
- **Version:** record the build first (Debrief → "Download session (JSON)" → `buildRevision`), or the date of the check.
- **Time:** about 45–60 minutes for each combination.
- **Rules:** use the keyboard only (on iPhone, swipe and double-tap). Don't use the mouse. Speech wording differs between screen readers, so judge whether the *meaning* is conveyed, not the exact words.

## Tasks

Mark each **Pass**, **Partial** or **Fail**, and note what was actually spoken when it differs from what's expected.

| # | Do this | Expect to hear / find | NVDA | VoiceOver | Notes |
|---|---|---|---|---|---|
| 1 | Load the page and read from the top. | The simulation banner: "SIMULATION — fictional patient — educational use only. Not a medical device. Not medical advice." | | | |
| 2 | Press Tab once. | "Skip to main content", link. Enter moves to the main content. | | | |
| 3 | List the headings (NVDA: Insert+F7; VoiceOver: rotor, Headings). | "1 · Patient" and the section headings ("Guided practice", "Or load an example case" and so on), in a sensible order. | | | |
| 4 | In the patient form, set Age to 12 and activate "Continue". | The error summary is announced; the Age field is reported as invalid and its message says "between 18 and 90". | | | |
| 5 | Fix Age (34). Choose "Healthy adult (fictional), 34 y, ASA 1" under "Or load an example case" and load it. | The loaded case is confirmed; the step headings and the "Patient / Assessment / Anesthetic plan / Run / Debrief" steps are announced, with the current step identified. | | | |
| 6 | Continue through "2 · Assessment" and "3 · Anesthetic plan" to "4 · Run". | On each step, focus lands on the step heading and it is spoken. | | | |
| 7 | On Run, explore the "Run summary" region and the "Vital signs" group. | Region and group names spoken; each vital is read with its label and value (for example "HR 72"). A sensor fault reads as a dash with an accessible label, not silence. | | | |
| 8 | Activate "SpO2 probe off", then the "+10 s" step button. | A new alarm is announced promptly without moving focus: "HIGH priority alarm: SpO2 probe off / sensor fault". | | | |
| 9 | Go back to the "4 · Run" heading (for example with the headings list) and press Tab once. | "Skip to alarms", link. | | | |
| 10 | Press Enter, then Tab. | Enter: the "Alarms" heading is spoken. Tab: the alarm's "Acknowledge" button is spoken, with the alarm it belongs to. | | | |
| 11 | Press Enter on "Acknowledge". | The button now reads "Acknowledged" and is reported as unavailable/dimmed. Focus stays on the Alarms heading and is not lost to the top of the page. **Nothing else should happen**: no drug given, no step confirmed, the clock not restarted. | | | |
| 12 | Restart the case and start guided mode ("Start guided mode"). Let it run to a pause, or trigger the probe-off alarm again. | The pause is announced ("Paused — …") with the reason. Guided mode never acknowledges the alarm or gives a drug by itself. | | | |
| 13 | Open "Case files" from the top bar, explore it, then press Escape. | Dialog announced with its name and the "Save a case" and "Open a case" headings; Escape closes it and focus returns to "Case files". | | | |
| 14 | Go to "5 · Debrief". Use the section links ("Instructor debrief", "Timing check", "Drug totals", "Alarms", "Model limits"). | Each link moves to its section and the section heading is spoken. "Download debrief (PDF)" and "Download session (JSON)" are named buttons. | | | |
| 15 | On Run and Debrief, find the charts. | Each chart is announced as an image with a meaningful name. The values themselves are available in the tiles and the debrief tables. | | | |
| 16 | Switch to "Palliative pain management" with the module buttons, then to "Airway management". | Module change announced; the pressed state of the module buttons is reported; each module's banner and first heading are spoken. | | | |

## Severity

- **Blocker:** a task cannot be done with the screen reader, or an alarm or pause is not announced at all.
- **Serious:** it can be done, but only with workarounds, or something important is misleading (for example, a disabled control not reported as unavailable).
- **Minor:** verbose, duplicated or clumsy speech.

## Record

| | |
|---|---|
| Tester | |
| Screen reader + version / browser + version / OS | |
| Date | |
| Simulator version (`buildRevision` or date) | |
| Overall result | |

Each blocker or serious finding becomes its own fix with an automated regression test where one is possible. The filled-in sheet is filed with a dated audit record, and the "manual screen-reader check" line in the audit page is closed only then.
