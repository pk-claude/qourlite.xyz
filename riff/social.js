'use strict';
/* Riffstorm social layer: player pass, crews, leaderboards (week / all-time / tonight's gig) and dares.

   Storage is the site's shared /api/relay. Each player publishes ONE retained message (their whole
   profile) into the room riff-<crew>; everyone reads all profiles and builds the boards locally.
   Every phone also keeps its own profile in localStorage and re-publishes it on each visit, so the
   board heals itself if the relay ever forgets. Scores are reported by the player's own browser:
   fine for a friendly office league, not tamper-proof.

   Profile: { id, n:name, c:colour, b:{ "<song><diff>": [score, stars, fullCombo, pace[16]] },
              w:[weekId, {key:score}], d:[dayId, score],
              ch:[{i, to:pid|'*', k:key, sc, pc:pace, t}],      dares I sent (newest first, max 6)
              rs:[{i, f:challengerId, sc, w:1|0, t}] }           dares I answered (max 12)            */
var S = window.S = { me: null, crew: 'open', all: {}, online: null, tab: 'week' };
var AV = ['#3ddc5a', '#ff4d4d', '#ffd83d', '#4d9bff', '#ff9a3d', '#c77dff'];
var TITLES = [[0, 'Garage Band'], [6, 'Bar Band'], [14, 'Opening Act'], [26, 'Headliner'], [40, 'Arena Act'], [54, 'Legend']];
var MODS = [['Straight', 'No twist tonight.'], ['Mirror', 'Lanes are flipped left to right.'], ['Hidden', 'Notes vanish before they reach the rings.'], ['Turbo', 'Notes come at you much faster.']];

function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return '&#' + c.charCodeAt(0) + ';' }); }
function slug(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20); }
function weekId(){ return Math.floor((Date.now()/864e5 + 3)/7); }
function dayId(){ var d = new Date(); return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate(); }
function fmt(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function keySong(k){ var id = k.slice(0, -1); for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id == id) return SONGS[i]; return null; }
function keyName(k){ var s = keySong(k); return s ? s.name + ' (' + DIFFS[+k.slice(-1)].n + ')' : k; }
function gig(){ var d = dayId(), n = Math.floor(new Date(Math.floor(d/10000), Math.floor(d/100)%100 - 1, d%100).getTime()/864e5); return { song: SONGS[n % SONGS.length], diff: 1, mod: MODS[n % MODS.length] }; }

function loadMe(){
  var q = new URLSearchParams(location.search);
  S.crew = slug(q.get('l')) || LS('crew') || 'open'; LS('crew', S.crew);
  try { S.me = JSON.parse(LS('me')) } catch(e){}
  if (!S.me || !S.me.id) S.me = { id: 'p' + Math.random().toString(36).slice(2, 10), n: '', c: Math.floor(Math.random()*AV.length), b: {}, w: [weekId(), {}], d: [dayId(), 0], ch: [], rs: [] };
  roll(); S.all = {}; S.all[S.me.id] = S.me;
}
function roll(){ if (S.me.w[0] != weekId()) S.me.w = [weekId(), {}]; if (S.me.d[0] != dayId()) S.me.d = [dayId(), 0]; }
function saveMe(){ LS('me', JSON.stringify(S.me)); push(); }
function room(){ return '/api/relay?room=riff-' + S.crew + '&k=up'; }
function push(){
  if (!S.me.n) return;
  var m = Object.assign({ sid: 'lb', p: S.me.id, k: 'me' }, S.me);
  fetch(room(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) })
    .then(function(r){ S.online = r.ok }).catch(function(){ S.online = false });
}
function pull(cb){
  fetch(room() + '&sid=lb').then(function(r){ if (!r.ok) throw 0; return r.json() }).then(function(j){
    var all = {};
    (j.msgs || []).forEach(function(m){ try { var p = JSON.parse(m); if (p.p && p.n && p.b) all[p.p] = p } catch(e){} });
    all[S.me.id] = S.me; S.all = all; S.online = true; if (cb) cb();
  }).catch(function(){ S.online = false; if (cb) cb(); });
}

