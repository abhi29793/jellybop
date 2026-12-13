// Automated QA: plays every level through real pointer input in headless Chromium.
// Usage: node tests/qa.js [baseUrl]   (needs playwright-core; set PW_CORE and CHROME to override paths)
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const fs = require('fs');
const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const OUT = process.env.QA_OUT || '/tmp/qa';
fs.mkdirSync(OUT, { recursive: true });
const results = []; const errors = [];
const log = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };

async function newPage(browser, vp = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: false });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`[${vp.width}x${vp.height}] ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
  await page.goto(BASE);
  await page.waitForFunction(() => window.__bt);
  return page;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function cvBox(page) { return page.locator('#cv').boundingBox(); }
async function drag(page, x0, y0, x1, y1) {
  const b = await cvBox(page);
  await page.mouse.move(b.x + x0, b.y + y0); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + x0 + (x1 - x0) * i / 8, b.y + y0 + (y1 - y0) * i / 8);
  await page.mouse.up();
}
async function tap(page, x, y) { const b = await cvBox(page); await page.mouse.click(b.x + x, b.y + y); }
const overlayOn = page => page.evaluate(() => document.getElementById('ov').classList.contains('on'));
const overlayTitle = page => page.evaluate(() => document.getElementById('ovT').textContent);
const starsShown = page => page.evaluate(() => document.querySelectorAll('#ovS svg.on').length);
async function waitIdle(page) { await page.waitForFunction(() => { const G = window.__bt.G; return !G || !G.busy; }, null, { timeout: 8000 }); }

// ---------- per-world solvers that use only taps, drags and buttons ----------
async function solveShadow(page) {
  const n = await page.evaluate(() => window.__bt.G.dbg().ps.length);
  for (let k = 0; k < n; k++) {
    const info = await page.evaluate(k => { const d = window.__bt.G.dbg(), p = d.ps[k]; return { slot: d.slots[p.slot], cells: p.cells, sol: p.sol, solAt: p.solAt, cell: d.cell, bx: d.bx, by: d.by }; }, k);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let cells = info.cells, guard = 0;
    while (!same(cells, info.sol) && guard++ < 4) { // tap to rotate
      await tap(page, info.slot.x + info.slot.w / 2, info.slot.y + info.slot.h / 2); await sleep(60);
      cells = await page.evaluate(k => window.__bt.G.dbg().ps[k].cells, k);
    }
    if (!same(cells, info.sol)) return 'could not rotate piece into place';
    const h = Math.max(...cells.map(c => c[0])) + 1, w = Math.max(...cells.map(c => c[1])) + 1;
    await drag(page, info.slot.x + info.slot.w / 2, info.slot.y + info.slot.h / 2, info.bx + info.solAt[1] * info.cell + w * info.cell / 2, info.by + info.solAt[0] * info.cell + h * info.cell / 2);
    await sleep(60);
    const at = await page.evaluate(k => window.__bt.G.dbg().ps[k].at, k);
    if (!at) return `piece ${k} did not snap`;
  }
  return null;
}
async function solveByHint(page, world, maxSteps = 80) {
  for (let step = 0; step < maxSteps; step++) {
    await waitIdle(page);
    if (await overlayOn(page)) return null;
    if (await page.evaluate(() => window.__bt.G.done)) { await finish(page); return null; }
    await page.evaluate(() => window.__bt.G.hintMe());
    const hm = await page.evaluate(() => { const G = window.__bt.G; return G.hintMove ? JSON.parse(JSON.stringify(G.hintMove)) : null; });
    if (!hm) { if (await overlayOn(page)) return null; return 'no hint available'; }
    const d = await page.evaluate(() => { const d = window.__bt.G.dbg(); return { cell: d.cell, bx: d.bx, by: d.by, slots: d.slots, n: d.n }; });
    if (world === 3) {
      const W = d.n * d.cell, steps = hm.k <= d.n / 2 ? hm.k : hm.k - d.n;
      if (hm.axis === 'row') { const y = d.by + (hm.i + .5) * d.cell, x0 = d.bx + W / 2; await drag(page, x0, y, x0 + steps * d.cell, y); }
      else { const x = d.bx + (hm.i + .5) * d.cell, y0 = d.by + W / 2; await drag(page, x, y0, x, y0 + steps * d.cell); }
    } else if (hm.flip) {
      await page.click(hm.flip > 0 ? '#flipR' : '#flipL');
    } else {
      const p = await page.evaluate(i => window.__bt.G.tray[i].cells, hm.i);
      const h = Math.max(...p.map(c => c[0])) + 1, w = Math.max(...p.map(c => c[1])) + 1, s = d.slots[hm.i];
      await drag(page, s.x + s.w / 2, s.y + s.h / 2, d.bx + hm.c * d.cell + w * d.cell / 2, d.by + hm.r * d.cell + h * d.cell / 2);
    }
    await sleep(80);
  }
  return 'too many steps';
}
async function solveTower(page) {
  for (let i = 0; i < 400; i++) {
    if (await overlayOn(page)) return null;
    const ok = await page.evaluate(() => { const G = window.__bt.G; if (!G.mv) return false; const top = G.tower[G.tower.length - 1]; return G.mv.l === top.l || (G.mv.l >= top.l && G.mv.l + G.mv.w <= top.l + top.w); });
    if (ok) { await page.click('#dropBtn'); await sleep(120); } else await sleep(15);
    if (await page.evaluate(() => window.__bt.G.done)) { await sleep(1200); return null; }
  }
  return 'tower timed out';
}
async function play(page, world) {
  if (world === 1) return solveShadow(page);
  if (world === 2) return solveTower(page);
  return solveByHint(page, world);
}
async function finish(page) { await page.waitForFunction(() => document.getElementById('ov').classList.contains('on'), null, { timeout: 6000 }).catch(() => {}); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
  let page = await newPage(browser);
  // ---------- home ----------
  const cards = await page.locator('.world').count();
  log('Home shows 6 world cards', cards === 6, `${cards} cards`);
  await page.screenshot({ path: `${OUT}/home-390.png` });
  // ---------- every level of every world ----------
  for (const w of (process.env.QA_WORLDS || '1,2,3,4,5').split(',').map(Number)) {
    const levels = await page.evaluate(w => window.__bt.levelsOf(w).map(l => ({ name: l.name, endless: l.goal === Infinity })), w);
    for (let li = 0; li < levels.length; li++) {
      if (levels[li].endless) continue;
      await page.evaluate(([w, li]) => window.__bt.start(w, li), [w, li]);
      await sleep(250);
      if (li === 0) await page.screenshot({ path: `${OUT}/world${w}-start.png` });
      const t0 = Date.now(); const err = await play(page, w); await finish(page);
      const title = await overlayTitle(page), st = await starsShown(page);
      const won = !err && /clear|Perfect/i.test(title);
      log(`World ${w} level ${li + 1} "${levels[li].name}"`, won, err || `${title} ${st} stars, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      if (li === 0) await page.screenshot({ path: `${OUT}/world${w}-win.png` });
    }
  }
  // ---------- progress saved and unlocks ----------
  await page.reload(); await page.waitForFunction(() => window.__bt);
  const stars = await page.evaluate(() => Object.keys(window.__bt.save.stars).length);
  log('Stars persist after reload', stars >= 30, `${stars} levels starred`);
  // ---------- endless modes ----------
  await page.evaluate(() => window.__bt.start(5, 7)); await sleep(200);
  let e5 = await solveByHint(page, 5, 25); log('Gravity Flip Endless runs 25 hinted moves', e5 === null || e5 === 'too many steps', e5 || '');
  await page.evaluate(() => window.__bt.start(2, 7)); await sleep(200);
  let drops = 0; for (let i = 0; i < 5; i++) { if (await overlayOn(page)) break; await page.click('#dropBtn'); drops++; await sleep(400); }
  log('Stack Tower Endless accepts drops', drops > 0, `${drops} drops`);
  // ---------- undo ----------
  await page.evaluate(() => window.__bt.start(3, 2)); await sleep(200);
  const before = await page.evaluate(() => window.__bt.G.moves);
  await page.evaluate(() => window.__bt.G.hintMe()); await solveByHint(page, 3, 1); await waitIdle(page);
  await page.click('#undoBtn'); await sleep(100);
  const after = await page.evaluate(() => window.__bt.G.moves);
  log('Undo restores a move (Slide & Snap)', before === after, `${before} -> ${after}`);
  await page.evaluate(() => window.__bt.start(1, 3)); await sleep(200);
  await solveShadow(page).catch(() => {});
  // ---------- leaving right after a win must not pop the result over the next screen ----------
  await page.evaluate(() => window.__bt.start(1, 0)); await sleep(200);
  await solveShadow(page); await page.click('#gBack'); await sleep(1600);
  log('No stale result popup after leaving a finished level', !(await overlayOn(page)));
  // ---------- restart and back ----------
  await page.evaluate(() => window.__bt.start(4, 1)); await sleep(150);
  await page.click('#gRestart'); await sleep(100);
  log('Restart keeps the same level', await page.evaluate(() => window.__bt.G.li === 1 && window.__bt.G.world === 4));
  await page.click('#gBack'); await sleep(100);
  log('Back from a level opens the level list', await page.evaluate(() => document.getElementById('levels').classList.contains('on')));
  await page.click('#lvBack');
  // ---------- daily mix ----------
  const plan = await page.evaluate(() => window.__bt.dailyPlan());
  for (let s = 0; s < 3; s++) {
    await page.evaluate(s => window.__bt.startDaily(s), s); await sleep(250);
    const err = await play(page, plan[s]); await finish(page);
    const title = await overlayTitle(page);
    log(`Daily stage ${s + 1} (world ${plan[s]})`, !err && /clear|complete/i.test(title), err || title);
  }
  log('Daily streak recorded', await page.evaluate(() => window.__bt.save.daily.streak === 1 && window.__bt.save.daily.done.length === 3));
  // ---------- settings ----------
  await page.click('#ovB button'); await page.evaluate(() => { window.__bt.renderHome(); document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === 'home')); document.getElementById('ov').classList.remove('on'); });
  await page.click('#setBtn'); await page.click('[data-a="snd"]');
  log('Sound setting toggles and saves', await page.evaluate(() => window.__bt.save.sound === false));
  await page.click('[data-a="snd"]'); await page.click('[data-a="close"]');
  // ---------- locked levels on a fresh profile ----------
  const fresh = await newPage(browser);
  await fresh.evaluate(() => window.__bt.openWorld(3));
  const locked = await fresh.locator('.pad:disabled').count();
  log('Fresh profile: only level 1 is open', locked === 5, `${locked} locked`);
  // ---------- layout on several screen sizes ----------
  for (const vp of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }]) {
    const p = await newPage(browser, vp);
    for (const w of [1, 2, 3, 4, 5]) {
      await p.evaluate(w => window.__bt.start(w, w === 1 ? 11 : 3), w); await sleep(150);
      const fit = await p.evaluate(() => { const G = window.__bt.G, d = G.dbg(), cv = document.getElementById('cv').getBoundingClientRect(); const over = document.documentElement.scrollWidth > innerWidth; return { over, cell: Math.round(d.cell), cvh: Math.round(cv.height), ctl: document.querySelector('.ctl').getBoundingClientRect().bottom <= innerHeight + 1 }; });
      log(`Layout ${vp.width}x${vp.height} world ${w}`, !fit.over && fit.ctl && fit.cell >= 24, `cell ${fit.cell}px${fit.over ? ', page scrolls sideways' : ''}${fit.ctl ? '' : ', buttons cut off'}`);
      if (vp.width === 360) await p.screenshot({ path: `${OUT}/w${w}-360.png` });
    }
    await p.context().close();
  }
  // ---------- frame rate on the biggest board ----------
  await page.evaluate(() => window.__bt.start(5, 6)); await sleep(300);
  const fps = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  log('Frame rate on the 8x8 board', fps >= 50, `${fps.toFixed(0)} fps (headless)`);
  log('No script errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
