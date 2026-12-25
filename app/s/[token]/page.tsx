import Link from 'next/link'
import { KIND_LABEL, KINDS, total, type Counts } from '@/lib/core'
import { dbReady, query } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const metadata = { title: '공유받은 점검 요약', robots: { index: false } }
export default async function Share({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const row = dbReady ? (await query<{ counts: Counts; at: Date }>('select counts, created_at as at from shares where token = $1 and expires_at > now()', [token]))[0] : undefined
  if (!row) return <div className="narrow stack"><h1>볼 수 없는 링크예요</h1><div className="card stack"><p>기간이 지났거나 보낸 사람이 지운 링크예요.</p><Link className="btn" href="/">제목거울로 가기</Link></div></div>
  const n = total(row.counts)
  return (
    <div className="narrow stack">
      <div><h1>공유받은 점검 요약</h1><p className="muted">{new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'Asia/Seoul' }).format(row.at)} 점검 · 제목과 본문은 들어 있지 않아요.</p></div>
      <div className="hero"><p>점검 결과</p><strong>{n ? `고칠 곳 ${n}군데` : '고칠 곳 없음'}</strong><p className="small">읽기 쉬움을 위한 제안이에요. 검색 순위를 보장하지 않아요.</p></div>
      <div className="card">{KINDS.map(k => <div className="item row between" key={k}><b>{KIND_LABEL[k]}</b><span className={`tag ${row.counts[k] ? k : 'fine'}`}>{row.counts[k] ? `${row.counts[k]}군데` : '없음'}</span></div>)}</div>
      <Link className="btn" href="/">내 글도 점검하기</Link>
    </div>
  )
}
