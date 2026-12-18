// 검색어를 노란색으로 표시합니다.
export default function Highlight({ text, terms }) {
  const list = (terms || []).filter(Boolean);
  if (!list.length) return text;
  const re = new RegExp('(' + list.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return String(text).split(re).map((part, i) =>
    i % 2 === 1 ? <mark key={i}>{part}</mark> : part
  );
}
