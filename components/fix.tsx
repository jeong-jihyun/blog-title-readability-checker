'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { pickTargets } from '@/lib/ai'
import { head, KIND_LABEL, KINDS, len, total } from '@/lib/core'
import { useApp } from './store'
import { Head, NeedCheck, ShareButton, Steps } from './ui'

function AiCard() {
  const { result, rules, ai, aiFix, newTitle, setNewTitle, me } = useApp(), r = result!, n = pickTargets(r).length
  if (!me.ai || (!n && !r.counts.title)) return null
  const jobs = [n && `문장 ${n}개`, r.counts.title && '제목'].filter(Boolean).join('와 '), made = ai.fixes.length > 0 || ai.titles.length > 0
  return (
    <div className="card stack">
      <h2 style={{ margin: 0 }}>AI로 고치기</h2>
      <p>긴 문장을 나누고 ‘정말’처럼 자주 쓴 말을 줄여요. 이름과 전문 용어는 바꾸지 않아요. 고칠 곳: {jobs}</p>
      {ai.titles.length > 0 && <fieldset className="choices"><legend>새 제목 고르기</legend>{[...ai.titles, ''].map(t => <label className="pick" key={t}><input type="radio" name="new-title" checked={newTitle === t} onChange={() => setNewTitle(t)} /><div>{t || r.title.text}<p className="small muted">{t ? `${len(t)}자 · 새 제목` : `${r.title.length}자 · 지금 제목 그대로`}</p></div></label>)}</fieldset>}
      {ai.note && <p className="info" role="status">{ai.note} 아래에서 읽어 보고 뺄 것은 체크를 풀어 주세요.</p>}
      {ai.error && <div className="error" role="alert"><p>{ai.error}</p>{made && <p>여기까지 고친 것은 그대로 쓸 수 있어요.</p>}</div>}
      <button className={`btn ${made ? 'sec' : ''}`} disabled={!!ai.step} onClick={() => void aiFix()}>{ai.step ? `고치고 있어요 (${ai.step[0]}/${ai.step[1]})` : made || ai.note ? 'AI로 다시 고치기' : 'AI로 고치기'}</button>
      <p className="small muted">누르면 고칠 문장과 제목, 글 앞부분이 구글 Gemini로 보내져요. 무료 방식이라 구글이 서비스 개선에 쓸 수 있고 사람이 볼 수도 있으니, 개인정보가 있는 글에는 쓰지 마세요.</p>
    </div>
  )
}
export function FixScreen() {
  const { result: r, fixes, ai, off, setOff, applyPicked, newTitle, me, say } = useApp(), router = useRouter()
  if (!r) return <><Head title="고치기" line="조금만 다듬어 볼까요?" art="fix" sub="점검한 글을 고쳐요." /><NeedCheck /></>
  const n = fixes.filter((_, i) => !off.has(i)).length + (newTitle ? 1 : 0)
  const toggle = (i: number) => { const s = new Set(off); s.has(i) ? s.delete(i) : s.add(i); setOff(s) }
  const go = <button className="btn" disabled={!n || !!ai.step} onClick={() => { const e = applyPicked(); e.length ? say(e[0]) : router.push('/recheck') }}>{ai.step ? 'AI가 고치는 동안 기다려 주세요' : `고른 ${n}개로 글 고치기`}</button>
  return (
    <>
      <Head title="고치기" line="조금만 다듬어 볼까요?" art="fix" sub="원래 글은 그대로 두고, 고른 것만 새 글에 넣어요." back={['/', '점검']} />
      <Steps now={1} />
      <div className="stack">
        <AiCard />
        {fixes.length > 5 && go}
        {fixes.length ? <div className="card">{fixes.map((f, i) => <label className="pick item" key={`${f.at}${f.lines ?? ''}`}><input type="checkbox" checked={!off.has(i)} disabled={!!ai.step} onChange={() => toggle(i)} /><div><div className="row wrap">{f.kinds.map(k => <span key={k} className={`tag ${k}`}>{KIND_LABEL[k]}</span>)}{f.ai && <span className="tag fine">AI</span>}</div><div className="cols"><div className="quote"><span className="small muted">원래 글</span><br />{f.from}</div><div className={`quote new ${f.lines ? 'lines' : ''}`}><span className="small muted">고친 글</span><br />{f.to}</div></div></div></label>)}</div>
          : <div className="card">{me.ai ? '규칙으로 바로 고칠 곳은 없어요. 위에서 AI로 고칠 수 있어요.' : '자동으로 고칠 곳이 없어요.'}</div>}
        {go}
        <p className="info">올리기 전에 뜻과 말투가 맞는지 꼭 읽어 보세요.</p>
      </div>
    </>
  )
}
export function RecheckScreen() {
  const { result: r, first, draft, setDraft, after: a, applied, rules, me, recheck, goOn, copy, say } = useApp(), router = useRouter(), [errors, setErrors] = useState<string[]>([])
  if (!r) return <><Head title="확인하고 복사" line="다듬은 글을 확인해 보세요" art="copy" sub="고친 글을 확인하고 복사해요." /><NeedCheck /></>
  if (!draft || !a) return <><Head title="확인하고 복사" line="다듬은 글을 확인해 보세요" art="copy" sub="고친 글을 확인하고 복사해요." back={['/fix', '고치기']} /><Steps now={2} /><div className="card stack narrow"><p>고칠 것을 고르면 새 글을 만들어 드려요.</p><button className="btn" onClick={() => router.push('/fix')}>고치러 가기</button><button className="btn sec" onClick={() => recheck({ title: r.title.text, body: r.body })}>직접 고치기</button></div></>
  const was = first ?? r.counts, same = draft.body === a.body && draft.title.trim() === a.title.text, left = total(a.counts)
  const max = Math.max(1, ...KINDS.flatMap(k => [was[k], a.counts[k]])), more = left > 0 && same && (a.fixes.length > 0 || (me.ai && (pickTargets(a).length > 0 || a.counts.title > 0)))
  return (
    <>
      <Head title="확인하고 복사" line="다듬은 글을 확인해 보세요" art="copy" sub="고친 글을 읽어 보고 블로그에 붙여 넣으세요." back={['/fix', '고치기']} />
      <Steps now={2} />
      <div className="cols">
        <form className="card stack" onSubmit={e => { e.preventDefault(); const x = recheck(draft); setErrors(x); if (!x.length) say('다시 점검했어요') }}>
          <p className="info" role="status">{applied > 0 && `${applied}개를 고쳤어요. `}{left ? `아직 ${left}군데가 남았어요.` : '남은 곳이 없어요.'}</p>
          <div className="field"><label htmlFor="new-title">고친 제목</label><input id="new-title" className="input" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="new-body">고친 본문</label><textarea id="new-body" className="input" value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} /></div>
          {errors.length > 0 && <div className="error" role="alert">{errors.map(e => <p key={e}>{e}</p>)}</div>}
          {!same && <button className="btn">직접 고친 글 다시 점검하기</button>}
          <button type="button" className={`btn ${same ? '' : 'sec'}`} onClick={() => copy(`${draft.title}\n\n${draft.body}`, '고친 글을 복사했어요')}>고친 글 복사</button>
          {more && <button type="button" className="btn sec" onClick={() => { goOn(); router.push('/fix') }}>남은 {left}군데 이어서 고치기</button>}
        </form>
        <div className="stack">
          <div className="hero"><p>고칠 곳</p><strong>{total(was)}군데 → {left}군데</strong><p className="small">{left ? '남은 곳을 모두 고치지 않아도 괜찮아요. 읽어 보고 어색한 곳만 고쳐도 돼요.' : '이제 복사해서 블로그에 붙여 넣으세요.'}</p></div>
          <div className="card">{KINDS.map(k => <div className="compare" key={k}><b>{KIND_LABEL[k]}</b><span>{was[k]} → {a.counts[k]}</span><div className="bar" aria-hidden="true"><i style={{ width: `${(was[k] / max) * 100}%` }} /><i style={{ width: `${(a.counts[k] / max) * 100}%` }} /></div></div>)}</div>
          {left > 0 && <div className="card"><h2>남은 곳</h2>
            {a.counts.title > 0 && <p className="item small"><b>제목</b><br />{a.title.size !== '알맞음' ? `지금 ${a.title.length}자로 ${a.title.size === '짧음' ? '짧아요' : '길어요'}. ${rules.min}~${rules.max}자로 맞춰 주세요.` : '핵심어를 제목 앞쪽에 넣어 주세요.'}</p>}
            {a.repeats.length > 0 && <p className="item small"><b>반복 표현</b><br />{a.repeats.map(x => `${x.word} ${x.count}번`).join(', ')}</p>}
            {a.hard.length > 0 && <p className="item small"><b>어려운 말</b><br />{[...new Set(a.hard.map(h => `${h.word} → ${h.easy}`))].join(', ')}</p>}
            {a.longParagraphs.map(p => <p className="item small" key={p.no}><b>긴 문단 {p.lines}줄</b><br />{head(p.text, 60)}…</p>)}
            {a.longSentences.length > 0 && <details className="item small"><summary><b>긴 문장 {a.longSentences.length}개</b> <span className="muted">눌러서 보기</span></summary>{a.longSentences.map(s => <p className="quote" key={s.at}>{s.text} <span className="muted">({s.length}자)</span></p>)}</details>}
          </div>}
          <ShareButton />
        </div>
      </div>
    </>
  )
}
