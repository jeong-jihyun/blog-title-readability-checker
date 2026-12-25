import { fail, ok, readJson, sameOrigin } from '@/lib/api'
import { fetchPage, PageError } from '@/lib/fetch-page'
import { limiter } from '@/lib/limit'
import { extractPost, isNaverHome, normalizeUrl } from '@/lib/post'

export const maxDuration = 20
const tooMany = limiter(10)
/** 공개된 블로그 글을 읽어 제목과 본문을 돌려준다. 읽은 글은 저장하지도 기록에 남기지도 않는다. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (tooMany(req)) return fail(429, 'TOO_MANY', '잠시 뒤에 다시 해 주세요')
  const raw = (await readJson(req))?.url
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2000) return fail(400, 'VALIDATION_FAILED', '블로그 글 주소를 넣어 주세요')
  const url = normalizeUrl(raw)
  if (!url) return fail(400, 'VALIDATION_FAILED', isNaverHome(raw) ? '블로그 첫 화면이 아니라 글 하나를 연 주소를 넣어 주세요' : '주소를 확인해 주세요')
  try {
    const page = await fetchPage(url, normalizeUrl), post = extractPost(page.html, page.url)
    if (!post) return fail(422, 'NOT_FOUND', '본문을 찾지 못했어요. 공개된 글인지 확인하거나 글을 복사해 아래에 붙여 넣어 주세요')
    return ok(post)
  } catch (e) {
    if (e instanceof PageError) return fail(422, 'PAGE', e.message)
    console.error('post', url.hostname, (e as NodeJS.ErrnoException).code ?? (e as Error).name)
    return fail(502, 'PAGE', '블로그를 열지 못했어요. 주소를 확인하거나 글을 복사해 아래에 붙여 넣어 주세요')
  }
}
