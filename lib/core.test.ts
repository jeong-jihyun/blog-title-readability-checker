import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, applyFixes, breakParagraph, checkTitle, DEFAULT_RULES as R, findCut, findHard, findRepeats, findTopics, head, len, splitSentences, validateInput, validateRules } from './core.ts'
import { HARD_WORDS } from './hard-words.ts'
import { SAMPLE } from './sample.ts'

test('글자 수: 공백·이모지·결합 문자', () => {
  assert.equal(len('캠핑 의자'), 5); assert.equal(len('👨‍👩‍👧 가족'), 4); assert.equal(len(''), 0); assert.equal(head('👨‍👩‍👧가나다', 2), '👨‍👩‍👧가')
})
test('문장 나누기: 소수점·주소·번호는 나누지 않음', () => {
  assert.deepEqual(splitSentences('무게는 1.5kg입니다. 주소는 a.com/b.c 입니다! "좋아요." 끝').map(s => s.text), ['무게는 1.5kg입니다.', '주소는 a.com/b.c 입니다!', '"좋아요."', '끝'])
  assert.deepEqual(splitSentences('1. 첫째입니다.\n2. 둘째입니다.').map(s => s.text), ['1. 첫째입니다.', '2. 둘째입니다.'])
  const t = '가나.  다라.\n\n마바.'; for (const s of splitSentences(t)) assert.equal(t.slice(s.at, s.end), s.text)
})
test('제목: 길이 경계와 핵심어 위치', () => {
  assert.equal(checkTitle('가'.repeat(19), [], R).size, '짧음'); assert.equal(checkTitle('가'.repeat(20), [], R).size, '알맞음')
  assert.equal(checkTitle('가'.repeat(28), [], R).size, '알맞음'); assert.equal(checkTitle('가'.repeat(29), [], R).size, '긺')
  assert.equal(checkTitle('캠핑 의자 3종 한 달 써 본 후기', ['캠핑 의자'], R).keywords[0].position, '앞쪽')
  assert.equal(checkTitle('한 달 동안 직접 써 본 캠핑 의자', ['캠핑 의자'], R).keywords[0].position, '끝쪽')
  assert.equal(checkTitle('다른 제목', ['캠핑 의자'], R).keywords[0].position, '없음')
})
test('반복: 빼도 되는 말만 세고 이름·주제어는 세지 않음', () => {
  assert.deepEqual(findRepeats('정말 좋다 정말로 좋고 정말 좋은 정말', [], []), [{ word: '정말', count: 3 }].filter(x => x.count > 3))
  assert.deepEqual(findRepeats('생각이 생각은 생각을 생각도', [], []), [{ word: '생각', count: 4 }]); assert.deepEqual(findRepeats('정말 정말 정말', [], []), [])
  assert.deepEqual(findRepeats('싯다르타는 싯다르타가 싯다르타를 싯다르타의 싯다르타', [], []), [])
  assert.deepEqual(findRepeats('정말 정말 정말 정말', [], ['정말']), [])
  assert.deepEqual(findTopics('고빈다는 고빈다가 고빈다를 강물은 강물이', '강물 이야기', []).map(x => x.word).sort(), ['강물', '고빈다'])
  assert.ok(findTopics(SAMPLE.body, '', []).some(x => x.word === '무게'))
})
test('어려운 말: 다른 낱말 속은 건드리지 않음', () => {
  assert.deepEqual(findHard('설치가 용이합니다. 필히 보세요').map(h => h.easy), ['쉽습니다', '꼭'])
  assert.deepEqual(findHard('불필히요 즉시성 다소곳이 상기시킨다'), [])
  assert.equal(new Set(HARD_WORDS.map(h => h[0])).size, HARD_WORDS.length)
})
test('긴 문장 나누기: 말끝을 맞추고, 자신 없으면 고친 예를 만들지 않음', () => {
  assert.match(findCut('의자를 펴는 데 걸리는 시간은 처음에 5분 정도였지만 몇 번 해 보니 요령이 생겨서 금방 펼 수 있었습니다.')!.edited, /정도였습니다\. 하지만 몇 번/)
  assert.match(findCut('무게는 1kg이 조금 넘는 편이지만 가방에 넣고 오래 걸으면 어깨가 아파서 쉬었어요.')!.edited, /편이에요\. 하지만/)
  assert.equal(findCut('멀리서 보면 그 산이 아주 작아 보이지만 가까이 가서 보면 정말 크고 높다는 걸 알았습니다.')!.edited, '')
  assert.equal(findCut('가나다'), null)
})
test('전체 점검과 고친 예 넣기: 원래 글은 그대로', () => {
  const r = analyze(SAMPLE.title, SAMPLE.body, ['캠핑 의자'], R)
  assert.deepEqual(r.counts, { title: 2, sentence: 2, paragraph: 1, repeat: 1, hard: 3 }); assert.equal(r.body, SAMPLE.body)
  const next = applyFixes(r.body, r.fixes), a = analyze(SAMPLE.title, next, ['캠핑 의자'], R)
  assert.equal(a.counts.hard, 0); assert.equal(a.counts.sentence, 1); assert.equal(applyFixes(r.body, []), r.body)
})
test('입력·기준 검증', () => {
  assert.equal(validateInput('', '짧다', ['a', 'b', 'c']).length, 3); assert.equal(validateInput('제목', '가'.repeat(100), []).length, 0); assert.equal(validateInput('제목', '가'.repeat(20001), []).length, 1)
  assert.equal(validateRules(R).length, 0); assert.equal(validateRules({ ...R, min: 30 }).length, 1); assert.equal(validateRules({ ...R, sentence: NaN }).length, 1)
})
test('2만 자도 1초 안에', () => {
  const t = performance.now(); analyze('제목', (SAMPLE.body + '\n').repeat(48).slice(0, 20000), [], R); assert.ok(performance.now() - t < 1000)
})
test('긴 문단은 글자를 바꾸지 않고 문장 끝에서만 나눔', () => {
  const p = '주말마다 캠핑을 다니다 보니 무거운 의자가 늘 부담이었습니다. '.repeat(8).trim(), r = analyze('제목', p, [], R), n = applyFixes(p, r.fixes)
  assert.equal(r.counts.paragraph, 1); assert.equal(n.replace(/\s/g, ''), p.replace(/\s/g, '')); assert.equal(analyze('제목', n, [], R).counts.paragraph, 0)
  assert.ok(!breakParagraph('그는 “' + '정말 길게 이어지는 이야기를 했습니다. '.repeat(8) + '끝입니다.” 하고 말했습니다.', 5).includes('\n'))
})
test('문단과 문장을 함께 고쳐도 서로 깨지지 않음', () => {
  const s = '이 의자는 접어서 가방에 넣고 다니기에는 정말 편리하지만 바닥이 고르지 않은 곳에서는 다리가 흔들려서 받침을 따로 챙겨야 합니다.', b = `첫 줄입니다.\n${`${s} `.repeat(4).trim()}\n끝 줄입니다.`
  const r = analyze('제목', b, [], R), n = applyFixes(b, r.fixes), a = analyze('제목', n, [], R)
  assert.match(n, /편리합니다\. 하지만 바닥/); assert.equal(a.counts.sentence, 0); assert.equal(a.counts.paragraph, 0); assert.ok(n.startsWith('첫 줄입니다.\n') && n.endsWith('\n끝 줄입니다.'))
})
