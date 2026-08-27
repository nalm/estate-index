// 월 범위 유틸. 스냅샷 시계열의 공통 x축을 만든다.

// end(포함)로부터 count개월치 'YYYY-MM' 배열 (오름차순).
export function monthRange(endYear, endMonth1, count) {
  const out = []
  let y = endYear
  let m = endMonth1 - 1 // 0-index
  for (let i = 0; i < count; i++) {
    out.unshift(`${y}-${String(m + 1).padStart(2, '0')}`)
    m -= 1
    if (m < 0) { m = 11; y -= 1 }
  }
  return out
}

// 'YYYY-MM' → 'YYYYMM' (ECOS/KOSIS/REB 공통 period 포맷)
export const toYYYYMM = (ym) => ym.replace('-', '')
export const fromYYYYMM = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}`

// 최근 5년(60개월) 기본 범위 — 실행 시점의 당월까지.
// 하드코딩하면 시간이 지나도 축이 고정돼 새 달 데이터가 들어올 자리가 없다.
// 당월은 대부분 아직 미발표라 비어 있지만, 발표되는 즉시 다음 refresh에 채워진다.
export function defaultMonths(count = 60, now = new Date()) {
  return monthRange(now.getFullYear(), now.getMonth() + 1, count)
}
