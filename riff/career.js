/* Riffstorm career: levels, unlocks, daily goals and badges. Kept on this phone (localStorage riff_car);
   only the XP total travels with the profile (me.x) so the crew board can show everybody's level.
   C = { x: xp, a: {badgeId: 1}, g: [dayId, [progress x3], bonusPaid], s: lifetime counters, gd: [lastGigDay, daysInARow] } */
'use strict';
var C = null;
var RANKS = [[1, 'Deck Hand'], [3, 'Riff Pilot'], [6, 'Wing Shredder'], [10, 'Star Captain'], [15, 'Nova Commander'], [20, 'Storm Admiral']];
var SONG_LV = { slow: 1, sun: 2, neon: 3, drift: 4, red: 6, nova: 8 }, GIG_LV = 3, MAX_LV = 30;
var GOALS = [                                         // k: counter fed by each run; max: best single run counts, not the sum
  { t: 'Hit 120 Perfect notes', k: 'perf', n: 120 }, { t: 'Reach a 50-note streak', k: 'streak', n: 50, max: 1 },
  { t: 'Earn 8 stars', k: 'stars', n: 8 }, { t: 'Finish 3 songs', k: 'runs', n: 3 },
  { t: 'Trigger Storm twice', k: 'storm', n: 2 }, { t: 'Full combo a song', k: 'fc', n: 1 },
  { t: 'Beat the rival on your screen', k: 'win', n: 1 }, { t: 'Set a new personal best', k: 'pb', n: 1 },
  { t: 'Score 40,000 in one song', k: 'score', n: 40000, max: 1 }];
var BADGES = [
  ['first', 'First Flight', 'Finish any song'], ['fc', 'Flawless', 'Full combo a song'], ['five', 'Five Star', 'Earn 5 stars on a song'],
  ['s100', 'Century', 'Reach a 100-note streak'], ['storm', 'Storm Chaser', 'Trigger Storm 10 times'], ['p1k', 'Sharpshooter', 'Hit 1,000 Perfect notes'],
  ['win', 'Giant Killer', 'Beat a crewmate\'s score'], ['win5', 'Nemesis', 'Beat crewmates 5 times'], ['dare', 'Gauntlet', 'Send a dare'],
  ['gig', 'Gig Night', 'Play Tonight\'s Gig'], ['gig3', 'Regular', 'Play the Gig 3 days in a row'], ['med', 'Stepping Up', 'Clear a song on Medium'],
  ['hard', 'Hard Vacuum', 'Clear a song on Hard'], ['fch', 'Untouchable', 'Full combo on Hard'], ['all', 'Full Set', 'Earn 3 stars on every song'],
  ['lv10', 'Star Captain', 'Reach level 10']];

