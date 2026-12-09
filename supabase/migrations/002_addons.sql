-- ============================================================
-- Migração: adicionais (upsell) no agendamento
-- Rode este arquivo no SQL Editor do Supabase depois do schema.sql.
-- É seguro rodar mais de uma vez (idempotente).
-- ============================================================

create table if not exists addons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_minutes int not null default 10,
  price_cents int not null default 0,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

alter table appointments
  add column if not exists addon_id uuid references addons (id),
  add column if not exists addon_name_snapshot text,
  add column if not exists addon_price_cents int not null default 0;

alter table addons enable row level security;

drop policy if exists "addons_public_read" on addons;
create policy "addons_public_read" on addons for select using (active = true);

grant all on addons to service_role;
grant usage on schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

insert into addons (name, description, duration_minutes, price_cents, position)
select 'Epilação de buço', 'Adicional rápido de cera/linha no buço', 10, 1000, 1
where not exists (select 1 from addons where name = 'Epilação de buço');
