import { cookies } from 'next/headers'
import { callbackUrl, enabledProviders, keysOf, originOf, PROVIDERS } from '@/lib/oauth'
import { dbReady } from '@/lib/db'
import { randomToken } from '@/lib/session'

export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  if (!dbReady || !enabledProviders().includes(provider)) return Response.redirect(`${originOf(req)}/my?login=notready`)
  const p = PROVIDERS[provider], state = randomToken(18), url = new URL(p.auth)
  url.search = new URLSearchParams({ response_type: 'code', client_id: keysOf(provider).id!, redirect_uri: callbackUrl(req, provider), state, ...(p.scope ? { scope: p.scope } : {}) }).toString()
  ;(await cookies()).set('tc_state', `${provider}.${state}`, { httpOnly: true, secure: !!process.env.VERCEL, sameSite: 'lax', path: '/api/auth', maxAge: 600 })
  return Response.redirect(url)
}
