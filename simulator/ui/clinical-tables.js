import * as library from '../data/drugs.js';
import { PALLIATIVE_OPIOIDS } from '../data/palliative.js';
import { EXAMPLE_PATIENTS } from '../data/scenarios.js';
import { derivePatient } from '../engine/patient.js';
import { palliativeParameterInventory } from '../engine/palliative.js';
import { createSimulation } from '../engine/sim.js';
import { add, h } from './dom.js';

const title = (key) => key.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
const names = { fixed: 'Fixed dose', perKg: 'Weight-based dose', scalar: 'Weight basis', scalarBasis: 'Basis provenance', adjust: 'Adjustments',
  notFor: 'Restrictions', sources: 'References', overMin: 'Duration (min)', intervalH: 'Interval (h)', adjusted: 'Adjusted limit' };
const text = (value) => {
  if (value == null) return '—';
  if (typeof value === 'number') return String(Number(value.toPrecision(7)));
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(text).join('; ');
  if (typeof value === 'object') return Object.entries(value)
    .map(([key, item]) => `${names[key] || title(key)}: ${text(item)}`).join(' · ');
  return String(value);
};

function referenceIds(value, ids = new Set()) {
  if (typeof value === 'string') {
    for (const id of value.match(/\bS\d{1,3}\b/g) ?? []) if (Object.hasOwn(library.SOURCES, id)) ids.add(id);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) referenceIds(item, ids);
  }
  return [...ids].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

const omit = (value, keys) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));

export function clinicalTables() {
  const agents = [...library.DRUGS, ...library.ANTIBIOTICS];
  const dose = agents.flatMap((drug) => Object.entries(drug.regimens ?? {}).map(([key, regimen]) =>
    [drug.name, title(key), text(omit(regimen, ['sources', 'timing', 'note'])),
      [regimen.timing, regimen.note].filter(Boolean).join(' '), referenceIds(regimen)]));
  const safety = agents.flatMap((drug) => {
    const rules = [...(drug.contraindications ?? []), ...(drug.runtimeRules ?? [])];
    const rows = rules.map((rule) => [drug.name, title(rule.severity ?? 'rule'), rule.when ?? rule.surgery ?? '—',
      rule.message ?? rule.note ?? text(omit(rule, ['sources', 'severity', 'when'])), referenceIds(rule)]);
    if (drug.ceiling) rows.unshift([drug.name, 'Ceiling', 'See conditions in rule', text(omit(drug.ceiling, ['sources'])), referenceIds(drug.ceiling)]);
    return rows;
  });
  const palliative = Object.values(PALLIATIVE_OPIOIDS).flatMap((drug) => Object.entries(drug.routes).map(([route, regimen]) =>
    [drug.name, route.toUpperCase(), text(regimen.start), text(regimen.intervalH), regimen.adjustText || '—',
      referenceIds([regimen.sources, regimen.adjustSources])]));
  const patient = derivePatient(EXAMPLE_PATIENTS[0].patient, { library });
  const inventory = createSimulation({ patient, library }).parameterInventory().filter((row) =>
    !['pk', 'pd', 'physiology'].includes(row.component));
  const clinicalRules = [...inventory, ...palliativeParameterInventory()].map((row) =>
    [title(row.component), row.drugId || '—', row.name, `${text(row.value)} ${row.unit ?? ''}`.trim(),
      title(row.provenance), row.note ?? '', referenceIds(row.sourceIds)]);
  return [
    { id: 'periop-dosing', title: 'Perioperative dosing and timing', headings: ['Agent', 'Use', 'Regimen, units and weight basis', 'Timing and notes', 'Sources'], rows: dose },
    { id: 'periop-safety', title: 'Perioperative ceilings, restrictions and warnings', headings: ['Agent', 'Rule type', 'Trigger', 'Simulator behavior and context', 'Sources'], rows: safety },
    { id: 'palliative-dosing', title: 'Palliative and end-of-life opioid regimens', headings: ['Agent', 'Route', 'Starting regimen', 'Interval (h)', 'Adjustments', 'Sources'], rows: palliative },
    { id: 'clinical-rules', title: 'Other clinical and teaching parameters', headings: ['Area', 'Agent', 'Parameter', 'Value and unit', 'Provenance', 'Rationale', 'Sources'], rows: clinicalRules },
  ];
}

export function renderClinicalTables(root) {
  const groups = clinicalTables();
  const registry = document.getElementById('clinical-source-registry').href;
  const search = h('input', { id: 'clinical-table-search', type: 'search', class: 'input', autocomplete: 'off' });
  const status = h('p', { class: 'muted', role: 'status' });
  add(root, h('label', { for: search.id, class: 'label' }, 'Filter all clinical tables'), search, status);
  const records = [];
  for (const group of groups) {
    const body = h('tbody');
    for (const row of group.rows) {
      const ids = row.at(-1);
      const refs = ids.length ? ids.flatMap((id, index) => [
        index ? ' · ' : '', h('a', { href: `${registry}#src-${id}` }, id),
      ]) : 'No cited source for this entry';
      const tr = h('tr', {}, row.slice(0, -1).map((value) => h('td', {}, value)), h('td', {}, refs));
      records.push({ tr, search: row.flat().join(' ').toLowerCase() });
      add(body, tr);
    }
    add(root, h('section', { class: 'card', id: group.id }, h('h2', {}, group.title),
      h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': group.title },
        h('table', { class: 'table table--compact', 'aria-label': group.title },
          h('thead', {}, h('tr', {}, group.headings.map((name) => h('th', { scope: 'col' }, name)))), body))));
  }
  const filter = () => {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    for (const row of records) {
      row.tr.hidden = !row.search.includes(query);
      if (!row.tr.hidden) shown += 1;
    }
    status.textContent = `${shown} of ${records.length} entries shown`;
  };
  search.addEventListener('input', filter);
  filter();
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('clinical-tables');
  if (root) renderClinicalTables(root);
}
