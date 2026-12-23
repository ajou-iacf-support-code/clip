// 조문 본문을 항·호·목으로 나누기 (화면과 서버가 같이 씀)
const C = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const MID = new RegExp(`(?<=[.\\s\\]>)])([${C}])`, 'g'); // 한 줄에 이어 붙은 항도 나눔

// → [{ at: '제2항 제3호', t: '원문' }]  (항·호가 없는 줄은 at: '')
export function splitBody(body) {
  const out = [];
  let hang = '', ho = '';
  for (const raw of String(body ?? '').replace(MID, '\n$1').split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    let m, mok = '';
    const c = C.indexOf(l[0]);
    if (c >= 0) { hang = `제${c + 1}항`; ho = ''; }
    else if ((m = l.match(/^(\d{1,2})(?:의(\d+))?\.\s*(?!\d)/))) ho = `제${m[1]}호${m[2] ? `의${m[2]}` : ''}`;
    else if ((m = l.match(/^([가-하])\.\s/))) mok = `${m[1]}목`;
    out.push({ at: [hang, ho, mok].filter(Boolean).join(' '), t: l });
  }
  return out;
}

// 표가 글자로 풀린 줄, 삭제된 항, 너무 짧은 줄은 안내에 쓰지 않음
export const usable = (t) => t.length >= 12 && (t.match(/[○●□■◯]/g) || []).length < 4 && !/^\S{0,4}\s*삭제/.test(t);

// 앞 번호와 개정 표시를 뗀 문장
export const plain = (t) => String(t).replace(new RegExp(`^([${C}]|\\d{1,2}(의\\d+)?\\.|[가-하]\\.)\\s*`), '')
  .replace(/<[^<>]*(개정|신설)[^<>]*>|\((개정|신설|전문개정)[^()]*\)|\[(본조신설|전문개정|제목개정)[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();

// 찾는 말이 보이도록 잘라서 보여 주기
export function snippet(t, words, max = 80) {
  const s = plain(t);
  if (s.length <= max) return s;
  const low = s.toLowerCase();
  const at = Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0), Infinity);
  if (!Number.isFinite(at) || at < max - 15) return s.slice(0, max).trim() + '…';
  const from = Math.max(0, at - 25);
  return '…' + s.slice(from, from + max).trim() + (from + max < s.length ? '…' : '');
}
