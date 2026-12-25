'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { BATCH, mergeFixes, pickTargets, toFix, toneOf } from '@/lib/ai'
import { analyze, applyFixes, DEFAULT_RULES, parseKeywords, validateInput, validateRules, type Counts, type Fix, type Result, type Rules } from '@/lib/core'

export const BLOGS = ['네이버 블로그', '티스토리', '워드프레스', '기타']
type Me = { user: { name: string; provider: string } | null; providers: string[]; storage: boolean; ai: boolean; loaded: boolean }
type Input = { title: string; keywords: string; body: string }
type Ai = { fixes: Fix[]; titles: string[]; step: [number, number] | null; note: string; error: string }
const NO_AI: Ai = { fixes: [], titles: [], step: null, note: '', error: '' }
const WORK = 'tc_work', drop = () => { try { localStorage.removeItem(WORK) } catch { /* 없어도 된다 */ } }
type Work = { v?: number; at: number; input: Input; url: string; from: { title: string; body: string; keywords: string[] } | null; first: Counts | null; fixes: Fix[]; titles: string[]; note: string; newTitle: string; off: number[]; draft: Draft | null; done: Draft | null; applied: number; base: number; recordId: string | null; candidates?: string[] }
type Draft = { title: string; body: string }

const load = <T,>(key: string, or: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') ?? or } catch { return or } }
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* 저장 못 해도 점검은 된다 */ } }

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(path, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error?.message ?? '잠시 뒤에 다시 해 주세요')
  return j.data as T
}

