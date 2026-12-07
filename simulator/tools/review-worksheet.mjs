// Builds simulator/review/clinical-review-worksheet.csv: one row per item a clinician reviewer is asked to judge,
// taken from the code so the worksheet matches what the simulator does (drug regimens, ceilings and
// contraindications from data/drugs.js; the parameter inventory from sim.parameterInventory(); the example cases
// from data/scenarios.js). Reviewer columns are left blank. See simulator/review/CLINICAL-REVIEW-PACKET.md.
// Usage (from the repository root):  node simulator/tools/review-worksheet.mjs [--check]
// --check exits 1 if the CSV is out of date. Pure Node; no network.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as LIB from '../data/drugs.js';
import { derivePatient } from '../engine/patient.js';
import { createSimulation } from '../engine/sim.js';
import { EXAMPLE_PATIENTS, EXAMPLE_PLANS } from '../data/scenarios.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'review');
const file = join(dir, 'clinical-review-worksheet.csv');

const num = (v) => String(Number(v.toPrecision(6)));
/** "default (min–max) unit" for an object holding default/min/max numbers, or null. */
function range(o, unit) {
  if (!o || typeof o !== 'object' || !['default', 'min', 'max'].some((k) => typeof o[k] === 'number')) return null;
  const has = (k) => typeof o[k] === 'number';
  const d = has('default') ? num(o.default) : '';
  let span = '';
  if (has('min') && has('max')) span = o.min !== o.max ? `${num(o.min)}–${num(o.max)}` : d ? '' : num(o.min);
  else if (has('min')) span = `≥ ${num(o.min)}`;
  else if (has('max')) span = `≤ ${num(o.max)}`;
  const body = d && span ? `${d} (range ${span})` : d || span;
  return `${body}${unit ? ` ${unit}` : ''}`.trim();
}
/** Readable dose summary of a regimen: every default/min/max group and plain number, with its path. */
function doseSummary(r) {
  const parts = [];
  const walk = (o, path, unit) => {
    if (o === null || o === undefined) return;
    if (typeof o === 'number') { parts.push(`${path}: ${num(o)}`); return; }
    if (Array.isArray(o)) { o.forEach((v, i) => walk(v, `${path}[${i}]`, unit)); return; }
    if (typeof o !== 'object') return;
    const u = o.unit || (/(^|\.)over(Min|Sec)$/.test(path) ? (path.endsWith('Sec') ? 's' : 'min') : unit);
    const rg = range(o, u);
    if (rg) { parts.push(`${path || 'dose'}: ${rg}`); return; }
    const label = o.when ? `${path} (when ${o.when})` : path;
    for (const [k, v] of Object.entries(o)) if (k !== 'unit') walk(v, label ? `${label}.${k}` : k, u);
  };
  walk(r, '', r.unit);
  return parts.join('; ');
}
const srcOf = (o) => [...new Set(JSON.stringify(o).match(/"S\d+"/g) || [])].map((x) => x.slice(1, -1)).join(' ');

const rows = [];
const add = (tier, section, item, value, provenance, sources, note) => rows.push({ id: `R${String(rows.length + 1).padStart(3, '0')}`, tier, section, item, value, provenance, sources, note });

// Tier 1 — doses the learner is offered, the ceilings and the contraindications (highest consequence if wrong).
for (const d of LIB.DRUGS) {
  for (const [key, r] of Object.entries(d.regimens || {})) {
    add(1, 'drug regimen', `${d.name} — ${key} (${r.kind || 'dose'}${r.scalar ? `, ${r.scalar}` : ''})`, doseSummary(r), 'library', srcOf(r), (r.timing || '').slice(0, 300));
  }
  if (d.ceiling) add(1, 'drug ceiling', `${d.name} — maximum / ceiling`, JSON.stringify(d.ceiling).slice(0, 300), 'library', srcOf(d.ceiling), '');
  const ci = (d.contraindications || []).map((c) => `${c.when}${c.severity ? ` [${c.severity}]` : ''}`).join('; ');
  if (ci) add(1, 'contraindications', `${d.name} — contraindications and cautions`, ci, 'library', srcOf(d.contraindications), '');
}

// Parameter inventory: sourced values and safety settings are tier 1, simulator conventions tier 2, and the
// unvalidated author estimates tier 3 (judged through the example runs, not one by one).
const sim = createSimulation({ patient: derivePatient(EXAMPLE_PATIENTS[0].patient, { library: LIB }), library: LIB });
const SOURCED = new Set(['fda_label', 'guideline', 'trial_or_physiology_study', 'published_model']);
const SAFETY = new Set(['alarm', 'interlock', 'teaching_ceiling', 'rescue']);
for (const x of sim.parameterInventory()) {
  const tier = SOURCED.has(x.provenance) || SAFETY.has(x.component) ? 1 : x.provenance === 'author_estimate_unvalidated' ? 3 : 2;
  const v = typeof x.value === 'number' ? num(x.value) : Array.isArray(x.value) ? x.value.join(', ') : String(x.value);
  add(tier, `parameter: ${x.component}`, `${x.drugId ? `${x.drugId} — ` : ''}${x.name}`, `${v}${x.unit ? ` ${x.unit}` : ''}`, x.provenance, (x.sourceIds || []).join(' '), (x.note || '').slice(0, 300));
}

// Tier 2 — the example cases (fictional patients and their plans): is each a plausible teaching case and plan?
const stepText = (st) => [st.phase, `+${st.atSec}s`, st.drugId, st.kind, st.dose !== undefined ? JSON.stringify(st.dose) : '', st.rate !== undefined ? `rate ${JSON.stringify(st.rate)}` : ''].filter(Boolean).join(' ');
for (const plan of EXAMPLE_PLANS) {
  const pt = EXAMPLE_PATIENTS.find((x) => x.id === plan.patientId);
  add(2, 'example case', `${plan.label} — patient: ${pt ? pt.label : plan.patientId}`, plan.steps.map(stepText).join(' | ').slice(0, 600), 'scenario', srcOf(plan.steps), pt ? JSON.stringify(pt.patient).slice(0, 300) : '');
}

const csvCell = (v) => { const s = String(v ?? '').replace(/\r?\n/g, ' '); return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const head = ['id', 'tier', 'section', 'item', 'simulator_value', 'provenance', 'source_ids', 'note', 'verdict (agree / correct / unsure / not my area)', 'correct_value', 'reviewer_source (primary)', 'reviewer_comment'];
const csv = `${[head, ...rows.map((r) => [r.id, r.tier, r.section, r.item, r.value, r.provenance, r.sources, r.note, '', '', '', ''])].map((r) => r.map(csvCell).join(',')).join('\n')}\n`;

const counts = rows.reduce((a, r) => { a[r.tier] = (a[r.tier] || 0) + 1; return a; }, {});
if (process.argv.includes('--check')) {
  let cur = ''; try { cur = readFileSync(file, 'utf8'); } catch { /* missing */ }
  if (cur !== csv) { console.error('review/clinical-review-worksheet.csv is out of date: run node simulator/tools/review-worksheet.mjs'); process.exit(1); }
  console.log(`clinical-review-worksheet.csv up to date (${rows.length} rows; tier 1: ${counts[1]}, tier 2: ${counts[2]}, tier 3: ${counts[3]})`);
} else {
  mkdirSync(dir, { recursive: true }); writeFileSync(file, csv);
  console.log(`wrote ${file} (${rows.length} rows; tier 1: ${counts[1]}, tier 2: ${counts[2]}, tier 3: ${counts[3]})`);
}
