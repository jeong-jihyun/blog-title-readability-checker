import { lookup as dnsLookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP } from 'node:net'

/* 사용자가 넣은 주소를 서버가 대신 여는 곳. 내부망 주소로는 절대 연결하지 않는다. */
const blocked = new BlockList()
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) blocked.addSubnet(ip, bits, 'ipv4')
const global6 = new BlockList(); global6.addSubnet('2000::', 3, 'ipv6')
const special6 = new BlockList(); for (const [ip, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]] as const) special6.addSubnet(ip, bits, 'ipv6')
export const isPublicIp = (ip: string) => isIP(ip) === 4 ? !blocked.check(ip, 'ipv4') : isIP(ip) === 6 ? global6.check(ip, 'ipv6') && !special6.check(ip, 'ipv6') : false

export class PageError extends Error {}
const MAX = 4_000_000

function get(url: URL, signal: AbortSignal): Promise<{ status: number; location?: string; type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, '')
    if (isIP(host) && !isPublicIp(host)) return reject(new PageError('열 수 없는 주소예요'))
    const req = (url.protocol === 'https:' ? https : http).get(url, {
      signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; TitleCheck/1.0; +https://blog-title-readability-checker.vercel.app)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'ko,en;q=0.5', 'accept-encoding': 'identity' },
      // 이름을 풀어 나온 실제 IP를 연결 직전에 검사한다(이름만 바꿔 내부로 들어오는 것도 막음)
      lookup: (name, opts, cb) => dnsLookup(name, { all: true, family: opts.family as number | undefined }, (e, list) => {
        if (e) return cb(e, '', 0)
        const ok = list.filter(a => isPublicIp(a.address))
        if (!ok.length || ok.length !== list.length) return cb(new PageError('열 수 없는 주소예요'), '', 0)
        if (opts.all) (cb as any)(null, ok); else cb(null, ok[0].address, ok[0].family)
      }),
    }, res => {
      const chunks: Buffer[] = []; let size = 0
      const status = res.statusCode ?? 0, location = res.headers.location, type = res.headers['content-type'] ?? ''
      if (status >= 300 && status < 400) { res.destroy(); return resolve({ status, location, type, body: Buffer.alloc(0) }) }
      res.on('data', (c: Buffer) => { size += c.length; if (size > MAX) { res.destroy(); reject(new PageError('화면이 너무 커서 읽지 못했어요')) } else chunks.push(c) })
      res.on('end', () => resolve({ status, type, body: Buffer.concat(chunks) })); res.on('error', reject)
    })
    req.on('error', reject)
  })
}

export async function fetchPage(start: URL, normalize: (s: string) => URL | null): Promise<{ html: string; url: URL }> {
  const signal = AbortSignal.timeout(12000)
  let url = start
  for (let i = 0; i < 5; i++) {
    const r = await get(url, signal)
    if (r.status >= 300 && r.status < 400 && r.location) {
      const next = normalize(new URL(r.location, url).href)
      if (!next || next.href === url.href) throw new PageError('글 주소를 찾지 못했어요. 글 하나를 연 화면의 주소를 넣어 주세요')
      url = next; continue
    }
    if (r.status === 404 || r.status === 410) throw new PageError('글을 찾지 못했어요. 주소를 확인해 주세요')
    if (r.status !== 200) throw new PageError('블로그가 글을 보여 주지 않았어요. 글을 복사해 아래에 붙여 넣어 주세요')
    if (r.type && !/html/i.test(r.type)) throw new PageError('블로그 글 주소가 아니에요')
    const charset = /charset=["']?([\w-]+)/i.exec(r.type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(r.body.subarray(0, 2048).toString('latin1'))?.[1] ?? 'utf-8'
    let html: string
    try { html = new TextDecoder(charset).decode(r.body) } catch { html = r.body.toString('utf8') }
    return { html, url }
  }
  throw new PageError('주소가 너무 여러 번 바뀌어 읽지 못했어요')
}
