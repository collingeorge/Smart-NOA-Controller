# Hand-off prompt: the Smart NOA build record

Copy everything below the line into a new Claude Code or ChatGPT session that has the two repositories checked out. It tells that session where the record lives, what was built, and how to put it on the website in the site's own style.

---

You are working in two repositories owned by Collin B. George: **Smart-NOA-Controller** (the educational anesthesia simulator and the clinical evaluation proposal) and **CM-2026** (the builder for collinbgeorge.com). Work on a branch, open a pull request in each repository, and do not merge without the author's explicit instruction.

## Where the record is

- **README section.** `README.md` in Smart-NOA-Controller, section **"What this took"**, immediately before "License and author". It holds the summary, a three-row comparison table and the caveats. Read it first and keep its figures unchanged. The **"Acknowledgements"** section that follows it must be carried over verbatim wherever the record is shown.
- **Page source.** The site page is rendered by the CM-2026 builder (`recordBody` in `tools/site/build-site.mjs`) at **https://collinbgeorge.com/projects/smart-noa/build-record**, with the figures checked against this README. The earlier simulator-styled page (`simulator/effort.html`, `effort.js`, `css/effort.css`) has been removed; the old address redirects to the new page.
- **Figures and their sources.** All counts are in the page markup and repeated in its tables. Repository history: created 27 November 2025; 304 commits and 76 pull requests to 18 December 2026, 246 of them since 1 November 2026. Code: about 26,000 lines of JavaScript (engine, UI, tests) and 2,600 of Python. Tests: 464 engine tests in 39 suites (`simulator/TESTING.md`) and 81 Python tests. 25 drugs, 3 antibiotics and 2 IV fluids in `simulator/data/drugs.js` (79 sources). 7,100 lines of documentation across 35 Markdown files. The proposal (`CLINICAL_IMPLEMENTATION_PROTOCOL.md`): 1,505 lines, 67 pages as PDF, 47 verified references, 14 versions and 12 external review passes between 9 and 18 December 2026.
- **Estimates.** A raw estimate obtained by the author, which the author regards as conservative: two software engineers and a physician for six months on the simulator. With the proposal added: 21 to 23 person-months, 9 to 11 calendar months, roughly $500k to $800k salaried and $600k to $1.1M contracted, overheads included. Actual: one author, about six weeks of active work, Claude Code as the assistant, about $300 in AI tooling by the author's account. These are equivalent-cost estimates on stated assumptions, not money spent. Say so wherever they appear.

## What was built

1. An educational browser simulator of general anesthesia and sedation with fictional patients, label-calibrated pharmacology, a live monitor, and an interlock core (holds on low heart rate and low mean arterial pressure, drug-context rules, a sudden-drop exception, a gap-bridging timer) specified in a hazard-driven safety design and covered by regression, parity, stress and UI test suites and pairwise audits.
2. A clinical evaluation proposal for testing the rules as a read-only advisory: bench and replay testing, shadow mode, simulation-center usability and a randomized trial behind go/no-go gates, with two estimands, a blinded upward-only re-estimation rule, simulation studies with code, a device-status argument from the FDA clinical decision support guidance and 21 CFR 812, a SPIRIT 2025 map and a graded claim-to-reference audit.
3. The build record itself: the README section and the `/projects/smart-noa/build-record` page.

## What to do

Present the build record on the main website so that it reads as part of collinbgeorge.com, not as a simulator page. Match the site's palette and type exactly, taken from `assets/portfolio.css` and `tools/site/assets/reading.css` in CM-2026:

- Colours: `--navy #18374b`, `--navy-deep #102b3d`, `--ink #263b48`, `--muted #586773`, `--gold #88682f`, `--gold-light #c1a36c`, `--line #d7dcd9`, `--paper #fff`, `--wash #f5f6f3`.
- Type: headings in `--serif` (Georgia, "Times New Roman", serif) at weight 400 with slight negative letter-spacing; body in `--sans` (Inter, "Segoe UI", Arial, sans-serif) at 16px or larger; eyebrows and small labels in `--mono` ("SFMono-Regular", Consolas, "Liberation Mono", monospace), 9 to 11px, uppercase, letter-spaced, in `--muted`; gold is used for accents, rules and the small arrow glyphs after links, never for body text.
- Layout conventions: the `.container` width of min(1120px, 100% minus 80px); section rules of 1px `--line`; the hero figure in the sans at 48px or larger; a 16px side gutter at phone width and no horizontal scroll.

Constraints that must hold:

- The site CSP is `script-src 'self'` with no inline scripts and `style-src 'self' 'unsafe-inline'`. Put any JavaScript in a file; no inline event handlers.
- Every number must be present in the markup and in a table, so the page reads with JavaScript off and with `prefers-reduced-motion`.
- Keep the notices: educational tool with fictional patients, not a medical device, nothing clinically validated, studies not approved or started, team figures are estimates not spend, AI-assisted under the author's direction.
- Include the **Acknowledgements** section from the README verbatim.
- Add the page to the Smart NOA project index in `tools/site/projects.json` or the project page template in `tools/site/build-site.mjs`, whichever the existing pattern uses, and run `prepare.py`, `build-site.mjs`, `check-site.py` and `security-validate.py` before opening the pull request. Do not change DNS, headers, Workers or any Cloudflare setting.
- Pin Smart-NOA-Controller in `tools/site/source-pins.json` and `source-integrity.json` at the commit that holds the content, and re-pin CM-2026 after each content commit, as the existing release branches do.

Report back with the pull request links, a screenshot at desktop and phone widths, and anything you changed in the figures, which should be nothing.
