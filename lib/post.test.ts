import test from 'node:test'
import assert from 'node:assert/strict'
import { extractPost, normalizeUrl } from './post.ts'
import { fetchPage, isPublicIp } from './fetch-page.ts'

const P = '오늘은 책 한 권을 소개하려고 합니다. 읽는 내내 마음이 편안해지는 이야기였습니다.'
test('주소 정리: 네이버 여러 꼴', () => {
  for (const s of ['https://blog.naver.com/abc/123', 'blog.naver.com/abc/123?x=1', 'https://m.blog.naver.com/PostView.naver?blogId=abc&logNo=123']) assert.equal(normalizeUrl(s)?.href, 'https://m.blog.naver.com/abc/123')
  for (const s of ['https://blog.naver.com/abc', 'ftp://a.com', 'http://localhost', 'https://a.com:8080', 'https://u:p@a.com', '그냥 글']) assert.equal(normalizeUrl(s), null, s)
  assert.equal(normalizeUrl('my.tistory.com/12#a')?.href, 'https://my.tistory.com/12')
})
test('네이버: 문단·빈 글자·그림 설명', () => {
  const p = extractPost(`<meta property="og:title" content="책 이야기 : 네이버 블로그"><div class="se-main-container"><p class="se-text-paragraph"><span>${P}</span></p><p>\u200b</p><p>둘째 <b>문단</b>입니다.</p><div class="se-caption">그림 설명</div><script>x()</script></div><div>댓글</div>`, new URL('https://m.blog.naver.com/a/1'))
  assert.deepEqual(p, { title: '책 이야기', body: `${P}\n\n둘째 문단입니다.`, source: '네이버 블로그' })
})
test('티스토리: 광고·관련 글 제외, 연결 도메인', () => {
  const p = extractPost(`<meta property="og:title" content="제목"><link href="https://t1.daumcdn.net/tistory_admin/a.css"><article><h1>제목</h1><div class="tt_article_useless_p_margin contents_style"><p>${P}</p><div class="revenue_unit_wrap">광고</div><pre>코드</pre><div class="another_category">다른 글</div><p>끝<br>다음 줄</p></div></article>`, new URL('https://my.kr/1'))
  assert.equal(p?.source, '티스토리'); assert.equal(p?.body, `${P}\n\n끝\n다음 줄`)
})
test('워드프레스: 사이트 이름과 목차 제외', () => {
  const p = extractPost(`<meta name="generator" content="WordPress 6.8"><meta property="og:site_name" content="내 집"><meta property="og:title" content="제목 - 내 집"><article><header>날짜</header><div class="entry-content"><div class="ez-toc-container">목차</div><h2>소제목</h2><p>${P}</p><div class="sharedaddy">공유</div></div></article>`, new URL('https://a.com/x'))
  assert.deepEqual(p, { title: '제목', body: `소제목\n\n${P}`, source: '워드프레스' })
})
test('본문이 없으면 null', () => assert.equal(extractPost('<title>x</title><p>로그인</p>', new URL('https://a.com')), null))
test('내부망 주소는 막음', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '172.20.0.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::']) assert.equal(isPublicIp(ip), false, ip)
  for (const ip of ['8.8.8.8', '2606:4700::1111']) assert.equal(isPublicIp(ip), true)
  for (const u of ['http://127.0.0.1/', 'http://2130706433/', 'http://[::1]/', 'http://localhost/']) await assert.rejects(fetchPage(new URL(u), normalizeUrl), /열 수 없는/, u)
})
test('깊게 꼬이거나 아주 긴 화면도 빠르게 끝남', () => {
  const t = performance.now(), u = new URL('https://a.com')
  extractPost('<div>'.repeat(300000), u); extractPost('<article>' + '<p>가</p>'.repeat(200000) + '</article>', u)
  assert.ok(performance.now() - t < 3000, `${performance.now() - t}ms`)
})
test('글자 기호 풀기', () => assert.equal(extractPost(`<h1>A &amp; B</h1><article><p>${P} &lt;끝&gt;</p></article>`, new URL('https://a.com'))?.title, 'A & B'))
