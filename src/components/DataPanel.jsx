import { useRef, useState } from 'react'
import { statusMeta } from '../lib/status.js'

// 데이터 현황·갱신 안내 모달.
// 이 앱은 정적 사이트라 브라우저에서 ETL을 실행할 수 없다(API 키·Node 필요).
// 따라서 '갱신 버튼'이 아니라 현재 상태를 보여주고 갱신 방법을 안내한다.
export default function DataPanel({ indicators, snapshot, onClose }) {
  const refMonth = (snapshot?.generatedAt || '').slice(0, 7)
  const rows = indicators.nodes
    .filter((n) => n.kind === 'series')
    .map((n) => {
      const series = snapshot?.series?.[n.id] || {}
      const arr = series['전국'] || Object.values(series)[0] || []
      const latest = arr.length ? arr[arr.length - 1].date : null
      return {
        node: n,
        latest,
        status: snapshot?.status?.[n.id] || 'mock',
        behind: latest && refMonth ? monthsBetween(latest, refMonth) : null,
        note: snapshot?.notes?.[n.id],
      }
    })

  // 수동 입력 지표는 사용자가 직접 갱신해야 하므로 따로 모은다.
  const autoRows = rows.filter((r) => r.status === 'live' || r.status === 'derived')
  const handRows = rows.filter((r) => r.status === 'manual' || r.status === 'unavailable')

  return (
    <div className="absolute inset-0 z-30 flex items-start justify-center bg-slate-900/40 p-4 md:p-8" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">데이터 현황</h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              스냅샷 기준일 <b className="font-semibold text-slate-700">{snapshot?.generatedAt || '—'}</b>
              {' · '}자동 수집 {autoRows.length}종 · 수동 {handRows.length}종
            </p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="닫기">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <Group title="자동 수집 (API)" hint="npm run refresh 실행 시 자동 갱신됩니다.">
            {autoRows.map((r) => <Row key={r.node.id} {...r} />)}
          </Group>

          <Group title="수동 입력" hint="공개 API가 없어 CSV를 직접 채워야 합니다.">
            {handRows.map((r) => <Row key={r.node.id} {...r} showBehind />)}
          </Group>

          <div className="mt-5 rounded border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1.5 text-sm font-semibold text-slate-700">갱신하는 법</div>
            <p className="mb-2 text-[13px] leading-relaxed text-slate-600">
              이 페이지는 정적 사이트라 브라우저에서 직접 수집할 수 없습니다(API 키가 필요).
              내려받은 저장소에서 아래를 실행한 뒤 <code className="rounded bg-white px-1 text-[12px]">snapshot.json</code>을
              커밋·푸시하면 약 1분 뒤 사이트에 반영됩니다.
            </p>
            <CmdRow cmd="npm run refresh" />
            <CmdRow cmd='git add public/data/snapshot.json && git commit -m "data: 갱신" && git push' />
            <p className="mt-2 text-[12px] text-slate-500">
              시계열 축은 실행한 달을 기준으로 자동으로 이동합니다 — 별도 설정이 필요 없습니다.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Group({ title, hint, children }) {
  return (
    <div className="mb-4">
      <div className="mb-1 flex items-baseline gap-2">
        <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
        <span className="text-[12px] text-slate-400">{hint}</span>
      </div>
      <div className="divide-y divide-slate-100 rounded border border-slate-200">{children}</div>
    </div>
  )
}

function Row({ node, latest, status, behind, note, showBehind }) {
  const sm = statusMeta(status)
  // 지표마다 발표 지연이 달라(거래량은 원래 1~2개월 후행) 자동 수집분은 지연을 강조하지 않는다.
  const stale = showBehind && behind != null && behind >= 2
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-[13px]">
      <span className="rounded px-1 py-0.5 text-[10px] font-bold" style={{ background: sm.bg, color: sm.color }}>
        {sm.short}
      </span>
      <span className="flex-1 truncate text-slate-700" title={note || undefined}>{node.label}</span>
      <span className="tabular-nums text-slate-500">{latest || '데이터 없음'}</span>
      {showBehind && behind != null && (
        <span className={`w-16 text-right text-[12px] ${stale ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
          {behind === 0 ? '최신' : `${behind}개월 전`}
        </span>
      )}
    </div>
  )
}

function CmdRow({ cmd }) {
  const codeRef = useRef(null)
  const [state, setState] = useState(null) // null | 'copied' | 'selected'

  // 클립보드는 권한·포커스 문제로 실패할 수 있다(예: 문서가 포커스를 잃은 상태).
  // 그때 아무 반응이 없으면 버튼이 고장난 것처럼 보이므로,
  // 실패 시 명령어를 선택 상태로 만들어 Ctrl+C로 복사할 수 있게 한다.
  const handle = async () => {
    try {
      await navigator.clipboard.writeText(cmd)
      setState('copied')
    } catch {
      const el = codeRef.current
      if (el) {
        const range = document.createRange()
        range.selectNodeContents(el)
        const sel = window.getSelection()
        sel.removeAllRanges()
        sel.addRange(range)
      }
      setState('selected')
    }
    setTimeout(() => setState(null), 2200)
  }

  return (
    <div className="mb-1.5 flex items-center gap-2">
      <code ref={codeRef} className="flex-1 overflow-x-auto whitespace-nowrap rounded border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-700">
        {cmd}
      </code>
      <button
        onClick={handle}
        className="w-[68px] shrink-0 rounded border border-slate-300 px-2 py-1 text-[12px] text-slate-600 hover:bg-white"
      >
        {state === 'copied' ? '복사됨' : state === 'selected' ? 'Ctrl+C' : '복사'}
      </button>
    </div>
  )
}

// 'YYYY-MM' 두 값의 개월 차 (미래면 0).
function monthsBetween(from, to) {
  const [y1, m1] = from.split('-').map(Number)
  const [y2, m2] = to.split('-').map(Number)
  return Math.max(0, (y2 * 12 + m2) - (y1 * 12 + m1))
}
