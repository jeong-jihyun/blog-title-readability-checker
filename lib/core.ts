import { HARD_WORDS } from './hard-words.ts'

/* 점검 규칙. 화면·서버에 기대지 않는 순수 함수만 둔다. */

export type Rules = { min: number; max: number; sentence: number; paragraph: number; skip: string[] }
export const DEFAULT_RULES: Rules = { min: 20, max: 28, sentence: 60, paragraph: 5, skip: [] }

/** 휴대폰 한 줄을 약 24자로 어림한 값. 실제 줄 수는 기기마다 다르다. */
export const LINE_CHARS = 24
/** 모바일 검색 결과에서 제목이 잘릴 수 있는 글자 수(설계서 예상치, 실측 전). */
export const TITLE_CUT = 26

export const KINDS = ['title', 'sentence', 'paragraph', 'repeat', 'hard'] as const
export type Kind = (typeof KINDS)[number]
export type Counts = Record<Kind, number>
export const KIND_LABEL: Record<Kind, string> = { title: '제목', sentence: '긴 문장', paragraph: '긴 문단', repeat: '반복 표현', hard: '어려운 말' }

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' })
/** 이모지·결합 문자도 눈에 보이는 대로 한 글자로 센다. */
export const len = (s: string) => { let n = 0; for (const _ of segmenter.segment(s)) n++; return n }
export const head = (s: string, n: number) => { let out = '', i = 0; for (const x of segmenter.segment(s)) { if (i++ >= n) break; out += x.segment } return out }
export const total = (c: Counts) => KINDS.reduce((a, k) => a + c[k], 0)

