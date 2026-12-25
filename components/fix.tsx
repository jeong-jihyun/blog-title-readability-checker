'use client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState } from 'react'
import { KIND_LABEL, KINDS, total } from '@/lib/core'
import { useApp } from './store'
import { Head, NeedCheck, ShareButton } from './ui'

export function FixScreen() {
  const { result: r, off, setOff, applyPicked, copy, say } = useApp(), router = useRouter()
  if (!r) return <><Head title="고친 예 고르기" sub="점검한 글에서 고친 예를 보여 드려요." /><NeedCheck /></>
  const picked = r.fixes.filter((_, i) => !off.has(i))
  const toggle = (i: number) => { const n = new Set(off); n.has(i) ? n.delete(i) : n.add(i); setOff(n) }
  return (
    <>
      <Head title="고친 예 고르기" sub="원래 글은 그대로 두고, 고른 것만 새 글에 넣어요." back={['/body', '본문 점검']} />
      {!r.fixes.length ? <div className="card narrow">보여 드릴 고친 예가 없어요.</div> : <div className="stack">
        <div className="card">{r.fixes.map((f, i) => <label className="pick item" key={f.at}><input type="checkbox" checked={!off.has(i)} onChange={() => toggle(i)} /><div><div className="row">{f.kinds.map(k => <span key={k} className={`tag ${k}`}>{KIND_LABEL[k]}</span>)}</div><div className="cols"><div className="quote"><span className="small muted">원래 문장</span><br />{f.from}</div><div className="quote new"><span className="small muted">고친 예</span><br />{f.to}</div></div></div></label>)}</div>
        <button className="btn" disabled={!picked.length} onClick={() => { const e = applyPicked(); e.length ? say(e[0]) : router.push('/recheck') }}>고른 {picked.length}개를 넣어 새 글 만들기</button>
        <button className="btn sec" disabled={!picked.length} onClick={() => copy(picked.map(f => f.to).join('\n'), '고른 문장을 복사했어요')}>고른 문장만 복사</button>
        <p className="info">정해진 규칙으로 만든 예시예요. 말투와 뜻이 맞는지 꼭 읽어 보세요. 반복 표현과 긴 문단은 직접 고쳐 주세요.</p>
      </div>}
    </>
  )
}
export function RecheckScreen() {
  const { result: r, draft, setDraft, after: a, recheck, copy, say } = useApp(), [errors, setErrors] = useState<string[]>([])
  if (!r) return <><Head title="다시 점검" sub="고친 뒤 무엇이 줄었는지 비교해요." /><NeedCheck /></>
  if (!draft || !a) return <><Head title="다시 점검" sub="고친 뒤 무엇이 줄었는지 비교해요." back={['/fix', '고친 예']} /><div className="card stack narrow"><p>새 글을 만들면 처음 글과 비교해 드려요.</p>{r.fixes.length > 0 && <Link className="btn" href="/fix">고친 예 고르기</Link>}<button className={`btn ${r.fixes.length ? 'sec' : ''}`} onClick={() => recheck({ title: r.title.text, body: r.body })}>직접 고쳐서 비교하기</button></div></>
  const max = Math.max(1, ...KINDS.flatMap(k => [r.counts[k], a.counts[k]])), done = r.fixes.filter(f => !a.body.includes(f.from))
  return (
    <>
      <Head title="다시 점검" sub="새 글을 더 고친 뒤 다시 점검해 보세요. 점검 횟수는 줄지 않아요." back={['/fix', '고친 예']} />
      <div className="cols">
        <form className="card stack" onSubmit={e => { e.preventDefault(); const x = recheck(draft); setErrors(x); if (!x.length) say('다시 점검했어요') }}>
          <div className="field"><label htmlFor="new-title">새 제목</label><input id="new-title" className="input" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="new-body">새 본문</label><textarea id="new-body" className="input" value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} /></div>
          {errors.length > 0 && <div className="error" role="alert">{errors.map(e => <p key={e}>{e}</p>)}</div>}
          <button className="btn">다시 점검하기</button><button type="button" className="btn sec" onClick={() => copy(`${draft.title}\n\n${draft.body}`, '새 글을 복사했어요')}>새 글 복사</button>
        </form>
        <div className="stack">
          <div className="hero"><p>고칠 곳</p><strong>{total(r.counts)}군데 → {total(a.counts)}군데</strong><p className="small">옅은 하늘색 막대가 처음, 초록·파랑 막대가 지금이에요.</p></div>
          <div className="card">{KINDS.map(k => <div className="compare" key={k}><b>{KIND_LABEL[k]}</b><span>{r.counts[k]} → {a.counts[k]}</span><div className="bar" aria-hidden="true"><i style={{ width: `${(r.counts[k] / max) * 100}%` }} /><i style={{ width: `${(a.counts[k] / max) * 100}%` }} /></div></div>)}</div>
          {done.length > 0 && <div className="card"><h2>고친 곳</h2>{done.map(f => <p className="item small" key={f.at}><mark className="done">{f.from}</mark></p>)}</div>}
          <ShareButton />
        </div>
      </div>
    </>
  )
}
