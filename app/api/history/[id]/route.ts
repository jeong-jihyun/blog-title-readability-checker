import { fail, isUuid, NO_DB, NO_USER, ok, DOC_MAX, readCounts, readDraft, readJson, type Doc, sameOrigin } from '@/lib/api'
import { dbReady, query } from '@/lib/db'
import { currentUser } from '@/lib/session'
type Params = { params: Promise<{ id: string }> }
/** 기록에 남긴 글을 본인에게만 돌려준다. */
export async function GET(_: Request, { params }: Params) {
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const { id } = await params, [row] = isUuid(id) ? await query<{ doc: Doc | null }>('select doc from checks where id = $1 and user_id = $2', [id, u.id]) : []
  return row?.doc ? ok(row.doc) : fail(404, 'NOT_FOUND', '저장된 글을 찾지 못했어요')
}
export async function DELETE(req: Request, { params }: Params) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const { id } = await params; if (isUuid(id)) await query('delete from checks where id = $1 and user_id = $2', [id, u.id])
  return ok()
}
/** 고친 뒤에는 같은 기록에 남은 개수와 고친 글을 덮어쓴다. */
export async function PATCH(req: Request, { params }: Params) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const { id } = await params, b = await readJson(req, DOC_MAX), counts = readCounts(b?.counts), draft = readDraft(b?.draft)
  if (!isUuid(id) || !counts || !draft) return fail(400, 'VALIDATION_FAILED', '기록할 내용을 확인해 주세요')
  const rows = await query('update checks set counts = $3, doc = doc || $4::jsonb where id = $1 and user_id = $2 returning id', [id, u.id, JSON.stringify(counts), JSON.stringify(draft)])
  return rows.length ? ok() : fail(404, 'NOT_FOUND', '기록을 찾지 못했어요')
}
