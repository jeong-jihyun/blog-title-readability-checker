'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { DEFAULT_RULES, total, validateRules, type Counts, type Rules } from '@/lib/core'
import { Art } from './art'
import { api, BLOGS, useApp } from './store'
import { Dialog, Head } from './ui'

const NAMES: Record<string, string> = { kakao: '카카오', naver: '네이버', google: '구글' }
function LoginButtons() {
  const { me } = useApp()
  if (!me.loaded) return <p className="muted">확인하고 있어요.</p>
  if (!me.providers.length) return <p className="info">로그인과 기록 저장은 준비하고 있어요. 점검은 로그인 없이 모두 쓸 수 있어요.</p>
  return <div className="stack">{['kakao', 'naver', 'google'].filter(p => me.providers.includes(p)).map(p => <a key={p} className={`btn ${p}`} href={`/api/auth/${p}`}>{NAMES[p]}로 로그인</a>)}</div>
}

type Row = { id: string; titleHead: string; canOpen: boolean; fixed: boolean; first: Counts; counts: Counts; at: string }
export function HistoryScreen() {
  const { me, open, forget, unsaved, say } = useApp(), router = useRouter(), [rows, setRows] = useState<Row[] | null>(null), [error, setError] = useState(''), user = !!me.user
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState<{ kind: 'open' | 'delete'; row: Row } | null>(null)
  const load = () => { setError(''); api<Row[]>('/api/history').then(setRows).catch(e => setError(e.message)) }
  useEffect(() => { if (user) load() }, [user])
  const run = async (f: () => Promise<void>) => { setAsk(null); setBusy(true); try { await f() } catch (e) { say(e instanceof TypeError ? '인터넷 연결을 확인해 주세요' : (e as Error).message) } setBusy(false) }
  const bring = (h: Row) => run(async () => { const to = await open(h.id); say('글을 불러왔어요'); router.push(to) })
  const remove = (h: Row) => run(async () => { await api(`/api/history/${h.id}`, 'DELETE'); forget(h.id); setRows(x => x && x.filter(r => r.id !== h.id)); say('기록을 지웠어요') })
  return (
    <>
      <Head title="기록" line="비춰 본 글을 모아 뒀어요" art="history" sub="점검한 글과 고친 글을 다시 불러올 수 있어요." />
      <div className="stack narrow">
        {!user ? <div className="card stack">{me.loaded && <p>로그인하면 점검한 글이 저장되고 휴대폰과 PC에서 다시 불러올 수 있어요.</p>}<LoginButtons /></div>
          : error ? <div className="card stack"><p>기록을 불러오지 못했어요. {error}</p><button className="btn sec" onClick={load}>다시 해 보기</button></div>
          : !rows ? <div className="card muted">불러오고 있어요.</div>
          : !rows.length ? <div className="card stack center"><Art name="empty" className="art mid-art" /><p>아직 점검 기록이 없어요.</p><Link className="btn" href="/">점검하러 가기</Link></div>
          : <div className="card">{rows.map(h => { const n = total(h.counts), was = total(h.first); return <div className="item" key={h.id}>
            <p className="small muted">{new Date(h.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
            <b>{h.titleHead}</b>
            <div className="row wrap mt"><span className={`tag ${n ? 'warn' : 'fine'}`}>{was === n ? (n ? `고칠 곳 ${n}군데` : '고칠 곳 없음') : `${was}군데 → ${n}군데`}</span>{h.fixed && <span className="tag fine">고친 글 있음</span>}</div>
            {!h.canOpen && <p className="small muted mt">글을 저장하기 전의 기록이라 불러올 수 없어요.</p>}
            <div className="row mt">{h.canOpen && <button className="btn sec sm" disabled={busy} aria-label={`${h.titleHead} 불러오기`} onClick={() => unsaved ? setAsk({ kind: 'open', row: h }) : void bring(h)}>불러오기</button>}<button className="btn sec sm danger" disabled={busy} aria-label={`${h.titleHead} 지우기`} onClick={() => setAsk({ kind: 'delete', row: h })}>지우기</button></div>
          </div> })}</div>}
        <Link className="btn sec" href="/rules">내 점검 기준</Link>
      </div>
      <Dialog open={!!ask} onClose={() => setAsk(null)}>{ask && (ask.kind === 'open'
        ? <><h2>이 글을 불러올까요?</h2><p>점검하지 않은 글이 입력칸에 있어요. 불러오면 그 글은 사라져요.</p><button className="btn" onClick={() => bring(ask.row)}>불러오기</button></>
        : <><h2>이 기록을 지울까요?</h2><p>저장된 글도 함께 지워지고 되돌릴 수 없어요.</p><button className="btn" onClick={() => remove(ask.row)}>지우기</button></>)}<button className="btn sec" onClick={() => setAsk(null)}>취소</button></Dialog>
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
      <Head title="내 점검 기준" line="나에게 맞게 맞춰 보세요" art="rules" sub="읽기 쉬움을 위한 기준이며 검색 엔진의 공식 기준이 아니에요." back={['/history', '점검 기록']} />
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
  const { me, blog, rules, changeRules, logout, forget, say } = useApp(), [ask, setAsk] = useState(false)
  useEffect(() => { const m = LOGIN[new URLSearchParams(location.search).get('login') ?? '']; if (m) { say(m); history.replaceState(null, '', '/my') } }, [say])
  const wipe = async () => { try { await api('/api/history', 'DELETE'); forget(); say('기록을 모두 지웠어요') } catch (e) { say((e as Error).message) } setAsk(false) }
  return (
    <>
      <Head title="내 정보" line={me.user ? `${me.user.name}님, 반가워요` : '만나서 반가워요'} art="my" sub={me.user ? `${NAMES[me.user.provider]}로 로그인했어요.` : '로그인하지 않아도 점검할 수 있어요.'} />
      <div className="cols">
        <div className="stack">
          {!me.user && <div className="card stack"><h2 style={{ margin: 0 }}>로그인</h2><p>점검한 글과 내 기준을 휴대폰과 PC에서 함께 볼 수 있어요.</p><LoginButtons /></div>}
          <div className="card stack">
            <div className="field"><label htmlFor="blog">주로 쓰는 블로그</label><select id="blog" className="input" value={blog} onChange={e => void changeRules(rules, e.target.value)}>{BLOGS.map(b => <option key={b}>{b}</option>)}</select></div>
            <Link className="btn sec" href="/rules">내 점검 기준</Link>
            {me.user && <><button className="btn sec" onClick={logout}>로그아웃</button><button className="btn sec danger" onClick={() => setAsk(true)}>기록 모두 지우기</button></>}
          </div>
        </div>
        <div className="stack">
          <div className="card"><h2>데이터 안내</h2><p className="item small">점검은 이 기기 안에서 해요. 로그인하지 않으면 붙여 넣은 글을 서버에 저장하지 않아요. 주소를 넣으면 서버가 공개된 글을 읽어 전해 주기만 하고 저장하지 않아요.</p><p className="item small">작업 중인 글은 이 기기에만 보관해요. ‘모두 비우기’를 누르거나 로그아웃하면 지워지고, 7일 동안 쓰지 않아도 지워져요.</p><p className="item small">‘AI로 고치기’를 누를 때만 고칠 문장과 제목, 글 앞부분을 구글 Gemini로 보내요. 구글이 서비스 개선에 쓸 수 있고 사람이 볼 수도 있으니 개인정보가 있는 글에는 쓰지 마세요.</p><p className="item small">로그인하면 닉네임, 로그인 식별값, 점검 기준과 점검한 글(제목, 핵심어, 본문, 고친 글), 항목별 개수를 서버에 저장해요. 최근 100개까지 남고, 점검 기록에서 하나씩 지울 수 있어요.</p><p className="item small">공유 링크에는 항목별 개수만 담기고 30일 뒤 열리지 않아요.</p></div>
        </div>
      </div>
      <Dialog open={ask} onClose={() => setAsk(false)}><h2>기록을 모두 지울까요?</h2><p>저장된 글도 함께 지워지고 되돌릴 수 없어요.</p><button className="btn" onClick={wipe}>모두 지우기</button><button className="btn sec" onClick={() => setAsk(false)}>취소</button></Dialog>
    </>
  )
}
