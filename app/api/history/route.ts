import { fail, NO_DB, NO_USER, ok, readCounts, readJson, sameOrigin } from '@/lib/api'
import { head } from '@/lib/core'
import { dbReady, query } from '@/lib/db'
import { currentUser } from '@/lib/session'

export async function GET() {
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  return ok(await query('select id, title_head as "titleHead", first_counts as "first", counts, created_at as "at" from checks where user_id = $1 order by created_at desc limit 100', [u.id]))
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const b = await readJson(req), counts = readCounts(b?.counts), title = typeof b?.titleHead === 'string' ? head(b.titleHead.trim(), 15) : ''
  if (!counts || !title) return fail(400, 'VALIDATION_FAILED', '기록할 내용을 확인해 주세요')
  const [row] = await query('insert into checks (user_id, title_head, first_counts, counts) values ($1, $2, $3, $3) returning id', [u.id, title, JSON.stringify(counts)])
  // 최근 100개만 남긴다
  await query('delete from checks where user_id = $1 and id not in (select id from checks where user_id = $1 order by created_at desc limit 100)', [u.id])
  return ok(row, 201)
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  await query('delete from checks where user_id = $1', [u.id]); return ok()
}
