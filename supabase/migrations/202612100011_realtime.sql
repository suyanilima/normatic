-- Habilita Supabase Realtime nas tabelas do Normatic para sincronização instantânea entre usuários conectados.
-- Idempotente: pode ser executado mais de uma vez sem erro.

do $$
declare
  tabela text;
  tabelas text[] := array[
    'normatic_revision',
    'normatic_auditorias',
    'normatic_inventario_software',
    'normatic_inventario_historico',
    'normatic_servidores_tre',
    'normatic_historico_mudancas'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tabela in array tabelas loop
      if to_regclass('public.' || tabela) is not null
         and not exists (
           select 1
           from pg_publication_tables
           where pubname = 'supabase_realtime'
             and schemaname = 'public'
             and tablename = tabela
         ) then
        execute format('alter publication supabase_realtime add table public.%I', tabela);
      end if;
    end loop;
  end if;
end $$;