export type Sentence = { text: string; at: number; end: number }
export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = []
  let base = 0
  for (const line of text.split('\n')) {
    let start = 0
    const push = (a: number, z: number) => {
      const raw = line.slice(a, z), t = raw.trim()
      if (t) { const at = base + a + raw.indexOf(t); out.push({ text: t, at, end: at + t.length }) }
    }
    // 뒤에 공백이나 줄 끝이 와야 문장 끝으로 본다(소수점·주소의 점은 넘어감)
    for (const m of line.matchAll(/[.!?…。]+["'”’)\]]*(?=\s|$)/g)) {
      if (/^\s*\d+$/.test(line.slice(start, m.index))) continue // '1. ' 번호 매기기
      const end = m.index + m[0].length
      push(start, end); start = end
    }
    push(start, line.length)
    base += line.length + 1
  }
  return out
}

export type Position = '앞쪽' | '가운데' | '끝쪽' | '없음'
export type TitleResult = { text: string; length: number; size: '짧음' | '알맞음' | '긺'; keywords: { word: string; position: Position }[]; hasNumber: boolean; hasBracket: boolean; cut: boolean; issues: number }
export function checkTitle(title: string, keywords: string[], r: Rules): TitleResult {
  const length = len(title)
  const size = length < r.min ? '짧음' : length > r.max ? '긺' : '알맞음'
  const ks = keywords.map(word => {
    const i = title.indexOf(word)
    const position: Position = i < 0 ? '없음' : i < title.length / 3 ? '앞쪽' : i < (title.length * 2) / 3 ? '가운데' : '끝쪽'
    return { word, position }
  })
  return {
    text: title, length, size, keywords: ks, hasNumber: /\d/.test(title), hasBracket: /[[\](){}<>【】]/.test(title), cut: length > TITLE_CUT,
    issues: (size === '알맞음' ? 0 : 1) + (ks.some(k => k.position === '끝쪽' || k.position === '없음') ? 1 : 0),
  }
}

const jong = (c: string) => { const x = c.charCodeAt(0) - 0xac00; return x < 0 || x > 11171 ? -1 : x % 28 }
const STEMS: Record<string, [string, string]> = { 하: ['합니다', '해요'], 되: ['됩니다', '돼요'], 없: ['없습니다', '없어요'], 않: ['않습니다', '않아요'] }
export type Cut = { at: number; edited: string }
/** 긴 문장을 나눌 자리. 말끝을 틀리지 않게 바꿀 수 있을 때만 고친 예(edited)를 만든다. */
export function findCut(s: string): Cut | null {
  const tone = /니다[.!?…"'”’)]*$/.test(s) ? 'n' : /요[.!?…"'”’)]*$/.test(s) ? 'y' : ''
  const found: (Cut & { d: number })[] = []
  for (const m of s.matchAll(/(지만|는데|인데|으며|며|면서|고|아서|어서|해서|때문에|므로),? /g)) {
    const end = m.index + m[0].length, left = s.slice(0, m.index), right = s.slice(end), prev = left.slice(-1), word = m[1]
    if (len(left) < 14 || len(right) < 14) continue
    if (word === '고' && /^(있|싶|나|보|계)/.test(right)) continue
    const link = ({ 지만: '하지만', 는데: '그런데', 인데: '그런데', 으며: '그리고', 고: '그리고' } as Record<string, string>)[word]
    const be = (c: string) => (tone === 'n' ? '입니다. ' : jong(c) > 0 ? '이에요. ' : '예요. ')
    let edited = ''
    if (tone && link && prev) {
      const past = /[^있겠](습니다|어요)[.!?…"'”’)]*$/.test(s) && jong(s.replace(/(습니다|어요)[.!?…"'”’)]*$/, '').slice(-1)) === 20
      const stem = STEMS[prev]
      if (word !== '인데' && jong(prev) === 20) edited = left + (tone === 'n' ? '습니다. ' : '어요. ') + link + ' ' + right
      else if (word === '지만' && prev === '이' && /[가-힣] ?.이$/.test(left) && !/[보쓰붙높줄놓섞끓먹죽속]이$/.test(left)) edited = left.slice(0, -1) + be(left.slice(-2, -1)) + link + ' ' + right
      else if (word === '인데') edited = left + be(prev) + link + ' ' + right
      // 앞뒤 때가 어긋나지 않게 지난 일이 아닌 문장에서만 바꾼다
      else if (!past && stem && (word === '지만' || (prev === '없' && word !== '는데')) && /[가-힣]$/.test(left.slice(0, -1).trimEnd())) edited = left.slice(0, -1) + stem[tone === 'n' ? 0 : 1] + '. ' + link + ' ' + right
    }
    found.push({ at: end, edited, d: Math.abs(len(left) - len(right)) - (edited ? 1000 : 0) })
  }
  const best = found.sort((a, b) => a.d - b.d)[0]
  return best ? { at: best.at, edited: best.edited } : null
}

/** 나눈 뒤에도 긴 문장이 남으면 더 나눈다. 바꿀 것이 없으면 그대로 돌려준다. */
export function splitLong(text: string, limit: number, depth = 0): string {
  if (len(text) <= limit || depth > 3) return text
  const cut = findCut(text)?.edited
  return cut ? splitSentences(cut).map(s => splitLong(s.text, limit, depth + 1)).join(' ') : text
}
const linesOf = (s: string) => Math.ceil(len(s) / LINE_CHARS)
const open = (s: string) => ((s.match(/"/g) ?? []).length % 2) || (s.match(/[“‘「『(\[]/g) ?? []).length > (s.match(/[”’」』)\]]/g) ?? []).length
/** 긴 문단을 문장 끝에서 나눈다. 글자는 바꾸지 않고, 따옴표나 괄호 안에서는 나누지 않는다. */
export function breakParagraph(text: string, lines: number): string {
  const out: string[] = []
  let now = ''
  for (const s of splitSentences(text)) {
    const next = now ? `${now} ${s.text}` : s.text
    if (now && linesOf(next) > lines && !open(now) && !/^(이?라고|하고|이?라는|라며|하며)(?=[\s가-힣])/.test(s.text)) { out.push(now); now = s.text } else now = next
  }
  return [...out, now].join('\n\n')
}

const JOSA = ['에서는', '으로는', '에서', '에게', '까지', '부터', '보다', '처럼', '이나', '으로', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '로', '와', '과']
const STOP = new Set('그리고 하지만 그래서 그런데 그러나 있는 없는 하는 되는 있고 없고 하고 것은 것이 것을 때문에 위해 대한 통해 함께 이번 우리 저는 제가 같은 많은 모든 어떤 이런 그런 경우 정도 다른 다시 바로'.split(' '))
export type Repeat = { word: string; count: number }
/** 빼거나 바꿔도 뜻이 그대로인 말. 이름이나 주제어는 여러 번 나오는 것이 당연해서 이 말들만 고칠 곳으로 센다. */
const SOFT = new Set('정말 정말로 진짜 진짜로 매우 아주 너무 너무나 무척 굉장히 상당히 대단히 엄청 엄청나게 몹시 훨씬 사실 사실상 그냥 조금 약간 다소 특히 특별히 결국 마침내 역시 물론 과연 항상 언제나 계속 계속해서 자주 문득 갑자기 점점 점차 천천히 그저 단지 오직 오로지 또한 그리고 그런데 하지만 그러나 그래서 따라서 아마 아마도 어쩌면 마치 거의 완전히 전혀 모두 모든 가장 더욱 더욱더 매번 이렇게 그렇게 이런 그런 어떤 느낌 모습 생각 부분 정도 경우 무언가 어딘가 조용히 고요히 깊이 오래 다시'.split(' '))
const words = (text: string) => text.match(/[가-힣]{2,}/g) ?? []
const variants = (w: string) => [w, ...JOSA.filter(j => w.endsWith(j) && w.length - j.length >= 2).map(j => w.slice(0, -j.length))]
/** 같은 말을 몇 번까지 괜찮다고 볼지. 짧은 글은 세 번, 낱말 250개마다 한 번씩 늘린다. */
export const repeatLimit = (text: string) => 3 + Math.floor(words(text).length / 250)
/** 조사를 떼고 낱말을 센다. */
function countWords(text: string): Repeat[] {
  const tokens = words(text).filter(w => !/(니다|어요|아요|해요|세요|네요|예요|에요)$/.test(w)), seen = new Map<string, number>(), group = new Map<string, number>()
  for (const w of tokens) for (const v of variants(w)) seen.set(v, (seen.get(v) ?? 0) + 1)
  for (const w of tokens) {
    const all = variants(w), base = all.find(v => SOFT.has(v)) ?? all.sort((a, b) => seen.get(b)! - seen.get(a)! || b.length - a.length)[0]
    group.set(base, (group.get(base) ?? 0) + 1)
  }
  return [...group].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count)
}
export function findRepeats(text: string, keywords: string[], skip: string[]): Repeat[] {
  const limit = repeatLimit(text), except = new Set([...keywords, ...keywords.flatMap(k => k.split(/\s+/)), ...skip])
  return countWords(text).filter(x => SOFT.has(x.word) && x.count > limit && !except.has(x.word))
}
const VERBISH = /(하|되|있|없|같|않|싶)[가-힣]{0,2}$|..[한할된될면고며던게듯려지]$|(에서|아서|어서|해서|도록|처럼|으로|라는|다는)$/
/** 이름·책 제목·용어처럼 글의 주제가 되는 말. 고칠 곳으로 세지 않고, AI가 바꾸지 못하게 지킨다. */
export function findTopics(text: string, title: string, keywords: string[], min = 3): Repeat[] {
  const fine = (w: string) => !SOFT.has(w) && !STOP.has(w) && !VERBISH.test(w)
  // 제목과 핵심어에 있는 말은 본문에 한 번만 나와도 지킨다
  const named = [...words(title), ...keywords.flatMap(k => k.split(/\s+/))].flatMap(w => variants(w).filter(v => text.includes(v)).slice(0, 1)).filter(fine)
  const out = countWords(text).filter(x => x.count >= min && fine(x.word)), had = new Set(out.map(x => x.word))
  return [...out, ...[...new Set(named)].filter(w => !had.has(w)).map(word => ({ word, count: text.split(word).length - 1 }))]
}

const HARD = new Map(HARD_WORDS)
const hardRe = () => new RegExp('(?<![가-힣])(' + [...HARD.keys()].sort((a, b) => b.length - a.length).join('|') + ')(?![가-힣])', 'g')
export const findHard = (text: string) => [...text.matchAll(hardRe())].map(m => ({ word: m[1], easy: HARD.get(m[1])!, at: m.index }))
export const easeHard = (text: string) => text.replace(hardRe(), w => HARD.get(w)!)

export type LongSentence = Sentence & { length: number; paragraph: number; cut: Cut | null }
export type LongParagraph = { no: number; text: string; lines: number }
export type HardWord = { word: string; easy: string; at: number; paragraph: number }
export type Fix = { at: number; end: number; from: string; to: string; kinds: Kind[]; lines?: number; ai?: boolean }
export type Result = {
  title: TitleResult; body: string; keywords: string[]; sentences: number; paragraphs: number; average: number; longest: number
  keywordCount: { word: string; count: number }[]
  longSentences: LongSentence[]; longParagraphs: LongParagraph[]; repeats: Repeat[]; hard: HardWord[]; fixes: Fix[]; counts: Counts
}
export function analyze(title: string, body: string, keywords: string[], r: Rules): Result {
  const paras: { text: string; at: number; end: number; no: number; lines: number }[] = []
  let base = 0
  for (const line of body.split('\n')) {
    if (line.trim()) paras.push({ text: line.trim(), at: base, end: base + line.length, no: paras.length + 1, lines: linesOf(line.trim()) })
    base += line.length + 1
  }
  const paraOf = (at: number) => paras.find(p => at >= p.at && at <= p.end)?.no ?? 0
  const all = splitSentences(body).map(s => ({ ...s, length: len(s.text) }))
  const longSentences = all.filter(s => s.length > r.sentence).map(s => ({ ...s, paragraph: paraOf(s.at), cut: findCut(s.text) }))
  const longParagraphs = paras.filter(p => p.lines > r.paragraph).map(({ no, text, lines }) => ({ no, text, lines }))
  const repeats = findRepeats(body, keywords, r.skip)
  const hard = findHard(body).map(h => ({ ...h, paragraph: paraOf(h.at) }))
  const fixes: Fix[] = []
  for (const s of all) {
    const long = splitLong(s.text, r.sentence), split = long !== s.text, to = easeHard(long)
    if (to !== s.text) fixes.push({ at: s.at, end: s.end, from: s.text, to, kinds: [...(split ? ['sentence' as const] : []), ...(findHard(s.text).length ? ['hard' as const] : [])] })
  }
  for (const p of paras) if (p.lines > r.paragraph) {
    const to = breakParagraph(p.text, r.paragraph)
    if (to !== p.text && to.includes('\n')) fixes.push({ at: p.at, end: p.end, from: p.text, to, kinds: ['paragraph'], lines: r.paragraph })
  }
  const t = checkTitle(title, keywords, r)
  return {
    title: t, body, keywords, sentences: all.length, paragraphs: paras.length,
    average: all.length ? Math.round(all.reduce((a, s) => a + s.length, 0) / all.length) : 0,
    longest: all.reduce((a, s) => Math.max(a, s.length), 0),
    keywordCount: keywords.map(word => ({ word, count: body.split(word).length - 1 })),
    longSentences, longParagraphs, repeats, hard, fixes,
    counts: { title: t.issues, sentence: longSentences.length, paragraph: longParagraphs.length, repeat: repeats.length, hard: hard.length },
  }
}

const splitLines = (body: string) => { let at = 0; return body.split('\n').map(text => { const x = { text, at }; at += text.length + 1; return x }) }
/** 고른 고친 예만 넣은 새 글. 원래 글은 바꾸지 않는다. */
export const applyFixes = (body: string, fixes: Fix[]) =>
  splitLines(body).map(({ text, at }) => {
    const inside = fixes.filter(f => f.at >= at && f.end <= at + text.length), para = inside.find(f => f.lines)
    const next = inside.filter(f => !f.lines).sort((a, b) => b.at - a.at).reduce((t, f) => t.slice(0, f.at - at) + f.to + t.slice(f.end - at), text)
    return para ? breakParagraph(next, para.lines!) : next
  }).join('\n')

export const parseKeywords = (s: string) => [...new Set(s.split(',').map(x => x.trim()).filter(Boolean))]
export function validateInput(title: string, body: string, keywords: string[]): string[] {
  const e: string[] = [], n = len(body.trim())
  if (!title.trim()) e.push('제목을 넣어 주세요')
  else if (len(title.trim()) > 100) e.push('제목은 100자까지 넣을 수 있어요')
  if (n < 100 || n > 20000) e.push('본문은 100자에서 2만 자 사이로 넣어 주세요')
  if (keywords.length > 2) e.push('핵심어는 2개까지 정할 수 있어요')
  return e
}
export function validateRules(r: Rules): string[] {
  const ok = (n: number, a: number, b: number) => Number.isInteger(n) && n >= a && n <= b, e: string[] = []
  if (!ok(r.min, 10, 60) || !ok(r.max, 10, 60) || r.min >= r.max) e.push('제목 기준은 10~60자 사이이고, 최소가 최대보다 작아야 해요')
  if (!ok(r.sentence, 30, 150)) e.push('문장 기준은 30~150자 사이예요')
  if (!ok(r.paragraph, 2, 15)) e.push('문단 기준은 2~15줄 사이예요')
  if (!Array.isArray(r.skip) || r.skip.length > 30 || r.skip.some(w => typeof w !== 'string' || w.length > 20)) e.push('뺄 말은 30개까지, 한 개에 20자까지 넣을 수 있어요')
  return e
}
