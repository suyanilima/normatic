begin;

-- Histórico permanente de mudanças para Normativos e Acompanhamento de Auditoria.
create table if not exists public.normatic_mudancas_historico (
  id text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9:_ .-]{0,99}$'),
  modulo text not null check (modulo in ('normativos', 'auditorias')),
  registro_id text not null,
  registro_codigo text not null default '',
  registro_nome text not null default '',
  acao text not null check (acao in ('Cadastro', 'Edição', 'Renovação', 'Exclusão')),
  informacao_alterada text not null default '',
  descricao text not null default '',
  responsavel text not null default '',
  referencia text not null default '',
  occurred_at timestamptz not null default now(),
  actor_id uuid references auth.users(id) on delete set null
);

alter table public.normatic_mudancas_historico enable row level security;
revoke all on public.normatic_mudancas_historico from anon, authenticated;
grant select on public.normatic_mudancas_historico to authenticated;

drop policy if exists normatic_team_read on public.normatic_mudancas_historico;
create policy normatic_team_read on public.normatic_mudancas_historico for select to authenticated
  using ((select public.normatic_role()) is not null);

do $$
begin
  if to_regprocedure('auth.jwt()') is not null then
    execute 'drop policy if exists normatic_enforce_mfa on public.normatic_mudancas_historico';
    execute 'create policy normatic_enforce_mfa on public.normatic_mudancas_historico as restrictive for all to authenticated using ((select auth.jwt()->>''aal'') = ''aal2'')';
  end if;
end $$;

create index if not exists normatic_mudancas_mod_data_idx
  on public.normatic_mudancas_historico (modulo, occurred_at desc);
create index if not exists normatic_mudancas_mod_reg_idx
  on public.normatic_mudancas_historico (modulo, registro_id);

create or replace function public.normatic_mudancas_list(p_modulo text, limit_rows integer default 500) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  if public.normatic_role() is null then
    raise exception 'Acesso restrito aos membros autorizados da equipe.' using errcode = '42501';
  end if;
  if p_modulo not in ('normativos', 'auditorias') then
    raise exception 'Módulo inválido para histórico de mudanças.';
  end if;
  select coalesce(jsonb_agg(item), '[]'::jsonb) into rows
  from (
    select jsonb_build_object(
      'id', h.id,
      'modulo', h.modulo,
      'registroId', h.registro_id,
      'registroCodigo', h.registro_codigo,
      'registroNome', h.registro_nome,
      'acao', h.acao,
      'informacaoAlterada', h.informacao_alterada,
      'descricao', h.descricao,
      'responsavel', coalesce(nullif(h.responsavel, ''), u.email, 'Usuário'),
      'referencia', h.referencia,
      'data', h.occurred_at
    ) as item
    from public.normatic_mudancas_historico h
    left join auth.users u on u.id = h.actor_id
    where h.modulo = p_modulo
    order by h.occurred_at desc
    limit least(greatest(coalesce(limit_rows, 500), 1), 1000)
  ) sub;
  return rows;
end $$;

create or replace function public.normatic_mudancas_add(entry jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor_email text; v_modulo text; v_acao text; v_id text;
begin
  if coalesce(public.normatic_role(), '') not in ('admin', 'editor') then
    raise exception 'Você não possui permissão para alterar os dados da equipe.' using errcode = '42501';
  end if;
  if entry is null or jsonb_typeof(entry) <> 'object' then
    raise exception 'Registro de histórico inválido.';
  end if;
  v_id := left(coalesce(entry->>'id', ''), 100);
  v_modulo := coalesce(entry->>'modulo', '');
  v_acao := coalesce(entry->>'acao', 'Edição');
  if v_id = '' or v_modulo not in ('normativos', 'auditorias') then
    raise exception 'Identificação ou módulo inválido no histórico.';
  end if;
  if v_acao not in ('Cadastro', 'Edição', 'Renovação', 'Exclusão') then
    v_acao := 'Edição';
  end if;

  select email into actor_email from auth.users where id = auth.uid();

  insert into public.normatic_mudancas_historico (
    id, modulo, registro_id, registro_codigo, registro_nome, acao,
    informacao_alterada, descricao, responsavel, referencia, occurred_at, actor_id
  ) values (
    v_id,
    v_modulo,
    left(coalesce(entry->>'registroId', ''), 100),
    left(coalesce(entry->>'registroCodigo', ''), 80),
    left(coalesce(entry->>'registroNome', ''), 240),
    v_acao,
    left(coalesce(entry->>'informacaoAlterada', ''), 1000),
    left(coalesce(entry->>'descricao', ''), 4000),
    left(coalesce(nullif(actor_email, ''), nullif(entry->>'responsavel', ''), 'Usuário'), 160),
    left(coalesce(entry->>'referencia', ''), 200),
    coalesce((entry->>'data')::timestamptz, now()),
    auth.uid()
  ) on conflict (id) do nothing;

  return entry;
end $$;

revoke all on function public.normatic_mudancas_list(text, integer) from public, anon;
revoke all on function public.normatic_mudancas_add(jsonb) from public, anon;
grant execute on function public.normatic_mudancas_list(text, integer) to authenticated;
grant execute on function public.normatic_mudancas_add(jsonb) to authenticated;

commit;
