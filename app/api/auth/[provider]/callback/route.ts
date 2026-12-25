import { cookies } from 'next/headers'
import { callbackUrl, enabledProviders, fetchProfile, originOf } from '@/lib/oauth'
import { query } from '@/lib/db'
import { startSession } from '@/lib/session'

export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params, q = new URL(req.url).searchParams, jar = await cookies()
  const back = (r: string) => Response.redirect(`${originOf(req)}/my?login=${r}`)
  const code = q.get('code'), state = q.get('state'), saved = jar.get('tc_state')?.value
  jar.delete({ name: 'tc_state', path: '/api/auth' })
  if (q.get('error')) return back('cancel')
  if (!enabledProviders().includes(provider) || !code || !state || saved !== `${provider}.${state}`) return back('fail')
  try {
    const p = await fetchProfile(provider, code, state, callbackUrl(req, provider))
    const [u] = await query<{ id: string }>('insert into users (provider, provider_id, name) values ($1, $2, $3) on conflict (provider, provider_id) do update set name = excluded.name returning id', [provider, p.id, p.name])
    await startSession(u.id)
    return back('ok')
  } catch (e) {
    console.error('login', provider, e instanceof Error ? e.message : 'unknown')
    return back('fail')
  }
}
