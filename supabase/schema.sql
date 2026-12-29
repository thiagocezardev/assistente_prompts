-- Tabela de submissões usada pelo painel analítico.
create table if not exists public.prompt_submissions (
  id uuid primary key,
  timestamp timestamptz not null default now(),
  ip text not null,               -- IP anonimizado (HMAC), nunca o IP real
  original_prompt text not null,
  enriched_prompt text not null,
  explanation text,
  options jsonb not null default '{}'::jsonb,
  was_cached boolean not null default false,
  cached_pattern boolean not null default false
);

create index if not exists prompt_submissions_ts_idx on public.prompt_submissions (timestamp desc);

-- RLS ligado e SEM políticas: só a service role (usada pelo servidor) lê e grava.
-- A anon key, se vazar, não consegue ler os prompts.
alter table public.prompt_submissions enable row level security;
