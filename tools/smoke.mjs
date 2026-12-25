// Loads the live site in a phone-sized headless Chrome and reports timings, console errors and what the page shows.
import { chromium, devices } from 'playwright';
const url = process.env.URL || 'https://fantasy-showdown.github.io/';
const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage();
const t0 = Date.now(), log = m => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log('console ' + m.type() + ': ' + m.text()); });
p.on('pageerror', e => log('PAGE ERROR: ' + e.message + '\n' + (e.stack || '').slice(0, 600)));
p.on('requestfinished', async r => { const t = r.timing(); if (/espn|google/.test(r.url())) log(`req ${Math.round(t.responseEnd)}ms ${r.url().slice(0, 140)}`); });
p.on('requestfailed', r => log('REQ FAILED ' + r.url().slice(0, 140) + ' ' + (r.failure() || {}).errorText));
await p.goto(url, { waitUntil: 'domcontentloaded' });
for (let i = 0; i < 12; i++) { await p.waitForTimeout(5000);
  const s = await p.evaluate(() => { try { return JSON.stringify({ app: document.querySelector('#app').innerText.slice(0, 200), games: (window.GAMES || []).length, slots: (window.GAMES || []).map(g => g.slot + ':' + g.state).join(','), pl: Object.keys(window.PL || {}).length }); } catch (e) { return 'eval error ' + e.message; } });
  log(s); if (/Players & games|PLAYERS/.test(s) && !/Loading/.test(s)) break; }
await p.screenshot({ path: 'smoke.png', fullPage: false }); await b.close();
