// 연결. 지금은 "연습 모드"만 있습니다: 같은 PC의 창끼리, 또는 TV 화면 안에 띄운 폰과 주고받습니다.
// 교실용 Firebase 연결은 이 파일에 같은 함수(open → { send, close })로 덧붙이면 됩니다.
export function open(room, who, onMsg) {
  const mine = (m) => m && m.forest === room && m.to === who; let bc = null; try { bc = new BroadcastChannel('forest-delivery'); bc.onmessage = (e) => mine(e.data) && onMsg(e.data); } catch {}
  const seen = new Set(), onWin = (e) => { const m = e.data; if (!mine(m)) return; if (m.id && seen.has(m.id)) return; if (m.id) { seen.add(m.id); if (seen.size > 500) seen.clear(); } onMsg(m); }; addEventListener('message', onWin); let n = 0;
  if (bc) bc.onmessage = (e) => onWin(e);
  return { send(m) { const M = { forest: room, to: who === 'tv' ? 'phone' : 'tv', id: who + Math.random().toString(36).slice(2, 8) + n++, ...m }; try { bc?.postMessage(M); } catch {} if (who === 'tv') for (const f of document.querySelectorAll('iframe')) f.contentWindow?.postMessage(M, '*'); else if (parent !== window) parent.postMessage(M, '*'); }, close() { bc?.close(); removeEventListener('message', onWin); } };
}
