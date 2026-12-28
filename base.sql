-- ¿Qué cocino?: pegar todo esto UNA vez en Supabase > SQL Editor > Run.
-- Solo crea cosas nuevas que empiezan con "cocina". No toca ninguna otra tabla.
-- Se puede volver a correr sin perder datos.

create table if not exists public.cocinas (
  codigo  text primary key,            -- se guarda el hash, no el código
  datos   jsonb  not null default '{}',
  version bigint not null default 1,
  tocada  timestamptz not null default now()
);
-- Consultas a la IA por día, para que una sola casa no se gaste el cupo gratis de todas.
alter table public.cocinas add column if not exists usos int not null default 0;
alter table public.cocinas add column if not exists dia date not null default current_date;
-- Nadie lee ni escribe la tabla directamente: solo por las funciones de abajo.
alter table public.cocinas enable row level security;
revoke all on public.cocinas from anon, authenticated;

-- Cada casa tiene la suya, esté compartida o no. Hay un tope para que no la use cualquiera.
create or replace function public.cocina_crear(p_codigo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if length(p_codigo) < 16 or length(p_codigo) > 100 then raise exception 'codigo invalido'; end if;
  lock table public.cocinas in share row exclusive mode;
  delete from public.cocinas where datos = '{}' and tocada < now() - interval '1 day'; -- las que quedaron vacías
  if (select count(*) from public.cocinas) >= 20 then raise exception 'no quedan cocinas'; end if;
  insert into public.cocinas (codigo) values (encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex'));
  return public.cocina_abrir(p_codigo, 0);
end $$;

create or replace function public.cocina_abrir(p_codigo text, p_version bigint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('version', c.version, 'datos', case when c.version = p_version then null else c.datos end)
  from public.cocinas c where c.codigo = encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex')
$$;

-- Junta los cambios en vez de pisar todo: si los dos tocan cosas distintas a la vez, quedan las dos.
create or replace function public.cocina_guardar(p_codigo text, p_cambios jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.cocinas; n jsonb; h text := encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex');
begin
  if jsonb_typeof(p_cambios) <> 'object' then raise exception 'datos invalidos'; end if;
  select * into r from public.cocinas where codigo = h for update;
  if not found then return null; end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into n
    from jsonb_each(r.datos || p_cambios) e where e.value <> 'null'::jsonb;
  if length(n::text) > 1500000 then raise exception 'no hay mas lugar'; end if;
  update public.cocinas set datos = n, version = r.version + 1, tocada = now() where codigo = h returning * into r;
  return jsonb_build_object('version', r.version, 'datos', r.datos);
end $$;

-- La usa la función "cocina" antes de cada consulta: 'si', 'tope' o 'no' (código equivocado).
create or replace function public.cocina_usar(p_codigo text)
returns text language plpgsql security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; n int;
  h text := encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex');
begin
  update public.cocinas set usos = case when dia = hoy then usos + 1 else 1 end, dia = hoy where codigo = h returning usos into n;
  return case when n is null then 'no' when n > 80 then 'tope' else 'si' end;
end $$;

revoke all on function public.cocina_crear(text), public.cocina_abrir(text, bigint), public.cocina_guardar(text, jsonb), public.cocina_usar(text) from public;
grant execute on function public.cocina_crear(text), public.cocina_abrir(text, bigint), public.cocina_guardar(text, jsonb), public.cocina_usar(text) to anon, authenticated;
notify pgrst, 'reload schema';