/* ---------- numbers ---------- */
function total(p, tab){
  if (tab == 'day') return p.d && p.d[0] == dayId() ? p.d[1] : 0;
  var src = tab == 'week' ? (p.w && p.w[0] == weekId() ? p.w[1] : {}) : p.b, best = {}, t = 0, k;
  for (k in src){ var v = tab == 'week' ? src[k] : src[k][0], id = k.slice(0, -1); best[id] = Math.max(best[id] || 0, v); }   // best difficulty per song
  for (k in best) t += best[k];
  return t;
}
function stars(p){ var t = 0; for (var k in p.b) t += p.b[k][1] || 0; return t; }
function title(p){ var s = stars(p), t = TITLES[0][1]; TITLES.forEach(function(x){ if (s >= x[0]) t = x[1] }); return t; }
function ranked(tab){
  return Object.keys(S.all).map(function(id){ return S.all[id] }).filter(function(p){ return total(p, tab) > 0 || p.id == S.me.id })
    .sort(function(a, b){ return total(b, tab) - total(a, tab) });
}
function myRank(tab){ var r = ranked(tab); for (var i = 0; i < r.length; i++) if (r[i].id == S.me.id) return { pos: i+1, of: r.length, pts: total(S.me, tab) }; }
function h2h(p){            // my wins and losses against one player, from both sides' answered dares
  var w = 0, l = 0;
  (S.me.rs || []).forEach(function(r){ if (r.f == p.id){ if (r.w) w++; else l++; } });
  (p.rs || []).forEach(function(r){ if (r.f == S.me.id){ if (r.w) l++; else w++; } });
  return [w, l];
}
function inbox(){           // open dares aimed at me (or at the whole crew) that I have not answered
  var out = [], done = {}; (S.me.rs || []).forEach(function(r){ done[r.i] = 1 });
  for (var id in S.all){ var p = S.all[id]; if (id == S.me.id) continue;
    (p.ch || []).forEach(function(c){ if ((c.to == S.me.id || c.to == '*') && !done[c.i] && Date.now() - c.t < 14*864e5) out.push({ from: p, c: c }) }); }
  return out.sort(function(a, b){ return b.c.t - a.c.t });
}

/* ---------- called by the game when a song ends ---------- */
function record(run){       // run: {key, score, stars, fc, pace, failed, daily, dare}
  roll();
  var me = S.me, old = me.b[run.key], out = { best: false, lines: [] };
  if (!run.failed){
    if (!old || run.score > old[0]){ me.b[run.key] = [run.score, Math.max(run.stars, old ? old[1] : 0), run.fc || !!(old && old[2]), run.pace]; out.best = true; }
    else { old[1] = Math.max(old[1], run.stars); old[2] = old[2] || run.fc; }
    me.w[1][run.key] = Math.max(me.w[1][run.key] || 0, run.score);
    if (run.daily) me.d[1] = Math.max(me.d[1], run.score);
  }
  if (run.dare){
    var win = !run.failed && run.score > run.dare.sc;
    me.rs = [{ i: run.dare.i, f: run.dare.from, sc: run.score, w: win ? 1 : 0, t: Date.now() }].concat(me.rs || []).slice(0, 12);
    out.lines.push(win ? 'DARE WON. You beat ' + run.dare.name + ' by ' + fmt(run.score - run.dare.sc) + '.' : 'Dare lost. ' + run.dare.name + ' keeps it by ' + fmt(run.dare.sc - run.score) + '.');
  }
  saveMe();
  var rows = Object.keys(S.all).map(function(id){ return S.all[id] }).filter(function(p){ return p.b && p.b[run.key] })
    .sort(function(a, b){ return b.b[run.key][0] - a.b[run.key][0] });
  for (var i = 0; i < rows.length; i++) if (rows[i].id == me.id && rows.length > 1){
    out.lines.push('#' + (i+1) + ' of ' + rows.length + ' in ' + S.crew.toUpperCase() + ' on this song.' + (i ? ' ' + fmt(rows[i-1].b[run.key][0] - me.b[run.key][0]) + ' behind ' + rows[i-1].n + '.' : ' You hold the top spot.'));
  }
  return out;
}
function sendDare(to, key){
  var b = S.me.b[key]; if (!b) return;
  S.me.ch = [{ i: 'd' + Math.random().toString(36).slice(2, 9), to: to, k: key, sc: b[0], pc: b[3], t: Date.now() }]
    .concat((S.me.ch || []).filter(function(c){ return !(c.to == to && c.k == key) })).slice(0, 6);
  saveMe();
  toast(to == '*' ? 'Dare posted to the whole crew.' : 'Dare sent to ' + S.all[to].n + '.');
}

