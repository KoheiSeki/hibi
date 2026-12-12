do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'misura_runtime') then
    raise exception 'misura_runtime が無い';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'misura_runtime_user') then
    raise exception 'misura_runtime_user が無い';
  end if;
  if exists (select 1 from pg_roles where rolname in ('hibi_runtime', 'hibi_runtime_user')) then
    raise exception '古いロールが残っている';
  end if;
  if not has_table_privilege('misura_runtime', 'app.captures', 'select, insert, update, delete') then
    raise exception 'misura_runtime に、app.captures の権限が無い';
  end if;
end $$;
