'use client';
import { useEffect } from 'react';
import { autoLogoutAction } from '@/app/tips/actions';

// 로그인한 사람을 자동으로 로그아웃
// 1) 1시간 동안 CLIP의 어느 탭에서도 활동(마우스·키보드·화면 넘기기)이 없을 때
// 2) CLIP 화면을 모두 닫고 3분이 지난 뒤 다시 열었을 때
//    (브라우저를 닫으면 로그인 쿠키가 사라지지만, '이전 화면 이어서 열기'를 켠 브라우저는 쿠키를 되살리므로 여기서 한 번 더 확인)
const IDLE = 60 * 60_000, CLOSED = 3 * 60_000, PING = 3 * 60_000, BEAT = 15_000;
const ACT = 'clip:act', LIVE = 'clip:live';
const get = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const put = (k) => { try { localStorage.setItem(k, String(Date.now())); } catch {} };
// 로그인 시간을 늘리면서 로그인 상태를 읽음
const session = () => fetch('/api/auth/session', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null));

export default function SessionGuard() {
  useEffect(() => {
    let on = false, gone = false, out = false, pinged = Date.now(), seen = 0;
    const last = get(LIVE); // 마지막으로 CLIP 화면이 열려 있던 때
    const beat = () => { if (!gone) put(LIVE); };

    const leave = async (why) => {
      if (out) return;
      out = true;
      await autoLogoutAction().catch(() => {});
      const here = location.pathname + location.search;
      location.replace(`/login?error=${why}${/^\/(login|$)/.test(location.pathname) ? '' : `&next=${encodeURIComponent(here)}`}`);
    };
    const check = () => {
      beat();
      if (on && !out && get(ACT) && Date.now() - get(ACT) >= IDLE) leave('Idle');
    };
    const active = () => {
      if (!on || out || Date.now() - seen < 5_000) return;
      seen = Date.now();
      // 절전에서 깨어나 마우스를 먼저 움직인 때도 1시간이 지났으면 로그아웃
      if (get(ACT) && Date.now() - get(ACT) >= IDLE) return leave('Idle');
      put(ACT);
      if (Date.now() - pinged >= PING) { pinged = Date.now(); session().catch(() => {}); }
    };

    session().then((s) => {
      if (gone || !s?.user) return;
      const type = performance.getEntriesByType?.('navigation')[0]?.type;
      const same = type === 'reload' || document.wasDiscarded; // 새로 고침이나, 쉬던 탭이 다시 켜진 것
      if (!same && last && Date.now() - last > CLOSED && (s.at || 0) < last) return leave('Closed');
      on = true;
      // 방금 로그인했거나 화면을 새로 연 것도 활동으로 봄 (그 전에 1시간이 지났다면 로그아웃)
      if (get(ACT) && Date.now() - get(ACT) >= IDLE && (s.at || 0) < get(ACT)) return leave('Idle');
      put(ACT);
    }).catch(() => {});

    beat();
    const timer = setInterval(check, BEAT);
    const back = () => { if (!document.hidden) check(); };
    const EV = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel'];
    EV.forEach((e) => window.addEventListener(e, active, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pagehide', beat);
    return () => {
      gone = true;
      clearInterval(timer);
      EV.forEach((e) => window.removeEventListener(e, active, { capture: true }));
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pagehide', beat);
    };
  }, []);
  return null;
}