function lvXp(l){ return 60*l*(l-1); }                /* xp needed to be level l: 0, 120, 360, 720, 1200 ... */
function lvOf(x){ var l = 1; while (l < MAX_LV && x >= lvXp(l+1)) l++; return l; }
function rankOf(x){ var l = lvOf(x), t = RANKS[0][1]; RANKS.forEach(function(r){ if (l >= r[0]) t = r[1] }); return t; }
function lvBar(x){ var l = lvOf(x); return l >= MAX_LV ? 1 : (x - lvXp(l))/(lvXp(l+1) - lvXp(l)); }
function loadCar(){
  try { C = JSON.parse(LS('car')) } catch(e){ C = null }
  if (!C || typeof C != 'object'){ C = { x: 0, a: {}, g: [0, [0,0,0], 0], s: {}, gd: [0, 0] };
    for (var k in S.me.b) C.x += 40*(S.me.b[k][1] || 0); }          // someone who played before levels existed keeps credit for their stars
  C.a = C.a || {}; C.s = C.s || {}; C.gd = C.gd || [0, 0];
  if (!C.g || C.g[0] != dayId()) C.g = [dayId(), [0,0,0], 0];
  if (S.me.x != C.x){ S.me.x = C.x; saveMe(); }
}
function saveCar(){ LS('car', JSON.stringify(C)); S.me.x = C.x; }
function todays(){ var d = C.g[0] % 97, out = []; for (var i = 0; out.length < 3; i++){ var g = GOALS[(d*7 + i*4) % GOALS.length]; if (out.indexOf(g) < 0) out.push(g); } return out; }
function songOpen(s){ return lvOf(C.x) >= (SONG_LV[s.id] || 1) || !!(S.me.b[s.id + '0'] || S.me.b[s.id + '1'] || S.me.b[s.id + '2']); }
function diffOpen(s, d){ if (!d) return true; var b = S.me.b[s.id + (d-1)]; return !!S.me.b[s.id + d] || !!(b && b[1] >= 3); }
function lockLine(s, d){ return !songOpen(s) ? 'LEVEL ' + SONG_LV[s.id] : !diffOpen(s, d) ? '3 STARS ON ' + DIFFS[d-1].n.toUpperCase() : ''; }
function nextUnlock(){
  var l = lvOf(C.x), best = null;
  SONGS.forEach(function(s){ var n = SONG_LV[s.id] || 1; if (n > l && !songOpen(s) && (!best || n < best[0])) best = [n, s.name]; });
  if (GIG_LV > l && (!best || GIG_LV < best[0])) best = [GIG_LV, 'Tonight\'s Gig'];
  var nr = RANKS.filter(function(r){ return r[0] > l })[0];
  return best ? best[1] + ' opens at level ' + best[0] + ': ' + fmt(lvXp(best[0]) - C.x) + ' XP to go.' : nr ? 'Next rank: ' + nr[1] + ' at level ' + nr[0] + ': ' + fmt(lvXp(nr[0]) - C.x) + ' XP to go.' : 'Top rank reached.';
}
function toNext(x){ var l = lvOf(x); return l >= MAX_LV ? 'max level' : fmt(lvXp(l+1) - x) + ' XP to level ' + (l+1); }
var EARN = [['Finish a song', '30'], ['Each star you earn', '20'], ['Play on Medium / Hard', '20 / 40'], ['Full combo', '40'], ['New personal best', '25'],
  ['Beat your own best / a crewmate', '20 / 50'], ['Each daily goal (all three: +150)', '100'], ['Each badge', '50']];

/* called once per finished run. r: {stars, fc, failed, perf (count), streak, storms, score, best (new personal best), won, rivalIsCrew, diff, daily}
   returns what to show on the results screen */
function career(r){
  var before = C.x, l0 = lvOf(before), out = { gain: [], goals: [], badges: [] }, s = C.s, add = function(n, why){ C.x += n; out.gain.push([why, n]); };
  if (!C.g || C.g[0] != dayId()) C.g = [dayId(), [0,0,0], 0];
  if (!r.failed){
    add(30 + 20*r.stars, r.stars + ' star' + (r.stars == 1 ? '' : 's'));
    if (r.diff) add(20*r.diff, DIFFS[r.diff].n);
    if (r.fc) add(40, 'Full combo');
    if (r.best) add(25, 'Personal best');
    if (r.daily) add(30, 'Tonight\'s Gig');
  } else add(10, 'Showed up');
  if (r.won) add(r.rivalIsCrew ? 50 : 20, 'Rival beaten');
  var inc = { perf: r.perf, streak: r.streak, stars: r.failed ? 0 : r.stars, runs: r.failed ? 0 : 1, storm: r.storms, fc: r.fc ? 1 : 0, win: r.won ? 1 : 0, pb: r.best ? 1 : 0, score: r.score };
  todays().forEach(function(g, i){
    var was = C.g[1][i]; if (was >= g.n) return;
    C.g[1][i] = Math.min(g.n, g.max ? Math.max(was, inc[g.k]) : was + inc[g.k]);
    if (C.g[1][i] >= g.n){ add(100, 'Goal: ' + g.t); out.goals.push(g.t); }
  });
  if (!C.g[2] && C.g[1].every(function(v, i){ return v >= todays()[i].n })){ C.g[2] = 1; add(150, 'All 3 goals today'); }
  s.perf = (s.perf || 0) + r.perf; s.storm = (s.storm || 0) + r.storms; s.runs = (s.runs || 0) + (r.failed ? 0 : 1);
  if (r.won && r.rivalIsCrew) s.wins = (s.wins || 0) + 1;
  if (r.daily && C.gd[0] != dayId()){ var y = new Date(); y.setDate(y.getDate() - 1); C.gd = [dayId(), C.gd[0] == y.getFullYear()*10000 + (y.getMonth()+1)*100 + y.getDate() ? C.gd[1] + 1 : 1]; }
  var ok = !r.failed, has = {
    first: ok, fc: r.fc, five: ok && r.stars >= 5, s100: r.streak >= 100, storm: s.storm >= 10, p1k: s.perf >= 1000, win: s.wins >= 1, win5: s.wins >= 5,
    dare: (S.me.ch || []).length > 0, gig: r.daily && ok, gig3: C.gd[1] >= 3, med: ok && r.diff >= 1, hard: ok && r.diff >= 2, fch: r.fc && r.diff >= 2,
    all: SONGS.every(function(sg){ return [0,1,2].some(function(d){ var b = S.me.b[sg.id + d]; return b && b[1] >= 3 }) }) };
  has.lv10 = lvOf(C.x) >= 10;
  BADGES.forEach(function(b){ if (has[b[0]] && !C.a[b[0]]){ C.a[b[0]] = 1; add(50, 'Badge: ' + b[1]); out.badges.push(b[1]); } });
  out.from = before; out.to = C.x; out.up = lvOf(C.x) > l0 ? lvOf(C.x) : 0;
  out.opened = SONGS.filter(function(sg){ var n = SONG_LV[sg.id]; return n > l0 && n <= lvOf(C.x) }).map(function(sg){ return sg.name });
  if (l0 < GIG_LV && lvOf(C.x) >= GIG_LV) out.opened.push('Tonight\'s Gig');
  saveCar(); saveMe();
  return out;
}
function badgeDare(){ if (!C.a.dare){ C.a.dare = 1; C.x += 50; saveCar(); saveMe(); toast('Badge earned: Gauntlet. +50 XP'); } }

