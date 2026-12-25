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
if (process.env.PROBE) { const E='https://site.api.espn.com/apis/site/v2/sports/football/nfl';
  const urls=[`${E}/scoreboard?dates=20261225`, `${E}/scoreboard?dates=20261225&limit=100`, `${E}/scoreboard?dates=20261224-20261228`, `${E}/scoreboard?dates=20261224-20261228&limit=100`, `${E}/scoreboard`, `${E}/scoreboard?seasontype=2&week=16`, `${E}/summary?event=401772940`];
  for (const u of urls) log('PROBE ' + await p.evaluate(async u => { const t=performance.now(); try { const r=await fetch(u); const j=await r.json(); return `${r.status} ${(j.events||[]).length} events ${Math.round(performance.now()-t)}ms ${u}`; } catch (e) { return `FAIL ${e.message} ${Math.round(performance.now()-t)}ms ${u}`; } }, u)); }
for (let i = 0; i < 12; i++) { await p.waitForTimeout(5000);
  const s = await p.evaluate(() => { try { return JSON.stringify({ app: document.querySelector('#app').innerText.slice(0, 200), games: (window.GAMES || []).length, slots: (window.GAMES || []).map(g => g.slot + ':' + g.state).join(','), pl: Object.keys(window.PL || {}).length }); } catch (e) { return 'eval error ' + e.message; } });
  log(s); if (/Players & games|PLAYERS/.test(s) && !/Loading/.test(s)) break; }
await p.screenshot({ path: 'smoke.png', fullPage: false }); await b.close();
