import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { dbReady, query } from './db'

const NAME = 'tc_session', DAYS = 90
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const randomToken = (n = 32) => randomBytes(n).toString('base64url')
const secure = process.env.NODE_ENV === 'production' && !!process.env.VERCEL

export type User = { id: string; name: string; provider: string; rules: unknown; blog: string | null }

export async function startSession(userId: string) {
  const token = randomToken()
  await query('delete from sessions where expires_at < now()')
  await query(`insert into sessions values ($1, $2, now() + interval '${DAYS} days')`, [hash(token), userId])
  ;(await cookies()).set(NAME, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: DAYS * 86400 })
}
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(NAME)?.value
  if (!token || !dbReady) return null
  return (await query<User>('select u.id, u.name, u.provider, u.rules, u.blog from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [hash(token)]))[0] ?? null
}
export async function endSession() {
  const jar = await cookies(), token = jar.get(NAME)?.value
  if (token && dbReady) await query('delete from sessions where token_hash = $1', [hash(token)])
  jar.delete(NAME)
}
