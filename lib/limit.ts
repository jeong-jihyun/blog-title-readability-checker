/** 한 사람이 1분에 보낼 수 있는 요청 수를 서버마다 센다. */
export function limiter(perMinute: number) {
  const hits = new Map<string, number[]>()
  return (req: Request) => {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local', now = Date.now(), list = (hits.get(ip) ?? []).filter(t => now - t < 60000)
    if (hits.size > 5000) hits.clear()
    list.push(now); hits.set(ip, list); return list.length > perMinute
  }
}