function useStore() {
  const [input, setInput] = useState<Input>({ title: '', keywords: '', body: '' })
  const [result, setResult] = useState<Result | null>(null)
  const [off, setOff] = useState<Set<number>>(new Set())
  const [draft, setDraft] = useState<Draft | null>(null)
  const [after, setAfter] = useState<Result | null>(null)
  const [candidates, setCandidates] = useState<string[]>([])
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES)
  const [blog, setBlogState] = useState(BLOGS[0])
  const [me, setMe] = useState<Me>({ user: null, providers: [], storage: false, ai: false, loaded: false })
  const [first, setFirst] = useState<Counts | null>(null) // 처음 점검한 개수. 여러 번 고쳐도 여기와 비교한다
  const [ai, setAi] = useState<Ai>(NO_AI), [newTitle, setNewTitle] = useState('')
  const [applied, setApplied] = useState(0) // 새 글에 넣은 고친 예 개수
  const [url, setUrl] = useState(''), [ready, setReady] = useState(false)
  const [toast, setToast] = useState('')
  const base = useRef(0)
  const recordId = useRef<string | null>(null), run = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const say = useCallback((m: string) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2400) }, [])

  /** 새로고침하거나 로그인하고 돌아와도 이어서 할 수 있게, 작업 중인 글을 이 기기에만 둔다. 7일이 지나면 지운다. */
  const keepId = (id: string) => { // 빈 글자는 '지운 기록이라 다시 남기지 않음'
    recordId.current = id; const w = load<Work | null>(WORK, null); if (w) save(WORK, { ...w, recordId: id }) }
  const restore = () => {
    const w = load<Work | null>(WORK, null)
    if (!w || typeof w.at !== 'number' || Date.now() - w.at > 7 * 86400000) { drop(); return }
    try {
      const saved = load<{ rules: Rules } | null>('tc_rules', null)?.rules, r = saved && !validateRules(saved).length ? saved : DEFAULT_RULES
      const res = w.from && analyze(w.from.title, w.from.body, w.from.keywords, r), aft = w.done && w.from && analyze(w.done.title, w.done.body, w.from.keywords, r)
      setInput(w.input); setUrl(w.url); setCandidates(w.candidates ?? [])
      if (res) { setResult(res); setFirst(w.first); if (w.v === 2) { setAi({ ...NO_AI, fixes: w.fixes, titles: w.titles, note: w.note }); setNewTitle(w.newTitle); setOff(new Set(w.off)) } setApplied(w.applied); base.current = w.base; recordId.current = w.recordId }
      if (aft) { setDraft(w.draft); setAfter(aft) }
    } catch { drop() }
  }
  useEffect(() => {
    // 예전 횟수 제한이 남긴 값을 지운다
    try { localStorage.removeItem('tc_used'); localStorage.removeItem('tc_pro') } catch { /* 없어도 된다 */ }
    const local = load<{ rules: Rules; blog: string } | null>('tc_rules', null)
    if (local && !validateRules(local.rules).length) { setRules(local.rules); setBlogState(local.blog) }
    restore()
    setReady(true)
    api<Omit<Me, 'loaded'> & { user: { rules: Rules | null; blog: string | null } | null }>('/api/me').then(d => {
      setMe({ ...d, loaded: true })
      const mine = d.user?.rules
      if (mine && !validateRules(mine).length) { setRules(mine); save('tc_rules', { rules: mine, blog: d.user?.blog ?? BLOGS[0] }); const again = (x: Result | null) => x && analyze(x.title.text, x.body, x.keywords, mine); if (JSON.stringify(mine) !== JSON.stringify(local?.rules ?? DEFAULT_RULES)) { setResult(again); setAfter(again) } }
      if (d.user?.blog) setBlogState(d.user.blog)
      // 로그인하기 전에 점검한 글도 기록에 남긴다
      const w = load<Work | null>(WORK, null)
      if (d.user && w?.from && w.recordId == null) {
        const c = analyze(w.from.title, w.from.body, w.from.keywords, mine ?? local?.rules ?? DEFAULT_RULES).counts
        api<{ id: string }>('/api/history', 'POST', { counts: c, doc: w.from }).then(async x => { keepId(x.id); if (w.done) await api(`/api/history/${x.id}`, 'PATCH', { counts: analyze(w.done.title, w.done.body, w.from!.keywords, mine ?? local?.rules ?? DEFAULT_RULES).counts, draft: w.done }) }).catch(() => { /* 다음에 열 때 다시 해 본다 */ })
      }
    }).catch(() => setMe(m => ({ ...m, loaded: true })))
  }, [])

  useEffect(() => {
    if (!ready) return
    if (!url && !input.title && !input.body && !input.keywords && !result) { drop(); return }
    const work: Work = { v: 2, at: Date.now(), input, url, from: result && { title: result.title.text, body: result.body, keywords: result.keywords }, first, fixes: ai.fixes, titles: ai.titles, note: ai.note, newTitle, off: [...off], draft, done: after && { title: after.title.text, body: after.body }, applied, base: base.current, recordId: recordId.current, candidates }
    save(WORK, work)
  }, [candidates, ready, input, url, result, first, ai, newTitle, off, draft, after, applied])

  const record = (path: string, method: string, body: unknown) => api<{ id: string }>(path, method, body).catch(() => { say('점검은 마쳤지만 기록은 저장하지 못했어요'); return null })

  const resetFix = () => { run.current++; setOff(new Set()); setAi(NO_AI); setNewTitle('') }
  const check = (from: Input = input): string[] => {
    const title = from.title.trim(), keywords = parseKeywords(from.keywords), errors = validateInput(title, from.body, keywords)
    if (errors.length) return errors
    const r = analyze(title, from.body, keywords, rules)
    setResult(r); setFirst(r.counts); resetFix(); setApplied(0); base.current = 0; setDraft(null); setAfter(null); recordId.current = null
    if (me.user) void record('/api/history', 'POST', { counts: r.counts, doc: { title, keywords, body: from.body } }).then(x => { if (x) keepId(x.id) })
    say('점검을 마쳤어요')
    return []
  }
  /** 주소의 글을 읽어 칸을 채우고 바로 점검한다. */
  const checkUrl = async (url: string): Promise<string[]> => {
    try {
      const p = await api<{ title: string; body: string; source: string }>('/api/post', 'POST', { url }), next = { title: p.title, body: p.body, keywords: input.keywords }
      setInput(next); setResult(null); resetFix(); setDraft(null); setAfter(null)
      if (BLOGS.includes(p.source)) setBlogState(p.source)
      return check(next)
    } catch (e) { return [e instanceof TypeError ? '인터넷 연결을 확인해 주세요' : (e as Error).message] }
  }
  const recheck = (d: Draft): string[] => {
    const errors = validateInput(d.title, d.body, result!.keywords); if (errors.length) return errors
    const r = analyze(d.title.trim(), d.body, result!.keywords, rules)
    setDraft(d); setAfter(r)
    if (me.user && recordId.current) void record(`/api/history/${recordId.current}`, 'PATCH', { counts: r.counts, draft: d })
    return []
  }
  const fixes = useMemo(() => mergeFixes(result?.fixes ?? [], ai.fixes), [result, ai.fixes])
  /** 긴 문장과 많이 쓴 말, 기준에 안 맞는 제목을 나눠 보내 고친다. 중간에 멈춰도 받은 만큼은 남긴다. */
  const aiFix = async () => {
    if (!result || ai.step) return
    const r = result, id = ++run.current, targets = pickTargets(r), tone = toneOf(r.body), jobs = Math.ceil(targets.length / BATCH) + (r.counts.title ? 1 : 0)
    let step = 0, titles: string[] = [], error = ''
    const got: Fix[] = [], live = () => id === run.current, show = (last = false) => { if (live()) setAi({ fixes: [...got], titles, step: last ? null : [step, jobs], note: last ? (got.length || titles.length ? `AI가 ${[got.length && `문장 ${got.length}개`, titles.length && '제목'].filter(Boolean).join('와 ')}${titles.length ? '을' : '를'} 고쳤어요.` : error ? '' : 'AI가 더 고칠 곳을 찾지 못했어요.') + (!error && r.counts.title && !titles.length ? ' 기준에 맞는 새 제목은 만들지 못했어요.' : '') + (targets.length > got.length ? error ? ` 문장 ${targets.length - got.length}개는 아직 고치지 못했어요.` : ` 문장 ${targets.length - got.length}개는 뜻이 달라질 수 있거나 나아지지 않아서 그대로 뒀어요.` : '') : '', error }) }
    setOff(new Set()); setNewTitle(''); show()
    try {
      if (r.counts.title) { titles = (await api<{ titles: string[] }>('/api/improve', 'POST', { title: r.title.text, keywords: r.keywords, lead: r.body.slice(0, 1200), rules })).titles; step++; if (live()) setNewTitle(titles[0] ?? ''); show() }
      for (let i = 0; i < targets.length && live(); i += BATCH) {
        const part = targets.slice(i, i + BATCH), { items } = await api<{ items: { id: number; to: string }[] }>('/api/improve', 'POST', { items: part.map(({ id, from, avoid, keep }) => ({ id, from, avoid, keep })), limit: rules.sentence, tone })
        for (const x of items) { const t = part.find(p => p.id === x.id); if (t) got.push(toFix(t, x.to)) }
        step++; show()
      }
    } catch (e) { error = e instanceof TypeError ? '인터넷 연결을 확인해 주세요' : (e as Error).message }
    show(true)
  }
  /** 고친 글을 바탕으로 남은 곳을 이어서 고친다. 비교는 처음 글과 한다. */
  /** 기록에 남긴 글을 불러온다. 고친 글이 있으면 그대로 이어서 볼 수 있다. */
  const open = async (id: string): Promise<'/' | '/recheck'> => {
    const d = await api<{ title: string; keywords: string[]; body: string; newTitle?: string; newBody?: string }>(`/api/history/${id}`), r = analyze(d.title, d.body, d.keywords, rules)
    setInput({ title: d.title, keywords: d.keywords.join(', '), body: d.body }); setUrl(''); resetFix(); setCandidates([]); setApplied(0); base.current = 0
    setResult(r); setFirst(r.counts); recordId.current = id
    const fixed = d.newTitle && d.newBody ? { title: d.newTitle, body: d.newBody } : null
    setDraft(fixed); setAfter(fixed && analyze(fixed.title, fixed.body, d.keywords, rules))
    return fixed ? '/recheck' : '/'
  }
  const forget = (id?: string) => { if (!id || recordId.current === id) keepId('') }
  /** 아직 점검하지 않은 글이 칸에 남아 있는지 */
  const unsaved = !!input.body.trim() && input.body !== result?.body
  const goOn = () => { if (!after) return; base.current = applied; setResult(after); resetFix(); setDraft(null); setAfter(null) }
  const applyPicked = () => {
    const picked = fixes.filter((_, i) => !off.has(i)), errors = recheck({ title: newTitle || result!.title.text, body: applyFixes(result!.body, picked) })
    if (!errors.length) setApplied(base.current + picked.length + (newTitle ? 1 : 0))
    return errors
  }

  const changeRules = async (r: Rules, b = blog) => {
    setRules(r); setBlogState(b); save('tc_rules', { rules: r, blog: b })
    if (result) { setResult(analyze(result.title.text, result.body, result.keywords, r)); resetFix(); setAfter(a => a && analyze(a.title.text, a.body, a.keywords, r)) }
    if (me.user) await api('/api/rules', 'PUT', { rules: r, blog: b }).catch(() => say('이 기기에만 저장했어요'))
  }
  const clear = () => { setUrl(''); setInput({ title: '', keywords: '', body: '' }); setResult(null); resetFix(); setDraft(null); setAfter(null); recordId.current = null }
  const logout = async () => { try { await api('/api/logout', 'POST'); setMe(m => ({ ...m, user: null })); clear(); recordId.current = null; say('로그아웃했어요') } catch (e) { say((e as Error).message) } }
  const copy = async (text: string, done: string) => { try { await navigator.clipboard.writeText(text); say(done) } catch { say('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요') } }

  return { ready, url, setUrl, input, setInput, result, off, setOff, draft, setDraft, after, applied, first, fixes, ai, aiFix, goOn, open, forget, unsaved, newTitle, setNewTitle, candidates, setCandidates, rules, changeRules, blog, me, toast, say, check, checkUrl, recheck, applyPicked, clear, logout, copy }
}
type Store = ReturnType<typeof useStore>
const Ctx = createContext<Store | null>(null)
export function AppProvider({ children }: { children: React.ReactNode }) { return <Ctx.Provider value={useStore()}>{children}</Ctx.Provider> }
export const useApp = () => useContext(Ctx)!

export function useSummary() { const { result, after } = useApp(); return useMemo<Counts | null>(() => (after ?? result)?.counts ?? null, [after, result]) }
