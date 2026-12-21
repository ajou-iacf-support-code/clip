'use client';

// 검색창: 한글 입력 중에도 엔터 한 번으로 바로 검색합니다.
// (한글은 글자를 조합하는 중이라 브라우저가 첫 엔터를 '글자 확정'으로만 처리하는 경우가 있음)
export default function SearchInput(props) {
  const onKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    const composing = e.nativeEvent.isComposing || e.keyCode === 229;
    if (!composing) return; // 일반 엔터는 브라우저가 알아서 검색 실행
    const form = e.currentTarget.form;
    const input = e.currentTarget;
    e.preventDefault();
    setTimeout(() => {
      if (form && input.value.trim()) form.requestSubmit();
    }, 0);
  };
  return <input {...props} onKeyDown={onKeyDown} autoComplete="off" enterKeyHint="search" />;
}
