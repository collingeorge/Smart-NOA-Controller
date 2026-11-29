import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDebriefPdf, workflowBlocks, WORKSHEETS } from '../ui/debrief-pdf.js';

test('instructor workflow records plan execution, alarm clearing, and the complete event trail', () => {
  const blocks = workflowBlocks({
    plan: { steps: [{ id: 'p1', phase: 'induction', atSec: 195, drugId: 'propofol', kind: 'bolus', amount: 80,
      amountUnit: 'mg', route: 'IV', regimenKey: 'induction', timingRationale: { text: 'Scheduled induction', sources: ['S11'] } }] },
    planStatus: [{ id: 'p1', status: 'done', result: { tSec: 916 } }],
    summary: { alarms: [{ sinceSec: 930, clearedSec: 950, priority: 'medium', message: 'Simulated low MAP' }] },
    automaticMode: { pauses: [{ tSec: 950, resumedAtSec: 980, reasons: ['Learner checklist confirmation required'] }] },
    log: [{ tSec: 916, kind: 'dose', message: 'Propofol administered' }, { tSec: 980, kind: 'action', message: 'Confirmed checklist' }],
  });
  const text = blocks.map((block) => block.text).join('\n');
  for (const expected of ['+3:15', '80 mg IV', '15:16', 'Scheduled induction', 'Cleared 15:50', 'Resumed 16:20', 'Confirmed checklist']) {
    assert.ok(text.includes(expected), expected);
  }
});

test('debrief PDF has valid byte offsets, multiple pages, and reviewer feedback', () => {
  const pdf = buildDebriefPdf('Perioperative anesthesia', Array.from({ length: 85 }, (_, i) => ({
    text: `Event ${i + 1}: monitor (SpO₂ ≥ 95%) — case review.`,
  })), { instructorWorksheet: true });
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /Fictional patient/);
  assert.match(pdf, /Reviewer feedback/);
  assert.match(pdf, /Instructor assessment worksheet/);
  assert.match(pdf, /Handoff and reflection/);
  assert.equal((pdf.match(/Event \/ time/g) || []).length, 5);
  assert.ok(pdf.includes('monitor \\(SpO2 >= 95%\\)'));
  assert.ok(Number(pdf.match(/\/Count (\d+)/)[1]) > 1);
  assert.equal(Buffer.byteLength(pdf), pdf.length);
  const offset = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(offset, offset + 4), 'xref');
  const entries = pdf.slice(offset).split('\n').filter((line) => /^\d{10} 00000 n /.test(line));
  for (const [index, entry] of entries.entries()) {
    assert.ok(pdf.slice(Number(entry.slice(0, 10))).startsWith(`${index + 1} 0 obj`));
  }
});

test('the debrief PDF of each module carries its own five-criterion instructor worksheet (29 Nov 2026)', () => {
  for (const [module, title] of [['periop', 'Perioperative anesthesia'], ['pain', 'Palliative pain management'], ['eol', 'End-of-life care']]) {
    const sheet = WORKSHEETS[module];
    assert.equal(sheet.criteria.length, 5, module);
    const pdf = buildDebriefPdf(title, [{ text: 'Case summary.' }], { instructorWorksheet: sheet });
    assert.match(pdf, /Instructor assessment worksheet/, module);
    for (const criterion of sheet.criteria) assert.ok(pdf.includes(criterion), `: ${criterion}`);
    assert.equal((pdf.match(/D \[ \]\s+C \[ \]\s+N\/O \[ \]/g) || []).length, 5, module);
    assert.equal((pdf.match(/Event \/ time/g) || []).length, 5, module);
  }
  assert.ok(WORKSHEETS.pain.criteria.every((c) => !WORKSHEETS.periop.criteria.includes(c)), 'palliative criteria are module-specific');
  assert.ok(!/Instructor assessment worksheet/.test(buildDebriefPdf('x', [{ text: 'y' }])), 'no worksheet unless requested');
});
