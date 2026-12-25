import test from 'node:test'
import assert from 'node:assert/strict'
import { accept, acceptTitles, mergeFixes, pickTargets, readAsk, toFix, toneOf } from './ai.ts'
import { analyze, applyFixes, DEFAULT_RULES as R, repeatLimit } from './core.ts'
import { SAMPLE } from './sample.ts'

const from = '1922년에 나온 『싯다르타』는 헤르만 헤세가 쓴 소설이고 깨달음을 찾아 집을 떠난 한 사람의 긴 여정을 아주 고요한 문장으로 담아낸 작품입니다.'
test('AI 답 거르기: 숫자·책 제목·영문이 바뀌면 버림', () => {
  const good = '1922년에 나온 『싯다르타』는 헤르만 헤세가 쓴 소설입니다. 깨달음을 찾아 집을 떠난 한 사람의 긴 여정을 고요한 문장으로 담았습니다.'
  const t = { from, avoid: [] }
  assert.equal(accept(t, good, 60), good)
  for (const bad of [good.replace('1922', '1923'), good.replace('『싯다르타』', '이 책'), good + ' Siddhartha입니다.', good.replace('. 깨', '.\n깨'), from, '', null, '짧습니다.', good.slice(0, -1)]) assert.equal(accept(t, bad, 60), null)
  assert.equal(accept({ from: '정말 좋은 의자라서 정말 편했습니다.', avoid: ['정말'] }, '아주 좋은 의자라서 정말 편했습니다.', 60), '아주 좋은 의자라서 정말 편했습니다.')
})
test('제목 후보는 기준 글자 수만, 없던 숫자는 버림', () => {
  assert.deepEqual(acceptTitles(['캠핑 의자 한 달 써 본 솔직한 후기입니다', '짧은 제목', '캠핑 의자 3종 한 달 써 본 솔직한 후기입니다', 3], SAMPLE.title, ['캠핑 의자'], R), ['캠핑 의자 한 달 써 본 솔직한 후기입니다'])
})
test('고칠 문장 고르기와 합치기', () => {
  const r = analyze(SAMPLE.title, SAMPLE.body, ['캠핑 의자'], R), t = pickTargets(r)
  assert.ok(r.longSentences.every(s => t.some(x => x.at === s.at))); assert.deepEqual(t.map(x => x.id), t.map((_, i) => i + 1)); for (const x of t) assert.equal(r.body.slice(x.at, x.end), x.from)
  const all = mergeFixes(r.fixes, [toFix(t[0], '바꾼 문장입니다.')]); assert.equal(all.filter(f => f.at === t[0].at && !f.lines).length, 1); assert.ok(applyFixes(r.body, all).includes('바꾼 문장입니다.'))
  assert.equal(toneOf(SAMPLE.body), '합니다체')
})
test('긴 글은 반복 기준을 늘리고 제목에 있는 말은 빼고 셈', () => {
  const long = '오늘 의자를 샀습니다. 바람이 분다. 나무 아래 앉아 하늘 구름을 봅니다. '.repeat(40)
  assert.ok(repeatLimit(long) > 3); assert.equal(repeatLimit('의자 하나'), 3)
  assert.ok(!analyze('의자 이야기', '의자를 의자는 의자가 의자도 의자의 '.repeat(5), [], R).repeats.some(x => x.word === '의자'))
})
test('요청 확인', () => {
  const ok = { items: [{ id: 1, from: '문장', avoid: ['말'] }], limit: 60, tone: '합니다체' }
  assert.ok(readAsk(ok)); for (const b of [null, {}, { ...ok, items: [] }, { ...ok, items: Array(13).fill(ok.items[0]) }, { ...ok, limit: 5 }, { ...ok, items: [{ id: 1, from: 'x'.repeat(1501), avoid: [] }] }]) assert.equal(readAsk(b), null)
})
