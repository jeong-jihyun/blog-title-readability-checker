import { ok } from '@/lib/api'
import { dbReady } from '@/lib/db'
import { enabledProviders } from '@/lib/oauth'
import { aiReady } from '@/lib/gemini'
import { currentUser } from '@/lib/session'
export async function GET() {
  const u = await currentUser().catch(() => null)
  return ok({ user: u && { name: u.name, provider: u.provider, rules: u.rules, blog: u.blog }, providers: dbReady ? enabledProviders() : [], storage: dbReady, ai: aiReady() })
}