/* ---------- screens ---------- */
function toast(t){ var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function(){ e.classList.remove('on') }, 2600); }
function chip(p){ return '<i class="av" style="background:' + AV[p.c % AV.length] + '">' + esc(p.n.charAt(0).toUpperCase()) + '</i>'; }
function netLine(){ return S.online === false ? '<p class="warn">Offline: scores are saved on this phone and will post when the board is reachable.</p>' : ''; }
function openBoard(tab){ if (tab) S.tab = tab; show('board'); renderBoard(); pull(function(){ if ($('board').classList.contains('on')) renderBoard(); }); }
function renderBoard(){
  var g = gig(), r = ranked(S.tab), max = r.length ? total(r[0], S.tab) || 1 : 1;
  $('bCrew').textContent = S.crew.toUpperCase();
  ['week', 'all', 'day'].forEach(function(t){ $('tab_' + t).classList.toggle('on', t == S.tab) });
  $('bSub').textContent = S.tab == 'week' ? 'Best score on each song since Monday, added up. Resets every week.'
    : S.tab == 'all' ? 'Best score on each song, added up.' : 'Tonight: ' + g.song.name + ', ' + DIFFS[g.diff].n + ', ' + g.mod[0] + '. One shared song, best run counts.';
  $('bl').innerHTML = netLine() + (r.length && total(r[0], S.tab) ? r.map(function(p, i){
    var t = total(p, S.tab);
    return '<button class="rowp' + (p.id == S.me.id ? ' me' : '') + '" data-p="' + esc(p.id) + '"><b class="pos">' + (t ? i+1 : '-') + '</b>' + chip(p) +
      '<span class="nm">' + esc(p.n) + '<small>' + title(p) + '</small></span><span class="pts">' + fmt(t) + '<i style="width:' + Math.round(100*t/max) + '%"></i></span></button>';
  }).join('') : '<p class="empty">No scores here yet. Play a song and you are number one.</p>');
  Array.prototype.forEach.call($('bl').querySelectorAll('.rowp'), function(b){ b.onclick = function(){ openWho(b.getAttribute('data-p')) } });
}
function openWho(id){
  var p = S.all[id]; if (!p) return;
  var mine = id == S.me.id, hh = h2h(p), keys = Object.keys(p.b).sort(function(a, b){ return p.b[b][0] - p.b[a][0] });
  var html = '<div class="pass big">' + chip(p) + '<div><b>' + esc(p.n) + '</b><small>' + title(p) + ' | ' + stars(p) + ' stars</small></div></div>';
  if (!mine) html += '<p class="h2h">You ' + hh[0] + ' : ' + hh[1] + ' ' + esc(p.n) + ' in dares</p>';
  html += '<div class="tape">' + (mine ? 'YOUR BEST RUNS' : 'BEST RUNS') + '</div>' + (keys.length ? keys.slice(0, 6).map(function(k){
    var m = S.me.b[k], can = !mine && m;
    return '<div class="line"><span>' + esc(keyName(k)) + (p.b[k][2] ? ' <em>FC</em>' : '') + '</span><b>' + fmt(p.b[k][0]) + '</b>' +
      (mine ? '' : '<button class="mini" data-k="' + k + '">' + (m ? (m[0] > p.b[k][0] ? 'Dare (you lead)' : 'Play it') : 'Play it') + '</button>') + '</div>';
  }).join('') : '<p class="empty">Nothing yet.</p>');
  if (!mine) html += '<p class="hint">"Dare" sends your best score on that song as the score to beat. "Play it" starts the song with their score as the target.</p>';
  $('whoIn').innerHTML = html;
  Array.prototype.forEach.call($('whoIn').querySelectorAll('.mini'), function(b){
    b.onclick = function(){
      var k = b.getAttribute('data-k'), m = S.me.b[k];
      if (m && m[0] > p.b[k][0]) sendDare(p.id, k);
      else start(keySong(k), { diff: +k.slice(-1), dare: { i: 'x' + k + p.id, from: p.id, name: p.n, sc: p.b[k][0], pc: p.b[k][3] } });   // chase their best directly
    };
  });
  show('who');
}
function openDares(){
  show('dares'); renderDares(); pull(function(){ if ($('dares').classList.contains('on')) renderDares(); });
}
function renderDares(){
  var inb = inbox(), html = netLine() + '<div class="tape">DARES FOR YOU</div>';
  html += inb.length ? inb.map(function(x, i){
    return '<div class="line dare">' + chip(x.from) + '<span>' + esc(x.from.n) + (x.c.to == '*' ? ' dares the crew' : ' dares you') + '<small>' + esc(keyName(x.c.k)) + ' | beat ' + fmt(x.c.sc) + '</small></span><button class="mini go" data-i="' + i + '">Accept</button></div>';
  }).join('') : '<p class="empty">No open dares. Send one: play a song, then press "Dare the crew".</p>';
  html += '<div class="tape">DARES YOU SENT</div>';
  var mine = S.me.ch || [];
  html += mine.length ? mine.map(function(c){
    var ans = [];
    for (var id in S.all) (S.all[id].rs || []).forEach(function(r){ if (r.i == c.i) ans.push(esc(S.all[id].n) + (r.w ? ' beat it with ' : ' fell short with ') + fmt(r.sc)) });
    return '<div class="line"><span>' + esc(keyName(c.k)) + ' | ' + fmt(c.sc) + '<small>to ' + (c.to == '*' ? 'the whole crew' : esc((S.all[c.to] || {}).n || 'someone')) + ' | ' + (ans.length ? ans.join(', ') : 'no answer yet') + '</small></span></div>';
  }).join('') : '<p class="empty">None yet.</p>';
  $('daresIn').innerHTML = html;
  Array.prototype.forEach.call($('daresIn').querySelectorAll('.go'), function(b){
    b.onclick = function(){ var x = inb[+b.getAttribute('data-i')]; start(keySong(x.c.k), { diff: +x.c.k.slice(-1), dare: { i: x.c.i, from: x.from.id, name: x.from.n, sc: x.c.sc, pc: x.c.pc } }); };
  });
}
function inviteLink(){ return location.origin + location.pathname + '?l=' + S.crew; }
function invite(){
  var url = inviteLink(), text = 'Join my Riffstorm crew "' + S.crew.toUpperCase() + '" and try to beat me: ' + url;
  $('invUrl').value = url; $('invBox').style.display = 'block';
  if (navigator.share) navigator.share({ text: text }).catch(function(){});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function(){ toast('Invite copied. Paste it in your team chat.') }).catch(function(){});
}
function setCrew(v){ v = slug(v); if (!v) return; S.crew = v; LS('crew', v); S.all = {}; S.all[S.me.id] = S.me; push(); $('invBox').style.display = 'none'; toast('You are now in crew ' + v.toUpperCase() + '.'); openBoard(); }
function setName(v){ v = String(v).replace(/\s+/g, ' ').trim().slice(0, 14); if (!v) return false; S.me.n = v; saveMe(); return true; }

loadMe();
