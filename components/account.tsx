'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { DEFAULT_RULES, KIND_LABEL, KINDS, total, validateRules, type Counts, type Rules } from '@/lib/core'
import { api, BLOGS, FREE_PER_DAY, useApp } from './store'
import { Dialog, Head } from './ui'

const NAMES: Record<string, string> = { kakao: '카카오', naver: '네이버', google: '구글' }
function LoginButtons() {
  const { me, stash } = useApp()
  if (!me.loaded) return <p className="muted">확인하고 있어요.</p>
  if (!me.providers.length) return <p className="info">로그인과 기록 저장은 준비하고 있어요. 점검은 로그인 없이 모두 쓸 수 있어요.</p>
  return <div className="stack">{['kakao', 'naver', 'google'].filter(p => me.providers.includes(p)).map(p => <a key={p} className={`btn ${p}`} href={`/api/auth/${p}`} onClick={stash}>{NAMES[p]}로 로그인</a>)}</div>
}

type Row = { id: string; titleHead: string; first: Counts; counts: Counts; at: string }
export function HistoryScreen() {
  const { me } = useApp(), [rows, setRows] = useState<Row[] | null>(null), [error, setError] = useState(''), user = !!me.user
  const load = () => { setError(''); api<Row[]>('/api/history').then(setRows).catch(e => setError(e.message)) }
  useEffect(() => { if (user) load() }, [user])
  return (
    <>
      <Head title="점검 기록" sub="본문은 남기지 않고 제목 앞 15자와 결과만 남겨요." />
      <div className="stack narrow">
        {!user ? <div className="card stack">{me.loaded && <p>로그인하면 점검 결과가 저장되고 휴대폰과 PC에서 함께 볼 수 있어요.</p>}<LoginButtons /></div>
          : error ? <div className="card stack"><p>기록을 불러오지 못했어요. {error}</p><button className="btn sec" onClick={load}>다시 불러오기</button></div>
          : !rows ? <div className="card muted">불러오고 있어요.</div>
          : !rows.length ? <div className="card stack"><p>아직 점검 기록이 없어요.</p><Link className="btn" href="/">점검하러 가기</Link></div>
          : <div className="card">{rows.map(h => { const n = total(h.counts); return <details className="item" key={h.id}><summary className="row between"><span><span className="small muted">{new Date(h.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><br /><b>{h.titleHead}</b></span><span className={`tag ${n ? 'warn' : 'fine'}`}>{n ? `${n}곳 남음` : '고칠 곳 없음'}</span></summary><dl className="kv quote">{KINDS.map(k => <div key={k} style={{ display: 'contents' }}><dt>{KIND_LABEL[k]}</dt><dd>{h.first[k] === h.counts[k] ? h.counts[k] : `${h.first[k]} → ${h.counts[k]}`}</dd></div>)}</dl></details> })}</div>}
        <Link className="btn sec" href="/rules">내 점검 기준</Link>
      </div>
    </>
  )
}

const FIELDS = [['min', '제목 최소 글자'], ['max', '제목 최대 글자'], ['sentence', '긴 문장 글자'], ['paragraph', '긴 문단 줄 수']] as const
const toForm = (r: Rules) => ({ min: `${r.min}`, max: `${r.max}`, sentence: `${r.sentence}`, paragraph: `${r.paragraph}`, skip: r.skip.join(', ') })
export function RulesScreen() {
  const { rules, changeRules, say } = useApp(), [form, setForm] = useState(toForm(rules)), [errors, setErrors] = useState<string[]>([])
  useEffect(() => setForm(toForm(rules)), [rules])
  const submit = () => {
    const r: Rules = { min: Number(form.min), max: Number(form.max), sentence: Number(form.sentence), paragraph: Number(form.paragraph), skip: [...new Set(form.skip.split(',').map(s => s.trim()).filter(Boolean))] }
    const e = validateRules(r); setErrors(e); if (!e.length) { void changeRules(r); say('기준을 적용했어요') }
  }
  return (
    <>
      <Head title="내 점검 기준" sub="읽기 쉬움을 위한 기준이며 검색 엔진의 공식 기준이 아니에요." back={['/history', '점검 기록']} />
      <form className="card stack narrow" onSubmit={e => { e.preventDefault(); submit() }}>
        <div className="pair">{FIELDS.map(([k, label]) => <div className="field" key={k}><label htmlFor={k}>{label}</label><input id={k} className="input" type="number" inputMode="numeric" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} /></div>)}</div>
        <div className="field"><label htmlFor="skip">반복 점검에서 뺄 말 (쉼표로 구분)</label><input id="skip" className="input" value={form.skip} onChange={e => setForm({ ...form, skip: e.target.value })} placeholder="예: 제품 이름" /></div>
        {errors.length > 0 && <div className="error" role="alert">{errors.map(e => <p key={e}>{e}</p>)}</div>}
        <button className="btn">기준 적용</button><button type="button" className="btn sec" onClick={() => { setErrors([]); void changeRules(DEFAULT_RULES); say('처음 기준으로 되돌렸어요') }}>처음 기준으로 되돌리기</button>
      </form>
    </>
  )
}

const LOGIN: Record<string, string> = { ok: '로그인했어요', cancel: '로그인을 취소했어요', fail: '로그인하지 못했어요. 다시 해 주세요', notready: '이 로그인은 아직 준비하고 있어요' }
export function MyScreen() {
  const { me, left, pro, setPro, blog, rules, changeRules, logout, say } = useApp(), [ask, setAsk] = useState(false)
  useEffect(() => { const m = LOGIN[new URLSearchParams(location.search).get('login') ?? '']; if (m) { say(m); history.replaceState(null, '', '/my') } }, [say])
  const wipe = async () => { try { await api('/api/history', 'DELETE'); say('기록을 모두 지웠어요') } catch (e) { say((e as Error).message) } setAsk(false) }
  return (
    <>
      <Head title="내 정보" sub={me.user ? `${me.user.name} · ${NAMES[me.user.provider]} 로그인` : '로그인하지 않아도 점검할 수 있어요.'} />
      <div className="cols">
        <div className="stack">
          {!me.user && <div className="card stack"><h2 style={{ margin: 0 }}>로그인</h2><p>점검 결과와 내 기준을 휴대폰과 PC에서 함께 볼 수 있어요.</p><LoginButtons /></div>}
          <div className="card stack">
            <dl className="kv"><dt>요금제</dt><dd>{pro ? '구독 체험' : '무료'}</dd><dt>오늘 남은 점검</dt><dd>{pro ? '제한 없음' : `${left} / ${FREE_PER_DAY}회`}</dd></dl>
            <div className="field"><label htmlFor="blog">주로 쓰는 블로그</label><select id="blog" className="input" value={blog} onChange={e => void changeRules(rules, e.target.value)}>{BLOGS.map(b => <option key={b}>{b}</option>)}</select></div>
            <Link className="btn sec" href="/rules">내 점검 기준</Link>
            {me.user && <><button className="btn sec" onClick={logout}>로그아웃</button><button className="btn sec danger" onClick={() => setAsk(true)}>기록 모두 지우기</button></>}
          </div>
        </div>
        <div className="stack">
          <div className="card stack"><h2 style={{ margin: 0 }}>요금제</h2><div><div className="item"><b>무료</b><p className="small muted">하루 {FREE_PER_DAY}회 점검</p></div><div className="item"><b>구독</b><p className="small muted">점검 횟수 제한 없음 · 가격 미정</p></div></div><button className={`btn ${pro ? 'sec' : ''}`} onClick={() => { setPro(!pro); say(pro ? '무료 화면으로 돌아왔어요' : '구독 화면을 체험해요. 결제는 없어요') }}>{pro ? '무료 화면으로 보기' : '구독 체험하기'}</button><p className="small muted">아직 실제 결제는 없어요. 이 기기에서만 구독 화면을 미리 볼 수 있어요.</p></div>
          <div className="card"><h2>데이터 안내</h2><p className="item small">붙여 넣은 글은 이 기기 안에서만 점검하고 서버로 보내지 않아요. 주소를 넣으면 서버가 공개된 글을 읽어 전해 주기만 하고 저장하지 않아요. 로그인하러 다녀오는 동안만 이 탭에 잠깐 두었다가 지워요.</p><p className="item small">로그인하면 닉네임, 로그인 식별값, 점검 기준, 제목 앞 15자와 항목별 개수를 저장해요. 기록은 최근 100개까지 남아요.</p><p className="item small">공유 링크에는 항목별 개수만 담기고 30일 뒤 열리지 않아요.</p></div>
        </div>
      </div>
      <Dialog open={ask} onClose={() => setAsk(false)}><h2>기록을 모두 지울까요?</h2><p>지운 기록은 되돌릴 수 없어요.</p><button className="btn" onClick={wipe}>모두 지우기</button><button className="btn sec" onClick={() => setAsk(false)}>취소</button></Dialog>
    </>
  )
}
