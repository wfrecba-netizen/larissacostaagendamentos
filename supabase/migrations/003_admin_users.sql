-- ============================================================
-- Migração: múltiplos usuários do painel admin
-- Rode este arquivo no SQL Editor do Supabase depois do schema.sql.
-- É seguro rodar mais de uma vez (idempotente).
-- ============================================================

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null, -- PBKDF2-SHA256 (100k iterações), hex
  password_salt text not null, -- hex, 16 bytes
  created_at timestamptz not null default now()
);

alter table admin_users enable row level security;

grant all on admin_users to service_role;
grant usage on schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Nenhuma policy de leitura pública é criada: só a rota de login do
-- servidor (service_role) acessa esta tabela.
