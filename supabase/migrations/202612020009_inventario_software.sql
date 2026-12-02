begin;

-- Inventário de Sistemas e Soluções de Software (TRE-AC) e Histórico permanente de alterações.
create table if not exists public.normatic_inventario_software (
  id text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9:_ .-]{0,99}$'),
  codigo text generated always as (coalesce(payload->>'codigo', '')) stored,
  nome text generated always as (coalesce(payload->>'nome', '')) stored,
  categoria text generated always as (coalesce(payload->>'categoria', '')) stored,
  origem text generated always as (coalesce(payload->>'origem', '')) stored,
  situacao text generated always as (coalesce(payload->>'situacao', '')) stored,
  unidade_responsavel text generated always as (coalesce(payload->>'unidadeResponsavel', '')) stored,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  position integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.normatic_inventario_software enable row level security;
revoke all on public.normatic_inventario_software from anon, authenticated;
grant select on public.normatic_inventario_software to authenticated;

drop policy if exists normatic_team_read on public.normatic_inventario_software;
create policy normatic_team_read on public.normatic_inventario_software for select to authenticated
  using ((select public.normatic_role()) is not null);

create index if not exists normatic_inv_sw_nome_idx on public.normatic_inventario_software (lower(nome));
create index if not exists normatic_inv_sw_codigo_idx on public.normatic_inventario_software (codigo);
create index if not exists normatic_inv_sw_situacao_idx on public.normatic_inventario_software (situacao);

-- Histórico permanente de mudanças (preservado mesmo após exclusão de um software).
create table if not exists public.normatic_inventario_historico (
  id text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9:_ .-]{0,99}$'),
  software_id text not null,
  software_codigo text not null default '',
  software_nome text not null default '',
  acao text not null check (acao in ('Cadastro', 'Edição', 'Exclusão')),
  informacao_alterada text not null default '',
  descricao text not null default '',
  responsavel text not null default '',
  referencia text not null default '',
  occurred_at timestamptz not null default now(),
  actor_id uuid references auth.users(id) on delete set null
);

alter table public.normatic_inventario_historico enable row level security;
revoke all on public.normatic_inventario_historico from anon, authenticated;
grant select on public.normatic_inventario_historico to authenticated;

drop policy if exists normatic_team_read on public.normatic_inventario_historico;
create policy normatic_team_read on public.normatic_inventario_historico for select to authenticated
  using ((select public.normatic_role()) is not null);

create index if not exists normatic_inv_hist_occurred_idx on public.normatic_inventario_historico (occurred_at desc);
create index if not exists normatic_inv_hist_sw_idx on public.normatic_inventario_historico (software_id);

-- Política restritiva MFA (AAL2) quando auth.jwt() estiver disponível.
do $$
begin
  if to_regprocedure('auth.jwt()') is not null then
    execute 'drop policy if exists normatic_enforce_mfa on public.normatic_inventario_software';
    execute 'create policy normatic_enforce_mfa on public.normatic_inventario_software as restrictive for all to authenticated using ((select auth.jwt()->>''aal'') = ''aal2'')';
    execute 'drop policy if exists normatic_enforce_mfa on public.normatic_inventario_historico';
    execute 'create policy normatic_enforce_mfa on public.normatic_inventario_historico as restrictive for all to authenticated using ((select auth.jwt()->>''aal'') = ''aal2'')';
  end if;
end $$;

-- Trilha geral de auditoria do sistema, caso a migração 005 já tenha sido aplicada.
do $$
begin
  if to_regprocedure('public.normatic_audit_change()') is not null then
    execute 'drop trigger if exists normatic_audit_change on public.normatic_inventario_software';
    execute 'create trigger normatic_audit_change after insert or update or delete on public.normatic_inventario_software for each row execute function public.normatic_audit_change()';
  end if;
end $$;

create or replace function public.normatic_inventario_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if public.normatic_role() is null then
    raise exception 'Acesso restrito aos membros autorizados da equipe.' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(payload order by coalesce(payload->>'codigo', ''), lower(coalesce(payload->>'nome', '')), id), '[]'::jsonb)
    into rows
    from public.normatic_inventario_software;
  return rows;
end $$;

create or replace function public.normatic_inventario_history_list(limit_rows integer default 500) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if public.normatic_role() is null then
    raise exception 'Acesso restrito aos membros autorizados da equipe.' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(item), '[]'::jsonb) into rows
  from (
    select jsonb_build_object(
      'id', h.id,
      'softwareId', h.software_id,
      'softwareCodigo', h.software_codigo,
      'softwareNome', h.software_nome,
      'acao', h.acao,
      'informacaoAlterada', h.informacao_alterada,
      'descricao', h.descricao,
      'responsavel', coalesce(nullif(h.responsavel, ''), u.email, 'Usuário'),
      'referencia', h.referencia,
      'data', h.occurred_at
    ) as item
    from public.normatic_inventario_historico h
    left join auth.users u on u.id = h.actor_id
    order by h.occurred_at desc
    limit least(greatest(coalesce(limit_rows, 500), 1), 1000)
  ) sub;
  return rows;
