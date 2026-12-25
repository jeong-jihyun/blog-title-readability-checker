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
/** 본문은 받지도 남기지도 않으므로 요청은 늘 작다. */
export async function readJson(req: Request): Promise<any> { const t = await req.text(); if (t.length > 4000) return null; try { return JSON.parse(t) } catch { return null } }
export const isUuid = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
