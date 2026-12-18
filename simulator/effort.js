// What this took: animates the figures on the effort page once they scroll into view.
// No data is fetched; every number is written in the HTML and repeated in the tables, so the page
// reads correctly with JavaScript off or with reduced motion.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function formatValue(n, fmt) {
  if (fmt === 'money') return '$' + Math.round(n).toLocaleString('en-US');
  if (fmt === 'k') return Math.round(n).toLocaleString('en-US');
  return String(Math.round(n));
}

function countUp(el) {
  const target = Number(el.dataset.count);
  const fmt = el.dataset.format || '';
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  if (reduce || !Number.isFinite(target)) { el.textContent = prefix + formatValue(target, fmt) + suffix; return; }
  const t0 = performance.now();
  const dur = 1100;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + formatValue(target * eased, fmt) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function growBars(root) {
  for (const bar of root.querySelectorAll('.bar[data-pct]')) bar.style.width = bar.dataset.pct + '%';
  for (const bar of root.querySelectorAll('.month__bar[data-pct]')) bar.style.height = bar.dataset.pct + '%';
}

function reveal(el) {
  el.classList.add('is-in');
  for (const c of el.querySelectorAll('[data-count]')) countUp(c);
  growBars(el);
}

const targets = document.querySelectorAll('.reveal');
if (reduce || !('IntersectionObserver' in window)) {
  targets.forEach(reveal);
} else {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); }
  }, { threshold: 0.2 });
  targets.forEach(t => io.observe(t));
}
