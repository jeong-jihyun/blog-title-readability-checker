'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useApp } from './store'

const TABS = [
  { href: '/', label: '점검', also: [], icon: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /> },
  { href: '/title', label: '제목', also: [], icon: <path d="M5 6h14M12 6v13" /> },
  { href: '/body', label: '본문', also: ['/fix', '/recheck'], icon: <><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8M8 12h8M8 16h5" /></> },
  { href: '/history', label: '기록', also: ['/rules'], icon: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
  { href: '/my', label: '내 정보', also: [], icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></> },
]
const Logo = () => <Link className="logo" href="/"><img src="/icon.svg" alt="" />제목거울</Link>

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), { me, toast } = useApp()
  return (
    <>
      <header className="topbar"><Logo />{me.loaded && <Link className="btn sec sm" href="/my">{me.user ? '내 정보' : '로그인'}</Link>}</header>
      <nav className="nav" aria-label="주요 메뉴"><Logo />
        {TABS.map(t => <Link key={t.href} href={t.href} className={t.href === '/body' ? 'mid' : undefined} aria-current={path === t.href || (t.also as string[]).includes(path) ? 'page' : undefined}><span><svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg></span>{t.label}</Link>)}
      </nav>
      <main>{children}</main>
      <div role="status" aria-live="polite">{toast && <div className="toast">{toast}</div>}</div>
    </>
  )
}
