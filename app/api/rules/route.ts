import { fail, NO_DB, NO_USER, ok, readJson, sameOrigin } from '@/lib/api'
import { validateRules } from '@/lib/core'
import { dbReady, query } from '@/lib/db'
import { currentUser } from '@/lib/session'
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!dbReady) return NO_DB()
  const u = await currentUser(); if (!u) return NO_USER()
  const b = await readJson(req), x = b?.rules ?? {}, rules = { min: x.min, max: x.max, sentence: x.sentence, paragraph: x.paragraph, skip: x.skip }
  const e = validateRules(rules); if (e.length) return fail(400, 'VALIDATION_FAILED', e[0])
  if (!['네이버 블로그', '티스토리', '워드프레스', '기타'].includes(b.blog)) return fail(400, 'VALIDATION_FAILED', '블로그 종류를 확인해 주세요')
  await query('update users set rules = $2, blog = $3 where id = $1', [u.id, JSON.stringify(rules), b.blog]); return ok()
}
