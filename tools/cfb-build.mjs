// Pre-builds college Showdown player pools so phones load one small file instead of ~80 ESPN game files.
// Same method as college.html's cfbLoadPlayers(): each player's PPR points per game over his team's last
// five games (from box scores), scaled by the betting line's implied team total vs. the team's recent average.
// Run by .github/workflows/cfb-data.yml; writes data/cfb-<Saturday>.json.
import fs from 'node:fs';

const ESPN = process.env.ESPN_BASE || 'https://site.api.espn.com/apis/site/v2/sports/football/college-football';
const getJ = async u => { for (let t = 0; t < 3; t++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 800)); } return null; };
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } })); return out; }
const ymd = d => d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');

function boxStats(j) {
  const out = {};
  ((j && j.boxscore && j.boxscore.players) || []).forEach(T => { const tid = String(T.team.id);
    (T.statistics || []).forEach(cat => { const ix = k => (cat.keys || []).indexOf(k);
      (cat.athletes || []).forEach(a => { const id = String(a.athlete.id), st = a.stats || [], v = k => { const i = ix(k); return i < 0 ? 0 : (parseFloat(String(st[i]).replace(/,/g, '')) || 0); };
        const o = out[id] || (out[id] = { name: a.athlete.displayName, tid, pass: [0, 0, 0], rush: [0, 0], rec: [0, 0, 0], fl: 0, kpts: 0 });
        if (cat.name === 'passing') o.pass = [v('passingYards'), v('passingTouchdowns'), v('interceptions')];
        else if (cat.name === 'rushing') o.rush = [v('rushingYards'), v('rushingTouchdowns')];
        else if (cat.name === 'receiving') o.rec = [v('receptions'), v('receivingYards'), v('receivingTouchdowns')];
        else if (cat.name === 'fumbles') o.fl = v('fumblesLost');
        else if (cat.name === 'kicking') o.kpts = v('totalKickingPoints');
      }); }); });
  return out;
}
const fpOf = o => o.pass[0] * 0.04 + o.pass[1] * 4 - o.pass[2] * 2 + o.rush[0] * 0.1 + o.rush[1] * 6 + o.rec[0] + o.rec[1] * 0.1 + o.rec[2] * 6 - o.fl * 2 + o.kpts;

