import { KINDS, type Counts } from './core.ts'

export const ok = (data: unknown = {}, status = 200) => Response.json({ data }, { status, headers: { 'cache-control': 'no-store' } })
export const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status, headers: { 'cache-control': 'no-store' } })
export const NO_DB = () => fail(503, 'STORAGE_NOT_READY', '저장 기능을 준비하고 있어요')
export const NO_USER = () => fail(401, 'LOGIN_REQUIRED', '로그인이 필요해요')

/** 다른 사이트에서 보낸 요청을 막는다. */
export const sameOrigin = (req: Request) => { const o = req.headers.get('origin'); return !o || new URL(o).host === req.headers.get('host') }
export function readCounts(x: unknown): Counts | null {
  if (!x || typeof x !== 'object') return null
  const out = {} as Counts
  for (const k of KINDS) { const n = (x as Record<string, unknown>)[k]; if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > 9999) return null; out[k] = n as number }
  return out
}
export async function readJson(req: Request, max = 4000): Promise<any> { const t = await req.text(); if (t.length > max) return null; try { return JSON.parse(t) } catch { return null } }
export type Doc = { title: string; keywords: string[]; body: string; newTitle?: string; newBody?: string }
const text = (x: unknown, max: number): x is string => typeof x === 'string' && !!x.trim() && x.length <= max && !x.includes('\0')
/** 기록에 남길 글. 이모지는 한 글자가 여러 칸이라 화면 기준(2만 자)보다 넉넉히 받는다. */
export const DOC_MAX = 200000
export function readDoc(x: any): Doc | null {
  if (!text(x?.title, 1000) || !text(x?.body, 60000) || !Array.isArray(x.keywords) || x.keywords.length > 2 || !x.keywords.every((k: unknown) => text(k, 100))) return null
  return { title: x.title, keywords: x.keywords, body: x.body }
}
export const readDraft = (x: any) => text(x?.title, 1000) && text(x?.body, 60000) ? { newTitle: x.title as string, newBody: x.body as string } : null
export const isUuid = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
