-- ============================================================
-- Schema do app de agendamento do studio de sobrancelhas
-- Rode este arquivo no SQL Editor do Supabase (https://app.supabase.com)
-- ============================================================

create extension if not exists "pgcrypto";

-- Configurações gerais do negócio (uma única linha, id = 1)
create table if not exists settings (
  id int primary key default 1,
  business_name text not null default 'Studio de Sobrancelhas',
  timezone text not null default 'America/Sao_Paulo',
  slot_interval_minutes int not null default 30,
  deposit_percent int not null default 50, -- % cobrado como sinal
  min_hours_before_booking int not null default 2, -- não deixa agendar em cima da hora
  owner_whatsapp_number text, -- número da profissional em formato internacional, ex: 5581999998888
  address text,
  instagram text,
  constraint single_row check (id = 1)
);

insert into settings (id) values (1) on conflict (id) do nothing;

-- Serviços oferecidos
create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_minutes int not null default 60,
  price_cents int not null default 0,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Horário de funcionamento semanal (0 = domingo ... 6 = sábado)
create table if not exists business_hours (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  is_closed boolean not null default false,
  unique (weekday)
);

insert into business_hours (weekday, start_time, end_time, is_closed)
select w, '09:00', '18:00', (w = 0)
from unnest(array[0,1,2,3,4,5,6]) as w
on conflict (weekday) do nothing;

-- Dias específicos bloqueados (feriados, férias, folgas)
create table if not exists blocked_dates (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  reason text
);

-- Agendamentos
create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references services (id),
  service_name_snapshot text not null,
  service_price_cents_snapshot int not null,
  client_name text not null,
  client_phone text not null, -- formato internacional, ex: 5581999998888
  date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show')),
  deposit_amount_cents int not null default 0,
  deposit_status text not null default 'not_required'
    check (deposit_status in ('not_required', 'pending', 'paid', 'failed')),
  payment_provider_id text, -- id do pagamento no Mercado Pago, se houver
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_date on appointments (date);
create index if not exists idx_appointments_status on appointments (status);

-- Evita dois agendamentos sobrepostos no mesmo horário (ignora cancelados)
create or replace function check_appointment_overlap()
returns trigger as $$
begin
  if new.status = 'cancelled' then
    return new;
  end if;

  if exists (
    select 1 from appointments
    where date = new.date
      and status != 'cancelled'
      and id != coalesce(new.id, gen_random_uuid())
      and (new.start_time, new.end_time) overlaps (start_time, end_time)
  ) then
    raise exception 'Esse horário já está ocupado.';
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_check_appointment_overlap on appointments;
create trigger trg_check_appointment_overlap
  before insert or update on appointments
  for each row execute function check_appointment_overlap();

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_appointments_updated_at on appointments;
create trigger trg_appointments_updated_at
  before update on appointments
  for each row execute function set_updated_at();

-- ============================================================
-- Row Level Security
-- Todo o acesso ao banco (público e admin) passa pelas rotas do
-- servidor Next.js, que usam a service_role key e por isso ignoram
-- RLS. As políticas abaixo são só uma segunda camada de proteção,
-- caso a chave anônima venha a ser usada diretamente no futuro.
-- ============================================================

alter table settings enable row level security;
alter table services enable row level security;
alter table business_hours enable row level security;
alter table blocked_dates enable row level security;
alter table appointments enable row level security;

create policy "settings_public_read" on settings for select using (true);
create policy "services_public_read" on services for select using (active = true);
create policy "business_hours_public_read" on business_hours for select using (true);
create policy "blocked_dates_public_read" on blocked_dates for select using (true);

-- Nenhuma policy de insert/update/delete é criada para o público:
-- essas operações só acontecem via rotas do servidor com a service_role key.

-- Alguns serviços de exemplo (pode editar/apagar pelo painel admin depois)
insert into services (name, description, duration_minutes, price_cents, position) values
  ('Design de sobrancelhas com henna', 'Modelagem + henna', 45, 4500, 1),
  ('Design de sobrancelhas', 'Modelagem na pinça/cera', 30, 3500, 2),
  ('Lash lifting', 'Alongamento e curvatura natural dos cílios', 60, 12000, 3),
  ('Micropigmentação', 'Micropigmentação de sobrancelhas', 90, 50000, 4)
on conflict do nothing;
