import { SOURCES, LIBRARY_NOTES } from '../data/drugs.js';
import { renderSourceRegistry } from './sources.js';
import { AIRWAY_SOURCES, SOURCE_EXCERPTS } from '../data/airway.js';
import { h, add } from './dom.js';

renderSourceRegistry({ SOURCES, LIBRARY_NOTES }, document.getElementById('source-register'), { standalone: true });
// Airway management module sources (data/airway.js), with how much of each was read. Only read text sets an engine number.
const READ = { full: 'Full text read', abstract: 'Abstract read; full text not yet read (publisher blocks automated access)', none: 'Not yet read; citation confirmed on PubMed' };
const airway = document.getElementById('airway-source-register');
if (airway) {
  for (const [id, s] of Object.entries(AIRWAY_SOURCES)) {
    add(airway, h('article', { class: 'source', id: `src-${id}`, tabindex: '-1' },
      h('h2', {}, h('span', { class: 'source__id' }, `[${id}]`), ' ', h('span', { class: 'source__type' }, 'airway'), h('a', { href: `#src-${id}`, 'aria-label': `Link to source ${id}` }, ' #')),
      h('p', { class: 'source__citation' }, s.cite),
      h('dl', { class: 'source__meta' },
        h('dt', {}, 'Supports'), h('dd', {}, s.supports || '—'),
        h('dt', {}, 'Identifiers'), h('dd', {}, `doi:${s.doi}; PMID ${s.pmid}`),
        h('dt', {}, 'Link'), h('dd', {}, h('a', { href: `https://doi.org/${s.doi}`, rel: 'noopener noreferrer', target: '_blank' }, `https://doi.org/${s.doi}`)),
        h('dt', {}, 'Reading status'), h('dd', {}, READ[s.read] || READ.none),
        ...(SOURCE_EXCERPTS[id] ? [h('dt', {}, 'Quoted verbatim'), h('dd', {}, h('ul', { class: 'list list--tight' }, SOURCE_EXCERPTS[id].map((x) =>
          h('li', {}, h('q', {}, x.quote), ` (${x.where}; applies to: ${x.population}; in the simulator: ${x.use})`))))] : []))));
  }
}
document.getElementById(location.hash.slice(1))?.scrollIntoView();
