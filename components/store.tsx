'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { analyze, applyFixes, DEFAULT_RULES, head, parseKeywords, validateInput, validateRules, type Counts, type Result, type Rules } from '@/lib/core'

export const FREE_PER_DAY = 3
export const BLOGS = ['네이버 블로그', '티스토리', '워드프레스', '기타']
type Me = { user: { name: string; provider: string } | null; providers: string[]; storage: boolean; loaded: boolean }
type Input = { title: string; keywords: string; body: string }
type Draft = { title: string; body: string }

const today = () => new Date().toLocaleDateString('sv-SE')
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
  const [me, setMe] = useState<Me>({ user: null, providers: [], storage: false, loaded: false })
  const [used, setUsed] = useState(0)
  const [pro, setProState] = useState(false)
  const [toast, setToast] = useState('')
  const recordId = useRef<string | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const say = useCallback((m: string) => { setToast(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2400) }, [])

  useEffect(() => {
    const u = load('tc_used', { day: '', n: 0 }); if (u.day === today()) setUsed(u.n)
    setProState(load('tc_pro', false))
    const local = load<{ rules: Rules; blog: string } | null>('tc_rules', null)
    if (local && !validateRules(local.rules).length) { setRules(local.rules); setBlogState(local.blog) }
    // 로그인하러 다녀온 동안만 맡겨 둔 글을 되찾고 바로 지운다
    try { const s = sessionStorage.getItem('tc_input'); sessionStorage.removeItem('tc_input'); if (s) setInput(JSON.parse(s)) } catch { /* 없으면 빈칸 */ }
    api<Omit<Me, 'loaded'> & { user: { rules: Rules | null; blog: string | null } | null }>('/api/me').then(d => {
      setMe({ ...d, loaded: true })
      if (d.user?.rules && !validateRules(d.user.rules).length) setRules(d.user.rules)
      if (d.user?.blog) setBlogState(d.user.blog)
    }).catch(() => setMe(m => ({ ...m, loaded: true })))
  }, [])

  const left = Math.max(0, FREE_PER_DAY - used)
  const record = (path: string, method: string, body: unknown) => api<{ id: string }>(path, method, body).catch(() => { say('점검은 마쳤지만 기록은 저장하지 못했어요'); return null })

  const check = (from: Input = input): string[] => {
    const title = from.title.trim(), keywords = parseKeywords(from.keywords), errors = validateInput(title, from.body, keywords)
    const saved = load('tc_used', { day: '', n: 0 }), n = saved.day === today() ? saved.n : 0
    if (!errors.length && !pro && n >= FREE_PER_DAY) { setUsed(n); errors.push('오늘 무료 점검을 다 썼어요. 내일 다시 쓸 수 있어요') }
    if (errors.length) return errors
    const r = analyze(title, from.body, keywords, rules)
    setResult(r); setOff(new Set()); setDraft(null); setAfter(null); recordId.current = null
    if (!pro) { setUsed(n + 1); save('tc_used', { day: today(), n: n + 1 }) }
    if (me.user) void record('/api/history', 'POST', { titleHead: head(title, 15), counts: r.counts }).then(x => { recordId.current = x?.id ?? null })
    say('점검을 마쳤어요')
    return []
  }
  /** 주소의 글을 읽어 칸을 채우고 바로 점검한다. */
  const checkUrl = async (url: string): Promise<string[]> => {
    try {
      const p = await api<{ title: string; body: string; source: string }>('/api/post', 'POST', { url }), next = { title: p.title, body: p.body, keywords: input.keywords }
      setInput(next); setResult(null); setDraft(null); setAfter(null)
      if (BLOGS.includes(p.source)) setBlogState(p.source)
      return check(next)
    } catch (e) { return [e instanceof TypeError ? '인터넷 연결을 확인해 주세요' : (e as Error).message] }
  }
  const recheck = (d: Draft): string[] => {
    const errors = validateInput(d.title, d.body, result!.keywords); if (errors.length) return errors
    const r = analyze(d.title.trim(), d.body, result!.keywords, rules)
    setDraft(d); setAfter(r)
    if (me.user && recordId.current) void record(`/api/history/${recordId.current}`, 'PATCH', { counts: r.counts })
    return []
  }
  const applyPicked = () => recheck({ title: result!.title.text, body: applyFixes(result!.body, result!.fixes.filter((_, i) => !off.has(i))) })

  const changeRules = async (r: Rules, b = blog) => {
    setRules(r); setBlogState(b); save('tc_rules', { rules: r, blog: b })
    if (result) { setResult(analyze(result.title.text, result.body, result.keywords, r)); setOff(new Set()); setAfter(a => a && analyze(a.title.text, a.body, a.keywords, r)) }
    if (me.user) await api('/api/rules', 'PUT', { rules: r, blog: b }).catch(() => say('이 기기에만 저장했어요'))
  }
  const clear = () => { setInput({ title: '', keywords: '', body: '' }); setResult(null); setDraft(null); setAfter(null); recordId.current = null }
  const stash = () => { try { if (input.title || input.body) sessionStorage.setItem('tc_input', JSON.stringify(input)) } catch { /* 글이 길면 못 맡길 수 있다 */ } }
  const logout = async () => { try { await api('/api/logout', 'POST'); setMe(m => ({ ...m, user: null })); recordId.current = null; say('로그아웃했어요') } catch (e) { say((e as Error).message) } }
  const setPro = (v: boolean) => { setProState(v); save('tc_pro', v) }
  const copy = async (text: string, done: string) => { try { await navigator.clipboard.writeText(text); say(done) } catch { say('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요') } }

  return { input, setInput, result, off, setOff, draft, setDraft, after, candidates, setCandidates, rules, changeRules, blog, me, left, pro, setPro, toast, say, check, checkUrl, recheck, applyPicked, clear, stash, logout, copy }
}
type Store = ReturnType<typeof useStore>
const Ctx = createContext<Store | null>(null)
export function AppProvider({ children }: { children: React.ReactNode }) { return <Ctx.Provider value={useStore()}>{children}</Ctx.Provider> }
export const useApp = () => useContext(Ctx)!

export function useSummary() { const { result, after } = useApp(); return useMemo<Counts | null>(() => (after ?? result)?.counts ?? null, [after, result]) }
