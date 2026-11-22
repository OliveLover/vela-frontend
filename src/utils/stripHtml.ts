// 리치 텍스트(HTML) 본문에서 태그를 걷어낸 일반 텍스트만 뽑아냄 — 목록/미리보기처럼 전체
// 서식이 필요 없는 자리에 짧은 발췌문을 보여줄 때 씀
export function stripHtml(html: string): string {
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.textContent ?? '').trim()
}
