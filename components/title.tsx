'use client'
import { useState } from 'react'
import { checkTitle, head, TITLE_CUT, type Position } from '@/lib/core'
import { useApp } from './store'
import { Head, NeedCheck } from './ui'

const good = (p: Position) => p === '앞쪽' || p === '가운데'
const HINT: Record<Position, string> = { 앞쪽: '잘 보이는 자리에 있어요.', 가운데: '잘 보이는 자리에 있어요.', 끝쪽: '앞쪽으로 옮기면 눈에 먼저 들어와요.', 없음: '제목에 핵심어가 없어요. 필요하면 넣어 보세요.' }

export function TitleScreen() {
  const { result, rules, blog, candidates, setCandidates } = useApp(), [text, setText] = useState('')
  if (!result) return <><Head title="제목" line="한눈에 들어오는 제목인가요?" art="title" sub="제목 길이와 핵심어 위치를 봐요." /><NeedCheck /></>
  const t = result.title, shown = head(t.text, TITLE_CUT), rest = t.text.slice(shown.length)
  const add = () => { const v = text.trim(); if (v) { setCandidates([...candidates, v].slice(-10)); setText('') } }
  return (
    <>
      <Head title="제목" line="한눈에 들어오는 제목인가요?" art="title" sub={t.text} />
      <div className="cols">
        <div className="stack">
          <div className="card">
            <div className="item"><div className="row between"><b>글자 수</b><span className={`tag ${t.size === '알맞음' ? 'fine' : 'warn'}`}>{t.length}자 · {t.size}</span></div><p className="small muted">{t.size === '긺' ? `기준은 ${rules.min}~${rules.max}자예요. ${t.length - rules.max}자쯤 줄이면 기준 안에 들어와요.` : t.size === '짧음' ? `기준은 ${rules.min}~${rules.max}자예요. 어떤 글인지 알려 주는 말을 더해 보세요.` : '기준 안에 있어요.'}</p></div>
            {t.keywords.map(k => <div className="item" key={k.word}><div className="row between"><b>핵심어 “{k.word}”</b><span className={`tag ${good(k.position) ? 'fine' : 'warn'}`}>{k.position}</span></div><p className="small muted">{HINT[k.position]}</p></div>)}
            {!t.keywords.length && <div className="item"><b>핵심어</b><p className="small muted">점검 화면에서 핵심어를 넣으면 위치를 알려 드려요.</p></div>}
            <div className="item row between"><b>숫자 · 괄호</b><span className="small">{t.hasNumber ? '숫자 있음' : '숫자 없음'} · {t.hasBracket ? '괄호 있음' : '괄호 없음'}</span></div>
          </div>
          <div className="card"><h2>모바일 검색 결과 미리보기</h2><div className="serp"><p className="small muted">{blog}</p><b>{shown}{rest && <s>{rest}</s>}</b></div><p className="small muted mt">{rest && `${TITLE_CUT}자 뒤가 잘릴 수 있어요. `}예상이며, 휴대폰과 앱에 따라 달라요.</p></div>
        </div>
        <div className="card"><h2>제목 후보 비교</h2>
          {[t.text, ...candidates].map((c, i) => { const x = checkTitle(c, result.keywords, rules); return (
            <div className="item" key={i}><div className="row between top-align"><b>{c}</b>{i ? <button className="btn sec sm" aria-label={`${c} 후보 지우기`} onClick={() => setCandidates(candidates.filter((_, j) => j !== i - 1))}>지우기</button> : <span className="tag fine">지금 제목</span>}</div>
              <div className="row wrap mt"><span className={`tag ${x.size === '알맞음' ? 'fine' : 'warn'}`}>{x.length}자 · {x.size}</span>{x.keywords.map(k => <span key={k.word} className={`tag ${good(k.position) ? 'fine' : 'warn'}`}>{x.keywords.length > 1 ? k.word : '핵심어'} {k.position}</span>)}<span className={`tag ${x.cut ? 'warn' : 'fine'}`}>{x.cut ? '잘릴 수 있음' : '다 보임'}</span></div></div>) })}
          <form className="field item" onSubmit={e => { e.preventDefault(); add() }}><label htmlFor="candidate">새 후보</label><input id="candidate" className="input" maxLength={100} value={text} onChange={e => setText(e.target.value)} autoComplete="off" placeholder="비교할 제목을 적어 주세요" /><button className="btn sec mt">후보 추가</button></form>
        </div>
      </div>
    </>
  )
}
