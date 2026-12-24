// 숲길 배달 대작전 — 게임 규칙. 화면 코드는 여기에 없습니다. 숫자는 모두 CONFIG에서 바꾸세요.
export const CONFIG = {
  teams: 4, races: 3, limitSec: 150, roleSec: 30,
  courseLen: 1000, forkEvery: 77, jumpsAt: [0.42, 0.80],
  voteOpenSec: 5, voteCloseSec: 1,            // 갈림길 도착 몇 초 전에 투표를 열고 닫을지
  tiltEverySec: 10, tiltSec: 2.6, holdSec: 0.8,
  beatSec: 1.2, beatGood: 0.18, beatOk: 0.30, mashPenalty: 0.25,
  jumpCallSec: 3, jumpWindow: 0.25, jumpAirSec: 1.5,
  speedMin: 3.5, speedMax: 10.5, springStart: 50, springGain: 14, springDrain: 7,
  slowRate: 0.5, slowSec: 1.0, jumpBoost: 1.35, jumpBoostSecMax: 4,
  boxStart: 10, boxMax: 12, shakeFull: 2.0,
  boxPoint: 10, orderBonus: [15, 10, 5, 0, 0, 0], lastRaceMul: 1.5,
  catchUpGap: 60, catchUpRate: 1.15,
  helpBox: [0, 0, 0, 1], helpEase: [0, 0, 0.03, 0.05],   // 1·2·3·4위 팀이 다음 판에 받는 도움
  classGoal: 80,                                          // 반 전체가 3판 동안 배달할 짐
};
export const ROLES = ['guide', 'spring', 'cargo'];
export const KINDS = ['바위', '버섯', '웅덩이'];
export const LANES = ['왼쪽', '가운데', '오른쪽'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 갈림길 위치: 점프대 바로 뒤에는 두지 않습니다. */
export function forkRows(cfg) {
  const out = [], J = cfg.jumpsAt.map((f) => f * cfg.courseLen);
  for (let s = cfg.forkEvery; s < cfg.courseLen - 40; s += cfg.forkEvery) if (!J.some((j) => s > j - 25 && s < j + 55)) out.push(s);
  return out;
}
/** teams: [{ members:[학생id], help:0~3 }]. 돌려주는 값은 그대로 저장했다가 이어서 쓸 수 있습니다. */
export function newRace(cfg, teams, seed) {
  const r = rng(seed), rows = forkRows(cfg);
  return {
    t: 0, seed, rows, done: false, finished: 0, inputs: {}, offline: {},
    teams: teams.map((T) => ({
      members: T.members.slice(), help: T.help | 0,
      pos: 0, v: cfg.speedMin, spring: cfg.springStart, box: Math.min(cfg.boxMax, cfg.boxStart + (cfg.helpBox[T.help | 0] || 0)),
      shake: 0, slow: 0, boost: 0, lane: 1, fin: 0, order: 0, row: 0, jumpI: 0, fork: null, jump: null, tilt: null, tiltN: 0, nextTilt: 7 + r() * 3,
      plan: rows.map(() => { const safe = Math.floor(r() * 3); return { safe, kinds: [0, 1, 2].map(() => Math.floor(r() * 3)) }; }),
      stat: { guide: [0, 0], spring: [0, 0], cargo: [0, 0], jump: [0, 0] },
    })),
  };
}
export const roleIndex = (cfg, slot, t) => (slot + Math.floor(t / cfg.roleSec)) % 3;
export function roleOf(cfg, race, ti, pid) { const i = race.teams[ti].members.indexOf(pid); return i < 0 ? null : ROLES[roleIndex(cfg, i, Math.max(0, race.t))]; }
export function group(cfg, race, ti, role) {
  return race.teams[ti].members.filter((p, i) => !race.offline[p] && (role === null || ROLES[roleIndex(cfg, i, race.t)] === role));
}
/** 길잡이마다 위험한 길 하나씩만 압니다. 혼자면 둘 다 압니다. */
export function cluesFor(cfg, race, ti, pid) {
  const T = race.teams[ti]; if (!T.fork) return [];
  const g = T.fork.who, i = g.indexOf(pid); if (i < 0) return [];
  const P = T.plan[T.fork.row], bad = [0, 1, 2].filter((l) => l !== P.safe).map((l) => ({ lane: l, kind: P.kinds[l] }));
  return g.length === 1 ? bad : [bad[i % 2]];
}
/** 폰에서 온 입력. 한 번 낸 판정은 다시 바꿀 수 없고, 투표만 마감 전까지 바꿀 수 있습니다. */
export function input(race, pid, m) {
  const I = race.inputs[pid] ||= {};
  if (m.k === 'vote' && m.lane >= 0 && m.lane <= 2) I.vote = { row: m.row | 0, lane: m.lane | 0 };
  else if (m.k === 'beat' && !(I.beat?.n >= m.n)) I.beat = { n: m.n | 0, v: Math.max(0, Math.min(1, +m.v || 0)), at: race.t };
  else if (m.k === 'hold') I.hold = { id: m.id | 0 };
  else if (m.k === 'jump' && I.jump?.id !== m.id) I.jump = { id: m.id | 0, ok: !!m.ok };
}
export function votes(race, ti) {
  const T = race.teams[ti], n = [0, 0, 0]; if (!T.fork) return n;
  for (const p of T.fork.who) { const v = race.inputs[p]?.vote; if (v && v.row === T.fork.row) n[v.lane]++; }
  return n;
}
function shake(cfg, T, x, ev, ti) {
  T.shake += x;
  while (T.shake >= cfg.shakeFull - 1e-9) { T.shake -= cfg.shakeFull; if (T.box > 0) { T.box--; ev.push({ e: 'drop', ti, box: T.box }); } }
}
const tally = (s, ok, n) => { s[0] += ok; s[1] += n; };

/** 한 걸음 진행합니다. 이번에 일어난 일을 돌려줍니다. */
export function step(cfg, race, dt) {
  const ev = []; if (race.done) return ev;
  race.t += dt; const t = race.t, L = cfg.courseLen, lead = Math.max(...race.teams.map((T) => T.pos));
  race.teams.forEach((T, ti) => {
    if (T.fin) return;
    // 태엽
    const sg = group(cfg, race, ti, 'spring'); let hit = 0.5;
    if (sg.length) { hit = 0; for (const p of sg) { const b = race.inputs[p]?.beat; if (b && t - b.at < cfg.beatSec * 1.6) hit += b.v; } hit /= sg.length; tally(T.stat.spring, hit * dt, dt); }
    T.hit = hit;
    T.spring = Math.max(0, Math.min(100, T.spring + dt * (cfg.springGain * hit - cfg.springDrain)));
    let v = cfg.speedMin + (cfg.speedMax - cfg.speedMin) * T.spring / 100;
    if (lead - T.pos > cfg.catchUpGap) v *= cfg.catchUpRate;
    if (T.slow > 0) { v *= cfg.slowRate; T.slow -= dt; }
    if (T.boost > 0) { v *= cfg.jumpBoost; T.boost -= dt; }
    // 점프: 부르는 순간 도착 시각을 정해 두고 그 시각에 맞춰 달립니다
    const js = cfg.jumpsAt[T.jumpI] * L;
    if (T.jumpI < cfg.jumpsAt.length && !T.jump && (js - T.pos) / v <= cfg.jumpCallSec) { T.jump = { id: T.jumpI, at: t + cfg.jumpCallSec, air: false, f: 0 }; T.fork = null; ev.push({ e: 'jumpcall', ti }); }
    if (T.jump && !T.jump.air) {
      v = Math.max(0, (js - T.pos) / Math.max(dt, T.jump.at - t + dt));
      if (t >= T.jump.at) { T.jump.air = true; T.jump.v = Math.max(8, cfg.speedMin + (cfg.speedMax - cfg.speedMin) * T.spring / 100); ev.push({ e: 'jump', ti }); }
    } else if (T.jump) {
      v = T.jump.v;
      if (t >= T.jump.at + cfg.jumpAirSec) {
        const g = group(cfg, race, ti, null), ok = g.filter((p) => { const j = race.inputs[p]?.jump; return j && j.id === T.jump.id && j.ok; }).length, f = g.length ? ok / g.length : 0.5;
        tally(T.stat.jump, ok, g.length); T.boost = cfg.jumpBoostSecMax * f; T.jump = null; T.jumpI++; ev.push({ e: 'land', ti, f }); shake(cfg, T, 1 - f, ev, ti);
      }
    }
    T.v = v; T.pos += v * dt;
    // 갈림길
    if (T.row < race.rows.length) {
      const eta = (race.rows[T.row] - T.pos) / Math.max(1, v);
      if (!T.fork && !T.jump && eta <= cfg.voteOpenSec) { T.fork = { row: T.row, closed: false, who: group(cfg, race, ti, 'guide'), f: 0 }; ev.push({ e: 'fork', ti }); }
      if (T.fork) {
        T.fork.eta = eta;
        if (!T.fork.closed && eta <= cfg.voteCloseSec) {
          const n = votes(race, ti), safe = T.plan[T.row].safe, m = Math.max(...n), tops = [0, 1, 2].filter((l) => n[l] === m), w = T.fork.who.length;
          T.fork.closed = true;
          if (!w) { T.fork.f = 0.5; if (rng(race.seed + ti * 97 + T.row)() < 0.5) T.lane = safe; }
          else { T.fork.f = n[safe] / w; if (m > 0 && tops.length === 1) T.lane = tops[0]; tally(T.stat.guide, n[safe], w); }
          ev.push({ e: 'close', ti, lane: T.lane });
        }
        if (T.pos >= race.rows[T.row]) {
          const P = T.plan[T.row], bad = T.lane !== P.safe;
          if (bad) T.slow = cfg.slowSec;
          ev.push({ e: bad ? 'hit' : 'clear', ti, kind: P.kinds[T.lane] }); shake(cfg, T, 1 - T.fork.f, ev, ti); T.fork = null; T.row++;
        }
      }
    }
    // 기울기
    if (!T.tilt && t >= T.nextTilt) { if (T.jump) T.nextTilt = t + 1.5; else { T.tilt = { id: T.tiltN++, dir: rng(race.seed * 3 + ti * 31 + T.tiltN)() < 0.5 ? -1 : 1, end: t + cfg.tiltSec, who: group(cfg, race, ti, 'cargo') }; T.nextTilt = t + cfg.tiltEverySec; ev.push({ e: 'tilt', ti, dir: T.tilt.dir }); } }
    if (T.tilt && t >= T.tilt.end) {
      const g = T.tilt.who.filter((p) => !race.offline[p]), ok = g.filter((p) => race.inputs[p]?.hold?.id === T.tilt.id).length, f = g.length ? ok / g.length : 0.5;
      tally(T.stat.cargo, ok, g.length); ev.push({ e: 'balance', ti, f }); shake(cfg, T, 1 - f, ev, ti); T.tilt = null;
    }
    if (T.pos >= L) { T.pos = L; T.fin = t; T.order = race.finished++; T.fork = T.tilt = T.jump = null; ev.push({ e: 'finish', ti, order: T.order }); }
  });
  if (race.teams.every((T) => T.fin) || t >= cfg.limitSec) { race.done = true; ev.push({ e: 'end' }); }
  return ev;
}
export function scores(cfg, race, mul = 1) {
  return race.teams.map((T) => {
    const cargo = T.fin ? T.box * cfg.boxPoint : Math.round(T.box * cfg.boxPoint * 0.5 * Math.min(1, T.pos / cfg.courseLen)), bonus = T.fin ? cfg.orderBonus[T.order] || 0 : 0;
    return { cargo, bonus, box: T.fin ? T.box : 0, total: Math.round((cargo + bonus) * mul) };
  });
}
export function ranking(race) { return race.teams.map((T, i) => i).sort((a, b) => { const A = race.teams[a], B = race.teams[b]; return (B.fin ? 1 : 0) - (A.fin ? 1 : 0) || (A.fin ? A.order - B.order : B.pos - A.pos); }); }

/** 가상 학생. skill 0~1, mode: 'idle' 아무것도 안 함 · 'mash' 연타만 */
export function makeBot(pid, skill, seed, mode = '') { return { pid, skill, mode, r: rng(seed), vote: -1, hold: -1, jump: -1, beat: -1 }; }
export function botStep(cfg, race, ti, b) {
  if (b.mode === 'idle' || race.offline[b.pid]) return;
  const T = race.teams[ti]; if (T.fin) return;
  const role = roleOf(cfg, race, ti, b.pid), h = cfg.helpEase[T.help] || 0, k = b.skill;
  const n = Math.floor(race.t / cfg.beatSec);
  if (role === 'spring' && n !== b.beat) { b.beat = n; input(race, b.pid, { k: 'beat', n, v: b.mode === 'mash' ? 0 : Math.min(1, .35 + .6 * k + h + (b.r() - .5) * .3) }); }
  if (b.mode === 'mash') return;
  if (T.fork && T.fork.who.includes(b.pid) && b.vote !== T.fork.row && T.fork.eta < 3.6 - b.r() * 2) { b.vote = T.fork.row; const s = T.plan[T.fork.row].safe; input(race, b.pid, { k: 'vote', row: T.fork.row, lane: b.r() < .45 + .5 * k + h ? s : (s + 1 + Math.floor(b.r() * 2)) % 3 }); }
  if (T.tilt && T.tilt.who.includes(b.pid) && b.hold !== T.tilt.id && T.tilt.end - race.t < 1.2) { b.hold = T.tilt.id; if (b.r() < .5 + .45 * k + h) input(race, b.pid, { k: 'hold', id: T.tilt.id }); }
  if (T.jump && b.jump !== T.jump.id && race.t >= T.jump.at) { b.jump = T.jump.id; input(race, b.pid, { k: 'jump', id: T.jump.id, ok: b.r() < .45 + .45 * k + h }); }
}