end $$;

create or replace function public.normatic_inventario_upsert(item jsonb, history_entry jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor_email text;
begin
  if coalesce(public.normatic_role(), '') not in ('admin', 'editor') then
    raise exception 'Você não possui permissão para alterar os dados da equipe.' using errcode = '42501';
  end if;
  if item is null or jsonb_typeof(item) <> 'object' then
    raise exception 'Registro de software inválido.';
  end if;
  if jsonb_typeof(item->'id') is distinct from 'string' or coalesce(item->>'id', '') = '' or length(item->>'id') > 100 then
    raise exception 'Identificação inválida para software.';
  end if;
  if coalesce(btrim(item->>'nome'), '') = '' then
    raise exception 'Informe o nome do software.';
  end if;

  insert into public.normatic_inventario_software as stored (id, payload, position, updated_by)
  values (item->>'id', item, 0, auth.uid())
  on conflict (id) do update
    set payload = excluded.payload,
        updated_by = excluded.updated_by,
        updated_at = now()
    where stored.payload is distinct from excluded.payload;

  if history_entry is not null and jsonb_typeof(history_entry) = 'object' and coalesce(history_entry->>'id', '') <> '' then
    select email into actor_email from auth.users where id = auth.uid();
    insert into public.normatic_inventario_historico (
      id, software_id, software_codigo, software_nome, acao,
      informacao_alterada, descricao, responsavel, referencia, occurred_at, actor_id
    ) values (
      left(history_entry->>'id', 100),
      left(coalesce(history_entry->>'softwareId', item->>'id'), 100),
      left(coalesce(history_entry->>'softwareCodigo', item->>'codigo', ''), 50),
      left(coalesce(history_entry->>'softwareNome', item->>'nome', ''), 200),
      case when (history_entry->>'acao') in ('Cadastro', 'Edição', 'Exclusão') then history_entry->>'acao' else 'Edição' end,
      left(coalesce(history_entry->>'informacaoAlterada', ''), 1000),
      left(coalesce(history_entry->>'descricao', ''), 4000),
      left(coalesce(nullif(actor_email, ''), nullif(history_entry->>'responsavel', ''), 'Usuário'), 160),
      left(coalesce(history_entry->>'referencia', ''), 200),
      coalesce((history_entry->>'data')::timestamptz, now()),
      auth.uid()
    ) on conflict (id) do nothing;
  end if;

  return item;
end $$;

create or replace function public.normatic_inventario_delete(target_id text, history_entry jsonb default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare removed integer; actor_email text;
begin
  if coalesce(public.normatic_role(), '') not in ('admin', 'editor') then
    raise exception 'Você não possui permissão para alterar os dados da equipe.' using errcode = '42501';
  end if;
  if coalesce(btrim(target_id), '') = '' then
    raise exception 'Identificação inválida para exclusão.';
  end if;

  delete from public.normatic_inventario_software where id = target_id;
  get diagnostics removed = row_count;

  if removed > 0 and history_entry is not null and jsonb_typeof(history_entry) = 'object' and coalesce(history_entry->>'id', '') <> '' then
    select email into actor_email from auth.users where id = auth.uid();
    insert into public.normatic_inventario_historico (
      id, software_id, software_codigo, software_nome, acao,
      informacao_alterada, descricao, responsavel, referencia, occurred_at, actor_id
    ) values (
      left(history_entry->>'id', 100),
      left(coalesce(history_entry->>'softwareId', target_id), 100),
      left(coalesce(history_entry->>'softwareCodigo', ''), 50),
      left(coalesce(history_entry->>'softwareNome', ''), 200),
      'Exclusão',
      left(coalesce(history_entry->>'informacaoAlterada', 'Registro removido'), 1000),
      left(coalesce(history_entry->>'descricao', 'Software excluído do inventário.'), 4000),
      left(coalesce(nullif(actor_email, ''), nullif(history_entry->>'responsavel', ''), 'Usuário'), 160),
      left(coalesce(history_entry->>'referencia', ''), 200),
      coalesce((history_entry->>'data')::timestamptz, now()),
      auth.uid()
    ) on conflict (id) do nothing;
  end if;

  return removed > 0;
end $$;

revoke all on function public.normatic_inventario_list() from public, anon;
revoke all on function public.normatic_inventario_history_list(integer) from public, anon;
revoke all on function public.normatic_inventario_upsert(jsonb, jsonb) from public, anon;
revoke all on function public.normatic_inventario_delete(text, jsonb) from public, anon;
grant execute on function public.normatic_inventario_list() to authenticated;
grant execute on function public.normatic_inventario_history_list(integer) to authenticated;
grant execute on function public.normatic_inventario_upsert(jsonb, jsonb) to authenticated;
grant execute on function public.normatic_inventario_delete(text, jsonb) to authenticated;

commit;