function hex(l){ return '<i class="hex">' + l + '</i>'; }
function xpBar(x){ var l = lvOf(x); return '<div class="xp"><u style="width:' + Math.round(100*lvBar(x)) + '%"></u></div><small>' + (l >= MAX_LV ? 'Max level' : fmt(x) + ' XP | ' + toNext(x)) + '</small>'; }
function renderCareer(){
  var l = lvOf(C.x), h = '<div class="pass big">' + hex(l) + '<div style="flex:1"><b>' + rankOf(C.x) + '</b>' + xpBar(C.x) + '</div></div>';
  h += '<div class="tape">WHAT OPENS NEXT</div>';
  var road = SONGS.map(function(s){ return [SONG_LV[s.id] || 1, s.name] }).concat([[GIG_LV, 'Tonight\'s Gig']], RANKS.map(function(r){ return [r[0], 'Rank: ' + r[1]] }))
    .filter(function(r){ return r[0] > l }).sort(function(a, b){ return a[0] - b[0] }).slice(0, 3);
  road.forEach(function(r){ h += '<div class="line"><span>' + esc(r[1]) + '</span><em>LEVEL ' + r[0] + ' | ' + fmt(lvXp(r[0]) - C.x) + ' XP</em></div>'; });
  if (!road.length) h += '<p class="hint">Everything is open.</p>';
  h += '<p class="hint">You level up by earning XP. Every run pays, a good run pays more.</p><div class="tape">TODAY\'S GOALS</div>';
  todays().forEach(function(g, i){ var v = C.g[1][i], done = v >= g.n;
    h += '<div class="line' + (done ? ' done' : '') + '"><span>' + esc(g.t) + '<div class="xp"><u style="width:' + Math.round(100*v/g.n) + '%"></u></div></span><em>' + (done ? 'DONE' : '+100 XP') + '</em></div>'; });
  h += '<p class="hint">' + (C.g[2] ? 'All three done. New goals tomorrow.' : 'Finish all three for a 150 XP bonus. New goals every day.') + '</p>';
  h += '<div class="tape">HOW TO EARN XP</div>';
  EARN.forEach(function(e){ h += '<div class="line"><span>' + e[0] + '</span><em>+' + e[1] + '</em></div>'; });
  var n = BADGES.filter(function(b){ return C.a[b[0]] }).length;
  h += '<div class="tape">BADGES ' + n + ' / ' + BADGES.length + '</div><div class="badges">';
  BADGES.forEach(function(b, i){ h += '<button class="bdg' + (C.a[b[0]] ? ' on' : '') + '" data-i="' + i + '"><i></i>' + esc(b[1]) + '</button>'; });
  $('careerIn').innerHTML = h + '</div>';
  Array.prototype.forEach.call($('careerIn').querySelectorAll('.bdg'), function(e){ e.onclick = function(){ var b = BADGES[+e.dataset.i]; toast(b[1] + ': ' + b[2] + (C.a[b[0]] ? ' (earned)' : '')); } });
}
