import { fail, NO_DB, ok, readCounts, readJson, sameOrigin } from '@/lib/api'
import { dbReady, query } from '@/lib/db'
import { hash, randomToken } from '@/lib/session'

const hits = new Map<string, number[]>()
function tooMany(ip: string) {
  const now = Date.now(), list = (hits.get(ip) ?? []).filter(t => now - t < 60000)
  if (hits.size > 5000) hits.clear()
  list.push(now); hits.set(ip, list); return list.length > 5
}
/** 제목·본문은 받지 않고 항목별 개수만 30일 동안 둔다. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  if (tooMany(req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local')) return fail(429, 'TOO_MANY', '잠시 뒤에 다시 만들어 주세요')
  const counts = readCounts((await readJson(req))?.counts); if (!counts) return fail(400, 'VALIDATION_FAILED', '공유할 내용을 확인해 주세요')
  const token = randomToken(12), key = randomToken(18)
  await query('delete from shares where expires_at < now()')
  await query("insert into shares (token, key_hash, counts, expires_at) values ($1, $2, $3, now() + interval '30 days')", [token, hash(key), JSON.stringify(counts)])
  return ok({ token, key }, 201)
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const b = await readJson(req)
  if (typeof b?.token !== 'string' || typeof b?.key !== 'string') return fail(400, 'VALIDATION_FAILED', '링크를 확인해 주세요')
  await query('delete from shares where token = $1 and key_hash = $2', [b.token, hash(b.key)]); return ok()
}
