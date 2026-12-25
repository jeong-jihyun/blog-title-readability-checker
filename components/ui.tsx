'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { KIND_LABEL, KINDS, total, type Counts } from '@/lib/core'
import { Art, type Scene } from './art'
import { api, useApp, useSummary } from './store'

/** 메뉴 이름, 친근한 한마디, 그림을 함께 보여 주는 화면 머리 */
export function Head({ title, line, art, sub, back }: { title: string; line: string; art: Scene; sub: React.ReactNode; back?: [string, string] }) {
  return <div className="head">{back && <Link className="btn sec sm" href={back[0]}>← {back[1]}</Link>}<div className="banner"><div><h1><span className="tag">{title}</span> <span className="line">{line}</span></h1><p className="muted">{sub}</p></div><Art name={art} /></div></div>
}
const STEPS = ['점검', '고치기', '확인하고 복사']
export const Steps = ({ now }: { now: number }) => <ol className="steps">{STEPS.map((s, i) => <li key={s} aria-current={i === now ? 'step' : undefined}><span>{i + 1}</span>{s}</li>)}</ol>
export const NeedCheck = () => !useApp().ready ? null : <div className="card stack narrow center"><Art name="empty" className="art mid-art" /><p>아직 비춰 볼 글이 없어요.</p><Link className="btn" href="/">점검하러 가기</Link></div>
export const Badge = ({ kind, n }: { kind: keyof Counts; n: number }) => <span className={`tag ${n ? kind : 'fine'}`}>{n ? `${n}군데` : '없음'}</span>

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} onClose={onClose}>{open && <div className="stack">{children}</div>}</dialog>
}

export function ShareButton() {
  const { me, copy, say } = useApp(), counts = useSummary()
  const [open, setOpen] = useState(false), [link, setLink] = useState<{ token: string; key: string } | null>(null), [busy, setBusy] = useState(false)
  if (!counts) return null
  const text = `제목거울 점검 요약\n고칠 곳 ${total(counts)}군데\n` + KINDS.map(k => `${KIND_LABEL[k]} ${counts[k]}`).join('\n')
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f() } catch (e) { say((e as Error).message) } setBusy(false) }
  const url = link ? `${location.origin}/s/${link.token}` : ''
  return (
    <>
      <button className="btn sec" onClick={() => { setLink(null); setOpen(true) }}>결과 요약 공유</button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <h2>결과 요약 공유</h2><p>제목과 본문은 빼고 아래 내용만 보내요.</p><div className="quote lines">{text}</div>
        {link ? <><p className="info">{url}<br />30일 동안 볼 수 있어요. 이 창을 닫으면 링크를 지울 수 없어요.</p><button className="btn" onClick={() => copy(url, '링크를 복사했어요')}>링크 복사</button><button className="btn sec danger" disabled={busy} onClick={() => run(async () => { await api('/api/share', 'DELETE', link); setLink(null); say('링크를 지웠어요') })}>링크 지우기</button></>
          : <>{me.storage && <button className="btn" disabled={busy} onClick={() => run(async () => setLink(await api('/api/share', 'POST', { counts })))}>공유 링크 만들기</button>}<button className={`btn ${me.storage ? 'sec' : ''}`} onClick={() => copy(text, '요약을 복사했어요')}>요약 글 복사</button></>}
        <button className="btn sec" onClick={() => setOpen(false)}>닫기</button>
      </Dialog>
    </>
  )
}
