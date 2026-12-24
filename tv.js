// TV 화면: 게임 진행, 점수판, 교사 버튼. 판정과 점수는 여기(rules.js) 한 곳에서만 계산합니다.
import { CONFIG, newRace, step, input, scores, ranking, votes, cluesFor, roleOf, makeBot, botStep, KINDS } from './rules.js?v=3';
import { Stage, TEAMS, THEMES } from './stage.js?v=3';
import { open } from './net.js?v=3';
import { Sound } from './sound.js?v=3';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), snd = new Sound(), esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const BOX = '<svg viewBox="0 0 24 24"><path fill="#c98f55" d="M2 7l10-5 10 5v11l-10 5L2 18z"/><path fill="#e8bd83" d="M2 7l10-5 10 5-10 5z"/><path fill="#8c5a2c" d="M12 12v11l10-5V7z"/><path fill="#fff1cf" d="M6 5l10 5v4l2-1V9L8 4z"/></svg>', SAVE = 'forest-delivery-save';
const C = { ...CONFIG }, G = { phase: 'lobby', room: String(100000 + Math.floor(Math.random() * 9e5)), teams: 4, races: 3, bots: 28, easy: 0, raceNo: 0, tot: [], help: [], rosters: [], people: {}, done: 0, race: null, paused: false, last: null };
let stage, net, bots = [], hist = [], evq = [], vt = 0, slow = 0, acc = 0, cd = 0, sent = 0, saved = 0, hot = false;

