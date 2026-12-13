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
              rs:[{i, f:challengerId, sc, w:1|0, t}],            dares I answered (one per dare, max 12)
              lw:[weekId, total] }                               optional: my total in the week before w

   Week ids are the local date of that week's Monday (yyyymmdd), day ids the local date.
   Everything read from the relay goes through clean(): it is other people's data, never trusted. */
var S = window.S = { me: null, crew: 'open', all: {}, online: null, tab: 'week' };
var AV = ['#3ddc5a', '#ff4d4d', '#ffd83d', '#4d9bff', '#ff9a3d', '#c77dff'];
var TITLES = [[0, 'Garage Band'], [6, 'Bar Band'], [14, 'Opening Act'], [26, 'Headliner'], [40, 'Arena Act'], [54, 'Legend']];
var MODS = [['Straight', 'no twist'], ['Mirror', 'lanes flipped'], ['Hidden', 'notes vanish early'], ['Turbo', 'notes come faster']];
var TWISTS = MODS.slice(1);     // the gig always has a twist; 3 twists against 4 songs, so every pairing comes round

function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return '&#' + c.charCodeAt(0) + ';' }); }
function slug(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20); }
function monday(back){ var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6)%7 - 7*(back || 0)); return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate(); }
function weekId(){ return monday(0); }
function dayId(){ var d = new Date(); return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate(); }
function fmt(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function keySong(k){ var id = String(k).slice(0, -1); for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id == id) return SONGS[i]; return null; }
function okKey(k){ return typeof k == 'string' && !!keySong(k) && !!DIFFS[+k.slice(-1)]; }
function keyName(k){ return okKey(k) ? keySong(k).name + ' (' + DIFFS[+k.slice(-1)].n + ')' : String(k); }
function gig(){ var d = dayId(), n = Math.floor(new Date(Math.floor(d/10000), Math.floor(d/100)%100 - 1, d%100).getTime()/864e5); return { song: SONGS[n % SONGS.length], diff: 1, mod: TWISTS[n % TWISTS.length] }; }

