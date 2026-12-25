'use client'
import Link from 'next/link'
import { useEffect } from 'react'
import { findHard, findTopics, head, KIND_LABEL, len, repeatLimit, type Kind, type Result } from '@/lib/core'
import { useApp } from './store'
import { Badge, Head, NeedCheck } from './ui'

function Words({ text }: { text: string }) {
  let p = 0; const out: React.ReactNode[] = []
  for (const h of findHard(text)) { out.push(text.slice(p, h.at), <mark className="word" key={h.at}>{h.word}</mark>); p = h.at + h.word.length }
  return <>{out}{text.slice(p)}</>
}
function Source({ r }: { r: Result }) {
  let p = 0; const out: React.ReactNode[] = []
  for (const s of r.longSentences) { out.push(<Words key={p + 'a'} text={r.body.slice(p, s.at)} />, <mark key={s.at + 'b'}><Words text={s.text} /></mark>); p = s.end }
  return <div className="source" tabIndex={0} role="region" aria-label="원문">{out}<Words text={r.body.slice(p)} /></div>
}
function Box({ kind, n, empty, children }: { kind: Kind; n: number; empty: string; children: React.ReactNode }) {
  return <section className="card" id={kind}><div className="row between" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>{KIND_LABEL[kind]}</h2><Badge kind={kind} n={n} /></div>{n ? <div>{children}</div> : <p className="muted">{empty}</p>}</section>
}
export function BodyScreen() {
  const { result: r, rules, changeRules, say } = useApp()
  useEffect(() => { const e = location.hash && document.getElementById(location.hash.slice(1)); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - 76) }, [])
  if (!r) return <><Head title="본문" line="술술 읽히는 글인가요?" art="body" sub="문장과 문단, 표현을 봐요." /><NeedCheck /></>
  const topics = findTopics(r.body, r.title.text, r.keywords, repeatLimit(r.body) + 1).filter(x => x.count > repeatLimit(r.body)).slice(0, 8)
  const skip = (w: string) => { if (rules.skip.length >= 30) return say('뺄 말은 30개까지 넣을 수 있어요'); void changeRules({ ...rules, skip: [...rules.skip, w] }); say(`‘${w}’ 빼고 다시 봤어요`) }
  return (
    <>
      <Head title="본문" line="술술 읽히는 글인가요?" art="body" sub={`${len(r.body.replace(/\s/g, '')).toLocaleString()}자(공백 제외) · 문장 ${r.sentences}개 · 문단 ${r.paragraphs}개`} />
      <div className="cols">
        <div className="stack">
          <div className="card"><dl className="kv"><dt>평균 문장</dt><dd>{r.average}자</dd><dt>가장 긴 문장</dt><dd>{r.longest}자</dd>{r.keywordCount.map(k => <div key={k.word} style={{ display: 'contents' }}><dt>“{k.word}”</dt><dd>{k.count}번</dd></div>)}</dl></div>
          <Box kind="sentence" n={r.longSentences.length} empty={`${rules.sentence}자를 넘는 문장이 없어요.`}>{r.longSentences.map(s => <div className="item" key={s.at}><p className="small"><b>{s.paragraph}문단 · {s.length}자</b></p><div className="quote">{s.cut ? <>{s.text.slice(0, s.cut.at)}<span className="slash"> / </span>{s.text.slice(s.cut.at)}</> : s.text}</div><p className="small muted mt">{s.cut ? '빗금 자리에서 두 문장으로 나누면 읽기 쉬워져요.' : '나눌 자리를 찾지 못했어요. 덜 중요한 말을 빼 보세요.'}</p></div>)}</Box>
          <Box kind="paragraph" n={r.longParagraphs.length} empty={`${rules.paragraph}줄을 넘는 문단이 없어요.`}>{r.longParagraphs.map(p => <div className="item" key={p.no}><b>{p.no}문단 · 약 {p.lines}줄</b><div className="quote">{head(p.text, 40)}…</div><p className="small muted mt">내용이 바뀌는 곳에서 줄을 바꿔 보세요. 기준은 {rules.paragraph}줄이에요.</p></div>)}</Box>
          <Box kind="repeat" n={r.repeats.length} empty="‘정말’, ‘너무’처럼 줄일 만한 말을 많이 쓰지 않았어요."><p className="small muted">빼도 뜻이 같은 말만 세요. 이 글은 {repeatLimit(r.body)}번까지 괜찮다고 봐요.</p>{r.repeats.map(x => <div className="item row between" key={x.word}><div><b>{x.word}</b> <span className="muted">{x.count}번</span><p className="small muted">일부를 빼거나 다른 말로 바꿔 보세요.</p></div><button className="btn sec sm" onClick={() => skip(x.word)}>빼고 보기</button></div>)}</Box>
          {topics.length > 0 && <div className="card"><h2>자주 나온 주제어</h2><p>{topics.map(x => `${x.word} ${x.count}번`).join(', ')}</p><p className="small muted mt">이름이나 주제어는 여러 번 나와도 자연스러워서 고칠 곳으로 세지 않아요.</p></div>}
          <Box kind="hard" n={r.hard.length} empty="목록에 있는 어려운 말이 없어요.">{r.hard.map(x => <div className="item row between" key={x.at}><span>{x.word} → <b>{x.easy}</b></span><span className="small muted">{x.paragraph}문단</span></div>)}</Box>
          <Link className="btn" href="/fix">이 글 고치기</Link>
        </div>
        <div className="card"><h2>원문에서 보기</h2><p className="small muted" style={{ marginBottom: 12 }}><mark>파란 밑줄</mark>은 긴 문장, <mark className="word">초록 칠</mark>은 어려운 말이에요.</p><Source r={r} /></div>
      </div>
    </>
  )
}
