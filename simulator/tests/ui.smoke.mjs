// Browser smoke test for the simulator UI (Playwright; Chromium by default, Firefox and WebKit via SMOKE_BROWSER).
// Not part of `npm test` (only *.test.mjs files are loaded there). Run it with `npm run test:ui`.
// It starts its own static file server (Node http, no dependencies) on a free port, serving the
// repository root, and opens /simulator/index.html?test=1 (the ?test=1 flag enables the
// window.__smartNoa test hook: snapshot(), lite(), testClock(on) and advance(sec)).
// DETERMINISTIC (2026-11 timing review): the suite switches the test clock on, so simulated time
// moves ONLY through advance(sec) (synchronous; the guided/automatic runner ticks every second) or
// the explicit +1 s / +10 s / +1 min step buttons. Every wait is a condition on simulated state or
// the DOM; no step depends on wall-clock speed. (One test turns the clock off to check that the
// extubation dialog pauses a playing clock, waiting on explicit DOM/state conditions.)
// Playwright is required: if it cannot be loaded the test FAILS, unless SMOKE_SKIP=1 is set.
// Env:  SMOKE_BROWSER (chromium | firefox | webkit), SIM_URL (use an already running server instead), SHOTS_DIR (optional screenshot folder),
//       SMOKE_SKIP=1 (skip when Playwright is unavailable), PLAYWRIGHT_BROWSERS_PATH / NODE_PATH as needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFile } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHOTS = process.env.SHOTS_DIR || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// SMOKE_BROWSER selects the engine: chromium (default), firefox or webkit (Safari's engine). CI runs all three
// (2026-12 external audit: browser coverage).
const ENGINE = process.env.SMOKE_BROWSER || 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(ENGINE)) throw new Error(`SMOKE_BROWSER must be chromium, firefox or webkit (got ${ENGINE})`);
let browserType = null;
try { browserType = createRequire(import.meta.url)('playwright')[ENGINE]; } catch { try { browserType = (await import('playwright'))[ENGINE]; } catch { browserType = null; } }
const skip = !browserType && process.env.SMOKE_SKIP === '1' ? 'playwright not installed (SMOKE_SKIP=1)' : false;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
/** Minimal static server for the repository root (GET/HEAD only; no directory listing; no path traversal). */
function startServer() {
  const server = createServer((req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep) || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(403).end(); return; }
    readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
  return new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server)); });
}
let URL_ = process.env.SIM_URL || null;
let server = null;

/** Polls fn(arg) in the page until it is truthy (default limit 30 s, like Playwright's). Used instead of
 *  page.waitForFunction, which needs eval: WebKit applies the simulator's own CSP (script-src 'self') to it
 *  even with bypassCSP, so every wait failed there (first WebKit run, 7 Dec 2026). page.evaluate is not affected. */
async function waitFn(page, fn, arg = null, { timeout = 30000 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    let v = false;
    // A navigation during the poll destroys the context; waitForFunction retried then, and so does this.
    try { v = await page.evaluate(fn, arg); } catch (e) { if (!/Execution context was destroyed|navigat/i.test(String(e))) throw e; }
    if (v) return v;
    if (Date.now() > end) throw new Error(`waitFn: timed out after ${timeout} ms waiting for ${String(fn).slice(0, 160)}`);
    await new Promise((r) => { setTimeout(r, 50); });
  }
}
/** Learner acknowledges every open alarm in a list: clicks the first enabled Acknowledge until none is left.
 *  (Not locator.all(): it fixes positions up front and a clicked button leaves the :not([disabled]) list, so
 *  nth(1) vanished in WebKit, first WebKit run 7 Dec 2026.) */
async function ackAll(page, list) {
  const open = page.locator(`${list} button[data-ack]:not([disabled])`);
  for (let i = 0; i < 20 && await open.count(); i++) await open.first().click();
}
const shot = async (page, name, full = true) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name), fullPage: full }); };
const snap = (page) => page.evaluate(() => window.__smartNoa.snapshot());
const lite = (page) => page.evaluate(() => window.__smartNoa.lite());
const simState = async (page) => (await snap(page)).sim;
/** Advances simulated time synchronously (test hook); returns the lite status. */
const adv = (page, sec) => page.evaluate((n) => window.__smartNoa.advance(n), sec);
/** Advances in `chunk`-second steps until pred(lite) holds (simulated-time limit `maxSec`). */
async function advanceUntil(page, pred, { maxSec = 3600, chunk = 5, label = 'condition', resolvePauses = false } = {}) {
  let s = await lite(page); const t0 = s.t;
  for (;;) {
    if (pred(s)) return s;
    if (s.auto && ['stopped', 'manual'].includes(s.auto.state)) throw new Error(`${label}: runner ${s.auto.state} — ${s.auto.message}`);
    if (resolvePauses && s.auto && s.auto.state === 'paused') { await userResolvesPause(page); s = await lite(page); continue; }
    if (s.t - t0 > maxSec) throw new Error(`Timed out (simulated ${maxSec} s) waiting for ${label}; last ${JSON.stringify({ t: s.t, phase: s.phase, v: s.v, auto: s.auto && { state: s.auto.state, cur: s.auto.current && s.auto.current.id, msg: s.auto.message } })}`);
    s = await adv(page, chunk);
  }
}
/** Visible text inside `root` below WCAG 2.2 AA contrast (4.5:1, or 3:1 for large text), measured against the nearest
 *  opaque background. Disabled and aria-disabled controls are exempt (WCAG 1.4.3). Form fields are not checked. */
async function lowContrast(page, root) {
  return page.evaluate((sel) => {
    const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0.5) return c.slice(0, 3); } return [255, 255, 255]; };
    const out = [];
    for (const el of document.querySelector(sel).querySelectorAll('*')) {
      if (['SCRIPT', 'STYLE', 'OPTION', 'SELECT', 'INPUT', 'TEXTAREA', 'CANVAS'].includes(el.tagName)) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('[hidden], [disabled], [aria-disabled="true"]')) continue;
      const a = lum(rgb(cs.color)); const b = lum(bgOf(el)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const px = parseFloat(cs.fontSize); const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push(`${ratio.toFixed(2)}:1 ${el.tagName}${el.id ? '#' + el.id : ''} "${el.textContent.trim().slice(0, 40)}"`);
    }
    return out;
  }, root);
}

async function noHScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
}
/**
 * Current induction sequence (preoxygenation and scheduled-induction gates, 07b/07p): FiO2 1.0 and bag-mask
 * ventilation, then Start induction, advancing simulated time until the post-premedication wait has passed.
 */
async function startInduction(page) {
  let st = await simState(page);
  if (st.airway.fio2 < 1) { await page.selectOption('#aw-fio2', '1'); await page.click('#aw-fio2-set'); }
  st = await simState(page);
  if (!st.airway.maskVentilation) await page.click('#aw-mask');
  for (let i = 0; i < 120; i++) {
    if (await page.isEnabled('#ph-induction')) await page.click('#ph-induction');
    if ((await lite(page)).phase === 'induction') return;
    await adv(page, 10);
  }
  throw new Error('induction never started');
}
/** Secure the airway once depth and block allow, confirm the tube by exhaled CO2, then start maintenance (07m/07o). */
async function toMaintenance(page) {
  await advanceUntil(page, (x) => x.v.tofCount <= 1 && x.v.depthIndex <= 60, { maxSec: 900, label: 'intubating conditions' });
  await page.click('#ph-secure');
  for (let i = 0; i < 60 && !(await page.isEnabled('#ph-confirm-tube')); i++) await adv(page, 5);
  await page.click('#ph-confirm-tube');
  for (let i = 0; i < 60 && !(await page.isEnabled('#ph-maintenance')); i++) await adv(page, 5);
  await page.click('#ph-maintenance');
}
/** Pre-incision items (WHO time out; depth acknowledgement when below the band), then incision (07q). */
async function toSurgery(page) {
  if (await page.isEnabled('#ph-time-out')) await page.click('#ph-time-out');
  if (await page.isEnabled('#ph-depth-review')) await page.click('#ph-depth-review');
  for (let i = 0; i < 60 && !(await page.isEnabled('#ph-surgery')); i++) await adv(page, 5);
  await page.click('#ph-surgery');
}
async function loadCase(page, id) {
  // Start each case from a clean page: close any dialog an earlier failed test left open, return to the
  // perioperative module (29 Nov 2026), so one failure does not cascade into every later test.
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (!(await page.isVisible('#stepper-1'))) { await page.click('#mod-periop'); await page.waitForSelector('#stepper-1'); }
  await page.click('#stepper-1');
  await page.waitForSelector('#pf-example');
  await page.selectOption('#pf-example', id);
  await page.click('#pf-load-example');
  await page.waitForSelector('#pf-continue');
}
async function toRun(page) {
  await page.click('#pf-continue'); await page.waitForSelector('#as-continue');
  await page.click('#as-continue'); await page.waitForSelector('#pl-continue');
  await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
}


// ---- guided / automatic modes
const autoStatus = async (page) => { const x = await snap(page); return x.auto ? { ...x.auto, t: x.sim.t, phase: x.sim.phase, v: x.sim.v, ready: x.sim.ready } : null; };
const simLog = async (page) => (await snap(page)).sim.log;
/** Waits (wall clock, no simulated time) until the gate button is not in its post-click cooldown. */
const gateIdle = (page) => waitFn(page, () => { const b = document.getElementById('auto-gate'); return !b || !b.dataset.busy; });
/** Clicks a button if it is visible and enabled; returns whether it was clicked. */
async function clickIf(page, sel) { const l = page.locator(sel); if (await l.count() && await l.isVisible() && await l.isEnabled()) { await l.click(); return true; } return false; }
/** The clinician's checklist buttons (WHO time out, index below band, missing prophylaxis). */
async function clinicianItems(page) {
  let n = 0;
  for (const sel of ['#auto-timeout', '#auto-depth-ack', '#auto-abx-give']) if (await clickIf(page, sel)) n++;
  return n;
}
/** Releases a latched hold as the user: "Resume hold" → tick "I have reviewed the cause" → "Release hold". */
async function releaseHold(page) {
  await page.click('#mon-resume');
  await page.check('#mon-release-check');
  await page.click('#mon-release-ok');
}
/** Acts as the user when the runner pauses: acknowledge HIGH alarms, release a latched hold, clinician items, press Resume. */
async function userResolvesPause(page) {
  await ackAll(page, '#mon-alarms');
  if (await page.isEnabled('#mon-resume')) await releaseHold(page);
  await clinicianItems(page);
  if (await page.isEnabled('#auto-resume')) await page.click('#auto-resume');
}
async function waitAuto(page, pred, { maxSec = 14000, label = 'auto condition', resolvePauses = true } = {}) {
  return advanceUntil(page, (s) => !!s.auto && pred({ ...s.auto, t: s.t, phase: s.phase, v: s.v, ready: s.ready }), { maxSec, chunk: 10, label, resolvePauses });
}
/**
 * Guided gate: advance simulated time until the gate button shows `label` and is enabled (resolving
 * pauses as a user; with clinician:true also pressing the clinician checklist buttons), then click it.
 */
async function gate(page, label, { maxSec = 5000, clinician = false, chunk = 5 } = {}) {
  await gateIdle(page);
  let s = await lite(page); const t0 = s.t;
  for (;;) {
    const dom = await page.evaluate(() => { const b = document.getElementById('auto-gate'); return b ? { text: b.textContent.trim(), on: !b.disabled && !b.hidden } : null; });
    if (dom && dom.text === label && dom.on) { await page.click('#auto-gate'); await gateIdle(page); return s; }
    if (s.auto && ['stopped', 'manual', 'completed'].includes(s.auto.state)) throw new Error(`gate ${label}: runner ${s.auto.state} — ${s.auto.message}`);
    if (s.auto && s.auto.state === 'paused') { await userResolvesPause(page); s = await lite(page); continue; }
    if (clinician && dom && dom.text === label && await clinicianItems(page)) { s = await lite(page); continue; }
    if (s.t - t0 > maxSec) throw new Error(`Timed out (simulated ${maxSec} s) waiting for gate ${label}; DOM ${JSON.stringify(dom)}; ${JSON.stringify(s.auto && s.auto.current && s.auto.current.unmet)}`);
    s = await adv(page, chunk);
  }
}
const GUIDED_BANNER = 'Guided mode: each phase runs from your approved plan; you confirm every transition. Educational simulation — not a closed-loop controller or a clinical recommendation.';
const FULL_BANNER = 'Automatic demonstration: scripted sequence, not a closed-loop controller or a clinical recommendation';

