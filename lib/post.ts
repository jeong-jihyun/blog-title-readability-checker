import { Parser } from 'htmlparser2'

/* 블로그 글 화면(HTML)에서 제목과 본문 글자만 뽑는다. 통신은 하지 않는다. */
export type Post = { title: string; body: string; source: string }

/** 네이버 글은 실제 내용이 다른 주소(모바일 화면)에 있어 바꿔 준다. */
export function normalizeUrl(input: string): URL | null {
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`) } catch { return null }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return null
  if (/^(m\.)?blog\.naver\.com$/i.test(u.hostname)) {
    const id = u.searchParams.get('blogId') ?? u.pathname.split('/')[1], no = u.searchParams.get('logNo') ?? u.pathname.split('/')[2]
    if (!/^[\w-]+$/.test(id ?? '') || !/^\d+$/.test(no ?? '')) return null
    return new URL(`https://m.blog.naver.com/${id}/${no}`)
  }
  u.hash = ''
  return u
}
export const isNaverHome = (s: string) => /^(https?:\/\/)?(m\.)?blog\.naver\.com/i.test(s.trim())

/* 앞에 있는 것부터 찾는다. #은 id, .은 class, 그 밖은 태그 이름 */
const NAVER = ['.se-main-container', '.post_ct', '#viewTypeSelector', '.se_component_wrap', '#postViewArea']
const TISTORY = ['.tt_article_useless_p_margin', '.contents_style', '.article_view', '.article-view', '.entry-content', '.area_view', '.article_content']
const WORDPRESS = ['.entry-content', '.wp-block-post-content', '.post-content', '.post-entry', '.single-content']
const COMMON = ['article', 'main']
const TARGETS = [...new Set([...NAVER, ...TISTORY, ...WORDPRESS, ...COMMON])]
/** 본문이 아닌 것: 코드, 그림 설명, 광고, 목차, 공유 단추, 관련 글 */
const DROP_TAG = new Set('script,style,noscript,iframe,svg,button,form,textarea,select,nav,aside,header,footer,figcaption,pre,ins,template'.split(','))
const DROP_NAME = new Set('se-caption,se-oglink,se-placesMap,se-file,another_category,container_postbtn,revenue_unit_wrap,article_related,tt-plugin,sharedaddy,jp-relatedposts,addtoany_share_save_container,post-navigation,comments-area,comments,wp-caption-text,toc_container,ez-toc-container,lwptoc,adsbygoogle'.split(','))
const BLOCK = new Set('p,div,section,article,main,h1,h2,h3,h4,h5,h6,li,ul,ol,blockquote,table,tr,td,th,figure,dl,dt,dd'.split(','))
const VOID = new Set('area,base,br,col,embed,hr,img,input,link,meta,source,track,wbr'.split(','))
const MAX_DEPTH = 500

const clean = (s: string) => s.replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\u00a0/g, ' ').split('\n').map(l => l.replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{2,}/g, '\n\n').trim()

/** 화면을 처음부터 한 번만 훑으며 필요한 글자만 모은다. 일부러 깊게 꼬아 둔 화면에도 느려지지 않는다. */
function scan(html: string) {
  const meta = new Map<string, string>(), found = new Map<string, string>()
  const stack: { name: string; drop: boolean; open: string[] }[] = []
  const live = new Map<string, { depth: number; parts: string[] }>()
  let dropped = 0, title = '', h1 = '', h1Done = false, tooDeep = false
  const put = (t: string) => { if (!dropped) for (const c of live.values()) c.parts.push(t) }
  const parser = new Parser({
    onopentag(name, attr) {
      if (tooDeep) return
      if (name === 'meta') { const k = attr.property ?? attr.name; if (k && attr.content && !meta.has(k.toLowerCase())) meta.set(k.toLowerCase(), attr.content.trim()); return }
      if (name === 'br' || name === 'hr') return put('\n')
      if (VOID.has(name)) return
      if (stack.length >= MAX_DEPTH) { tooDeep = true; return }
      const names = (attr.class ?? '').split(/\s+/).filter(Boolean)
      const drop = DROP_TAG.has(name) || names.some(n => DROP_NAME.has(n)) || DROP_NAME.has(attr.id ?? '') || attr['aria-hidden'] === 'true' || 'hidden' in attr
      if (drop) dropped++
      if (BLOCK.has(name)) put('\n')
      const open: string[] = []
      if (!dropped) for (const t of TARGETS) {
        if (live.has(t) || !(t[0] === '.' ? names.includes(t.slice(1)) : t[0] === '#' ? attr.id === t.slice(1) : name === t)) continue
        live.set(t, { depth: stack.length, parts: [] }); open.push(t)
      }
      stack.push({ name, drop, open })
    },
    ontext(t) {
      const top = stack.at(-1)?.name
      if (top === 'title' && !title && stack.length < 5) title = t.trim()
      if (!h1Done && stack.some(s => s.name === 'h1')) h1 += t
      put(t.replace(/\s+/g, ' '))
    },
    onclosetag(name) {
      if (VOID.has(name) || stack.at(-1)?.name !== name) return
      const s = stack.pop()!
      if (name === 'h1' && h1.trim()) h1Done = true
      if (BLOCK.has(name)) put('\n')
      if (s.drop) dropped--
      for (const t of s.open) { const text = clean(live.get(t)!.parts.join('')); live.delete(t); if (text.length > (found.get(t)?.length ?? 0)) found.set(t, text) }
    },
  }, { decodeEntities: true, lowerCaseTags: true })
  // 조금씩 넣다가 비정상으로 깊으면 바로 그만둔다
  for (let i = 0; i < html.length && !tooDeep; i += 16384) parser.write(html.slice(i, i + 16384))
  if (!tooDeep) parser.end()
  return { meta: (k: string) => meta.get(k) ?? '', found, title, h1: h1.trim() }
}

export function extractPost(html: string, url: URL): Post | null {
  const { meta, found, title: pageTitle, h1 } = scan(html)
  const naver = url.hostname === 'm.blog.naver.com', generator = meta('generator')
  const tistory = !naver && (url.hostname.endsWith('.tistory.com') || /tistory/i.test(generator) || /tistory_admin|t1\.daumcdn\.net\/tistory/.test(html))
  const wordpress = !naver && !tistory && (url.hostname.endsWith('.wordpress.com') || /wordpress/i.test(generator) || /\/wp-(content|includes)\//.test(html))
  const source = naver ? '네이버 블로그' : tistory ? '티스토리' : wordpress ? '워드프레스' : '기타'
  const siteName = meta('og:site_name')
  let title = (meta('og:title') || h1 || pageTitle).replace(/\s+/g, ' ').replace(/\s*:\s*네이버\s*블로그\s*$/, '').trim()
  for (const sep of [' - ', ' | ', ' – ', ' — ', ' :: ']) if (siteName && title.endsWith(sep + siteName)) title = title.slice(0, -(sep + siteName).length).trim()
  for (const s of [...(naver ? NAVER : tistory ? TISTORY : wordpress ? WORDPRESS : [...WORDPRESS, ...TISTORY]), ...(naver ? [] : COMMON)]) {
    const body = found.get(s)
    if (body && body.length >= 30) return title ? { title, body, source } : null
  }
  return null
}
