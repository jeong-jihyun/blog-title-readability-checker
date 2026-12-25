'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { KIND_LABEL, KINDS, len, total } from '@/lib/core'
import { SAMPLE } from '@/lib/sample'
import { useApp } from './store'
import { Badge, Head, ShareButton, Steps } from './ui'

export function CheckScreen() {
  const { input, setInput, result: r, check, checkUrl, clear, url, setUrl, me } = useApp()
  const [errors, setErrors] = useState<string[]>([]), [busy, setBusy] = useState(false), [urlErrors, setUrlErrors] = useState<string[]>([]), summary = useRef<HTMLDivElement>(null)
  const set = (k: keyof typeof input) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setInput({ ...input, [k]: e.target.value })
  const read = async () => { if (busy) return; setBusy(true); setErrors([]); setUrlErrors([]); const e = await checkUrl(url); setBusy(false); setUrlErrors(e); show(e) }
  const run = () => { const e = check(); setErrors(e); setUrlErrors([]); show(e) }
  const show = (e: string[]) => {
    if (!e.length && innerWidth < 720) requestAnimationFrame(() => summary.current && scrollTo({ top: summary.current.getBoundingClientRect().top + scrollY - 76, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }
  const empty = !input.title && !input.body && !input.keywords
  return (
    <>
      <Head title="점검" line="올리기 전에 한번 비춰 보세요" art="check" sub="블로그 글 주소만 넣으면 제목과 본문을 읽어 와서 점검하고 고쳐 드려요." />
      <Steps now={0} />
      <div className="cols">
        <div className="stack">
        <form className="card stack" onSubmit={e => { e.preventDefault(); void read() }}>
          <div className="field"><label htmlFor="url">블로그 글 주소</label><input id="url" className="input" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" value={url} onChange={e => setUrl(e.target.value)} placeholder="예: blog.naver.com/아이디/글번호" /><p className="small muted mt">네이버 블로그, 티스토리, 워드프레스의 공개 글을 읽을 수 있어요.</p></div>
          {urlErrors.length > 0 && <div className="error" role="alert">{urlErrors.map(e => <p key={e}>{e}</p>)}</div>}
          <button className="btn" disabled={busy || !url.trim()}>{busy ? '글을 읽고 있어요' : '글 읽어 와서 점검하기'}</button>
        </form>
        <form className="card stack" onSubmit={e => { e.preventDefault(); run() }}>
          <div className="row between"><h2 style={{ margin: 0 }}>직접 붙여 넣기</h2>
            {empty ? <button type="button" className="btn sec sm" onClick={() => setInput(SAMPLE)}>예시 글 넣기</button> : <button type="button" className="btn sec sm" onClick={() => { clear(); setErrors([]); setUrlErrors([]) }}>모두 비우기</button>}</div>
          <div className="field"><label htmlFor="title">제목</label><input id="title" className="input" value={input.title} onChange={set('title')} autoComplete="off" placeholder="올릴 제목을 붙여 넣어 주세요" /><div className="row between small muted"><span>공백까지 셉니다</span><span>{len(input.title.trim())}자</span></div></div>
          <div className="field"><label htmlFor="keywords">핵심어 (최대 2개, 쉼표로 구분)</label><input id="keywords" className="input" value={input.keywords} onChange={set('keywords')} autoComplete="off" placeholder="예: 캠핑 의자" /></div>
          <div className="field"><label htmlFor="body">본문</label><textarea id="body" className="input" value={input.body} onChange={set('body')} placeholder="본문을 줄바꿈까지 그대로 붙여 넣어 주세요" /><div className="row between small muted"><span>100자부터 2만 자까지</span><span>{len(input.body.trim()).toLocaleString()}자</span></div></div>
          {errors.length > 0 && <div className="error" role="alert">{errors.map(e => <p key={e}>{e}</p>)}</div>}
          <button className="btn sec">붙여 넣은 글 점검하기</button>
          <p className="small muted">{me.user ? '점검한 글은 내 점검 기록에 저장되고, 거기서 다시 불러올 수 있어요.' : '작업 중인 글은 이 기기에만 보관해서 새로고침해도 남아 있어요. 로그인하면 점검 기록에 저장돼요.'}</p>
        </form>
        </div>
        <div className="stack" ref={summary}>
          {!r ? <div className="card"><p className="muted">주소를 넣거나 글을 붙여 넣으면 결과가 여기에 나와요.</p></div> : <>
            <div className="hero"><p>점검 요약</p><strong>{total(r.counts) ? `고칠 곳 ${total(r.counts)}군데` : '고칠 곳 없음'}</strong><p className="small">점수 대신 항목별로 이유와 함께 보여 드려요. 검색 순위를 보장하지 않아요.</p></div>
            <div className="card">{KINDS.map(k => <Link key={k} className="link" href={k === 'title' ? '/title' : `/body#${k}`}><span>{KIND_LABEL[k]}</span><Badge kind={k} n={r.counts[k]} /><span aria-hidden="true">›</span></Link>)}</div>
            {total(r.counts) > 0 && <Link className="btn" href="/fix">이 글 고치기</Link>}
            <ShareButton />
          </>}
        </div>
      </div>
    </>
  )
}
