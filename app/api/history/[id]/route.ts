import { fail, isUuid, NO_DB, NO_USER, ok, readCounts, readJson, sameOrigin } from '@/lib/api'
import { dbReady, query } from '@/lib/db'
import { currentUser } from '@/lib/session'
/** 다시 점검하면 같은 기록의 남은 개수만 바꾼다. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const { id } = await params, counts = readCounts((await readJson(req))?.counts)
  if (!isUuid(id) || !counts) return fail(400, 'VALIDATION_FAILED', '기록할 내용을 확인해 주세요')
  const rows = await query('update checks set counts = $3 where id = $1 and user_id = $2 returning id', [id, u.id, JSON.stringify(counts)])
  return rows.length ? ok() : fail(404, 'NOT_FOUND', '기록을 찾지 못했어요')
}
