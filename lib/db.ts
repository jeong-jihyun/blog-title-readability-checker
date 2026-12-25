import { Pool } from 'pg'

const url = process.env.DATABASE_URL
export const dbReady = !!url
let pool: Pool | undefined
let schema: Promise<unknown> | undefined

const SCHEMA = `
create table if not exists users (id uuid primary key default gen_random_uuid(), provider text not null, provider_id text not null, name text not null, rules jsonb, blog text, created_at timestamptz not null default now(), unique (provider, provider_id));
create table if not exists sessions (token_hash text primary key, user_id uuid not null references users(id) on delete cascade, expires_at timestamptz not null);
create table if not exists checks (id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade, title_head text not null, first_counts jsonb not null, counts jsonb not null, created_at timestamptz not null default now());
create index if not exists checks_user on checks (user_id, created_at desc);
alter table checks add column if not exists doc jsonb;
create table if not exists shares (token text primary key, key_hash text not null, counts jsonb not null, created_at timestamptz not null default now(), expires_at timestamptz not null);
`

export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!url) throw new Error('DATABASE_URL 없음')
  pool ??= new Pool({ connectionString: url, max: 3 })
  // 처음 한 번만 표를 만든다. 실패하면 다음 요청에서 다시 시도한다.
  // 한 번에 보낸 여러 문장은 한 묶음으로 처리되며, 잠금으로 동시 생성을 막는다.
  schema ??= pool.query(`select pg_advisory_xact_lock(395); ${SCHEMA}`).catch(e => { schema = undefined; throw e })
  await schema
  return (await pool.query(sql, params)).rows as T[]
}
