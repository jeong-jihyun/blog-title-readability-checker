import { accept, acceptTitles, readAsk, sentencePrompt, titlePrompt } from '@/lib/ai'
import { fail, ok, readJson, sameOrigin } from '@/lib/api'
import { validateRules } from '@/lib/core'
import { AiError, aiReady, askJson } from '@/lib/gemini'
import { limiter } from '@/lib/limit'

export const maxDuration = 120
const tooMany = limiter(15), isText = (x: unknown, n: number): x is string => typeof x === 'string' && !!x.trim() && x.length <= n
/** 고를 문장이나 제목만 받아 AI로 고친다. 받은 글은 저장하지도 기록에 남기지도 않는다. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요')
  if (!aiReady()) return fail(503, 'AI_NOT_READY', 'AI로 고치기를 준비하고 있어요')
  if (tooMany(req)) return fail(429, 'TOO_MANY', '조금 쉬었다가 다시 해 주세요')
  const b = await readJson(req, 40000), bad = () => fail(400, 'VALIDATION_FAILED', '고칠 글을 확인해 주세요')
  try {
    if (b?.title !== undefined) {
      const keywords = Array.isArray(b.keywords) ? b.keywords : []
      if (!isText(b.title, 200) || !isText(b.lead, 1500) || keywords.length > 2 || keywords.some((k: unknown) => !isText(k, 50)) || !b.rules || validateRules(b.rules).length) return bad()
      const ask = { title: b.title, keywords, lead: b.lead, min: b.rules.min, max: b.rules.max }, first = (await askJson(titlePrompt(ask)))?.titles
      let titles = acceptTitles(first, b.title, keywords, b.rules)
      // AI가 글자 수를 잘못 세는 일이 많아, 맞는 후보가 없으면 실제 글자 수를 알려 주고 한 번 더 묻는다
      if (!titles.length) titles = acceptTitles((await askJson(titlePrompt({ ...ask, missed: Array.isArray(first) ? first.filter((x: unknown) => isText(x, 200)).slice(0, 8) : [] })))?.titles, b.title, keywords, b.rules)
      return ok({ titles })
    }
    const ask = readAsk(b); if (!ask) return bad()
    const out = await askJson(sentencePrompt(ask)), got = new Map<number, unknown>((Array.isArray(out?.items) ? out.items : []).map((x: any) => [x?.id, x?.to]))
    return ok({ items: ask.items.flatMap(x => { const to = accept(x, got.get(x.id), ask.limit); return to ? [{ id: x.id, to }] : [] }) })
  } catch (e) { return e instanceof AiError ? fail(e.status, 'AI', e.message) : fail(502, 'AI', 'AI가 답하지 못했어요. 잠시 뒤에 다시 해 주세요') }
}
