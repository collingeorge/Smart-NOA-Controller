# Smart NOA Simulator audit

## Release and scope

This record covers the fictional-patient educational simulator release 07e, deployed as Cloudflare version `f29400e0`. It documents the combinations actually exercised.

## Results

| Check | Coverage | Result |
| --- | --- | --- |
| Engine regression suite | 361 tests | 361 passed, 0 failed, 0 skipped. |
| Live patient flags | 47 flags tested individually, including 29 conditions, 13 allergies, and 5 medications | Every flag reached Assessment and persisted on return to Patient. |
| Pairwise medication lockouts | All 1,081 distinct pairs of the 47 flags across 42 medication regimens, for 45,402 checks | No tested pair removed a medication lock applied by either flag alone. |
| Action sequences | 42 selected action variants, individually and in every ordered pair including repeats, across four custom patients, two anesthesia modes, and two starting phases per mode, for 28,896 runs | None reproduced the five tracked engine bypasses. |
| Live input bounds | Both out-of-range sides of all 10 numeric patient fields | All 20 invalid entries blocked access to Run. |
| Live oxygen-monitor safeguard | Propofol escalation, reduction, and stop during an active oxygen-monitor fault | The simulator refused escalation with an explanation. Reduction and stop remained available. |

The action audit tracked wrong-mode phase changes in both directions, returning to the preoperative phase without a restart, premature surgical time-out, and triggering an extubation complication before a tube was placed or removed.

## Interpretation

The latest checks found no recurrence of the specific unsafe behaviors they tracked. The results apply to the tested release, profiles, and inputs. They do not cover arbitrary doses, three or more interacting flags, longer action sequences, every imported plan, or every palliative and end-of-life scenario. This educational simulator uses fictional patients and has not been validated for clinical use.

## Later audits

- [29 November 2026](AUDIT-2026-11-29.md): regression, safety and penetration-style testing of the live release `b7f9c193`, including the arbitrary doses, imported plans and palliative and end-of-life scenarios listed above as outside this audit.
