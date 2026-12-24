// 근거 목록 만들기: 법령 조문은 번호(1, 2, 3…), 업무팁은 알파벳(A, B, C…)
import { categoryOf } from '@/lib/lawkinds';
import { getRefs } from '@/lib/laws';
import { tips } from '@/content/tips';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const isRule = (kind) => categoryOf(kind) === '학교'; // 정관·교내규정·교내규칙·교내기준

// keys: ['travel/16', 'tip:trip-receipt', 'utip:12', …] → { items, byKey }
// userTips: my TIP(DB)에서 찾은 팁들 (utip:아이디)
// notes: 항·호까지 짚은 근거('travel/16#0')의 { at: '제1항', t: 내용 }
export async function buildRefs(keys, userTips = [], notes = {}) {
  const uniq = [...new Set(keys)];
  const arts = await getRefs(uniq.map((k) => k.split('#')[0]));
  const items = [];
  let n = 0, a = 0;
  for (const k of uniq) {
    if (notes[k]?.tip) { // 통합검색에서 찾은 팁·첨부 파일: 맞은 내용이 보이게
      const x = notes[k], f = x.kind === 'file', b = ALPHA[a++] ?? '+';
      items.push({ key: k, group: 'tip', badge: b, label: `${f ? '첨부' : '팁'} ${b}`, kind: f ? '첨부 파일' : x.mine ? 'my TIP' : '공개 팁',
        title: x.title, sub: [x.t, x.by].filter(Boolean).join(' · '), href: x.href });
    } else if (k.startsWith('utip:')) {
      const t = userTips.find((x) => 'utip:' + x.id === k);
      if (!t) continue;
      const b = ALPHA[a++] ?? '+';
      const sub = (t.body.length > 70 ? t.body.slice(0, 70) + '…' : t.body) + ` · ${t.ownerName}`;
      items.push({ key: k, group: 'tip', badge: b, label: `팁 ${b}`, kind: t.visibility === 'pub' ? '공개 팁' : 'my TIP', title: t.title, sub,
        href: t.visibility === 'pub' ? `/tips?tab=pub#tip-${t.id}` : `/tips#tip-${t.id}` });
    } else if (k.startsWith('tip:')) {
      const t = tips.find((x) => x.id === k.slice(4));
      if (!t) continue;
      items.push({ key: k, group: 'tip', badge: ALPHA[a++] ?? '+', label: `팁 ${ALPHA[a - 1]}`, kind: t.kind === '팁' ? '업무팁' : t.kind, title: t.title, sub: t.body, href: null });
    } else {
      const r = arts[k.split('#')[0]], c = notes[k];
      if (!r) continue;
      n += 1;
      items.push({ key: k, group: isRule(r.kind) ? 'rule' : 'law', badge: String(n), label: `${isRule(r.kind) ? '규정' : '법령'} ${n}`,
        kind: isRule(r.kind) ? '교내 규정' : '법령', title: `${r.short} ${r.no}${c?.at ? ` ${c.at}` : ''}`, sub: c ? `${r.title ? `(${r.title}) ` : ''}${c.t}` : r.title, m: c?.m || 0, fund: c?.fund || '', place: c?.place || [], src: isRule(r.kind) ? 'rule' : 'law', front: c?.front !== false, t: c?.t || r.title || '',
        href: `/laws/${r.law}/${r.slug}${c?.marks?.length ? `?hit=${c.marks.join('.')}&m=${c.m}` : ''}` });
    }
  }
  return { items, byKey: Object.fromEntries(items.map((i) => [i.key, i])) };
}