function loadMe(){
  var q = new URLSearchParams(location.search);
  S.crew = slug(q.get('l')) || LS('crew') || 'open'; LS('crew', S.crew);
  if (q.get('l')) try { history.replaceState(null, '', location.pathname) } catch(e){}     // or a reload of the invite link would undo a later crew switch
  try { S.me = JSON.parse(LS('me')) } catch(e){}
  if (!S.me || !S.me.id) S.me = { id: 'p' + Math.random().toString(36).slice(2, 10), n: '', c: Math.floor(Math.random()*AV.length) };
  var me = S.me; me.b = me.b || {}; me.w = me.w || [weekId(), {}]; me.d = me.d || [dayId(), 0]; me.ch = me.ch || []; me.rs = me.rs || [];
  roll(); S.all = {}; S.all[me.id] = me;
}
function roll(){
  var me = S.me, w = weekId();
  if (me.w[0] != w){ if (me.w[0] == monday(1)) me.lw = [me.w[0], sum(me.w[1])]; me.w = [w, {}]; }
  if (me.d[0] != dayId()) me.d = [dayId(), 0];
}
function saveMe(){ LS('me', JSON.stringify(S.me)); push(); }
function room(){ return '/api/relay?room=riff-' + S.crew + '&k=up'; }
function post(body){ return fetch(room(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: body }); }
function push(){
  if (!S.me.n) return;
  var m = Object.assign({ sid: 'lb', p: S.me.id, k: 'me' }, S.me), body = JSON.stringify(m);
  if (body.length > 5600){                  // the relay refuses messages over 6000: shed the pace curves and old dares first
    m = JSON.parse(body); m.ch = m.ch.slice(0, 2); m.rs = m.rs.slice(0, 4); for (var k in m.b) m.b[k].length = 3; body = JSON.stringify(m);
  }
  post(body).then(function(r){ S.online = r.ok }).catch(function(){ S.online = false });
}
function num(v){ v = +v; return v > 0 && v < 1e7 ? Math.round(v) : 0; }
function curve(a){ return Array.isArray(a) ? a.slice(0, 16).map(num) : []; }
function clean(m){                          // a profile from the relay: keep only the fields and shapes the screens use
  if (!m || !/^[a-z0-9]{2,32}$/i.test(m.p) || typeof m.n != 'string' || !m.n.trim() || !m.b || typeof m.b != 'object') return null;
  var p = { id: m.p, n: m.n.trim().slice(0, 14), c: num(m.c), x: num(m.x), b: {}, w: [0, {}], d: [0, 0], ch: [], rs: [] }, k;
  for (k in m.b) if (okKey(k) && Array.isArray(m.b[k]) && num(m.b[k][0])) p.b[k] = [num(m.b[k][0]), Math.min(5, num(m.b[k][1])), !!m.b[k][2], curve(m.b[k][3])];
  if (Array.isArray(m.w) && m.w[1] && typeof m.w[1] == 'object'){ p.w[0] = +m.w[0]; for (k in m.w[1]) if (okKey(k)) p.w[1][k] = num(m.w[1][k]); }
  if (Array.isArray(m.d)) p.d = [+m.d[0], num(m.d[1])];
  if (Array.isArray(m.lw)) p.lw = [+m.lw[0], num(m.lw[1])];
  (Array.isArray(m.ch) ? m.ch : []).slice(0, 6).forEach(function(c){ if (c && okKey(c.k) && num(c.sc)) p.ch.push({ i: String(c.i).slice(0, 40), to: String(c.to), k: c.k, sc: num(c.sc), pc: curve(c.pc), t: +c.t || 0 }) });
  (Array.isArray(m.rs) ? m.rs : []).slice(0, 12).forEach(function(r){ if (r) p.rs.push({ i: String(r.i).slice(0, 40), f: String(r.f), sc: num(r.sc), w: r.w ? 1 : 0, t: +r.t || 0 }) });
  return p;
}
function pull(cb){
  fetch(room() + '&sid=lb').then(function(r){ if (!r.ok) throw 0; return r.json() }).then(function(j){
    var all = {};
    (j.msgs || []).forEach(function(m){ try { var p = clean(JSON.parse(m)); if (p) all[p.id] = p } catch(e){} });
    all[S.me.id] = S.me; S.all = all; S.online = true; if (cb) cb();
  }).catch(function(){ S.online = false; if (cb) cb(); });
}