test(`simulator UI smoke (${ENGINE})`, { skip, timeout: 900000 }, async (t) => {
  assert.ok(browserType, `Playwright (${ENGINE}) could not be loaded: install it (npm i -D playwright; npx playwright install ${ENGINE}) or set SMOKE_SKIP=1 to skip explicitly`);
  if (!URL_) { server = await startServer(); URL_ = `http://127.0.0.1:${server.address().port}/simulator/index.html?test=1`; }
  const browser = await browserType.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, bypassCSP: true });
  const page = await ctx.newPage();
  const problems = [];
  // Page-wide guard (05l final review): no text node may ever render as "null", "undefined", "NaN" or "[object …]".
  await page.addInitScript(() => {
    const bad = (txt) => /^\s*(null|undefined|NaN)\s*$/.test(txt) || /\[object [A-Za-z]+\]/.test(txt);
    window.__junkText = [];
    const scan = (n) => {
      if (n.nodeType === 3) { if (bad(n.data)) window.__junkText.push(`${n.parentElement ? n.parentElement.id || n.parentElement.className || n.parentElement.tagName : '?'}: ${n.data.slice(0, 80)}`); return; }
      if (n.nodeType === 1) for (const c of n.childNodes) scan(c);
    };
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') scan(m.target); for (const x of m.addedNodes || []) scan(x); } })
      .observe(document, { subtree: true, childList: true, characterData: true });
  });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || /Content Security Policy|Refused to/i.test(m.text())) problems.push(`console ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  // A renderer crash makes every later subtest fail with "Target crashed"; record where it happened.
  page.on('crash', () => { problems.push('renderer crashed'); console.error(`[${ENGINE}] renderer crashed at ${new Date().toISOString()}`); });
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  page.on('request', (r) => { if (!r.url().startsWith(new URL(URL_).origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`); });

  try {
    await page.goto(URL_);
    await page.waitForSelector('#pf-continue');
    assert.equal(await page.evaluate(() => window.__smartNoa.testClock(true)), true, 'step-driven test clock on');
    assert.match(await page.textContent('.sim-banner'), /SIMULATION — fictional patient — educational use only\. Not a medical device\. Not medical advice\./);

    await t.test('guided starter opens the learning case and provides an instructor export', async () => {
      await page.click('#pf-start-guided');
      await page.waitForSelector('#stepper-2[aria-current="step"]');
      assert.match(await page.textContent('main'), /malignant hyperthermia/i);
      await page.click('#stepper-3');
      await page.getByText('Why this dose?', { exact: true }).first().waitFor();
      await page.click('#stepper-4');
      await page.waitForSelector('#auto-banner:not([hidden])');
      await page.click('#mon-debrief');
      await page.waitForSelector('#db-instructor');
      await page.goto(URL_);
      await page.waitForSelector('#pf-continue');
      assert.equal(await page.evaluate(() => window.__smartNoa.testClock(true)), true);
    });

    await t.test('validation shows inline messages', async () => {
      await page.fill('#pf-ageYears', '12');
      await page.click('#pf-continue');
      await page.waitForSelector('#pf-error-summary:not([hidden])');
      assert.match(await page.textContent('#pf-ageYears-err'), /between 18 and 90/);
      assert.equal(await page.getAttribute('#pf-ageYears', 'aria-invalid'), 'true');
      await page.fill('#pf-ageYears', '34');
    });

    await t.test('each example case loads and all five steps render', async () => {
      for (const id of ['healthy_adult', 'elderly_cad_ckd', 'obese_osa', 'mh_susceptible']) {
        await loadCase(page, id);
        await toRun(page);
        await page.click('[data-step="60"]');
        await page.click('#mon-debrief'); await page.waitForSelector('#db-download');
        assert.doesNotMatch(await page.textContent('main'), /\[object /, 'debrief never shows [object …]'); { const rl = await page.$$eval('#db-root .ready-list li, main .ready-list li', (ls) => ls.map((l) => l.textContent)); for (const row of rl) assert.match(row, / — /, `debrief readiness row: ${row}`); }
        assert.ok(await page.isVisible('#db-totals') || (await page.textContent('main')).includes('No drugs given'), `${id}: debrief`);
      }
      // MH-susceptible: volatile agents and succinylcholine are locked
      await loadCase(page, 'mh_susceptible'); await page.click('#pf-continue'); await page.waitForSelector('#as-continue');
      const as = await page.textContent('main');
      assert.match(as, /Sevoflurane[\s\S]*LOCKED/); assert.match(as, /Succinylcholine/);
    });

    await t.test('GA case: induction → airway → maintenance → emergence → sugammadex → extubation (step-driven)', async () => {
      await loadCase(page, 'healthy_adult');
      await shot(page, '1-patient.png');
      await page.click('#pf-continue'); await page.waitForSelector('#as-continue'); await shot(page, '2-assessment.png');
      await page.click('#as-continue'); await page.waitForSelector('#pl-continue');
      assert.ok((await page.locator('.src-tag').count()) > 5, 'source tags on plan');
      await shot(page, '3-plan.png');
      await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
      await adv(page, 760); // pre-op holding: premedication, then transfer/setup/preoxygenation time (manual mode)
      await startInduction(page);
      await advanceUntil(page, (s) => s.v.tofCount === 0 && s.v.depthIndex < 60, { maxSec: 900, label: 'paralysis + depth' });
      await shot(page, '4-run-induction.png');
      await toMaintenance(page);
      await toSurgery(page);
      let s = await lite(page);
      assert.ok(s.phase === 'maintenance' && s.airway.secured && s.airway.ventilated, 'maintenance');
      // Airway view on the same screen (default "Both"): same patient and clock; ventilator settings drive the case.
      assert.ok(await page.isVisible('#awv'), 'airway view shown with the anaesthesia monitor');
      assert.ok(await page.isVisible('#mon-charts'), 'anaesthesia charts shown in Both view');
      let av = await page.evaluate(() => window.__smartNoa.airwayView());
      assert.equal(av.view, 'split'); assert.equal(av.traces.co2, 150); assert.ok(av.maxCo2 > 20, 'capnogram shows CO2 returning');
      { // Side by side (default, 2026-12): airway column left, haemodynamics right, same row, each scrolls on its own.
        const g = await page.evaluate(() => { const l = document.getElementById('hmi-col-airway').getBoundingClientRect(); const r = document.getElementById('hmi-col-hemo').getBoundingClientRect(); const cs = (id) => getComputedStyle(document.getElementById(id)).overflowY; return { top: Math.abs(l.top - r.top), lr: l.right <= r.left, lw: l.width, rw: r.width, lo: cs('hmi-col-airway'), ro: cs('hmi-col-hemo'), airwayLeft: !!document.querySelector('#hmi-col-airway #awv'), tilesRight: !!document.querySelector('#hmi-col-hemo #mon-charts') }; });
        assert.ok(g.top < 2 && g.lr && g.lw > 300 && g.rw > 300, `columns side by side (${JSON.stringify(g)})`);
        assert.ok(g.lo === 'auto' && g.ro === 'auto' && g.airwayLeft && g.tilesRight, `each column scrolls; airway left, charts right (${JSON.stringify(g)})`);
        // Scrolled down, the toolbar stays on screen below the sticky simulation banner and Play is not covered.
        const sticky = await page.evaluate(() => { const y = scrollY; const sp = document.getElementById('hmi-split').getBoundingClientRect(); scrollTo(0, y + sp.top + sp.height / 2 - innerHeight / 2); const bn = document.querySelector('.sim-banner').getBoundingClientRect(); const pl = document.getElementById('mon-play').getBoundingClientRect(); const hit = document.elementFromPoint(pl.left + pl.width / 2, pl.top + pl.height / 2); const out = { scrolled: scrollY > 300, bannerBottom: bn.bottom, playTop: pl.top, playOnTop: !!(hit && hit.closest('#mon-play')) }; scrollTo(0, y); return out; });
        assert.ok(sticky.scrolled && sticky.playTop >= sticky.bannerBottom - 0.5 && sticky.playOnTop, `toolbar sticky and uncovered (${JSON.stringify(sticky)})`);
        // Drug table: a drug given only as a bolus says so instead of "—".
        const rows = await page.$$eval('#hmi table tbody tr', (rs) => rs.map((r) => [...r.cells].map((c) => c.textContent.trim())));
        const fent = rows.find((row) => row[0] === 'Fentanyl');
        assert.ok(fent && /^no infusion · last bolus \d\d:\d\d$/.test(fent[1]), `fentanyl rate cell: ${fent && fent[1]}`);
        assert.ok(rows.every((row) => row.length < 2 || row[1] !== '—'), 'no bare dash in a rate cell');
      }
      assert.match(await page.textContent('#awv-status'), /exhaled CO2 confirmed/);
      assert.equal((await page.textContent('#awv-paw')).trim(), '—', 'no pressures before ventilator settings are entered');
      await page.selectOption('#awv-mode', 'VC');
      for (const [id, v] of [['#awv-vt', '7'], ['#awv-rr-set', '14'], ['#awv-peep', '5'], ['#awv-ie', '0.5'], ['#awv-palarm', '35']]) await page.fill(id, v);
      await page.click('#awv-vent-set');
      assert.match(await page.textContent('#awv-vent-out'), /Ventilator settings entered: volume control 7 mL\/kg PBW/);
      await adv(page, 30);
      s = await lite(page); assert.equal(s.v.rr, 14); assert.equal(s.airway.vent.rr, 14);
      assert.match(await page.textContent('#awv-paw'), /^\d+\/\d+$/);
      av = await page.evaluate(() => window.__smartNoa.airwayView()); assert.ok(av.maxPaw > 5, 'airway-pressure trace drawn');
      assert.ok((await page.textContent('#awv-seq')).includes('✓ Ventilate'));
      // Settings predicting marked hypoventilation need a second, explicit click (logged), then return to the normal settings.
      await page.fill('#awv-vt', '3'); await page.fill('#awv-rr-set', '6'); await page.click('#awv-vent-set');
      assert.ok(await page.isVisible('#awv-vent-confirm'), 'confirmation button shown'); assert.match(await page.textContent('#awv-vent-out'), /Confirm explicitly/);
      await page.click('#awv-vent-confirm'); assert.match(await page.textContent('#awv-vent-out'), /hypoventilation confirmed by the clinician/);
      assert.ok(!(await page.isVisible('#awv-vent-confirm')));
      await page.fill('#awv-vt', '7'); await page.fill('#awv-rr-set', '14'); await page.click('#awv-vent-set'); await adv(page, 10);
      // Ventilation modes: guided (propose → approve), automatic hold, then a manual change hands control back.
      await page.selectOption('#awv-vm-mode', 'guided');
      assert.ok(await page.isVisible('#awv-vm-targets')); assert.equal(await page.inputValue('#awv-vm-et-lo'), '', 'targets are not pre-filled');
      await page.click('#awv-vm-start'); assert.match(await page.textContent('#awv-vm-out'), /must be a number/);
      for (const [k, v] of [['et-lo', '40'], ['et-hi', '45'], ['spo2', '92'], ['peak', '30'], ['rr-lo', '8'], ['rr-hi', '20'], ['vt-lo', '6'], ['vt-hi', '8'], ['fio2-lo', '0.3'], ['fio2-hi', '1']]) await page.fill(`#awv-vm-${k}`, v);
      await page.click('#awv-vm-start'); assert.match(await page.textContent('#awv-vm-status'), /^Guided:/);
      { let pend = false; for (let i = 0; i < 12 && !pend; i++) { await adv(page, 10); pend = await page.isVisible('#awv-vm-approve'); } assert.ok(pend, 'a proposal is shown'); }
      assert.match(await page.textContent('#awv-vm-pending'), /Proposal 1: rate 14 → 12 — EtCO2 \d+ below your target 40–45/);
      assert.deepEqual(await lowContrast(page, '#awv'), [], 'airway view with a pending proposal: text contrast');
      assert.equal((await lite(page)).airway.vent.rr, 14, 'not applied before approval');
      await page.click('#awv-vm-approve'); await adv(page, 1); assert.equal((await lite(page)).airway.vent.rr, 12); assert.ok((await simLog(page)).some((l) => /Clinician approved: rate 14 → 12/.test(l.message)));
      await page.selectOption('#awv-vm-mode', 'auto'); await page.selectOption('#awv-vm-policy', 'hold'); await page.fill('#awv-vm-rr-lo', '8');
      await page.click('#awv-vm-start'); assert.match(await page.textContent('#awv-vm-status'), /^Automatic \(hold\)/);
      await page.fill('#awv-rr-set', '14'); await page.click('#awv-vent-set'); await adv(page, 2);
      assert.match(await page.textContent('#awv-vm-status'), /^Manual/, 'a manual change ends automatic mode');
      assert.equal(await page.inputValue('#awv-vm-mode'), 'manual', 'the mode dropdown follows the hand-back'); assert.ok(await page.isHidden('#awv-vm-targets'));
      { const src = await page.context().newPage(); await src.goto(new URL('sources.html', page.url()).href); await src.waitForSelector('#src-A1');
        assert.match(await src.textContent('#airway-source-register'), /Difficult Airway Society 2025[\s\S]*Abstract read/); assert.equal(await src.locator('#airway-source-register article.source').count(), 8);
        assert.match(await src.textContent('#src-V1'), /Full text read[\s\S]*Quoted verbatim[\s\S]*6–8 ml kg−1 predicted body weight/); assert.match(await src.textContent('#src-A3'), /Critically ill adults only/); await src.close(); }
      await page.click('#mon-view-anesthesia'); assert.ok(!(await page.isVisible('#awv')), 'Anesthesia view hides the airway monitor');
      await page.click('#mon-view-airway'); assert.ok(await page.isVisible('#awv')); assert.ok(!(await page.isVisible('#mon-charts')), 'Airway view hides the anaesthesia charts'); await shot(page, '4-run-airway-view.png');
      assert.ok(await page.isVisible('#ph-endsurgery') || await page.isVisible('#aw-fio2'), 'case controls stay available in Airway view');
      await page.click('#mon-view-both'); assert.ok(await page.isVisible('#awv') && await page.isVisible('#mon-charts'));
      s = await lite(page);
      await page.selectOption('#aw-fio2', '0.5'); await page.click('#aw-fio2-set');
      await advanceUntil(page, (x) => x.t > s.t + 600, { maxSec: 700, chunk: 60, label: '10 min maintenance' });
      assert.notEqual((await page.textContent('#tile-mac .tile__value')).trim(), '—', 'total MAC shown');
      // processed-EEG index tile and chart show the GA band (sourced)
      assert.match(await page.textContent('#tile-depth'), /Processed-EEG depth index \(BIS-style, simulated\)/);
      assert.match(await page.textContent('#tile-depth .tile__sub'), /GA band 40–60: (in band|below band|above band)/);
      assert.match(await page.textContent('#mon-charts figcaption >> nth=3'), /GA band 40–60/);
      assert.match(await page.textContent('#mon-depth-band'), /not a BIS value \(BIS is a trademark of its owner\)/);
      assert.ok(await page.locator('#mon-depth-band .src-tag', { hasText: 'S52' }).count());
      await shot(page, '4-run-maintenance.png');
      await page.click('#ph-endsurgery');
      await page.click('#ph-emergence');
      await advanceUntil(page, (x) => x.v.tofRatio >= 0.9, { maxSec: 900, label: 'TOFR ≥ 0.9 after sugammadex' });
      const log = (await simLog(page)).map((e) => e.message).join('\n');
      assert.match(log, /Sugammadex .* bolus/);
      s = await advanceUntil(page, (x) => x.ready, { maxSec: 1800, chunk: 1, label: 'extubation readiness' });
      assert.ok((await simState(page)).ready, 'readiness met (clock does not move between steps)');
      await page.click('#ph-extubate');
      await page.waitForSelector('#ext-confirm');
      await page.click('#ext-confirm');
      assert.equal((await simState(page)).airway.secured, false);
      // The monitor re-renders when the extubation dialog closes (its 'close' event, a separate browser task). This step
      // failed in CI (Chromium 131) from 3 Dec 2026 but passed locally (Chromium 153); the cause was not reproduced. Wait
      // (bounded) for the re-render, and on failure report what the screen and the engine showed. A view that never
      // updates still fails.
      await waitFn(page, () => document.querySelector('#awv-seq')?.textContent.includes('✓ Emergence') && document.querySelector('#awv-paw')?.textContent.trim() === '—', null, { timeout: 10000 })
        .catch(() => {});
      { const seq = await page.textContent('#awv-seq'); const diag = await page.evaluate(() => ({ seqLists: document.querySelectorAll('#awv-seq').length, dialogOpen: document.getElementById('extubate-dialog').open, lastLog: (window.__smartNoa.snapshot().sim?.log || []).slice(-1).map((e) => e.message)[0], secured: window.__smartNoa.lite().airway.secured, phase: window.__smartNoa.lite().phase }));
        assert.ok(seq.includes('✓ Emergence'), `airway sequence completes at extubation; shown: ${JSON.stringify(seq.slice(-160))}; ${JSON.stringify(diag)}`); }
      assert.equal((await page.textContent('#awv-paw')).trim(), '—', 'ventilator readout ends at extubation');
      await page.click('#mon-debrief'); await page.waitForSelector('#db-download');
      assert.doesNotMatch(await page.textContent('main'), /\[object /, 'debrief never shows [object …]'); { const rl = await page.$$eval('#db-root .ready-list li, main .ready-list li', (ls) => ls.map((l) => l.textContent)); for (const row of rl) assert.match(row, / — /, `debrief readiness row: ${row}`); }
      assert.match(await page.textContent('main'), /Extubated at .* readiness met/);
      assert.match(await page.textContent('#db-vent-modes'), /Proposals 1 \(approved 1, declined 0\)/);
      assert.ok(await page.isVisible('#db-timing'), 'debrief timing check');
      assert.match(await page.textContent('#db-timing'), /Opioid → hypnotic/);
      await shot(page, '5-debrief.png');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#db-download')]);
      assert.match(dl.suggestedFilename(), /\.json$/);
    });

    await t.test('extubating when not ready is blocked (no override) and the tube stays in', async () => {
      await page.click('#stepper-4'); await page.waitForSelector('#mon-play');
      await page.click('#mon-debrief'); await page.click('.actions .btn:has-text("Run again")');
      await page.waitForSelector('#mon-play');
      // induction drugs wait for the 2-min premedication; propofol +3:00 and rocuronium +4:00 after fentanyl → asleep after 7 min
      await startInduction(page);
      await toMaintenance(page);
      await page.click('#ph-emergence');
      await page.click('#ph-extubate');
      await page.waitForSelector('#extubate-dialog[open]');
      assert.match(await page.textContent('#extubate-body'), /Extubation is blocked/);
      assert.equal(await page.locator('#ext-confirm').count(), 0, 'no Extubate button while readiness is unmet');
      await page.click('#extubate-dialog .btn:has-text("Cancel")');
      assert.equal((await simState(page)).airway.secured, true, 'tube stays in');
      const log = (await simLog(page)).map((e) => e.message).join('\n');
      assert.doesNotMatch(log, /despite unmet readiness/);
    });

    await t.test('MAC moderate sedation case runs', async () => {
      await loadCase(page, 'obese_osa');
      await page.click('#pf-continue'); await page.waitForSelector('#as-continue'); await page.click('#as-continue'); await page.waitForSelector('#pl-continue');
      assert.ok(await page.isChecked('#pl-mode-MAC')); assert.ok(await page.isChecked('#pl-target-moderate'));
      assert.match(await page.textContent('#pl-target'), /exhaled-CO2/);
      await page.click('#pl-continue'); await page.waitForSelector('#ph-sedation');
      await page.selectOption('#aw-fio2', '0.4'); await page.click('#aw-fio2-set');
      await page.click('#ph-sedation');
      const s = await advanceUntil(page, (x) => x.t > 480, { maxSec: 600, chunk: 30, label: 'MAC 8 min' });
      assert.equal(s.phase, 'sedation');
      assert.ok(['awake', 'minimal', 'moderate', 'deep', 'general'].includes(s.v.sedationLevel));
    });

    await t.test('sensor fault: tiles show "—" (accessible label), RED/HOLD, charts gap, restored when the fault clears', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await startInduction(page); await page.click('[data-step="10"]');
      await page.click('#sf-hr_sensor_fault');
      await page.click('[data-step="1"]'); await page.click('[data-step="1"]');
      assert.equal((await page.textContent('#tile-hr .tile__value')).trim(), '—');
      assert.equal(await page.getAttribute('#tile-hr .tile__value', 'aria-label'), 'no valid reading (sensor fault)');
      assert.match(await page.textContent('#tile-hr .tile__sub'), /SENSOR FAULT/);
      assert.match(await page.textContent('#mon-il-badge'), /RED|HOLD/);
      assert.match(await page.textContent('#mon-alarms'), /HR sensor fault/);
      assert.doesNotMatch(await page.textContent('#mon-log'), /NaN/);
      assert.match(await page.textContent('#mon-log'), /HR=unusable/);
      const gap = await snap(page);
      assert.equal(gap.hist.hr[gap.hist.hr.length - 1], null, 'the trend chart holds a gap (NaN sample), not the stale value');
      await shot(page, '4-run-alarm.png');
      // MAP and SpO2 faults: BP tile shows "—" (no stale systolic/diastolic), advisory reads "MAP reading unusable"
      await page.click('#sf-map_sensor_fault'); await page.click('#sf-spo2_probe_off');
      await page.click('[data-step="1"]'); await page.click('[data-step="1"]');
      for (const k of ['bp', 'spo2']) {
        assert.equal((await page.textContent(`#tile-${k} .tile__value`)).trim(), '—', k);
        assert.equal(await page.getAttribute(`#tile-${k} .tile__value`, 'aria-label'), 'no valid reading (sensor fault)', k);
      }
      assert.doesNotMatch(await page.textContent('#tile-bp'), /\d+\/\d+|MAP \d/);
      assert.match(await page.textContent('#adv-headline'), /MAP reading unusable/);
      await page.click('[data-step="60"]'); await page.click('[data-step="60"]');
      assert.match(await page.textContent('#mon-il-badge'), /HOLD/);
      for (const k of ['hr', 'bp', 'spo2']) {
        const v = (await page.textContent(`#tile-${k} .tile__value`)).trim();
        assert.match(v, /^\d+(\/\d+)?$/, `${k} restored after the fault clears: ${v}`);
        assert.equal(await page.getAttribute(`#tile-${k} .tile__value`, 'aria-label'), null, k);
      }
      await releaseHold(page);
      assert.match(await page.textContent('#mon-log'), /Hold released by explicit user action/);
      assert.match(await page.textContent('#mon-log'), /acknowledged by clinician/);
    });

    // ---- interlock hardening (2026-11): acknowledged release, persistent reasons, suspension
    const CLINICIAN_LINE = 'Releasing this hold is a clinician decision. The simulation does not assess whether restart is appropriate.';
    await t.test('interlock hold: "Resume hold" opens a confirmation (reasons, HR/MAP, clinician line); release needs the checkbox; both steps logged; held infusion stays at zero', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.selectOption('#ad-drug', 'dexmedetomidine'); await page.selectOption('#ad-kind', 'infusion');
      await page.fill('#ad-value', '0.4'); await page.click('#ad-give');
      await adv(page, 5);
      assert.equal((await snap(page)).sim.drugs.dexmedetomidine.infusionRate, 0.4);
      await page.click('#sf-hr_sensor_fault'); await adv(page, 3);
      const st = await snap(page);
      assert.ok(st.sim.interlocks.holdLatched); assert.equal(st.sim.drugs.dexmedetomidine.infusionRate, 0);
      assert.ok(await page.isVisible('#mon-hold-banner'));
      assert.equal(await page.getAttribute('#mon-hold-banner', 'role'), 'status');
      assert.match(await page.textContent('#mon-hold-banner'), /HOLD #1 latched since \d\d:\d\d — held: Dexmedetomidine, Ketamine, Lidocaine[^—]* — reason\(s\): invalid sensor \(HR=unusable\)/);
      // Cancel leaves the hold latched
      await page.click('#mon-resume'); assert.ok(await page.isVisible('#mon-release'));
      await page.click('#mon-release-cancel'); assert.ok(await page.isHidden('#mon-release'));
      assert.ok((await snap(page)).sim.interlocks.holdLatched);
      await adv(page, 70); // the fault clears; the hold stays, and so does its reason
      assert.match(await page.textContent('#mon-hold-banner'), /invalid sensor \(HR=unusable\)/);
      await page.click('#mon-resume');
      assert.equal((await page.textContent('#mon-release-resp')).trim(), CLINICIAN_LINE);
      assert.ok(await page.isVisible('#mon-release-resp'));
      assert.match(await page.textContent('#mon-release-held'), /Dexmedetomidine, Ketamine, Lidocaine/);
      assert.match(await page.textContent('#mon-release-reasons'), /invalid sensor \(HR=unusable\) \(at \d\d:\d\d\)/);
      assert.match(await page.textContent('#mon-release-vitals'), /^Now: HR \d+ \/min · MAP \d+ mmHg$/);
      assert.equal(await page.isEnabled('#mon-release-ok'), false, 'disabled until the checkbox is ticked');
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'release panel at 390 px'); await shot(page, 'phone-release-panel.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.check('#mon-release-check'); assert.equal(await page.isEnabled('#mon-release-ok'), true);
      await page.click('#mon-release-ok');
      assert.match(await page.textContent('#mon-feedback'), /Hold acknowledged and released \(both logged\)\. Held infusions stay at zero/);
      assert.ok(await page.isHidden('#mon-release'));
      const log = await simLog(page);
      const iAck = log.findIndex((l) => l.kind === 'interlock' && /^Hold #1 acknowledged by clinician/.test(l.message));
      const iRel = log.findIndex((l) => l.kind === 'interlock' && /^Hold released by explicit user action \(resume_hold\): Hold #1 released by clinician/.test(l.message));
      assert.ok(iAck >= 0 && iRel > iAck, 'acknowledgment then release, both logged');
      for (let k = 0; k < 6; k++) { await adv(page, 10); assert.equal((await snap(page)).sim.drugs.dexmedetomidine.infusionRate, 0, 'not restored after release'); }
      assert.ok(await page.isHidden('#mon-hold-banner'));
      assert.match(await page.textContent('#mon-il-badge'), /GREEN|no active hold/);
    });

    await t.test('interlock suspension: confirmation with a required reason, banner with countdown, suppressed HR breach (no latch), expiry, End suspension now, debrief, phone width', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#mon-suspend');
      assert.ok(await page.isVisible('#mon-suspend-panel'));
      assert.equal(await page.isEnabled('#mon-suspend-ok'), false);
      await page.fill('#mon-suspend-reason', '   ');
      assert.equal(await page.isEnabled('#mon-suspend-ok'), false, 'whitespace-only reason');
      const reason = '<b>vagal</b> test "q" é';
      await page.fill('#mon-suspend-reason', reason); await page.selectOption('#mon-suspend-dur', '60');
      await page.click('#mon-suspend-ok');
      assert.ok(await page.isVisible('#mon-suspended'));
      assert.equal(await page.getAttribute('#mon-suspended', 'role'), 'status');
      assert.equal(await page.getAttribute('#mon-suspended', 'aria-live'), 'polite');
      const text = async () => (await page.textContent('#mon-suspended')).replace(/\s+/g, ' ');
      assert.match(await text(), /INTERLOCKS SUSPENDED — HR\/MAP holds will not latch · 01:00 left · by clinician/);
      assert.ok((await text()).includes(`reason: ${reason}`), 'reason rendered verbatim as text');
      assert.equal(await page.locator('#mon-suspended b').count(), 0, 'never rendered as HTML');
      assert.match(await page.textContent('#mon-il-badge'), /SUSPENDED|holds suspended/i);
      assert.ok(await page.isDisabled('#mon-suspend'), 'no second suspension while one is active');
      await page.evaluate(() => window.__smartNoa.inject('vagal_bradycardia'));
      await adv(page, 25);
      let st = await snap(page);
      assert.ok(st.sim.v.hr < 48, `HR ${st.sim.v.hr}`);
      assert.equal(st.sim.interlocks.holdLatched, false, 'no hold latched during the suspension');
      assert.ok(st.sim.log.some((l) => l.kind === 'interlock' && /^HR \d+ < 48 → interlock SUSPENDED by clinician \(00:\d\d left\): no hold latched$/.test(l.message)), 'breach logged as suppressed');
      assert.match(await text(), /00:3\d left/);
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'suspension banner at 390 px'); await shot(page, 'phone-suspension.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await adv(page, 40);
      assert.ok(await page.isHidden('#mon-suspended'), 'banner gone after expiry');
      st = await snap(page);
      assert.ok(st.sim.log.some((l) => /^Suspension expired after 60 s → HR\/MAP interlocks active$/.test(l.message)));
      assert.doesNotMatch(await page.textContent('#mon-il-badge'), /SUSPENDED|holds suspended/i);
      await page.click('#mon-suspend'); await page.fill('#mon-suspend-reason', 'second'); await page.selectOption('#mon-suspend-dur', '120');
      await page.click('#mon-suspend-ok'); await adv(page, 5);
      assert.match(await text(), /01:55 left/);
      await page.click('#mon-suspend-end');
      assert.ok(await page.isHidden('#mon-suspended'));
      assert.ok((await simLog(page)).some((l) => /^Suspension ended by clinician \(01:55 left\) → HR\/MAP interlocks active$/.test(l.message)));
      await page.click('#mon-debrief'); await page.waitForSelector('#db-il-actions');
      const acts = await page.textContent('#db-il-actions');
      assert.match(acts, /Interlocks SUSPENDED by clinician for 60 s/); assert.match(acts, /Suspension expired/); assert.match(acts, /Suspension ended by clinician/);
    });

    await t.test('starting a suspension ends automatic mode (manual control); opening the form does not', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-full');
      await waitAuto(page, (x) => x.state === 'running' && x.t > 5, { label: 'auto running' });
      await page.click('#mon-suspend');
      assert.notEqual((await autoStatus(page)).state, 'manual', 'opening the form is not manual control');
      await page.fill('#mon-suspend-reason', 'demo'); await page.click('#mon-suspend-ok');
      assert.equal((await autoStatus(page)).state, 'manual', 'starting a suspension ends automatic mode');
      assert.ok(await page.isVisible('#mon-suspended'));
    });

    await t.test('05r: while interlocks are suspended "Start guided mode" and "Run full case automatically" are disabled and show the engine message; the suspension is kept', async () => {
      const MSG = 'Interlocks are suspended (manual override). End the suspension, or let it expire, before starting guided or automatic mode.';
      await loadCase(page, 'healthy_adult'); await toRun(page);
      assert.ok(await page.isEnabled('#auto-guided')); assert.ok(await page.isEnabled('#auto-full'));
      assert.ok(await page.isHidden('#auto-suspended-note'));
      await adv(page, 5);
      await page.click('#mon-suspend'); await page.fill('#mon-suspend-reason', 'teaching check'); await page.selectOption('#mon-suspend-dur', '60');
      await page.click('#mon-suspend-ok');
      assert.ok(await page.isVisible('#mon-suspended'));
      assert.ok(await page.isDisabled('#auto-guided'), 'guided disabled while suspended');
      assert.ok(await page.isDisabled('#auto-full'), 'full demonstration disabled while suspended');
      assert.ok(await page.isVisible('#auto-suspended-note'));
      assert.equal((await page.textContent('#auto-suspended-note')).trim(), MSG);
      assert.equal(await page.getAttribute('#auto-full', 'aria-describedby'), 'auto-suspended-note');
      // a scripted click on the disabled button does nothing: the case is not restarted and the suspension is kept
      const t0 = (await lite(page)).t;
      await page.evaluate(() => { document.getElementById('auto-full').click(); document.getElementById('auto-guided').click(); });
      const s1 = await snap(page);
      assert.ok(s1.sim.interlocks.suspension.active, 'suspension not discarded');
      assert.ok((await lite(page)).t >= t0, 'case not restarted');
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'disabled start buttons + note at 390 px'); await shot(page, 'phone-auto-suspended.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.click('#mon-suspend-end');
      assert.ok(await page.isHidden('#mon-suspended'));
      assert.ok(await page.isEnabled('#auto-guided')); assert.ok(await page.isEnabled('#auto-full'));
      assert.ok(await page.isHidden('#auto-suspended-note'));
      // expiry also re-enables them
      await page.click('#mon-suspend'); await page.fill('#mon-suspend-reason', 'expiry check'); await page.selectOption('#mon-suspend-dur', '60');
      await page.click('#mon-suspend-ok');
      assert.ok(await page.isDisabled('#auto-guided'));
      await adv(page, 61);
      assert.ok(await page.isHidden('#mon-suspended'));
      assert.ok(await page.isEnabled('#auto-guided')); assert.ok(await page.isEnabled('#auto-full'));
    });

    await t.test('MH patient + sevoflurane example plan: blocking "no maintenance hypnotic" warning; clinician adds propofol TIVA; then Run', async () => {
      await loadCase(page, 'mh_susceptible');
      await page.click('#pf-continue'); await page.waitForSelector('#as-continue'); await page.click('#as-continue'); await page.waitForSelector('#pl-continue');
      await page.selectOption('#pl-example', 'ga_healthy'); await page.click('text=Load example plan');
      await page.waitForSelector('#pl-hypnotic-gap');
      const msg = await page.textContent('#pl-hypnotic-gap');
      assert.match(msg, /No maintenance hypnotic after lockout: Sevoflurane is contraindicated \(.*malignant hyperthermia.*\)\. Add an alternative \(e\.g\. propofol infusion — TIVA\) before approving\./);
      assert.equal(await page.getAttribute('#pl-continue', 'aria-disabled'), 'true');
      const before = await page.locator('#pl-phases .step-card').count();
      await page.click('#pl-continue', { force: true }); // aria-disabled: the click is refused and focuses the warning
      assert.equal(await page.locator('#mon-play').count(), 0, 'Run is not reachable while blocked');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'pl-add-tiva');
      assert.equal(await page.locator('#pl-phases .step-card').count(), before, 'nothing added automatically');
      await page.click('#pl-add-tiva');
      assert.equal(await page.locator('#pl-hypnotic-gap').count(), 0);
      assert.equal(await page.locator('#pl-phases .step-card').count(), before + 2);
      assert.match(await page.textContent('#pl-notice'), /Clinician added propofol TIVA maintenance/);
      assert.match(await page.textContent('#pl-phase-maintenance'), /Propofol/);
      assert.match(await page.textContent('body'), /Propofol TIVA maintenance added by the clinician/); // "Why this time"
      assert.equal(await page.getAttribute('#pl-continue', 'aria-disabled'), 'false');
      await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
      assert.match(await page.textContent('#mon-log'), /added by the clinician with "Add propofol TIVA maintenance"/);
    });

    await t.test('guided mode, GA (elderly example): gates in order, countdowns, pre-incision verification, intubate/extubate only when conditions met', async () => {
      await loadCase(page, 'elderly_cad_ckd'); await toRun(page);
      await page.click('#auto-guided');
      assert.equal((await page.textContent('#auto-banner')).trim(), GUIDED_BANNER);
      assert.equal((await page.textContent('#auto-gate')).trim(), 'Transfer to OR');
      let s = await adv(page, 30);
      assert.ok(s.t >= 30 && s.phase === 'premed', `nothing advances without the gate (t ${s.t}, ${s.phase})`);
      await gate(page, 'Transfer to OR');
      // OR setup + preoxygenation: the induction gate counts down and stays disabled with the reason shown
      s = await advanceUntil(page, (x) => x.auto.current && x.auto.current.id === 'start_induction', { maxSec: 300, label: 'induction gate' });
      await waitFn(page, () => document.getElementById('auto-gate').textContent.trim() === 'Approve & start induction');
      assert.ok(await page.isDisabled('#auto-gate'), 'induction disabled during preoxygenation');
      assert.ok(await page.isVisible('#auto-countdown')); assert.match(await page.textContent('#auto-countdown'), /available in \d+:\d\d/);
      assert.match(await page.textContent('#auto-unmet'), /Preoxygenation 3 min/);
      await gate(page, 'Approve & start induction');
      s = await waitAuto(page, (x) => x.current && x.current.id === 'secure_airway', { label: 'intubate gate shown' });
      await waitFn(page, () => document.getElementById('auto-gate').textContent.trim() === 'Intubate (secure airway)');
      assert.ok(await page.isDisabled('#auto-gate'), 'Intubate disabled before intubating conditions');
      await shot(page, 'auto-guided-induction.png');
      s = await gate(page, 'Intubate (secure airway)');
      assert.ok(s.v.tofCount <= 1 && s.v.depthIndex <= 60, `intubating conditions when enabled: ${JSON.stringify(s.v)}`);
      s = await lite(page);
      assert.equal(s.auto.current.id, 'confirm_tube', 'tube confirmation by exhaled CO2 comes next (07o)');
      await gate(page, 'Confirm simulated exhaled CO₂');
      s = await lite(page);
      assert.equal(s.auto.current.id, 'start_maintenance');
      const tubeT = s.t;
      s = await adv(page, 60);
      assert.equal(s.phase, 'induction', 'maintenance waits for the clinician');
      // 2026-12: early maintenance prompt — 2 min after tube confirmation. Real play loop at 60x: guided mode
      // pauses (the clock stops), nothing is given or changed, and Resume (not Play) continues.
      await page.evaluate(() => window.__smartNoa.testClock(false));
      await page.click('[data-speed="60"]');
      await waitFn(page, () => { const l = window.__smartNoa.lite(); return l.auto && l.auto.state === 'paused'; }, null, { timeout: 30000 });
      const pa = await lite(page);
      await page.waitForTimeout(1000); // paused: no simulated time may pass
      s = await lite(page);
      assert.equal(s.t, pa.t, `clock stopped at the prompt (${pa.t} → ${s.t})`);
      assert.equal(s.t - tubeT, 120, `prompt 2 min after tube confirmation (t ${s.t}, tube ${tubeT})`);
      assert.equal(s.phase, 'induction', 'the prompt never starts maintenance');
      assert.match(await page.textContent('#auto-status'), /Maintenance not started 2 min after tube placement was confirmed/);
      assert.match(await page.textContent('#auto-paused-head'), /Nothing has been given or changed\. Press Resume/);
      assert.ok((await simLog(page)).some((e) => e.kind === 'auto' && /Guided mode never starts maintenance, gives a drug or confirms a step for you/.test(e.message)), 'prompt logged');
      await page.locator('#auto-status').scrollIntoViewIfNeeded(); await shot(page, 'auto-guided-maintenance-prompt.png', false);
      await page.evaluate(() => window.__smartNoa.testClock(true));
      await page.click('#auto-resume');
      s = await lite(page);
      assert.equal(s.auto.state, 'running', 'Resume continues guided mode'); assert.equal(s.auto.current.id, 'start_maintenance');
      await page.click('[data-speed="20"]');
      await gate(page, 'Enter maintenance mode');
      // pre-incision verification: no time-based start; the time out is the clinician's
      s = await advanceUntil(page, (x) => x.auto.current && x.auto.current.id === 'start_surgery', { maxSec: 60, label: 'pre-incision gate' });
      await page.waitForSelector('#auto-checklist:not([hidden])');
      assert.match(await page.textContent('#auto-checklist'), /WHO Surgical Safety Checklist “Time Out” confirmed by the clinician/);
      assert.ok(await page.locator('#auto-checklist .src-tag', { hasText: 'S54' }).count());
      s = await adv(page, 300);
      assert.equal(s.auto.current.id, 'start_surgery', 'surgery never starts on time alone');
      assert.ok(await page.isDisabled('#auto-gate'));
      assert.ok(await page.isVisible('#auto-timing-box')); assert.match(await page.textContent('#auto-timing'), /Premedication|Opioid → hypnotic|Antibiotic/);
      await shot(page, 'auto-guided-preincision.png');
      await gate(page, 'Start surgery (incision)', { clinician: true });
      assert.ok((await simLog(page)).some((e) => e.kind === 'auto' && /^AUTO: step \d+\/\d+ — Start surgery \(approved by the clinician\)/.test(e.message)), 'surgery started through the gate (logged)');
      assert.ok((await simLog(page)).some((e) => /time out confirmed by the clinician/.test(e.message)));
      await shot(page, 'auto-guided-maintenance.png');
      await gate(page, 'End surgery');
      await gate(page, 'Enter emergence / extubation mode');
      s = await waitAuto(page, (x) => x.current && x.current.id === 'extubate', { label: 'extubate gate' });
      if (!s.ready) assert.ok(await page.isDisabled('#auto-gate'), 'Extubate disabled until ready');
      await gate(page, 'Extubate', { chunk: 1 });
      s = await waitAuto(page, (x) => x.state === 'completed', { label: 'guided GA complete' });
      assert.equal((await simState(page)).airway.secured, false);
      await page.click('#mon-debrief'); await page.waitForSelector('#db-auto-note');
      assert.match(await page.textContent('#db-auto-note'), /ran in guided mode/);
      assert.match(await page.textContent('main'), /Extubated at .* readiness met/);
      assert.match(await page.textContent('#db-timing'), /Opioid → hypnotic/); // the elderly example plan has no premedication
      assert.equal(await page.getAttribute('#db-timing [data-check="opioid_hypnotic"]', 'data-status'), 'pass');
      await shot(page, 'auto-guided-debrief.png');
    });

    await t.test('guided mode, MAC (obese OSA example) at 60×', async () => {
      await loadCase(page, 'obese_osa'); await toRun(page);
      await page.click('#auto-guided');
      assert.equal((await page.textContent('#auto-banner')).trim(), GUIDED_BANNER);
      await gate(page, 'Transfer to OR');
      await gate(page, 'Approve & start sedation');
      await gate(page, 'Start procedure', { clinician: true });
      const s = await waitAuto(page, (x) => x.current && x.current.id === 'end_procedure', { label: 'procedure started' });
      assert.equal(s.phase, 'sedation');
      await gate(page, 'End procedure');
      await waitAuto(page, (x) => x.state === 'completed', { label: 'guided MAC complete' });
      await page.click('#mon-debrief'); await page.waitForSelector('#db-auto-note');
      assert.match(await page.textContent('#db-auto-note'), /ran in guided mode/);
    });

    for (const [id, label] of [['mh_susceptible', 'GA (MH-susceptible TIVA)'], ['obese_osa', 'MAC (obese OSA)']]) {
      await t.test(`run full case automatically, ${label} at 60×`, async () => {
        await loadCase(page, id); await toRun(page);
        await page.click('#auto-full');
        assert.equal((await page.textContent('#auto-banner')).trim(), FULL_BANNER);
        await shot(page, `auto-full-${id}-running.png`);
        await waitAuto(page, (x) => x.state === 'completed', { label: `full ${id} complete` });
        const log = await simLog(page);
        assert.ok(log.some((e) => /time out confirmed by the clinician/.test(e.message)), 'time out confirmed by the user, not the runner');
        assert.ok(!log.some((e) => e.kind === 'auto' && /^AUTO: step .*time out/i.test(e.message)));
        assert.ok(log.some((e) => e.kind === 'auto' && /^AUTO: step 1\//.test(e.message)));
        assert.ok(!log.some((e) => /despite unmet readiness/.test(e.message)), 'override never used');
        await page.click('#mon-debrief'); await page.waitForSelector('#db-auto-note');
        assert.match(await page.textContent('#db-auto-note'), /ran automatically/);
        await shot(page, `auto-full-${id}-debrief.png`);
        const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#db-download')]);
        const json = JSON.parse(await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8'));
        assert.equal(json.automaticMode.used, true); assert.equal(json.automaticMode.mode, 'full'); assert.equal(json.summary.automatic.outcome, 'completed');
      });
    }

    await t.test('a manual control ends automatic mode', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-full');
      await page.waitForSelector('#auto-takeover:not([hidden])');
      await page.click('[data-step="10"]');
      const s = await autoStatus(page);
      assert.equal(s.state, 'manual');
      assert.match(await page.textContent('#auto-status'), /ended \(manual control\)/);
      assert.match(await page.textContent('#mon-log'), /AUTO: Automatic demonstration ended — manual control used/);
      assert.ok(await page.isVisible('#auto-full'), 'start buttons offered again');
    });

    await t.test('guided gate: a double-click approves only the gate that was shown', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-guided');
      await gate(page, 'Transfer to OR'); await gate(page, 'Approve & start induction');
      await advanceUntil(page, (x) => x.auto.current && x.auto.current.id === 'secure_airway' && x.auto.current.enabled, { maxSec: 900, label: 'intubate gate enabled', resolvePauses: true });
      await waitFn(page, () => { const b = document.getElementById('auto-gate'); return b.textContent.trim() === 'Intubate (secure airway)' && !b.disabled; });
      await page.dblclick('#auto-gate');
      await gateIdle(page);
      const s = await autoStatus(page);
      const ids = s.history.map((x) => x.id);
      assert.ok(ids.includes('secure_airway'), 'the shown gate was approved');
      assert.ok(!ids.includes('confirm_tube') && !ids.includes('start_maintenance'), `the next gate was NOT approved by the second click: ${ids.join(',')}`);
      assert.equal(s.current.id, 'confirm_tube'); assert.equal(s.phase, 'induction');
    });

    await t.test('extubation dialog pauses the clock and re-checks readiness at confirm', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      // induction drugs wait for the 2-min premedication; propofol +3:00 and rocuronium +4:00 after fentanyl → asleep after 7 min
      await startInduction(page);
      await toMaintenance(page);
      await page.click('#ph-emergence');
      // This test checks the real play loop: wall clock on, explicit state conditions only.
      await page.evaluate(() => window.__smartNoa.testClock(false));
      await page.click('[data-speed="60"]'); await page.click('#mon-play');
      const t0 = (await lite(page)).t;
      await waitFn(page, (x) => window.__smartNoa.lite().t > x, t0);
      await page.click('#ph-extubate'); await page.waitForSelector('#extubate-dialog[open]');
      const a = await simState(page);
      assert.equal(a.playing, false, 'clock paused while the dialog is open');
      await page.waitForTimeout(1000); // paused: no simulated time may pass (any advance would be a failure)
      const b = await simState(page);
      assert.equal(b.t, a.t, `sim time did not advance (${a.t} → ${b.t})`);
      assert.match(await page.textContent('#extubate-body'), /Extubation is blocked/, 'not ready: blocked, no override');
      assert.equal(await page.locator('#ext-confirm').count(), 0, 'no Extubate button while readiness is unmet');
      { // regression (05l final review): the dialog lists the real readiness criteria, never "[object Object]"
        const items = await page.$$eval('#extubate-dialog .ready-list li', (ls) => ls.map((l) => l.textContent));
        assert.ok(items.length >= 4, `readiness rows in the dialog: ${items.length}`);
        for (const row of items) { assert.doesNotMatch(row, /\[object /, row); assert.match(row, / — /, row); }
        assert.ok(items.some((row) => /TOF/i.test(row)), 'TOF criterion listed');
      }
      await page.click('#extubate-dialog .btn:has-text("Cancel")');
      await waitFn(page, (x) => { const l = window.__smartNoa.lite(); return l.playing && l.t > x; }, b.t);
      const c = await simState(page);
      assert.equal(c.playing, true, 'clock resumes after the dialog closes'); assert.ok(c.t > b.t);
      assert.equal(c.airway.secured, true, 'cancel keeps the tube');
      await page.click('#mon-play'); // pause
      await waitFn(page, () => !window.__smartNoa.lite().playing);
      await page.evaluate(() => window.__smartNoa.testClock(true));
    });

    await t.test('reading a citation or pre-filling the form does not end automatic mode', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-full');
      await waitAuto(page, (x) => x.state === 'running' && x.t > 5, { label: 'auto running' });
      await page.click('#mon-ready-h ~ p .src-tag');
      await page.waitForSelector('#sources-dialog[open]');
      await page.click('#sources-dialog [data-close-dialog]');
      let s = await autoStatus(page);
      assert.notEqual(s.state, 'manual', `source tag did not end automatic mode (${s.state}: ${s.message})`);
      await page.waitForSelector('#mon-drugs button:has-text("Bolus")');
      await page.click('#mon-drugs button:has-text("Bolus")');
      s = await autoStatus(page);
      assert.notEqual(s.state, 'manual', 'drug-row Bolus (pre-fill only) did not end automatic mode');
      await page.click('#ad-give');
      s = await autoStatus(page);
      assert.equal(s.state, 'manual', 'giving a drug is manual control and ends automatic mode');
    });

    // ---- 2026-11 additions: technique templates, fluids, antibiotic checklist
    const toPlan = async (id) => { await loadCase(page, id); await page.click('#pf-continue'); await page.waitForSelector('#as-continue'); await page.click('#as-continue'); await page.waitForSelector('#pl-template'); };
    const elShot = async (sel, name) => { if (SHOTS) await page.locator(sel).screenshot({ path: join(SHOTS, name) }); };
    const planSteps = async () => (await snap(page)).plan.steps;

    await t.test('technique templates: selector, opioid-free plan with POFA note, opioid-based pretreatment, dexmedetomidine MAC', async () => {
      await toPlan('healthy_adult');
      const labels = await page.$$eval('#pl-template option', (o) => o.map((x) => x.textContent));
      for (const l of ['GA — opioid-based (balanced)', 'GA — opioid-free', 'MAC — dexmedetomidine', 'MAC — propofol (existing technique)']) assert.ok(labels.includes(l), l);
      await page.selectOption('#pl-template', 'ga_opioid');
      assert.ok(await page.isVisible('#pl-tpl-opt-lidocainePretreatment'));
      await elShot('#pl-template-card', 'template-selector.png');
      await page.click('#pl-template-apply');
      let st = await planSteps();
      const pre = st.find((x) => x.drugId === 'lidocaine' && x.regimenKey === 'pretreatment'); const pro = st.find((x) => x.drugId === 'propofol' && x.regimenKey === 'induction');
      assert.ok(pre && pro && pre.amount === 10 && pre.atSec < pro.atSec, JSON.stringify(st));
      for (const d of ['cefazolin', 'lactated_ringers', 'fentanyl', 'sevoflurane', 'sugammadex']) assert.ok(st.some((x) => x.drugId === d), d);
      assert.ok(await page.isVisible('#pl-template-notes [data-note="propofolPain"]'));
      assert.match(await page.textContent('#pl-template-notes'), /pH of 7 to 8\.5/);
      await page.selectOption('#pl-template', 'ga_opioid_free'); await page.click('#pl-template-apply');
      st = await planSteps();
      assert.ok(!st.some((x) => ['fentanyl'].includes(x.drugId)) && !st.some((x) => x.regimenKey === 'pretreatment'));
      for (const d of ['dexmedetomidine', 'ketamine', 'lidocaine', 'propofol']) assert.ok(st.some((x) => x.drugId === d), d);
      const pofa = await page.textContent('#pl-template-notes [data-note="pofa"]');
      assert.match(pofa, /POFA/); assert.match(pofa, /severe bradycardia/); assert.match(pofa, /S49/);
      assert.match(await page.textContent('#pl-notice'), /Omitted: lidocaine pretreatment/);
      assert.match(await page.textContent('#pl-summary'), /no blocking issues/);
      await elShot('#pl-template-card', 'opioid-free-pofa-note.png');
      await shot(page, 'opioid-free-plan.png');
      await page.selectOption('#pl-template', 'mac_dex'); await page.click('#pl-template-apply');
      const sp = (await snap(page)).plan;
      assert.equal(sp.mode, 'MAC');
      assert.ok(sp.steps.some((x) => x.drugId === 'dexmedetomidine' && x.kind === 'infusion' && x.rate === 0.5), JSON.stringify(sp.steps));
      assert.ok(await page.isVisible('#pl-template-notes [data-note="dexMac"]')); assert.ok(await page.isVisible('#pl-template-notes [data-note="dexInterlock"]'));
      assert.match(await page.textContent('#pl-template-notes'), /use a GA template/);
      await page.check('#pl-target-deep'); assert.match(await page.textContent('#pl-summary'), /no blocking issues/);
      await shot(page, 'dex-mac-plan.png');
    });

    await t.test('antibiotic in guided mode: a REQUIRED pre-incision item; the gate waits, nothing is given automatically; the clinician gives it', async () => {
      await toPlan('healthy_adult');
      assert.equal(await page.isChecked('#pl-abx-indicated'), true);
      const card = page.locator('.step-card', { hasText: 'Cefazolin' });
      await card.locator('[data-del]').click();
      assert.ok(!(await planSteps()).some((x) => x.kind === 'antibiotic'));
      assert.match(await page.textContent('#pl-timing'), /Antibiotic before incision/);
      assert.equal(await page.getAttribute('#pl-timing [data-check="antibiotic_window"]', 'data-status'), 'warn');
      await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
      await page.click('#auto-guided');
      await gate(page, 'Transfer to OR'); await gate(page, 'Approve & start induction'); await gate(page, 'Intubate (secure airway)'); await gate(page, 'Confirm simulated exhaled CO₂'); await gate(page, 'Enter maintenance mode');
      await advanceUntil(page, (s) => s.auto.current && s.auto.current.id === 'start_surgery', { maxSec: 60, label: 'pre-incision gate' });
      await page.waitForSelector('#auto-checklist:not([hidden])'); await page.waitForSelector('#auto-abx-give:not([hidden])');
      assert.equal(await page.getAttribute('#auto-checklist-items [data-item="antibiotic"]', 'data-met'), 'false');
      await clickIf(page, '#auto-timeout'); await clickIf(page, '#auto-depth-ack');
      const s0 = await adv(page, 240);
      const s1 = await snap(page);
      assert.equal(s1.auto.current.id, 'start_surgery', 'surgery has not started');
      assert.equal(s1.sim.prophylaxis.doses.length, 0, 'never given automatically');
      assert.ok(await page.isDisabled('#auto-gate'), `gate closed while the antibiotic is missing (t ${s0.t})`);
      await elShot('#auto-panel', 'antibiotic-checklist-guided.png');
      await page.click('#auto-abx-give');
      await gate(page, 'Start surgery (incision)', { clinician: true });
      const s2 = await snap(page);
      assert.equal(s2.sim.prophylaxis.doses[0].source, 'clinician');
      assert.equal(s2.sim.prophylaxis.window.ok, true);
      assert.ok(!s2.sim.alarms.some((a) => a.id === 'abx_window'), 'no window alarm');
      await shot(page, 'antibiotic-guided.png');
      await page.click('#auto-takeover');
    });

    await t.test('timing: plan Timing check panel, per-step timing rationale, gate countdown in guided mode', async () => {
      await toPlan('healthy_adult');
      await page.selectOption('#pl-template', 'ga_opioid'); await page.click('#pl-template-apply');
      await page.waitForSelector('#pl-timing [data-check="opioid_hypnotic"]');
      assert.equal(await page.getAttribute('#pl-timing [data-check="opioid_hypnotic"]', 'data-status'), 'pass');
      assert.equal(await page.getAttribute('#pl-timing', 'data-warnings'), '0');
      const fent = page.locator('.step-card', { hasText: 'Fentanyl' }).first();
      assert.match(await fent.locator('.timing-why').textContent(), /Why this time: Opioid given ~3 min before the hypnotic.*simulator convention/);
      assert.match(await page.locator('.step-card', { hasText: 'Dexamethasone' }).locator('.timing-why').textContent(), /PONV prophylaxis \(consensus\)/);
      assert.match(await page.locator('.step-card', { hasText: 'Cefazolin' }).locator('.timing-why').textContent(), /within 60 min before incision \(Bratzler\)/);
      assert.ok(await page.locator('.tl-legend li[title*="Why this time"]').count() > 5, 'timeline tooltips');
      // make propofol too early → the Timing check warns
      const pro = page.locator('.step-card', { hasText: 'Propofol' }).filter({ hasText: 'Induction regimen' }).first();
      const tIn = pro.locator('input.input--time'); await tIn.fill('00:30'); await tIn.dispatchEvent('change');
      await page.waitForSelector('#pl-timing [data-check="opioid_hypnotic"][data-status="warn"]');
      await elShot('#pl-timing', 'plan-timing-check.png');
      await tIn.fill('03:00'); await tIn.dispatchEvent('change');
      await page.waitForSelector('#pl-timing [data-check="opioid_hypnotic"][data-status="pass"]');
      // MAC dexmedetomidine: loading 10 min, then maintenance at 10:00 (shown and checked)
      await page.selectOption('#pl-template', 'mac_dex'); await page.click('#pl-template-apply');
      assert.ok((await planSteps()).some((x) => x.drugId === 'dexmedetomidine' && x.kind === 'infusion' && x.atSec === 600));
      assert.equal(await page.getAttribute('#pl-timing [data-check="loading_maintenance"]', 'data-status'), 'pass');
      // guided countdown before Transfer to OR (opioid template has midazolam premedication)
      await page.selectOption('#pl-template', 'ga_opioid'); await page.click('#pl-template-apply');
      await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
      await page.click('#auto-guided');
      await adv(page, 60);
      await page.waitForSelector('#auto-countdown:not([hidden])');
      assert.match(await page.textContent('#auto-countdown'), /Transfer to OR: available in \d+:\d\d/);
      assert.ok(await page.isDisabled('#auto-gate'));
      await elShot('#auto-panel', 'guided-countdown.png');
      await gate(page, 'Transfer to OR');
      const s = await lite(page);
      assert.ok(s.t >= 420, `transfer no earlier than 5 min after the 2-min premedication (t ${s.t})`);
      await page.click('#auto-takeover');
    });

    await t.test('fluids panel: type, boluses and maintenance; debrief totals by type and lidocaine pretreatment', async () => {
      await toPlan('healthy_adult');
      await page.selectOption('#pl-template', 'ga_opioid'); await page.click('#pl-template-apply');
      await page.selectOption('#pl-fluid-maintenance', 'sodium_chloride_0_9');
      await page.click('#pl-fluid-bolus-250-maintenance');
      assert.ok((await planSteps()).some((x) => x.kind === 'fluid_bolus' && x.drugId === 'sodium_chloride_0_9' && x.phase === 'maintenance'));
      await page.click('#pl-continue'); await page.waitForSelector('#mon-fluids-panel');
      await page.click('[data-step="60"]'); // the planned LR maintenance (premedication 00:00) starts first
      assert.equal((await simState(page)).fluids.maintenance.fluidId, 'lactated_ringers');
      await page.selectOption('#fl-type', 'sodium_chloride_0_9'); await page.click('#fl-500');
      await page.fill('#fl-rate', '150'); await page.click('#fl-maint-set');
      for (let i = 0; i < 2; i++) await page.click('[data-step="60"]');
      const F = (await simState(page)).fluids;
      assert.equal(F.byType.sodium_chloride_0_9.bolusMl, 500);
      assert.equal(F.maintenance.fluidId, 'sodium_chloride_0_9'); assert.equal(F.maintenance.rateMlH, 150);
      assert.ok(F.byType.lactated_ringers.maintenanceMl > 0 || F.byType.sodium_chloride_0_9.maintenanceMl > 0);
      assert.match(await page.textContent('#mon-fluid-totals'), /0\.9% sodium chloride/);
      assert.match(await page.textContent('#fl-maint-state'), /150 mL\/h/);
      await elShot('#mon-fluids-panel', 'fluids-panel.png');
      // run the whole template case as the automatic demonstration (restarts from 00:00 with the plan), then debrief
      await page.click('#auto-full');
      await waitAuto(page, (s) => s.state === 'completed', { label: 'full case with fluids' });
      const s = await simState(page);
      assert.equal(s.fluids.byType.sodium_chloride_0_9.bolusMl, 250, 'planned 0.9% NaCl bolus ran');
      assert.ok(s.fluids.byType.lactated_ringers.maintenanceMl > 0, 'LR maintenance from the template ran across phases');
      assert.equal(s.prophylaxis.doses[0].drugId, 'cefazolin');
      await page.click('#mon-debrief'); await page.waitForSelector('#db-fluids');
      assert.match(await page.textContent('#db-fluid-totals'), /Lactated Ringer's/);
      assert.match(await page.textContent('#db-abx'), /in the recommended window/);
      assert.match(await page.textContent('#db-lido'), /including pretreatment 10 mg/);
      await shot(page, 'debrief-totals.png');
    });

    await t.test('palliative modules: banner, ethics panel from every screen, pain cases, review gate, EOL sedation gate, phone width', async () => {
      const PAL_BANNER = 'Palliative / end-of-life simulation — fictional patient — educational only. Not medical advice. Palliative sedation is not euthanasia or medical aid in dying; laws differ by jurisdiction.';
      const palSnap = () => page.evaluate(() => window.__smartNoa.pal());
      const palAdv = (min) => page.evaluate((n) => window.__smartNoa.palAdvance(n), min);
      const ethicsOpens = async (where) => { await page.click('#open-ethics'); await page.waitForSelector('#ethics-dialog[open]'); assert.match(await page.textContent('#ethics-body'), /Proportionality/, where); assert.ok(await noHScroll(page), `ethics h-scroll ${where}`); await page.click('#ethics-dialog [data-close-dialog]'); };
      /** Decides every pending review item (approve; rotation declined), re-querying after each click. */
      const decideAll = async () => { for (let i = 0; i < 12; i++) { const b = page.locator('#pal-review [data-decide]').first(); if (!(await b.count())) break; const kind = await b.evaluate((el) => el.closest('[data-kind]').dataset.kind); const ack = page.locator('#pal-review input[id^="ack-"]').first(); if (await ack.count()) await ack.check(); await (kind === 'rotation' ? page.locator('#pal-review [data-decide="decline"]').first() : b).click(); } };
      await page.evaluate(() => window.__smartNoa.palTestClock(true));
      for (const mod of ['pain', 'eol']) {
        await page.click(`#mod-${mod}`); await page.waitForSelector('#pal-example');
        assert.equal((await page.textContent('#pal-banner')).trim(), PAL_BANNER); assert.ok(await page.isVisible('#pal-banner')); assert.ok(await page.isVisible('#open-ethics')); assert.ok(!(await page.isVisible('#stepper-list')));
        const ids = await page.$$eval('#pal-example option', (o) => o.map((x) => x.value));
        assert.equal(ids.length, mod === 'pain' ? 4 : 2);
        for (const id of ids) {
          await page.click('#pal-stepper-1'); await page.selectOption('#pal-example', id); await page.click('#pal-load'); await ethicsOpens(`${id} case`);
          await page.click('#pal-continue'); await page.waitForSelector('#pal-approve'); await ethicsOpens(`${id} plan`);
          if (await page.locator('#pal-red').count()) {
            await page.click('#pal-approve'); await page.waitForSelector('#pal-approve-err'); // no reduction entered: blocked
            await page.fill('#pal-red', '25'); await page.click('#pal-convert'); await page.waitForSelector('#pal-conv-result.notice:not(.notice--warn)');
          }
          if (await page.locator('#pal-warn-ack').count()) await page.check('#pal-warn-ack');
          await page.click('#pal-approve'); await page.waitForSelector('#pal-play'); await ethicsOpens(`${id} run`);
          let s = await palAdv(1440 + 30);
          assert.equal(s.sim.tMin, 1440, `${id}: paused at the daily review`); assert.equal(s.sim.paused.reason, 'review');
          const doseBefore = s.sim.regimen.dose;
          s = await palAdv(60); assert.equal(s.sim.tMin, 1440, `${id}: nothing advances while the review is open`); assert.equal(s.sim.regimen.dose, doseBefore);
          await decideAll(); s = await palSnap(); assert.equal(s.sim.pendingReview, null, `${id}: review decided`);
          if (s.sim.paused) { await ackAll(page, '#pal-alarms'); await page.click('#pal-resume'); }
          s = await palAdv(360); assert.ok(s.sim.tMin > 1440, `${id}: runs after the review`);
          await page.click('#pal-debrief'); await page.waitForSelector('#pal-download'); await ethicsOpens(`${id} debrief`);
          const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pal-download')]); assert.match(dl.suggestedFilename(), /palliative/);
        }
      }
      // EOL refractory-delirium case: documentation gate, approvals, opioid-not-for-sedation, free text as text.
      await page.click('#pal-stepper-1'); await page.selectOption('#pal-example', 'refractory_delirium'); await page.click('#pal-load');
      await page.click('#pal-continue'); await page.click('#pal-approve'); await page.waitForSelector('#pal-sed');
      assert.equal(await page.locator('#pal-gate-missing li').count(), 6); assert.ok(await page.isDisabled('#pal-sed-set')); assert.ok(await page.isDisabled('#pal-sed-apply'));
      await page.selectOption('#pd-ref-symptom', 'agitation'); await page.check('#pd-tried-0'); await page.fill('#pd-ref-why', 'Persisting despite reversible-cause review');
      await page.selectOption('#pd-goc-with', 'surrogate'); await page.fill('#pd-goc-summary', 'Comfort is the priority');
      await page.click('#pd-save'); await page.waitForSelector('#pal-gate-missing');
      assert.equal(await page.locator('#pal-gate-missing li').count(), 4); assert.ok(await page.isDisabled('#pal-sed-set'), 'still disabled with 4 missing');
      await page.selectOption('#pd-consent-type', 'surrogate_consent'); await page.check('#pd-consent-depth'); await page.check('#pd-idt-specialist'); await page.fill('#pd-idt-note', 'Palliative team');
      await page.check('#pd-prognosis'); await page.check('#pd-jurisdiction'); await page.click('#pd-save'); await page.waitForSelector('#pal-gate-ok');
      assert.ok(await page.isEnabled('#pal-sed-set'));
      await page.selectOption('#pal-sed-target', '-2'); await page.click('#pal-sed-set'); await page.click('#pal-sed-bolus'); await page.click('#pal-sed-apply');
      let e = await palSnap(); assert.equal(e.sim.sedation.titrations.length, 3); assert.equal(e.sim.sedation.infusionMgH, 0.5);
      await page.click('#pal-opioid-sedate'); assert.match(await page.textContent('#pal-feedback'), /not used to produce sedation/);
      await page.fill('#pal-family', '<b>bold?</b> Daughter informed');
      await palAdv(600); e = await palSnap(); assert.equal(e.sim.sedation.infusionMgH, 0.5, 'no automatic escalation'); assert.ok(e.sim.alarms.every((a) => !a.acknowledged || a.active === false), 'never auto-acknowledged');
      await page.click('#pal-debrief'); await page.waitForSelector('#pal-db-doc');
      assert.equal(await page.textContent('#pal-db-family'), '<b>bold?</b> Daughter informed'); assert.equal(await page.locator('#pal-db-family b').count(), 0, 'free text never rendered as HTML');
      assert.ok(await page.locator('#pal-db-titrations tbody tr').count() >= 3);
      // Phone width: every palliative screen without page-level horizontal scroll.
      await page.setViewportSize({ width: 390, height: 844 });
      for (const n of [1, 2, 3, 4]) { await page.click(`#pal-stepper-${n}`); await page.waitForSelector(`#pal-root[data-step="${n}"]`); assert.ok(await noHScroll(page), `pal step ${n} at 390 px`); await shot(page, `phone-pal-${n}.png`, false); }
      await ethicsOpens('phone');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.click('#mod-periop'); await page.waitForSelector('#stepper-1'); // perioperative case resumes on the step it was on
      assert.ok(!(await page.isVisible('#pal-banner'))); assert.ok(!(await page.isVisible('#open-ethics'))); assert.ok(await page.isVisible('#stepper-list'));
    });

    await t.test('advisory rescue: appears on induced hypotension, accept gives the bolus, dismiss logs, phone width, debrief', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      assert.ok(await page.locator('#adv').isHidden(), 'no advisory at normal MAP');
      await startInduction(page); await toMaintenance(page); await toSurgery(page);
      await page.selectOption('#cx-select', 'hemorrhage'); await page.click('#cx-inject');
      let s = await lite(page);
      for (let i = 0; i < 200 && !(await page.isVisible('#adv-accept')); i++) s = await adv(page, 5);
      assert.ok(await page.isVisible('#adv-accept'), `advisory accept visible (MAP ${s.v.map})`);
      assert.ok(s.v.map < 65, `MAP ${s.v.map} < 65`);
      assert.equal(await page.getAttribute('#adv', 'role'), 'region');
      assert.equal(await page.getAttribute('#adv-headline', 'aria-live'), 'polite');
      assert.equal((await page.textContent('#adv-disclaimer')).trim(), 'Advisory only — the simulator never gives a vasopressor by itself.');
      assert.match(await page.textContent('#adv-suggestion'), /Suggested: (Phenylephrine 40 mcg|Ephedrine 5 mg) IV bolus/);
      assert.ok(await page.locator('#adv-suggestion .src-tag').count(), 'source tag on the suggestion');
      let log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^ADVISORY shown: ADV-1/.test(m)));
      assert.ok(!log.some((m) => /^(Phenylephrine|Ephedrine) .* bolus/.test(m)), 'nothing given before accept');
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'advisory card at 390 px'); await shot(page, 'phone-advisory.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.click('#adv-accept');
      log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^ADVISORY accepted by the clinician: ADV-\d+ — (Phenylephrine 40 mcg|Ephedrine 5 mg) IV bolus \(clinician-approved\)/.test(m)));
      assert.ok(log.some((m) => /^(Phenylephrine 40 mcg|Ephedrine 5 mg) bolus/.test(m)), 'bolus given through the engine');
      assert.match(await page.textContent('#adv'), /Reassess|recovering|MAP/);
      // wait for the next suggestion (after the repeat interval, haemorrhage continues) and dismiss it
      for (let i = 0; i < 300 && !(await page.isVisible('#adv-dismiss')); i++) await adv(page, 5);
      assert.ok(await page.isVisible('#adv-dismiss'), 'second advisory');
      await page.click('#adv-dismiss');
      log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^ADVISORY dismissed by the clinician: ADV-\d+/.test(m)));
      assert.ok(await page.isHidden('#adv-accept'));
      const rec = await page.evaluate(() => window.__smartNoa.advisories());
      assert.equal(rec.accepted, 1); assert.equal(rec.dismissed, 1);
      await page.click('#mon-debrief'); await page.waitForSelector('#db-advisories');
      assert.match(await page.textContent('#db-advisories'), /accepted 1 · dismissed 1/);
      assert.ok(await page.locator('#db-advisory-list li[data-status="accepted"]').count() === 1);
    });

    await t.test('simulator teaching ceiling (crystalloid): running total + ceiling shown, refusal, explicit logged confirmation gives one bolus, debrief table', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      assert.match(await page.textContent('#fl-teach'), /^crystalloid \(boluses \+ maintenance\): [\d,.]+ of [\d,.]+ mL — simulator teaching ceiling \(30 mL\/kg TBW\), not a clinical limit/);
      assert.ok(await page.locator('#fl-confirm').isHidden(), 'no confirm button before a refusal');
      for (let i = 0; i < 12 && await page.locator('#fl-confirm').isHidden(); i++) await page.click('#fl-500');
      assert.ok(await page.locator('#fl-confirm').isVisible(), 'confirm button after the refusal');
      assert.equal(await page.getAttribute('#fl-confirm', 'aria-label'), 'Confirm 500 mL fluid bolus above the simulator teaching ceiling');
      let log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^BLOCKED fluid bolus 500 mL: above the simulator teaching ceiling \(not a clinical limit\)/.test(m)), 'refusal logged');
      const before = (await simState(page)).fluids.crystalloidMl;
      await page.click('#fl-confirm');
      log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /Clinician confirmed ONE dose above the simulator teaching ceiling for crystalloid/.test(m)), 'confirmation logged');
      assert.equal((await simState(page)).fluids.crystalloidMl, before + 500, 'one bolus given after the confirmation');
      assert.ok(await page.locator('#fl-confirm').isHidden());
      assert.match(await page.textContent('#fl-teach'), /\(above: each further dose needs confirmation\)/);
      await page.click('#mon-debrief'); await page.waitForSelector('#db-teaching-table');
      assert.match(await page.textContent('#db-teaching-table tr[data-teaching="crystalloid"]'), /→ given 500 mL/);
    });

    await t.test('depth-low advisory (text only): sustained index < 40 in a GA run shows the card (Run + panel), Dismiss logs, no alarm/pause, debrief lists it, phone width', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      assert.ok(await page.locator('#dadv').isHidden(), 'no depth advisory before the case');
      await page.click('#auto-full');
      let s = await lite(page); const t0 = s.t;
      while (!(await page.isVisible('#dadv'))) {
        if (s.auto && s.auto.state === 'paused') { await userResolvesPause(page); s = await lite(page); continue; }
        if (s.auto && ['stopped', 'manual', 'completed'].includes(s.auto.state)) throw new Error(`runner ${s.auto.state} before the depth advisory`);
        if (s.t - t0 > 6000) throw new Error('depth advisory not shown within 6000 simulated s');
        s = await adv(page, 10);
      }
      const x = await snap(page);
      assert.equal(x.sim.phase, 'maintenance'); assert.ok(x.sim.v.depthIndex < 42, `index ${x.sim.v.depthIndex}`);
      assert.ok(x.periop && x.periop.depthAck, 'after the pre-incision acknowledgement (gate unchanged)');
      assert.equal(await page.getAttribute('#dadv', 'role'), 'region');
      assert.equal(await page.getAttribute('#dadv-headline', 'aria-live'), 'polite');
      assert.equal(await page.getAttribute('#auto-dadv-headline', 'aria-live'), 'off', 'only one copy announces');
      assert.ok(await page.isVisible('#auto-dadv'), 'guided/automatic panel copy');
      assert.match(await page.textContent('#dadv-headline'), /^Depth index \d+ below the GA target band \(40–60\) for ≥ 300 s — the anaesthetic may be deeper than needed\.$/);
      assert.match(await page.textContent('#dadv-foot'), /Advisory only — the simulator never changes a dose by itself\. Simulated index \(illustrative\); the 40–60 band is the protocol target used in B-Unaware\/BAG-RECALL/);
      for (const id of ['S52', 'S53']) assert.ok(await page.locator('#dadv-foot .src-tag', { hasText: id }).count(), id);
      const card = await page.textContent('#dadv');
      assert.ok(!/\d\s*(mg|mcg|mL\/h|%)/.test(card), `no dose/rate/percentage in the card: ${card}`);
      assert.equal(await page.locator('#dadv button:not(.src-tag)').count(), 1, 'Dismiss is the only control');
      assert.ok(!x.sim.alarms.some((a) => /depth_low/.test(a.id)), 'no alarm added');
      assert.equal((await lite(page)).auto.state, 'running', 'not paused by the advisory');
      let log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^ADVISORY shown: DEPTH-1 — processed-EEG depth index \d+ below the GA target band/.test(m)));
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'depth advisory card at 390 px'); await shot(page, 'phone-depth-advisory.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.click('#dadv-dismiss');
      log = (await simLog(page)).map((e) => e.message);
      assert.ok(log.some((m) => /^ADVISORY dismissed by the clinician: DEPTH-1 \(depth index below the GA band; text only, no dose changed\)\./.test(m)));
      assert.ok(await page.isHidden('#dadv')); assert.ok(await page.isHidden('#auto-dadv'));
      assert.ok((await lite(page)).auto, 'Dismiss does not end automatic mode');
      const rec = await page.evaluate(() => window.__smartNoa.depthAdvisories());
      assert.equal(rec.dismissed, 1); assert.ok(rec.shown >= 1);
      await waitAuto(page, (y) => y.state === 'completed', { label: 'full healthy GA complete' });
      await page.click('#mon-debrief'); await page.waitForSelector('#db-depth-advisories');
      assert.match(await page.textContent('#db-depth-advisories'), /Shown \d+ · dismissed 1 · time below the band \(40\)/);
      assert.ok(await page.locator('#db-depth-advisory-list li[data-status="dismissed"]').count() === 1);
      assert.match(await page.textContent('#db-depth-below'), /^\d{2}:\d{2}/);
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'debrief at 390 px');
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    await t.test('depth-low and hypotension advisories together: both cards shown, each names the other', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await adv(page, 760);
      await page.selectOption('#aw-fio2', '1'); await page.click('#aw-fio2-set');
      await startInduction(page);
      await advanceUntil(page, (x) => x.v.tofCount === 0 && x.v.depthIndex < 60, { maxSec: 900, label: 'paralysis + depth' });
      await toMaintenance(page); await toSurgery(page);
      for (let i = 0; i < 300 && !(await page.isVisible('#dadv')); i++) await adv(page, 5);
      assert.ok(await page.isVisible('#dadv'), 'depth advisory in manual GA after incision');
      await page.selectOption('#cx-select', 'hemorrhage'); await page.click('#cx-inject');
      for (let i = 0; i < 300 && !((await page.isVisible('#adv')) && (await page.isVisible('#dadv')) && /hypotension/.test(await page.getAttribute('#adv', 'data-kind') || '')); i++) await adv(page, 5);
      assert.ok(await page.isVisible('#adv') && await page.isVisible('#dadv'), 'both cards visible');
      assert.match(await page.textContent('#adv-cross'), /depth-index advisory is also shown/);
      assert.match(await page.textContent('#dadv-cross'), /haemodynamic rescue advisory is also shown/);
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await noHScroll(page), 'both cards at 390 px'); await shot(page, 'phone-both-advisories.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    await t.test('example plans show "Why this time" rationale', async () => {
      await loadCase(page, 'obese_osa');
      await page.click('#pf-continue'); await page.waitForSelector('#as-continue');
      await page.click('#as-continue'); await page.waitForSelector('#pl-continue');
      const main = await page.textContent('main');
      assert.match(main, /First, given over at least 2 min/);
      assert.match(main, /Started 4 min after the midazolam starts/);
    });

    await t.test('self-pause re-renders the guided/automatic panel at once (no other control clicked)', async () => {
      for (const mode of ['full', 'guided']) {
        await loadCase(page, 'healthy_adult'); await toRun(page);
        await page.click('[data-speed="5"]');
        await page.evaluate(() => window.__smartNoa.testClock(false));
        await page.click(mode === 'full' ? '#auto-full' : '#auto-guided');
        await waitFn(page, () => window.__smartNoa.lite().t > 3);
        await page.evaluate(() => window.__smartNoa.inject('spo2_probe_off'));
        await waitFn(page, () => { const a = window.__smartNoa.lite().auto; return a && a.state === 'paused'; }, null, { timeout: 30000 });
        // NO click here: the panel must already show the pause, its reason and the action, with Resume enabled.
        await page.waitForSelector('#auto-paused:not([hidden])', { timeout: 5000 });
        const head = await page.textContent('#auto-paused-head');
        assert.match(head, /^Paused — HIGH alarm: .*SpO2|^Paused — HIGH alarm: /, `${mode}: ${head}`);
        assert.match(head, /then press Resume/, `${mode}: ${head}`);
        assert.match(await page.textContent('#auto-status'), /PAUSED/, `${mode} status`);
        assert.ok(await page.isEnabled('#auto-resume'), `${mode}: Resume enabled`);
        assert.ok(await page.isDisabled('#auto-pause'), `${mode}: Pause disabled`);
        assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'auto-resume', `${mode}: focus moved to Resume`);
        await waitFn(page, () => /Paused/.test(document.getElementById('live-assertive').textContent), null, { timeout: 5000 });
        assert.ok((await lite(page)).playing === false, `${mode}: clock stopped`);
        await page.evaluate(() => window.__smartNoa.testClock(true));
        await page.click('[data-speed="20"]');
      }
    });

    await t.test('keyboard-only HIGH alarm acknowledgment in guided mode: Tab to Acknowledge, Enter; nothing else changes (2026-12 audit)', async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.evaluate(() => window.__smartNoa.testClock(true)); // simulated time moves only via advance()
      await page.click('#auto-guided');
      await adv(page, 5);
      // Existing scenario: SpO2 probe off → HIGH alarm → guided mode pauses (it never acknowledges the alarm itself).
      await page.evaluate(() => window.__smartNoa.inject('spo2_probe_off'));
      await advanceUntil(page, (x) => x.auto && x.auto.state === 'paused', { maxSec: 30, chunk: 1, label: 'HIGH-alarm pause' });
      await page.waitForSelector('#auto-paused:not([hidden])');
      const before = await snap(page);
      const high = before.sim.alarms.find((a) => a.priority === 'high' && a.active && !a.acknowledged);
      assert.ok(high, `a HIGH alarm is active and unacknowledged (${JSON.stringify(before.sim.alarms.map((a) => [a.id, a.priority, a.acknowledged]))})`);
      assert.equal(before.auto.state, 'paused', 'guided mode paused by the HIGH alarm');
      assert.equal(before.sim.playing, false, 'clock stopped');
      // Keyboard only: from wherever focus is (Resume after the pause), Tab until the alarm's Acknowledge button.
      const ackSel = `#mon-alarms button[data-ack="${high.id}"]`;
      let presses = 0;
      while (presses < 400 && !(await page.evaluate((sel) => document.activeElement === document.querySelector(sel), ackSel))) { await page.keyboard.press('Tab'); presses += 1; }
      assert.ok(presses < 400, 'Acknowledge reached with Tab');
      const mid = await snap(page);
      assert.equal(mid.sim.t, before.sim.t, 'tabbing did not advance the clock');
      assert.equal(mid.sim.log.length, before.sim.log.length, 'tabbing changed nothing');
      await page.keyboard.press('Enter');
      await waitFn(page, (sel) => document.querySelector(sel) && document.querySelector(sel).disabled, ackSel);
      assert.equal((await page.textContent(ackSel)).trim(), 'Acknowledged', 'UI shows Acknowledged');
      // Focus stays somewhere usable: an enabled, visible element inside the Alarms panel, not the page body. Wait a
      // few frames first: the browser moves focus off a just-disabled button only on a later rendering update.
      await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 100))); }));
      const focus = await page.evaluate(() => { const a = document.activeElement; return { tag: a && a.tagName, id: a && a.id, inAlarms: !!(a && a.closest('#mon-alarms-panel')), body: a === document.body || !a, disabled: !!(a && a.disabled), visible: !!(a && a.getClientRects().length) }; });
      assert.ok(!focus.body && !focus.disabled && focus.inAlarms && focus.visible, `focus usable after acknowledging (${JSON.stringify(focus)})`);
      const after = await snap(page);
      assert.ok(after.sim.alarms.find((a) => a.id === high.id).acknowledged, 'the alarm is acknowledged in the engine');
      assert.equal(after.auto.state, 'paused', 'guided mode stays paused');
      assert.deepEqual(after.auto.current, before.auto.current, 'pending learner decision unchanged');
      assert.deepEqual(after.auto.history, before.auto.history, 'no guided step taken');
      assert.equal(after.sim.t, before.sim.t, 'simulated clock unchanged');
      assert.equal(after.sim.playing, false, 'clock still stopped');
      assert.equal(after.sim.phase, before.sim.phase, 'phase unchanged');
      assert.deepEqual(after.sim.airway, before.sim.airway, 'airway and ventilation unchanged');
      assert.deepEqual(after.planStatus, before.planStatus, 'plan steps (medication delivery) unchanged');
      assert.deepEqual(after.sim.drugs, before.sim.drugs, 'drug state unchanged');
      assert.deepEqual(after.sim.fluids, before.sim.fluids, 'fluids unchanged');
      const added = after.sim.log.slice(before.sim.log.length);
      assert.equal(added.length, 1, `exactly one log entry added (${JSON.stringify(added)})`);
      assert.match(added[0].message, /acknowledged/i, 'the entry is the acknowledgment');
      assert.ok(!added.some((e) => e.kind === 'dose' || e.kind === 'phase' || e.kind === 'auto'), 'no dose, phase or guided-mode entry');
      // Other HIGH alarms (if any) remain unacknowledged; acknowledgment does not resume guided mode.
      assert.ok(await page.isEnabled('#auto-resume'), 'Resume still offered to the learner');
      await page.evaluate(() => window.__smartNoa.testClock(false));
    });

    await t.test('"Skip to alarms" next to the Run heading: one Tab from the heading, Enter, one Tab to Acknowledge; the link acknowledges nothing and does not end guided mode (2026-12 review)', async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await loadCase(page, 'healthy_adult');
      assert.equal(await page.locator('#skip-alarms').count(), 0, 'not offered before the Run step');
      await toRun(page);
      // Arriving on Run puts focus on the step heading (announced by screen readers); the shortcut is the next Tab stop.
      assert.equal(await page.evaluate(() => document.activeElement.id), 'step-title', 'focus on the Run heading on arrival');
      await page.evaluate(() => window.__smartNoa.testClock(true));
      await page.evaluate(() => window.__smartNoa.inject('spo2_probe_off'));
      await adv(page, 10);
      const before = await snap(page);
      const high = before.sim.alarms.find((a) => a.priority === 'high' && a.active && !a.acknowledged);
      assert.ok(high, 'a HIGH alarm is active and unacknowledged');
      await page.keyboard.press('Tab');
      const sk = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { id: a.id, text: a.textContent, left: r.left, top: r.top, w: r.width, vw: innerWidth, vh: innerHeight }; });
      assert.equal(sk.id, 'skip-alarms', 'one Tab from the Run heading reaches "Skip to alarms"');
      assert.ok(sk.left >= 0 && sk.w > 0 && sk.left + sk.w <= sk.vw && sk.top >= 0 && sk.top < sk.vh, `shortcut visible (${JSON.stringify(sk)})`);
      await page.keyboard.press('Enter'); await page.waitForTimeout(200);
      const head = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const bn = document.querySelector('.sim-banner').getBoundingClientRect(); return { id: a.id, top: r.top, bottom: r.bottom, bannerBottom: bn.bottom, vh: innerHeight }; });
      assert.equal(head.id, 'mon-alarms-h', 'Enter moves focus to the Alarms heading');
      assert.ok(head.top >= head.bannerBottom - 1 && head.bottom <= head.vh, `Alarms heading in view, below the banner (${JSON.stringify(head)})`);
      const mid = await snap(page);
      assert.deepEqual(mid.sim.alarms, before.sim.alarms, 'following the link acknowledged nothing');
      assert.equal(mid.sim.log.length, before.sim.log.length, 'following the link changed nothing');
      assert.equal(mid.sim.t, before.sim.t, 'clock unchanged');
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate((id) => document.activeElement === document.querySelector(`#mon-alarms button[data-ack="${id}"]`), high.id), 'one more Tab reaches Acknowledge');
      // From the top of the page: "Skip to main content", Enter, then Tab reaches the same shortcut.
      await page.focus('.skip-link[href="#main"]'); await page.keyboard.press('Enter'); await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'skip-alarms', 'from the top: Skip to main content, Enter, Tab');
      // Guided mode: following the shortcut is navigation, not a manual control.
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-guided'); await adv(page, 3);
      await page.focus('#skip-alarms'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'mon-alarms-h', 'guided mode: focus on the Alarms heading');
      assert.ok(await page.evaluate(() => document.getElementById('auto-panel').classList.contains('auto-panel--active')), 'guided mode still active');
      assert.equal((await lite(page)).auto.state === 'manual', false, 'guided mode not taken over');
      await page.click('#stepper-5'); await page.waitForSelector('#db-pdf');
      assert.equal(await page.locator('#skip-alarms').count(), 0, 'gone after leaving Run');
    });

    await t.test('interlock hold pause offers "Continue with hold latched (this hold only)"; explicit, logged, alarms not acknowledged', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-full');
      await adv(page, 5);
      await page.evaluate(() => window.__smartNoa.inject('map_sensor_fault'));
      // first pause: the HIGH sensor-fault alarm (the interlock reads the unusable value on the next second)
      await advanceUntil(page, (x) => x.auto && x.auto.state === 'paused', { maxSec: 30, chunk: 1, label: 'alarm pause' });
      assert.ok(await page.isHidden('#auto-hold-continue'), 'not offered for an alarm-only pause');
      await ackAll(page, '#mon-alarms');
      await page.click('#auto-resume');
      await advanceUntil(page, (x) => x.auto && x.auto.state === 'paused', { maxSec: 30, chunk: 1, label: 'hold pause' });
      await page.waitForSelector('#auto-hold-continue:not([hidden])');
      assert.match(await page.textContent('#auto-paused-head'), /Interlock hold latched/);
      await page.click('#auto-hold-continue');
      const log = await simLog(page);
      assert.ok(log.some((l) => /Clinician chose to continue with hold latched/.test(l.message)));
      const st = await snap(page);
      assert.ok(st.sim.interlocks.holdLatched, 'hold not released');
      const iChoice = log.findIndex((l) => /Clinician chose to continue with hold latched/.test(l.message));
      assert.ok(!log.slice(iChoice).some((l) => /Alarm acknowledged/.test(l.message)), 'the choice acknowledges no alarm');
      if (st.auto.state === 'paused') { await ackAll(page, '#mon-alarms'); await page.click('#auto-resume'); }
      const after = await adv(page, 20);
      assert.equal(after.auto.state, 'running', 'the same hold does not pause again');
      await page.click('#auto-takeover');
    });

    await t.test('user pause banner reads cleanly (no double period)', async () => {
      await loadCase(page, 'healthy_adult'); await toRun(page);
      await page.click('#auto-guided'); await page.click('#auto-pause');
      await page.waitForSelector('#auto-paused:not([hidden])', { timeout: 5000 });
      const head = await page.textContent('#auto-paused-head');
      assert.match(head, /^Paused — Paused by the user\. Press Resume/, head);
      assert.ok(!/\.\./.test(head), `no double period: ${head}`);
    });

    await t.test('alarm list is reconciled by id (audit 05l): the Acknowledge button of a HIGH alarm survives renders while its text changes; focus kept; a click acknowledges at 20x', async () => {
      await loadCase(page, 'elderly_cad_ckd'); await toRun(page);
      await page.evaluate(() => { window.__smartNoa.inject('hemorrhage'); window.__smartNoa.inject('anaphylaxis_hypotension'); });
      const crit = (x) => x.alarms && x.alarms.some((a) => a.id === 'map_critical' && a.active && !a.acknowledged);
      let x = await simState(page);
      for (let i = 0; i < 400 && !crit(x); i++) { await adv(page, 5); x = await simState(page); }
      assert.ok(crit(x), 'HIGH map_critical alarm active and unacknowledged');
      const sel = '#mon-alarms button[data-ack="map_critical"]';
      const btn = await page.$(sel);
      assert.ok(btn && await btn.isEnabled());
      const same = () => btn.evaluate((el, q) => el.isConnected && document.querySelector(q) === el, sel);
      const msgOf = (q) => { const el = document.querySelector(q); return el ? el.closest('li').querySelector('.alarm__msg').firstChild.textContent : null; };
      const msg = () => page.evaluate(msgOf, sel);
      // Other live lists with controls are keyed too: a source-tag button in the extubation readiness list
      // (its values change every render) is the same element across renders.
      const rtag = await page.$('#mon-ready .src-tag');
      const readyText = () => page.textContent('#mon-ready');
      const r0 = await readyText();
      await btn.focus();
      // Step-driven: several renders, the message text changes, the element (and focus) stays.
      const texts = new Set([await msg()]);
      for (let i = 0; i < 60 && texts.size < 4; i++) { await adv(page, 1); assert.ok(await same(), `same element after render ${i + 1}`); texts.add(await msg()); }
      assert.ok(texts.size >= 3, `message text changed across renders (${[...texts].join(' | ')})`);
      assert.ok(rtag, 'readiness list has a source-tag button'); assert.ok(await rtag.evaluate((el) => el.isConnected), 'readiness source-tag button kept'); assert.notEqual(await readyText(), r0, 'readiness values changed meanwhile');
      assert.ok(await btn.evaluate((el) => document.activeElement === el), 'focus kept on the Acknowledge button');
      // Real time at 20x (150 ms renders): the handle survives while the reading changes, then a click acknowledges.
      await page.click('[data-speed="20"]');
      await page.evaluate(() => window.__smartNoa.testClock(false));
      if (!(await lite(page)).playing) await page.click('#mon-play');
      // Manual control (2026-12): a new unacknowledged HIGH alarm stops the clock once, with a message; nothing is
      // acknowledged or given. map_critical is already active, so Play stops at once; Play again continues.
      await waitFn(page, () => /Clock stopped — new HIGH alarm/.test(document.getElementById('mon-feedback').textContent), null, { timeout: 5000 });
      assert.equal((await lite(page)).playing, false, 'clock stopped by the new HIGH alarm');
      assert.ok((await simState(page)).alarms.some((a) => a.id === 'map_critical' && a.active && !a.acknowledged), 'the clock stop acknowledged nothing');
      assert.match(await page.textContent('#mon-feedback'), /Nothing has been given or changed\. Review the patient, then press Play to continue\./);
      // The same text in the toolbar (sticky in the side-by-side view), visible wherever the page is scrolled.
      assert.ok(await page.isVisible('#mon-halt'), 'clock-stop line shown in the toolbar');
      assert.match(await page.textContent('#mon-halt'), /^Clock stopped — new HIGH alarm: .*press Play to continue\.$/);
      const keepPlaying = async () => { if (!(await lite(page)).playing) await page.click('#mon-play'); };
      await keepPlaying();
      assert.ok(!(await page.isVisible('#mon-halt')), 'toolbar line cleared when Play is pressed');
      const live = new Set([await msg()]);
      for (let i = 0; i < 40 && live.size < 4; i++) {
        await keepPlaying(); // a further new HIGH alarm stops the clock once more
        await waitFn(page, ([q, prev]) => { const el = document.querySelector(q); return !el || !window.__smartNoa.lite().playing || el.closest('li').querySelector('.alarm__msg').firstChild.textContent !== prev; }, [sel, await msg()], { timeout: 10000 });
        assert.ok(await same(), `same element while playing at 20x (text ${live.size})`);
        live.add(await msg());
      }
      assert.ok(live.size >= 3, `text changed while playing (${[...live].join(' | ')})`);
      await keepPlaying();
      await btn.click();
      assert.ok(await same(), 'still the same element after the click');
      await waitFn(page, (q) => document.querySelector(q).disabled, sel, { timeout: 5000 });
      x = await simState(page);
      assert.ok(x.alarms.some((a) => a.id === 'map_critical' && a.acknowledged), 'map_critical acknowledged by the click');
      assert.equal(await btn.textContent(), 'Acknowledged');
      if ((await lite(page)).playing) await page.click('#mon-play');
      await page.evaluate(() => window.__smartNoa.testClock(true));
      const log = (await simLog(page)).map((e) => e.message);
      assert.equal(log.filter((m) => m === 'Alarm acknowledged: map_critical').length, 1, 'acknowledged once, by the click');
    });

    await t.test('palliative alarm list is reconciled by id (audit 05l): the Acknowledge button survives refreshes (step-driven and on the 250 ms timer); focus kept; a click acknowledges', async () => {
      const palSnap = () => page.evaluate(() => window.__smartNoa.pal());
      const palAdv = (min) => page.evaluate((n) => window.__smartNoa.palAdvance(n), min);
      await page.evaluate(() => window.__smartNoa.palTestClock(true));
      await page.click('#mod-pain'); await page.waitForSelector('#pal-example');
      await page.click('#pal-stepper-1'); await page.selectOption('#pal-example', 'naive_ckd_inpatient'); await page.click('#pal-load');
      await page.click('#pal-continue'); await page.waitForSelector('#pal-approve');
      if (await page.isChecked('#pal-bowel')) await page.uncheck('#pal-bowel'); // scheduled opioid without a bowel regimen → LOW alarm (no pause)
      if (await page.locator('#pal-red').count()) { await page.fill('#pal-red', '25'); await page.click('#pal-convert'); }
      if (await page.locator('#pal-warn-ack').count()) await page.check('#pal-warn-ack');
      await page.click('#pal-approve'); await page.waitForSelector('#pal-play');
      let s = await palAdv(5);
      for (let i = 0; i < 60 && !s.sim.alarms.some((a) => !a.acknowledged); i++) s = await palAdv(5);
      const al = s.sim.alarms.find((a) => !a.acknowledged);
      assert.ok(al, `an unacknowledged palliative alarm (${JSON.stringify(s.sim.alarms.map((a) => a.id))})`);
      assert.equal(s.sim.paused, null, 'not paused (non-HIGH alarm), so the timer keeps refreshing the list');
      const sel = `#pal-alarms button[data-ack="${al.id}"]`;
      const btn = await page.$(sel);
      const same = () => btn.evaluate((el, q) => el.isConnected && document.querySelector(q) === el, sel);
      await btn.focus();
      for (let i = 0; i < 5; i++) { await palAdv(1); assert.ok(await same(), `same element after refresh ${i + 1}`); }
      assert.ok(await btn.evaluate((el) => document.activeElement === el), 'focus kept on the Acknowledge button');
      // Real 250 ms timer: several refreshes (the clock text changes), the element and focus stay.
      await page.evaluate(() => window.__smartNoa.palTestClock(false));
      const t0 = (await palSnap()).sim.tMin;
      await page.click('#pal-play'); await btn.focus(); // the click moved focus to Play; put it back on the button
      const t1 = (await palSnap()).sim.tMin;
      await waitFn(page, (m) => window.__smartNoa.pal().sim.tMin > m + 3, Math.max(t0, t1), { timeout: 10000 });
      assert.ok(await same(), 'same element after timer refreshes');
      assert.ok(await btn.evaluate((el) => document.activeElement === el), 'focus kept while playing');
      await btn.click();
      await waitFn(page, (q) => { const el = document.querySelector(q); return !el || el.disabled; }, sel, { timeout: 5000 });
      s = await palSnap();
      assert.ok(!s.sim.alarms.some((a) => a.id === al.id && !a.acknowledged), `${al.id} acknowledged by the click`);
      if ((await page.textContent('#pal-play')).trim() === 'Pause') await page.click('#pal-play');
      await page.evaluate(() => window.__smartNoa.palTestClock(true));
      await page.click('#mod-periop'); await page.waitForSelector('#stepper-1');
    });

    await t.test('panels open', async () => {
      for (const id of ['open-sources', 'open-model', 'open-about']) {
        await page.click(`#${id}`);
        const dlg = id.replace('open-', '') + '-dialog';
        await page.waitForSelector(`#${dlg}[open]`);
        if (id === 'open-about') {
          // 05r: the About panel links the safety-design write-up by its site URL (root-relative; may 404 locally)
          assert.equal(await page.getAttribute('#about-safety-design', 'href'), '/projects/smart-noa/SAFETY_DESIGN');
          assert.match(await page.textContent('#about-safety-design'), /How the safety logic works, and why these design principles reduce risk/);
          assert.doesNotMatch(await page.textContent('#about-body'), /does not have an explicit|adds an explicit, logged “Resume hold” action/);
        }
        await page.click(`#${dlg} [data-close-dialog]`);
      }
    });

    await t.test('airway module: plans, capnography gate, ventilator and the no-CO2 alarm (fictional cases, seeded)', async () => {
      await page.click('#mod-airway'); await page.waitForSelector('#aw-capno');
      await page.evaluate(() => { window.__smartNoa.airwayClock(true); window.__smartNoa.airwayCase('healthy_adult', 1); });
      const awAdv = (n) => page.evaluate((x) => window.__smartNoa.airwayAdvance(x), n);
      const vent = async () => { for (const [id, v] of [['aw-vt', '7'], ['aw-rr', '12'], ['aw-peep', '5'], ['aw-fio2', '1'], ['aw-ie', '0.5'], ['aw-palarm', '35'], ['aw-pinsp', '15']]) await page.fill(`#${id}`, v); await page.click('#aw-vent-set'); await page.click('#aw-vent-start'); };
      assert.ok(await page.isDisabled('#aw-attempt'), 'no laryngoscopy before induction');
      await page.click('#aw-preox'); await awAdv(180); await page.click('#aw-induce');
      assert.ok(await page.isDisabled('#aw-sga'), 'supraglottic airway is Plan B');
      await page.selectOption('#aw-lary', 'video'); await page.click('#aw-attempt'); await vent();
      let s = await awAdv(60);
      assert.ok(s.secured, 'capnography-confirmed tracheal tube'); assert.ok(s.vitals.spo2 >= 94); assert.equal(await page.textContent('#aw-status'), 'Airway secured (capnography confirmed)');
      assert.equal(s.traceLengths.co2, 150, 'rolling 15 s capnogram');
      await page.evaluate(() => window.__smartNoa.airwayCase('difficult_airway', 2));
      await page.click('#aw-preox'); await awAdv(180); await page.click('#aw-induce'); await page.click('#aw-attempt'); await vent();
      s = await awAdv(45);
      assert.equal(s.secured, false, 'an oesophageal tube is never secured'); assert.ok(s.events.includes('no_co2_trace'));
      assert.match(await page.textContent('#aw-alarms'), /No CO2 waveform: assume the device is not in the airway/);
      await page.click('#aw-remove'); await page.click('#aw-fail'); assert.equal((await awAdv(1)).plan, 'B');
      assert.ok(await page.isDisabled('#aw-fona'), 'front-of-neck access locked before the CICO declaration');
      await page.click('#aw-cico'); assert.equal((await awAdv(1)).plan, 'D'); assert.ok(await page.isEnabled('#aw-fona'));
      await page.selectOption('#aw-vm-mode', 'guided');
      assert.deepEqual(await lowContrast(page, '#main'), [], 'standalone airway module: text contrast');
      await page.selectOption('#aw-vm-mode', 'manual');
      await page.setViewportSize({ width: 390, height: 844 }); assert.ok(await noHScroll(page), 'airway screen at 390 px'); await shot(page, 'phone-airway.png', false);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.click('#mod-periop'); await page.waitForSelector('#stepper-1');
    });

    await t.test('no page-level horizontal overflow at 390 px', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.click('#mod-periop'); await page.waitForSelector('#stepper-1');
      await loadCase(page, 'healthy_adult');
      const names = ['phone-1-patient.png', 'phone-2-assessment.png', 'phone-3-plan.png', 'phone-4-run.png', 'phone-5-debrief.png'];
      assert.ok(await noHScroll(page), 'step 1'); await shot(page, names[0], false);
      await page.click('#pf-continue'); await page.waitForSelector('#as-continue'); assert.ok(await noHScroll(page), 'step 2'); await shot(page, names[1], false);
      await page.click('#as-continue'); await page.waitForSelector('#pl-continue'); assert.ok(await noHScroll(page), 'step 3'); await shot(page, names[2], false);
      await page.click('#pl-continue'); await page.waitForSelector('#mon-play');
      await startInduction(page); await page.click('[data-step="60"]'); await page.click('[data-step="60"]');
      assert.ok(await noHScroll(page), 'step 4'); await shot(page, names[3], false);
      await page.click('#mon-debrief'); await page.waitForSelector('#db-download'); assert.ok(await noHScroll(page), 'step 5'); await shot(page, names[4], false);
      await page.click('#open-sources'); assert.ok(await noHScroll(page), 'sources'); await page.click('#sources-dialog [data-close-dialog]');
    });

    await t.test('2026-12 UX review: guided start first, Run summary strip (read-only), clear pause labels, Debrief exports at the top', async () => {
      for (const [w, hgt] of [[1440, 900], [390, 844]]) {
        await page.setViewportSize({ width: w, height: hgt });
        await page.goto(URL_); await page.waitForSelector('#pf-start-guided');
        // The guided start is on the first screen, before the example picker and the form; objectives are folded.
        const y = await page.evaluate(() => ({ start: document.getElementById('pf-start-guided').getBoundingClientRect().bottom, ex: document.getElementById('pf-example').getBoundingClientRect().top, objOpen: document.getElementById('pf-objectives').open }));
        assert.ok(y.start <= hgt && y.start < y.ex && !y.objOpen, `${w}: guided start on the first screen (${JSON.stringify(y)})`);
        await page.click('#pf-start-guided');
        assert.match(await page.textContent('#as-guided-note'), /Guided case, step 1 of 3/);
        await page.click('#as-continue'); assert.match(await page.textContent('#pl-guided-note'), /Guided case, step 2 of 3/);
        await page.click('#pl-continue'); await page.waitForSelector('#mon-glance');
        await waitFn(page, () => document.getElementById('auto-panel').classList.contains('auto-panel--active'));
        assert.equal(await page.evaluate(() => document.getElementById('auto-intro-box').open), false, `${w}: explanation collapsed once guided mode starts`);
        assert.equal((await page.textContent('#auto-pause')).trim(), 'Pause guided mode');
        assert.equal((await page.textContent('#auto-resume')).trim(), 'Resume guided mode');
        assert.match((await page.textContent('#mon-play')).trim(), /^(▶ Play|❚❚ Pause clock)$/);
        // Read-only strip: links only, no buttons or form controls.
        assert.equal(await page.locator('#mon-glance button, #mon-glance input, #mon-glance select').count(), 0, 'strip holds no controls');
        assert.match(await page.textContent('#glance-next'), /\S/); assert.match(await page.textContent('#glance-alarm'), /No active alarms|HIGH|MEDIUM|LOW/);
        // A jump keeps guided mode running and lands below the sticky strip; the strip stays below the banner.
        await page.click('#mon-glance a[href="#mon-drugs-panel"]'); await page.waitForTimeout(300);
        const g = await page.evaluate(() => { const st = document.getElementById('mon-glance').getBoundingClientRect(); const bn = document.querySelector('.sim-banner').getBoundingClientRect(); const d = document.getElementById('mon-drugs-h').getBoundingClientRect(); const head = document.querySelector('.hmi-head'); const top = getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect() : st; return { stripTop: st.top, bannerBottom: bn.bottom, stickyBottom: top.bottom, drugsTop: d.top, vh: innerHeight, active: document.getElementById('auto-panel').classList.contains('auto-panel--active') }; });
        assert.ok(g.active, `${w}: in-page link did not end guided mode`);
        assert.ok(Math.abs(g.stripTop - g.bannerBottom) < 2 || g.stripTop > g.bannerBottom, `${w}: strip below the banner (${JSON.stringify(g)})`);
        assert.ok(g.drugsTop >= g.stickyBottom - 1 && g.drugsTop < g.vh, `${w}: jump target visible below the strip (${JSON.stringify(g)})`);
        // Keyboard: Enter on a strip link moves focus to the panel heading it scrolled to (2026-12 retest).
        for (const [href, head] of [['#mon-alarms-panel', 'mon-alarms-h'], ['#mon-drugs-panel', 'mon-drugs-h'], ['#auto-panel', 'auto-h']]) {
          await page.focus(`#mon-glance a[href="${href}"]`); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
          const f = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { id: a.id, top: r.top, vh: innerHeight }; });
          assert.equal(f.id, head, `${w}: focus on ${head} after Enter on ${href}`); assert.ok(f.top >= 0 && f.top < f.vh, `${w}: focused heading in view (${JSON.stringify(f)})`);
        }
        assert.ok(await page.evaluate(() => document.getElementById('auto-panel').classList.contains('auto-panel--active')), `${w}: keyboard jumps did not end guided mode`);
        assert.ok(await noHScroll(page), `${w}: no horizontal scroll on Run`);
        await page.click('#mon-debrief'); await page.waitForSelector('#db-pdf');
        const d = await page.evaluate(() => ({ pdf: document.getElementById('db-pdf').getBoundingClientRect().bottom + scrollY, json: document.getElementById('db-download').getBoundingClientRect().bottom + scrollY, rubric: document.getElementById('db-instructor').getBoundingClientRect().top + scrollY }));
        assert.ok(d.pdf <= hgt && d.json <= hgt + 80 && d.pdf < d.rubric, `${w}: Debrief exports before the report (${JSON.stringify(d)})`);
        await page.focus('.db-jump a[href="#db-alarms"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
        { // Focus on the Debrief Alarms heading, fully visible below the sticky simulation banner (07f deploy finding).
          const f = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const bn = document.querySelector('.sim-banner').getBoundingClientRect(); return { tag: a.closest('#db-alarms') && a.tagName, top: r.top, bottom: r.bottom, bannerBottom: bn.bottom, vh: innerHeight }; });
          assert.equal(f.tag, 'H3', `${w}: Debrief link moves focus to the Alarms heading`);
          assert.ok(f.top >= f.bannerBottom && f.bottom <= f.vh, `${w}: focused Debrief heading not under the banner (${JSON.stringify(f)})`);
        }
        for (const href of ['#db-instructor', '#db-timing', '#db-drug-totals', '#db-limits']) {
          await page.focus(`.db-jump a[href="${href}"]`); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
          const f = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return { top: r.top, text: document.activeElement.textContent.trim(), bannerBottom: document.querySelector('.sim-banner').getBoundingClientRect().bottom }; });
          assert.ok(f.top >= f.bannerBottom, `${w}: ${href} heading below the banner (${JSON.stringify(f)})`);
          // Each link names the section it lands on (2026-12 review: "Instructor rubric" opened "Instructor debrief").
          const label = (await page.textContent(`.db-jump a[href="${href}"]`)).trim();
          assert.ok(f.text.startsWith(label), `${w}: link "${label}" lands on a heading that starts with the same words ("${f.text.slice(0, 60)}")`);
        }
      }
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    const junk = await page.evaluate(() => [...new Set(window.__junkText)]);
    assert.deepEqual(junk, [], `text rendered as null/undefined/NaN/[object …]:\n${junk.join('\n')}`);
    assert.deepEqual(problems, [], `console/CSP/network problems:\n${problems.join('\n')}`);
  } finally {
    await browser.close();
    if (server) await new Promise((r) => { server.close(r); });
  }
});