// ── 학생 ────────────────────────────────
function rosters() { // 진짜 학생을 고르게 나누고 빈자리는 가상 학생으로 채운다
  const real = Object.keys(G.people), n = G.teams, R = Array.from({ length: n }, () => []); real.forEach((p) => { const t = G.people[p].team; if (t < n && R[t].length < Math.ceil(real.length / n) + 1) R[t].push(p); else R.reduce((a, b) => (b.length < a.length ? b : a)).push(p); });
  R.forEach((r, t) => r.forEach((p) => (G.people[p].team = t))); let k = 0; for (let i = real.length; i < Math.max(G.bots, G.bots ? n : 0); i++) R.reduce((a, b) => (b.length < a.length ? b : a)).push('b' + k++); G.rosters = R;
}
function makeBots() { bots = []; const s = Q.get('skill') ? Q.get('skill').split(',').map(Number) : null; G.rosters.forEach((r, t) => r.forEach((p, i) => { if (p[0] === 'b') bots.push([t, makeBot(p, s ? s[t] : .35 + ((p.slice(1) * 37 + t * 13) % 40) / 100, (p.slice(1) | 0) * 991 + 7 + G.raceNo * 31)]); })); }
function join(pid, nick) {
  const P = G.people[pid]; if (P) { P.on = Date.now(); if (nick) P.nick = nick; if (G.race) delete G.race.offline[pid]; return; }
  const cnt = (t) => Object.values(G.people).filter((p) => p.team === t).length; let t = 0; for (let i = 1; i < G.teams; i++) if (cnt(i) < cnt(t)) t = i; G.people[pid] = { nick, team: t, on: Date.now() };
  if (G.phase === 'lobby') rosters(); else { const r = G.rosters[t], b = r.findIndex((p) => p[0] === 'b'); if (b >= 0) { bots = bots.filter((x) => x[1].pid !== r[b]); r[b] = pid; } else r.push(pid); if (G.race) { const m = G.race.teams[t].members; b >= 0 ? (m[b] = pid) : m.push(pid); } }
  snd.play('pop'); drawLobby();
}
function onMsg(m) {
  if (!/^p[a-z0-9]{4,20}$/.test(m.pid || '')) return; if (m.k === 'join') { join(m.pid, String(m.nick || '').slice(0, 6)); publish(); return; } const P = G.people[m.pid]; if (!P) return; P.on = Date.now(); if (G.race) delete G.race.offline[m.pid];
  if (m.k === 'in' && G.phase === 'race' && !G.paused && m.m) input(G.race, m.pid, m.m);
}
function publish() {
  const r = G.race, live = G.phase === 'race' && r; sent = performance.now(); const rk = live ? ranking(r) : [];
  net.send({ st: { phase: G.paused ? 'pause' : G.phase, no: G.raceNo, races: G.races, t: live ? r.t : 0, cd, ease: G.easy, teams: G.rosters.map((_, i) => { const T = live ? r.teams[i] : null; return { hex: TEAMS[i].hex, dark: TEAMS[i].dark, tot: G.tot[i] || 0, n: G.rosters[i].length, ...(T && { box: T.box, rank: rk.indexOf(i), fin: !!T.fin, help: T.help, fork: T.fork && { row: T.fork.row, eta: T.fork.eta, closed: T.fork.closed, v: votes(r, i) }, tilt: T.tilt && { id: T.tilt.id, dir: T.tilt.dir, end: T.tilt.end }, jump: T.jump && { id: T.jump.id, at: T.jump.at, air: T.jump.air } }) }; }),
    me: Object.fromEntries(Object.entries(G.people).map(([p, P]) => [p, { nick: P.nick, team: P.team, role: live ? roleOf(C, r, P.team, p) : null, next: live ? roleOf(C, { ...r, t: r.t + 3 }, P.team, p) : null, clues: live ? cluesFor(C, r, P.team, p) : [], inTilt: !!(live && r.teams[P.team].tilt?.who.includes(p)) }])) } });
}
// ── 진행 ────────────────────────────────
function go(phase) { G.phase = phase; $('lobby').hidden = phase !== 'lobby'; $('hud').hidden = !(phase === 'race' || phase === 'count'); $('res').hidden = !(phase === 'result' || phase === 'final'); $('bH').hidden = !(phase === 'race' || phase === 'count'); $('ctl').style.bottom = phase === 'race' || phase === 'count' ? '' : phase === 'lobby' ? `${$('set').offsetHeight + 14}px` : 'auto'; $('ctl').style.top = phase === 'result' || phase === 'final' ? '3vh' : ''; G.paused = false; $('stop').hidden = true; publish?.(); }
function lobby() { Object.assign(G, { raceNo: 0, tot: [], help: [], done: 0, race: null, last: null }); hist = []; evq = []; rosters(); document.body.classList.toggle('many', G.teams > 4); stage.setup(G.teams, 0, C.courseLen); go('lobby'); drawLobby(); store(true); }
function beginRace() {
  if (G.raceNo === 0) { G.tot = Array(G.teams).fill(0); G.help = Array(G.teams).fill(0); G.done = 0; } if (G.phase === 'lobby') rosters();
  C.helpEase = CONFIG.helpEase.map((x) => x + G.easy * .1); G.race = newRace(C, G.rosters.map((m, i) => ({ members: m, help: G.help[i] })), (Math.random() * 1e9) | 0); makeBots(); stage.setup(G.teams, G.raceNo % 3, C.courseLen); hist = []; evq = []; vt = 0; slow = 0; acc = 0; hot = false; snap(); hudInit(); cd = 3.6; go('count'); fitWay(); store(true); banner(G.raceNo + 1 === G.races && G.races > 1 ? '마지막 판! 점수 1.5배' : `${G.raceNo + 1}번째 배달 · ${THEMES[G.raceNo % 3].name}`);
}
function endRace() {
  const r = G.race, mul = G.races > 1 && G.raceNo === G.races - 1 ? C.lastRaceMul : 1, S = scores(C, r, mul); S.forEach((s, i) => { G.tot[i] += s.total; G.done += s.box; }); G.last = { S, mul, rank: ranking(r), stat: r.teams.map((T) => T.stat) }; const o = G.tot.map((_, i) => i).sort((a, b) => G.tot[b] - G.tot[a]); o.forEach((t, q) => (G.help[t] = Math.min(3, Math.round(q * 3 / Math.max(1, G.teams - 1))))); if (G.teams < 3) G.help.fill(0);
  G.raceNo++; showResult(); store(true);
}
const goalN = () => Math.round(C.classGoal * G.races / 3 * G.teams / 4);
function praise(st, all) { const k = ['guide', 'spring', 'cargo', 'jump'], v = (s, x) => (s[x][1] ? s[x][0] / s[x][1] : 0), mean = (x) => all.reduce((a, s) => a + v(s, x), 0) / all.length; let b = k[0], m = -9; for (const x of k) { const d = v(st, x) - mean(x); if (d > m) { m = d; b = x; } } return { guide: '단서를 잘 모은 팀', spring: '박자가 척척 맞은 팀', cargo: '흔들려도 버틴 팀', jump: '한마음으로 뛴 팀' }[b]; }
function showResult() {
  const fin = G.raceNo >= G.races, L = G.last, order = G.tot.map((_, i) => i).sort((a, b) => G.tot[b] - G.tot[a]), top = Math.max(...G.tot); go(fin ? 'final' : 'result'); snd.speed(0);
  const wins = order.filter((i) => G.tot[i] === top); $('rh').textContent = fin ? `${wins.map((i) => TEAMS[i].name).join(' · ')} 우승!` : `${G.raceNo}번째 배달 끝!`;
  $('cards').innerHTML = G.tot.map((t, i) => { const s = L.S[i], T = L.stat; return `<div class="card ${i === 2 ? 'y' : ''} ${fin && t === top ? 'win' : ''}" style="--t:${TEAMS[i].hex};--d:${TEAMS[i].dark}"><div class="h">${TEAMS[i].name} ${TEAMS[i].who}</div><div class="big"><span data-n="${t}" data-f="${t - s.total}">${t - s.total}</span><small>점</small></div><div class="bs">${Array.from({ length: s.box }, (_, k) => BOX.replace('<svg', `<svg style="animation-delay:${.3 + k * .09}s"`)).join('')}</div><p>${s.box ? `짐 ${s.box}개` : '시간 안에 못 왔어요'}${s.bonus ? ` · 순서 +${s.bonus}` : ''}${L.mul > 1 ? ' · 1.5배' : ''}</p><p>${praise(T[i], T)}</p></div>`; }).join('');
  const t0 = performance.now(), W = Math.max(...L.S.map((s) => s.total), 1); (function tick() { const k = Math.min(1, (performance.now() - t0 - 300) / 1300); if ($('res').hidden) return; for (const e of document.querySelectorAll('[data-n]')) e.textContent = Math.round(+e.dataset.f + (e.dataset.n - e.dataset.f) * Math.max(0, 1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); })(); for (let i = 0; i < 9; i++) setTimeout(() => snd.play('coin'), 300 + i * 100); if (fin) setTimeout(() => snd.play('win'), 1500);
  const g = goalN(), ok = G.done >= g; $('gt').innerHTML = '반 전체<br>배달 목표'; $('goal').querySelector('.bar span').textContent = ok ? `짐 ${G.done}개 배달! 체육관에 불이 켜졌어요` : `짐 ${G.done} / ${g}개`; const b = $('goal').querySelector('.bar i'); b.style.width = '0'; setTimeout(() => { b.style.width = Math.min(100, 100 * G.done / g) + '%'; stage.setGoal(Math.min(1, G.done / g)); }, 500); $('next').textContent = fin ? '다시 하기' : '다음 판'; $('mix').hidden = fin; $('mix').disabled = false; $('mix').textContent = '팀 섞기';
}
function snap() { const r = G.race; hist.push({ t: r.t, T: r.teams.map((T) => { const js = C.jumpsAt.map((f) => f * C.courseLen), k = js.findIndex((j) => Math.abs(j - T.pos) < 78); return { pos: T.pos, v: T.fin ? 0 : T.v, lane: T.fin ? 1 : T.lane, spring: T.spring, box: T.box, tilt: T.tilt ? T.tilt.dir : 0, jumpS: k < 0 ? undefined : js[k], jumpK: k, air: T.jump?.air ? (r.t - T.jump.at) / C.jumpAirSec : 1, forkS: T.fork ? r.rows[T.fork.row] : 0, open: !!T.fork, closed: !!T.fork?.closed, plan: T.fork ? T.plan[T.fork.row] : null, fin: T.fin, order: T.order }; }) }); if (hist.length > 60) hist.shift(); }
const view = []; function sample(t) { let i = hist.length - 1; while (i > 0 && hist[i - 1].t > t) i--; const b = hist[i], a = hist[Math.max(0, i - 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1; view.length = b.T.length; b.T.forEach((B, n) => { const A = a.T[n], o = view[n] ||= {}; Object.assign(o, B); o.pos = A.pos + (B.pos - A.pos) * k; if (B.air < 1) o.air = Math.max(0, B.air - (1 - k) * (b.t - a.t) / C.jumpAirSec); }); return view; }
function onEvent(e) {
  stage.event(e); const T = TEAMS[e.ti]; if (e.e === 'hit') snd.play(e.kind === 2 ? 'splash' : e.kind === 1 ? 'boing' : 'hit'); if (e.e === 'fork') snd.play('pop'); if (e.e === 'clear') snd.play('good'); if (e.e === 'jump') { snd.play('jump'); if (!slow && G.race.t - (onEvent.j || -9) > 6) { slow = .75; onEvent.j = G.race.t; } } if (e.e === 'land') { snd.play(G.race.teams[e.ti].pos > 700 ? 'splash' : 'land'); if (e.f >= .8) say(e.ti, '완벽한 점프!'); }
  if (e.e === 'drop') { snd.play('drop'); bump(e.ti); } if (e.e === 'balance' && e.f >= .99) say(e.ti, '버텼다!'); if (e.e === 'finish') { snd.play('finish'); if (e.order === 0) banner(`${T.name} 첫 번째 도착!`); }
}
// ── 화면 글자 ────────────────────────────
const tags = [], labs = [], dots = [], said = [];
function hudInit() {
  document.body.classList.toggle('many', G.teams > 4);
  const t = $('top'); t.innerHTML = ''; $('labs').innerHTML = ''; $('way').innerHTML = C.jumpsAt.map((f) => `<s style="left:${f * 100}%"></s>`).join('') + '<em>체육관</em>'; const half = Math.ceil(G.teams / 2); for (let i = 0; i < G.teams; i++) { if (i === half) t.insertAdjacentHTML('beforeend', '<div id="clock"><b></b><small>초</small></div>'); t.insertAdjacentHTML('beforeend', `<div class="tag ${i === 2 ? 'y' : ''}" style="--t:${TEAMS[i].hex};--d:${TEAMS[i].dark}"><b>${i + 1}</b><span class="bx">${BOX}<span></span></span><span class="rk"></span><i class="sh"></i></div>`); $('labs').insertAdjacentHTML('beforeend', '<div class="lab"></div>'); $('way').insertAdjacentHTML('beforeend', `<u style="background:${TEAMS[i].hex};left:0">${i + 1}</u>`); }
  tags.length = labs.length = dots.length = said.length = 0; tags.push(...t.querySelectorAll('.tag')); labs.push(...$('labs').children); dots.push(...$('way').querySelectorAll('u'));
}
const fitWay = () => { $('way').style.right = `calc(${$('ctl').offsetWidth}px + 1.2vw + 6.5em)`; };
const put = (el, v) => { if (el._v !== v) { el._v = v; el.innerHTML = v; } }, bump = (i) => { const e = tags[i]; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }, say = (i, s) => (said[i] = { s, t: performance.now() + 1300 });
function banner(s) { const b = $('ban'); b.textContent = s; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); }
const xy = {}, spot = []; function hud(v) {
  spot.length = 0;
  const r = G.race, rk = ranking(r), left = Math.max(0, Math.ceil(C.limitSec - r.t)), ck = $('clock'); put(ck.firstChild, String(left)); ck.classList.toggle('hot', left <= 20);
  r.teams.forEach((T, i) => { const e = tags[i]; put(e.querySelector('.bx span'), String(v[i].box)); put(e.querySelector('.rk'), T.fin ? '도착' : `${rk.indexOf(i) + 1}위`); e.querySelector('.sh').style.width = Math.min(100, T.shake / C.shakeFull * 100) + '%'; dots[i].style.left = v[i].pos / C.courseLen * 100 + '%'; dots[i].style.marginTop = `calc(-1.05em + ${(i - (G.teams - 1) / 2) * .62}em)`;
    let h = ''; const now = performance.now(); if (T.jump && !T.jump.air) h = `<i class="m">점프 ${Math.max(1, Math.ceil(T.jump.at - r.t))}</i>`; else if (T.fork && !T.fork.closed) { const n = votes(r, i), m = Math.max(...n); h = ['◀', '▲', '▶'].map((a, k) => `<i class="${m && n[k] === m ? 'm' : ''}">${a} ${n[k]}</i>`).join(''); } else if (T.tilt) h = `<i class="w">${T.tilt.dir > 0 ? '◀ 왼쪽으로 버텨!' : '오른쪽으로 버텨! ▶'}</i>`; else if (said[i]?.t > now) h = `<i class="m">${said[i].s}</i>`;
    const l = labs[i]; l.classList.toggle('show', !!h); if (h) { put(l, h); stage.label(i, xy); const w = l.offsetWidth / 2 + 6, hh = l.offsetHeight + 6; for (let g = 0; g < 4; g++) { const o = spot.find((o) => o && Math.abs(o.x - xy.x) < o.w + w && Math.abs(o.y - xy.y) < hh); if (!o) break; xy.y = o.y - hh; } spot[i] = { x: xy.x, y: xy.y, w }; l.style.transform = `translate(${xy.x}px,${xy.y}px) translate(-50%,-100%)`; } });
}
function drawLobby() { if (G.phase !== 'lobby') return; const n = Object.keys(G.people).length; $('rn').textContent = G.room; $('cnt').textContent = n ? `학생 ${n}명 들어옴` : '학생을 기다리는 중'; $('nms').innerHTML = G.rosters.map((r, i) => `<div class="nm ${i === 2 ? 'y' : ''}" style="--t:${TEAMS[i].hex}">${TEAMS[i].name} ${TEAMS[i].who} · ${r.length}명</div>`).join('');
  const seg = (id, key, L) => { const d = $(id); d.querySelectorAll('button').forEach((b) => b.remove()); for (const [v, s] of L) { const b = document.createElement('button'); b.textContent = s; b.className = G[key] === v ? 'on' : ''; b.setAttribute('aria-pressed', G[key] === v); b.onclick = () => { snd.start(); G[key] = v; if (key === 'teams') lobby(); else { rosters(); drawLobby(); } }; d.append(b); } }; seg('sT', 'teams', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']]); seg('sR', 'races', [[1, '1'], [2, '2'], [3, '3']]); seg('sB', 'bots', [[0, '없음'], [28, '28명']]); seg('sE', 'easy', [[0, '보통'], [1, '쉬움']]); $('ctl').style.bottom = $('set').offsetHeight + 14 + 'px'; }
// ── 저장(새로고침해도 이어서) ───────────────
function store(now) { if (!now && performance.now() - saved < 5000) return; saved = performance.now(); try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, at: Date.now(), G })); } catch {} }
function restore() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (!s || s.v !== 1 || Date.now() - s.at > 20 * 60e3) return false; Object.assign(G, s.G); if (G.phase === 'lobby') return false; for (const p in G.people) G.people[p].on = Date.now(); if (G.phase === 'race' || G.phase === 'count') { stage.setup(G.teams, G.raceNo % 3, C.courseLen); makeBots(); hist = []; snap(); vt = G.race.t; hudInit(); cd = 0; go('race'); const sv = sample(1e9); for (let i = 0; i < 40; i++) stage.update(.05, sv, 'race'); fitWay(); hud(sv); pause(true); } else { stage.setup(G.teams, (G.raceNo - 1) % 3, C.courseLen); hist = []; snap(); showResult(); } return true; } catch { return false; } }
function pause(v) { G.paused = v; $('stop').hidden = !v; if (v) snd.speed(0); publish(); }
// ── 매 프레임 ────────────────────────────
let last = 0, slowN = 0, msA = 16; const idle = Array.from({ length: 6 }, (_, i) => ({ pos: 0, v: 0, lane: 1, spring: 20, box: 10, tilt: 0 }));
export function frame(dt) {
  if (G.phase === 'count' && !G.paused) { const a = Math.ceil(cd); cd -= dt; const b = Math.ceil(cd); if (b !== a) { if (b > 0 && b <= 3) { banner(String(b)); snd.play('count'); } if (b <= 0) { banner('출발!'); snd.play('go'); go('race'); } } }
  if (G.phase === 'race' && !G.paused) {
    acc += dt; while (acc >= 1 / 30) { acc -= 1 / 30; for (const [t, b] of bots) botStep(C, G.race, t, b); const ev = step(C, G.race, 1 / 30); for (const e of ev) { if (e.ti === undefined) continue; e.at = G.race.t; evq.push(e); } if (ev.some((e) => ['fork', 'jumpcall', 'tilt', 'close'].includes(e.e))) sent = 0; snap(); }
    for (const p in G.people) if (Date.now() - G.people[p].on > 5000) G.race.offline[p] = 1; store();
    const lag = G.race.t + acc - vt; let rate = lag > .04 ? 1.14 : 1; if (slow > 0) { slow -= dt; rate = lag < .55 ? .4 : 1; if (slow <= 0) slow = 0; } vt = Math.min(G.race.t + acc, vt + dt * rate); while (evq.length && evq[0].at <= vt) onEvent(evq.shift());
    const h = G.race.t > 80; if (h && !hot) { hot = true; } snd.music(G.race.t, hot, C.beatSec); snd.speed(G.race.teams.reduce((a, T) => a + (T.fin ? 0 : T.v), 0) / G.teams);
    if (G.race.done && !G.end) { G.end = 1; setTimeout(() => { G.end = 0; if (G.phase === 'race') endRace(); }, Q.has('fast') ? 0 : 2600); }
  }
  const v = G.race && hist.length ? sample(G.phase === 'race' ? vt - acc * 0 : 1e9) : idle.slice(0, G.teams); if (!G.paused) { stage.update(dt, v, G.phase === 'lobby' ? 'lobby' : G.phase === 'result' || G.phase === 'final' ? 'end' : 'race'); }
  if (!$('hud').hidden) hud(v); if (G.phase === 'lobby') [...$('nms').children].forEach((e, i) => { stage.label(i, xy); e.style.left = xy.x + 'px'; e.style.top = xy.y - innerHeight * .055 + 'px'; });
  if (performance.now() - sent > 200) publish();
}
const QN = ['낮음', '보통', '높음'], qText = () => put($('bQ'), `화질 ${QN[stage.q]} · ${Math.min(99, Math.round(1000 / msA))}프레임`); let qT = 0;
function loop(t) { if (t - qT > 700) { qT = t; qText(); } const raw = t - last; last = t; if (raw < 6000 && !document.hidden) { msA += (Math.min(raw, 600) - msA) * (raw > 200 ? .15 : .04); if (!G.q && !Q.has('q') && msA > 38 && stage.q > 0) { if (++slowN > (msA > 90 ? 4 : 40)) { slowN = 0; const c = stage.cost(); if (c > 24) { stage.setQuality(c > 75 ? 0 : stage.q - 1); msA = 25; } else slowN = -200; } } else if (msA <= 38 && slowN > 0) slowN = 0; } frame(Math.min(.1, raw / 1000)); stage.render(); requestAnimationFrame(loop); }