/* ---------- numbers ---------- */
function sum(src){            // best difficulty per song, added up. Values are scores or [score, ...]
  var best = {}, t = 0, k;
  for (k in src){ var id = k.slice(0, -1); best[id] = Math.max(best[id] || 0, src[k][0] || +src[k] || 0); }
  for (k in best) t += best[k];
  return t;
}
function total(p, tab){
  if (tab == 'day') return p.d && p.d[0] == dayId() ? p.d[1] : 0;
  return sum(tab == 'week' ? (p.w && p.w[0] == weekId() ? p.w[1] : {}) : p.b);
}
function lastWeek(p){ var w = monday(1); return p.w && p.w[0] == w ? sum(p.w[1]) : p.lw && p.lw[0] == w ? p.lw[1] : 0; }
function champ(){              // id of whoever won last week, if at least two people played it
  var best = null, n = 0;
  for (var id in S.all){ var t = lastWeek(S.all[id]); if (t){ n++; if (!best || t > lastWeek(S.all[best])) best = id; } }
  return n > 1 ? best : null;
}
function stars(p){ var t = 0; for (var k in p.b) t += p.b[k][1] || 0; return t; }
function title(p){ var x = p.id == S.me.id && window.C ? C.x : p.x || 0; return 'Lv ' + lvOf(x) + ' ' + rankOf(x); }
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
function answers(c){ var out = []; for (var id in S.all) if (id != S.me.id) (S.all[id].rs || []).forEach(function(r){ if (r.i == c.i) out.push({ p: S.all[id], r: r }) }); return out; }
function news(){            // answers to my dares that came in since I last opened the dares screen
  var seen = +(LS('seen') || 0), out = [];
  (S.me.ch || []).forEach(function(c){ answers(c).forEach(function(a){ if (a.r.t > seen) out.push({ c: c, p: a.p, r: a.r }) }) });
  return out;
}
function chase(p, k){ start(keySong(k), { diff: +k.slice(-1), dare: { i: 'x' + k + p.id, from: p.id, name: p.n, sc: p.b[k][0], pc: p.b[k][3] } }); }   // play against someone's best
function accept(x){ start(keySong(x.c.k), { diff: +x.c.k.slice(-1), dare: { i: x.c.i, from: x.from.id, name: x.from.n, sc: x.c.sc, pc: x.c.pc } }); }
function gapSong(p){        // the song where this player is ahead of me by the least
  var best = null;
  for (var k in p.b){ var d = p.b[k][0] - (S.me.b[k] ? S.me.b[k][0] : 0); if (d > 0 && (!best || d < best.d)) best = { k: k, d: d }; }
  return best;
}
function nextUp(){          // the one thing worth doing next, for the card at the top of the menu
  var inb = inbox(), nw = news().filter(function(x){ return x.r.w && x.p.b[x.c.k] }), tab = total(S.me, 'week') ? 'week' : 'all', r = ranked(tab), i = 0, j, g;
  if (inb.length) return { h: inb[0].from.n + (inb[0].c.to == '*' ? ' dares the crew' : ' dares you'), t: keyName(inb[0].c.k) + ' | beat ' + fmt(inb[0].c.sc), b: 'Accept', go: function(){ accept(inb[0]) } };
  if (nw.length) return { h: nw[0].p.n + ' beat your dare', t: keyName(nw[0].c.k) + ' | ' + fmt(nw[0].r.sc) + ' to your ' + fmt(nw[0].c.sc), b: 'Rematch', go: function(){ LS('seen', Date.now()); chase(nw[0].p, nw[0].c.k) } };
  while (i < r.length && r[i].id != S.me.id) i++;
  for (j = i-1; j >= 0; j--) if ((g = gapSong(r[j]))) return (function(p, g){ return { h: 'Catch ' + p.n, t: fmt(g.d) + ' ahead of you on ' + keyName(g.k), b: 'Chase', go: function(){ chase(p, g.k) } } })(r[j], g);
  if (!total(S.me, 'all')) return null;
  if (r.length > 1) return { h: 'You lead crew ' + S.crew.toUpperCase(), t: r[1].n + ' is ' + fmt(total(S.me, tab) - total(r[1], tab)) + ' behind you' + (tab == 'week' ? ' this week.' : '.'), b: 'Board', go: function(){ openBoard(tab) } };
  return { h: 'No rivals yet', t: 'A leaderboard needs company. Send the crew link to your team.', b: 'Invite', go: function(){ openBoard(); invite() } };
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
    var win = !run.failed && run.score > run.dare.sc, r = { i: run.dare.i, f: run.dare.from, sc: run.score, w: win ? 1 : 0, t: Date.now() };
    var was = me.rs.filter(function(x){ return x.i == r.i })[0];
    if (was && (was.w > r.w || (was.w == r.w && was.sc >= r.sc))) r = was;      // one result per dare: retries can only improve it
    me.rs = [r].concat(me.rs.filter(function(x){ return x.i != r.i })).slice(0, 12);
    out.won = win;
    out.lines.push(win ? 'You beat ' + run.dare.name + ' by ' + fmt(run.score - run.dare.sc) + '.' : run.dare.name + ' keeps it by ' + fmt(run.dare.sc - run.score) + '. Rematch?');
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
  share((to == '*' ? '' : S.all[to].n + ': ') + 'I scored ' + fmt(b[0]) + ' on ' + keyName(key) + ' in Riffstorm. I dare you to beat it: ' + inviteLink(), 'Dare posted. Message copied: paste it in your team chat.');
}
function share(text, copied){              // nobody gets a notification, so hand the player a message for the team chat
  if (navigator.share) navigator.share({ text: text }).catch(function(){});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function(){ toast(copied) }).catch(function(){});
}

