export const aiReady = () => !!process.env.GEMINI_API_KEY
export class AiError extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status } }
const MODELS = () => [...new Set([process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'].filter(Boolean))] as string[]

/** Gemini에 묻고 JSON으로 받는다(서버 전용). 글과 답은 기록에 남기지 않는다. */
export async function askJson(prompt: string): Promise<any> {
  let limited = false
  for (const model of MODELS()) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(27000), headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, responseMimeType: 'application/json' } }),
      })
      if (!r.ok) { limited ||= r.status === 429; console.error('gemini', model, r.status); continue }
      const j = await r.json(), text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
      return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''))
    } catch (e) { console.error('gemini', model, (e as Error).name) }
  }
  throw limited ? new AiError(429, 'AI 무료 사용량을 다 썼어요. 잠시 뒤나 내일 다시 해 주세요') : new AiError(502, 'AI가 답하지 못했어요. 잠시 뒤에 다시 해 주세요')
}