// ── 시작 ────────────────────────────────
$('start').onclick = () => { snd.start(); if (G.rosters.some((r) => !r.length)) return banner('학생이 없는 팀이 있어요'); beginRace(); }; $('next').onclick = () => { snd.start(); G.phase === 'final' ? lobby() : beginRace(); }; $('bH').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('skip').onclick = () => { G.race.done = true; endRace(); };
let sure = 0; $('reset').onclick = (e) => { if (Date.now() - sure > 3000) { sure = Date.now(); e.target.textContent = '한 번 더 누르면 처음으로'; setTimeout(() => (e.target.textContent = '처음부터'), 3000); return; } lobby(); };
$('mix').onclick = (e) => { const all = G.rosters.flat(); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } G.rosters = G.rosters.map(() => []); all.forEach((p, i) => { G.rosters[i % G.teams].push(p); if (G.people[p]) G.people[p].team = i % G.teams; }); e.target.textContent = '섞었어요!'; e.target.disabled = true; publish(); };
$('bQ').onclick = () => { G.q = 1; stage.setQuality((stage.q + 2) % 3); msA = 25; qText(); };
$('bS').onclick = (e) => { snd.start(); snd.mute(snd.on); e.target.textContent = snd.on ? '소리 끄기' : '소리 켜기'; }; $('bP').onclick = () => { const p = $('phone'), f = p.querySelector('iframe'); p.hidden = !p.hidden; $('bP').textContent = p.hidden ? '폰 띄우기' : '폰 숨기기'; if (!f.src) f.src = `./phone.html?v=3#${G.room}`; };
addEventListener('resize', () => { stage?.resize(); if (G.phase === 'lobby') $('ctl').style.bottom = $('set').offsetHeight + 14 + 'px'; else fitWay(); }); addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body && G.phase === 'race') { e.preventDefault(); pause(!G.paused); } });
(async () => {
  try { const bar = (p, s) => { document.querySelector('#load i').style.setProperty('--p', p + '%'); $('lt').textContent = s; return new Promise((r) => setTimeout(r, 30)); }; await bar(12, '글씨를 준비하는 중이에요'); await Promise.race([document.fonts.load("40px Jua", '숲길1'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    await bar(30, '숲을 심는 중이에요'); stage = new Stage($('c'), { q: Q.has('q') ? +Q.get('q') : 2 }); await bar(55, '친구들을 태우는 중이에요'); await stage.load(); await bar(75, '길을 닦는 중이에요'); net = open(G.room, 'tv', onMsg); if (Q.has('new') || !restore()) lobby(); else { net.close(); net = open(G.room, 'tv', onMsg); }
    await bar(100, '다 됐어요'); $('load').remove(); qText(); window.__g = { G, C, stage, frame, get bots() { return bots; }, pause, beginRace, endRace }; if (!Q.has('manual')) requestAnimationFrame((t) => { last = t; loop(t); }); }
  catch (e) { console.error(e); $('lt').textContent = '이 컴퓨터에서 3D 화면을 열 수 없어요. 크롬을 최신으로 바꾸거나 다른 컴퓨터에서 열어 주세요.'; }
})();