async function build(sat) {
  const fri = new Date(sat.getTime() - 86400000), DATES = [ymd(fri), ymd(sat)];
  const boards = await Promise.all(DATES.map(d => getJ(`${ESPN}/scoreboard?dates=${d}&groups=80&limit=100`)));
  const seen = new Set(), events = boards.flatMap(b => (b && b.events) || []).filter(e => !seen.has(e.id) && seen.add(e.id));
  const GAMES = events.map(e => { const c = e.competitions[0], h = c.competitors.find(x => x.homeAway === 'home'), a = c.competitors.find(x => x.homeAway === 'away');
    return { id: String(e.id), home: { id: String(h.team.id), abbr: h.team.abbreviation }, away: { id: String(a.team.id), abbr: a.team.abbreviation } }; });
  const TEAM = {}; GAMES.forEach(g => { TEAM[g.home.id] = { gid: g.id, abbr: g.home.abbr }; TEAM[g.away.id] = { gid: g.id, abbr: g.away.abbr }; });
  const sums = await pool(GAMES, 6, g => getJ(`${ESPN}/summary?event=${g.id}`));
  const team = {};
  sums.forEach((j, i) => { if (!j) return; const g = GAMES[i];
    (j.lastFiveGames || []).forEach(t => { const tid = String(t.team.id); if (!TEAM[tid]) return;
      team[tid] = { gid: g.id, abbr: t.team.abbreviation, events: (t.events || []).map(e => ({ id: String(e.id), pts: String(e.homeTeamId) === tid ? +e.homeTeamScore : +e.awayTeamScore })) }; });
    const pc = (j.pickcenter || [])[0] || {}, ou = +pc.overUnder, m = String(pc.details || '').match(/^(\S+)\s+(-?[\d.]+)/);
    if (ou) [g.home, g.away].forEach(s => { const t = team[s.id] || (team[s.id] = { gid: g.id, abbr: s.abbr, events: [] });
      let imp = ou / 2; if (m) { const fav = m[1] === s.abbr, sp = Math.abs(+m[2]); imp += fav ? sp / 2 : -sp / 2; } t.implied = imp; });
  });
  const missing = Object.keys(TEAM).filter(t => !team[t] || !team[t].events.length);
  const scheds = await pool(missing, 6, t => getJ(`${ESPN}/teams/${t}/schedule`));
  missing.forEach((t, i) => { const j = scheds[i]; const done = ((j && j.events) || []).filter(e => (e.status && e.status.type && e.status.type.completed) || (((e.competitions || [])[0] || {}).status || {}).type?.completed);
    const T = team[t] || (team[t] = { gid: TEAM[t].gid, abbr: TEAM[t].abbr, events: [] });
    T.events = done.slice(-5).map(e => { const me = (e.competitions[0].competitors || []).find(c => String(c.team.id) === t) || {}; const sc = me.score; return { id: String(e.id), pts: +(sc && sc.value != null ? sc.value : sc) || 0 }; }); });
  const tids = Object.keys(team).filter(t => TEAM[t]);
  const rosters = await pool(tids, 6, t => getJ(`${ESPN}/teams/${t}/roster`));
  const ev = [...new Set(tids.flatMap(t => team[t].events.map(e => e.id)))];
  const js = await pool(ev, 8, id => getJ(`${ESPN}/summary?event=${id}`)); const boxes = {}; ev.forEach((id, i) => boxes[id] = js[i]);
  const posOf = {}; rosters.forEach(r => ((r && r.athletes) || []).forEach(grp => (grp.items || []).forEach(a => { const p = a.position && a.position.abbreviation; posOf[String(a.id)] = p === 'PK' ? 'K' : p; })));
  const PL = {};
  tids.forEach(tid => { const T = team[tid], last = T.events.map(e => e.id), agg = {};
    last.forEach((eid, gi) => { const b = boxStats(boxes[eid]); Object.entries(b).forEach(([aid, o]) => { if (o.tid !== tid) return;
      const a = agg[aid] || (agg[aid] = { name: o.name, fp: 0, n: 0, recent: false, pass: 0, rush: 0, rec: 0, k: 0 }); a.fp += fpOf(o); a.n++; if (gi >= last.length - 2) a.recent = true;
      a.pass += o.pass[0]; a.rush += o.rush[0]; a.rec += o.rec[1] + o.rec[0] * 10; a.k += o.kpts; }); });
    const avgPts = T.events.length ? T.events.reduce((s, e) => s + e.pts, 0) / T.events.length : 0;
    const scale = T.implied && avgPts ? Math.max(0.75, Math.min(1.3, T.implied / avgPts)) : 1;
    const cands = Object.entries(agg).filter(([, a]) => a.recent && a.n >= Math.min(2, last.length)).map(([aid, a]) => {
      let pos = posOf[aid]; if (!['QB', 'RB', 'WR', 'TE', 'K'].includes(pos)) pos = a.k > 0 ? 'K' : a.pass > a.rush + a.rec ? 'QB' : a.rush > a.rec ? 'RB' : 'WR';
      return { aid, a, pos, proj: +(a.fp / a.n * scale).toFixed(1) }; });
    const keep = { QB: 1, RB: 3, WR: 4, TE: 2, K: 1 };
    Object.keys(keep).forEach(pos => cands.filter(c => c.pos === pos).sort((x, y) => y.proj - x.proj).slice(0, keep[pos]).forEach(c => {
      if (c.proj < (pos === 'K' ? 3 : 2.5)) return;
      PL[c.aid] = { id: c.aid, name: c.a.name, pos, team: T.abbr, tid: +tid, gid: T.gid, inj: 'ACTIVE', proj: c.proj, pts: 0 }; }));
  });
  const kicks = {}; events.forEach(e => { kicks[String(e.id)] = e.date; });
  return { built: new Date().toISOString(), dates: DATES, games: GAMES.length, kicks, players: PL };
}

// the coming Saturday, or yesterday's on a Sunday (US Central time)
const now = new Date(Date.now() - 6 * 3600000), dow = now.getUTCDay();
const sat = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + (dow === 0 ? -1 : (6 - dow + 7) % 7)));
const out = await build(sat);
fs.mkdirSync('data', { recursive: true });
const file = `data/cfb-${ymd(sat)}.json`;
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
if (Object.keys(out.players).length < 20 && old) { console.log('ESPN returned too little; keeping the previous file'); process.exit(0); }
// Freeze each game's players once it kicks off: matchups were built from the pool as it stood before kickoff, so
// a rebuild after that (new box scores, a player dropping out of the "played recently" window) must not change it.
if (old && old.players) {
  const started = gid => { const k = (out.kicks || {})[gid] || (old.kicks || {})[gid]; return k && Date.parse(k) <= Date.now(); };
  Object.entries(out.players).forEach(([id, p]) => { if (started(p.gid)) delete out.players[id]; });
  Object.entries(old.players).forEach(([id, p]) => { if (started(p.gid)) out.players[id] = p; });
}
fs.writeFileSync(file, JSON.stringify(out));
console.log(`${file}: ${out.games} games, ${Object.keys(out.players).length} players`);
