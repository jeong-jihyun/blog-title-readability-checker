import { fail, ok, sameOrigin } from '@/lib/api'
import { endSession } from '@/lib/session'
export async function POST(req: Request) { if (!sameOrigin(req)) return fail(403, 'FORBIDDEN', '허용되지 않은 요청이에요'); await endSession(); return ok() }
