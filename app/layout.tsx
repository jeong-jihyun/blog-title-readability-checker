import type { Metadata, Viewport } from 'next'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './globals.css'
import { AppProvider } from '@/components/store'
import { Shell } from '@/components/shell'

export const metadata: Metadata = {
  title: { default: '제목거울 · 블로그 제목과 가독성 점검', template: '%s · 제목거울' },
  icons: '/icon.svg',
  description: '네이버·티스토리·워드프레스 글 주소만 넣으면 제목 길이, 핵심어 위치, 긴 문장과 문단, 반복 표현, 어려운 말을 이유와 함께 점검해 드려요.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#F7FCFD' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body><AppProvider><Shell>{children}</Shell></AppProvider></body></html>
}
