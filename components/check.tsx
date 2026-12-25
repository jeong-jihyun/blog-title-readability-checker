'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { KIND_LABEL, KINDS, len, total } from '@/lib/core'
import { SAMPLE } from '@/lib/sample'
import { useApp } from './store'
import { Ad, Badge, Head, ShareButton } from './ui'

export function CheckScreen() {
  const { input, setInput, result: r, left, pro, check, clear } = useApp()
  const [errors, setErrors] = useState<string[]>([]), summary = useRef<HTMLDivElement>(null)
  const set = (k: keyof typeof input) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setInput({ ...input, [k]: e.target.value })
  const run = () => {
    const e = check(); setErrors(e)
    if (!e.length && innerWidth < 720) requestAnimationFrame(() => summary.current && scrollTo({ top: summary.current.getBoundingClientRect().top + scrollY - 76, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }
  const empty = !input.title && !input.body && !input.keywords
  return (
    <>
      <Head title="점검" sub="올리기 전에 제목과 문장을 한 번 비춰 보세요." />
      <div className="cols">
        <form className="card stack" onSubmit={e => { e.preventDefault(); run() }}>
          <div className="row between"><span className="small muted">{pro ? '구독 체험 중 · 횟수 제한 없음' : `오늘 남은 무료 점검 ${left}회`}</span>
            {empty ? <button type="button" className="btn sec sm" onClick={() => setInput(SAMPLE)}>예시 글 넣기</button> : <button type="button" className="btn sec sm" onClick={() => { clear(); setErrors([]) }}>모두 비우기</button>}</div>
          <div className="field"><label htmlFor="title">제목</label><input id="title" className="input" value={input.title} onChange={set('title')} autoComplete="off" placeholder="올릴 제목을 붙여 넣어 주세요" /><div className="row between small muted"><span>공백까지 셉니다</span><span>{len(input.title.trim())}자</span></div></div>
          <div className="field"><label htmlFor="keywords">핵심어 (최대 2개, 쉼표로 구분)</label><input id="keywords" className="input" value={input.keywords} onChange={set('keywords')} autoComplete="off" placeholder="예: 캠핑 의자" /></div>
          <div className="field"><label htmlFor="body">본문</label><textarea id="body" className="input" value={input.body} onChange={set('body')} placeholder="본문을 줄바꿈까지 그대로 붙여 넣어 주세요" /><div className="row between small muted"><span>100자부터 2만 자까지</span><span>{len(input.body.trim()).toLocaleString()}자</span></div></div>
          {errors.length > 0 && <div className="error" role="alert">{errors.map(e => <p key={e}>{e}</p>)}</div>}
          <button className="btn">점검하기</button>
          <p className="small muted">글은 지금 쓰는 기기 안에서만 점검하고, 서버로 보내지 않아요.</p>
        </form>
        <div className="stack" ref={summary}>
          {!r ? <div className="card"><p className="muted">제목과 본문을 붙여 넣으면 점검해 드려요.</p></div> : <>
            <div className="hero"><p>점검 요약</p><strong>{total(r.counts) ? `고칠 곳 ${total(r.counts)}군데` : '고칠 곳 없음'}</strong><p className="small">점수 대신 항목별로 이유와 함께 보여 드려요. 검색 순위를 보장하지 않아요.</p></div>
            <div className="card">{KINDS.map(k => <Link key={k} className="link" href={k === 'title' ? '/title' : `/body#${k}`}><span>{KIND_LABEL[k]}</span><Badge kind={k} n={r.counts[k]} /><span aria-hidden="true">›</span></Link>)}</div>
            {r.fixes.length > 0 && <Link className="btn" href="/fix">고친 예 보기 ({r.fixes.length}개)</Link>}
            <ShareButton />
          </>}
          <Ad />
        </div>
      </div>
    </>
  )
}
