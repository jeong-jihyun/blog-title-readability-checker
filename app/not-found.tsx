import Link from 'next/link'
import { Art } from '@/components/art'
export default function NotFound() { return <div className="narrow stack center"><Art name="empty" className="art mid-art" /><h1>없는 화면이에요</h1><Link className="btn" href="/">점검으로 가기</Link></div> }