/* ---------- screens ---------- */
function toast(t){ var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function(){ e.classList.remove('on') }, 2600); }
function chip(p){ return '<i class="av" style="background:' + AV[p.c % AV.length] + '">' + esc(p.n.charAt(0).toUpperCase()) + '</i>'; }
function netLine(){ return S.online === false ? '<p class="warn">Offline: scores are saved on this phone and will post when the board is reachable.</p>' : ''; }
function openBoard(tab){ if (tab) S.tab = tab; show('board'); renderBoard(); pull(function(){ if ($('board').classList.contains('on')) renderBoard(); }); }
function renderBoard(){
  var g = gig(), r = ranked(S.tab), max = r.length ? total(r[0], S.tab) || 1 : 1, ch = champ(), me = 0;
  $('bCrew').textContent = S.crew.toUpperCase();
  ['week', 'all', 'day'].forEach(function(t){ $('tab_' + t).classList.toggle('on', t == S.tab) });
  $('bSub').textContent = S.tab == 'week' ? 'Best score on each song since Monday, added up. Resets every week.'
    : S.tab == 'all' ? 'Best score on each song, added up.' : 'Tonight: ' + g.song.name + ', ' + DIFFS[g.diff].n + ', ' + g.mod[0] + '. One shared song, best run counts.';
  $('bl').innerHTML = netLine() + (r.length && total(r[0], S.tab) ? r.map(function(p, i){
    var t = total(p, S.tab); if (p.id == S.me.id) me = i;
    return '<button class="rowp' + (p.id == S.me.id ? ' me' : '') + '" data-p="' + esc(p.id) + '"><b class="pos p' + (t ? i+1 : 0) + '">' + (t ? i+1 : '-') + '</b>' + chip(p) +
      '<span class="nm">' + esc(p.n) + (p.id == ch ? ' <em>CHAMP</em>' : '') + '<small>' + title(p) + '</small></span><span class="pts">' + fmt(t) + '<i style="width:' + Math.round(100*t/max) + '%"></i></span></button>';
  }).join('') : '<p class="empty">No scores here yet. Play a song and you are number one.</p>');
  $('bHint').textContent = (me ? fmt(total(r[me-1], S.tab) - total(S.me, S.tab) + 1) + ' more and you pass ' + r[me-1].n + '. ' : '') + (r.length > 1 ? 'Tap a player to chase or dare them.' : 'Nobody else here yet. Invite people.') + (ch ? ' CHAMP = last week\'s winner.' : '');
  Array.prototype.forEach.call($('bl').querySelectorAll('.rowp'), function(b){ b.onclick = function(){ openWho(b.getAttribute('data-p')) } });
}
function openWho(id){
  var p = S.all[id]; if (!p) return;
  var mine = id == S.me.id, hh = h2h(p), keys = Object.keys(p.b).sort(function(a, b){ return p.b[b][0] - p.b[a][0] });
  var html = '<div class="pass big">' + chip(p) + '<div><b>' + esc(p.n) + '</b><small>' + title(p) + ' | ' + stars(p) + ' stars' + (id == champ() ? ' | last week\'s champ' : '') + '</small></div>' +
    (mine ? '' : '<div class="rk">you vs ' + esc(p.n) + '<br><b>' + hh[0] + ' : ' + hh[1] + '</b></div>') + '</div>';
  html += '<div class="tape">' + (mine ? 'YOUR BEST RUNS' : 'BEST RUNS') + '</div>' + (keys.length ? keys.slice(0, 6).map(function(k){
    var m = S.me.b[k], d = m ? m[0] - p.b[k][0] : 0;
    return '<div class="line"><span>' + esc(keyName(k)) + (p.b[k][2] ? ' <em>FC</em>' : '') + '<small>' + (mine ? p.b[k][1] + ' of 5 stars' : fmt(p.b[k][0]) + ' | ' + (m ? 'you ' + (d > 0 ? '+' : '-') + fmt(Math.abs(d)) : 'you have not played it')) + '</small></span>' +
      (mine ? '<b>' + fmt(p.b[k][0]) + '</b>' : '<button class="mini' + (d > 0 ? '' : ' go') + '" data-k="' + esc(k) + '">' + (d > 0 ? 'Dare' : 'Chase') + '</button>') + '</div>';
  }).join('') : '<p class="empty">Nothing yet.</p>');
  if (!mine) html += '<p class="hint">Chase: play the song now with their score as your live target. Dare: you lead here, so send them your score to beat.</p>';
  $('whoIn').innerHTML = html;
  Array.prototype.forEach.call($('whoIn').querySelectorAll('.mini'), function(b){
    b.onclick = function(){
      var k = b.getAttribute('data-k'), m = S.me.b[k];
      if (m && m[0] > p.b[k][0]){ sendDare(p.id, k); b.textContent = 'Sent'; b.disabled = true; } else chase(p, k);
    };
  });
  show('who');
}
function openDares(){
  show('dares'); renderDares(); pull(function(){ if ($('dares').classList.contains('on')) renderDares(); });
}
function renderDares(){
  var inb = inbox(), html = netLine() + '<div class="tape">DARES FOR YOU</div>', back = [];
  html += inb.length ? inb.map(function(x, i){
    return '<div class="line dare">' + chip(x.from) + '<span>' + esc(x.from.n) + (x.c.to == '*' ? ' dares the crew' : ' dares you') + '<small>' + esc(keyName(x.c.k)) + ' | beat ' + fmt(x.c.sc) + '</small></span><button class="mini go" data-i="' + i + '">Accept</button></div>';
  }).join('') : '<p class="empty">No open dares. To send one, finish a song and press "Dare the crew".</p>';
  html += '<div class="tape">DARES YOU SENT</div>';
  var mine = S.me.ch || [];
  html += mine.length ? mine.map(function(c){
    var ans = answers(c), beat = ans.filter(function(a){ return a.r.w && a.p.b[c.k] })[0];
    if (beat) back.push({ p: beat.p, k: c.k });
    return '<div class="line"><span>' + esc(keyName(c.k)) + ' | ' + fmt(c.sc) + '<small>to ' + (c.to == '*' ? 'the whole crew' : esc((S.all[c.to] || {}).n || 'someone')) + ' | ' +
      (ans.length ? ans.map(function(a){ return esc(a.p.n) + (a.r.w ? ' beat it with ' : ' fell short with ') + fmt(a.r.sc) }).join(', ') : 'no answer yet') + '</small></span>' +
      (beat ? '<button class="mini go" data-b="' + (back.length-1) + '">Rematch</button>' : '') + '</div>';
  }).join('') : '<p class="empty">None yet.</p>';
  $('daresIn').innerHTML = html; LS('seen', Date.now());
  Array.prototype.forEach.call($('daresIn').querySelectorAll('.mini'), function(b){
    b.onclick = function(){ var x = back[+b.getAttribute('data-b')]; if (x) chase(x.p, x.k); else accept(inb[+b.getAttribute('data-i')]); };
  });
}
function inviteLink(){ return location.origin + location.pathname + '?l=' + S.crew; }
function invite(){
  $('invUrl').value = inviteLink(); $('invBox').style.display = 'block';
  share('Join my Riffstorm crew "' + S.crew.toUpperCase() + '" and try to beat me: ' + inviteLink(), 'Invite copied. Paste it in your team chat.');
}
function setCrew(v){
  v = slug(v); if (!v) return;
  if (v != S.crew){
    if (S.me.n) post(JSON.stringify({ sid: 'lb', p: S.me.id, k: 'me', id: S.me.id, n: '' })).catch(function(){});     // an empty profile takes me off the old crew's board
    S.crew = v; LS('crew', v); S.all = {}; S.all[S.me.id] = S.me; push(); toast('You are now in crew ' + v.toUpperCase() + '.');
  }
  $('invBox').style.display = 'none'; openBoard();
}
function setName(v){ v = String(v).replace(/\s+/g, ' ').trim().slice(0, 14); if (!v) return false; S.me.n = v; saveMe(); return true; }

loadMe();
