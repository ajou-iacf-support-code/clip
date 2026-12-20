// 근거 목록 만들기: 법령 조문은 번호(1, 2, 3…), 업무팁은 알파벳(A, B, C…)
import { getRefs } from '@/lib/laws';
import { tips } from '@/content/tips';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const isRule = (kind) => /교내|학칙|아주대/.test(kind || '');

// keys: ['travel/16', 'tip:trip-receipt', …] → { items, byKey }
export async function buildRefs(keys) {
  const uniq = [...new Set(keys)];
  const arts = await getRefs(uniq);
  const items = [];
  let n = 0, a = 0;
  for (const k of uniq) {
    if (k.startsWith('tip:')) {
      const t = tips.find((x) => x.id === k.slice(4));
      if (!t) continue;
      items.push({ key: k, group: 'tip', badge: ALPHA[a++] ?? '+', label: `팁 ${ALPHA[a - 1]}`, kind: t.kind === '팁' ? '업무팁' : t.kind, title: t.title, sub: t.body, href: null });
    } else {
      const r = arts[k];
      if (!r) continue;
      n += 1;
      items.push({ key: k, group: isRule(r.kind) ? 'rule' : 'law', badge: String(n), label: `${isRule(r.kind) ? '규정' : '법령'} ${n}`,
        kind: isRule(r.kind) ? '교내 규정' : '법령', title: `${r.short} ${r.no}`, sub: r.title, href: `/laws/${r.law}/${r.slug}` });
    }
  }
  return { items, byKey: Object.fromEntries(items.map((i) => [i.key, i])) };
}
