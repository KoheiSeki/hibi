-- 実行用ロールの名前を、hibi_* から misura_* に変える。
--
-- 新しく作った DB は、roles.sql が、最初から misura_* で作るので、何もしない。
-- すでに hibi_* がある DB だけ、改名する。ロールの改名は、権限と所属を保つ。
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'hibi_runtime_user')
     and not exists (select 1 from pg_roles where rolname = 'misura_runtime_user') then
    alter role hibi_runtime_user rename to misura_runtime_user;
  end if;
  if exists (select 1 from pg_roles where rolname = 'hibi_runtime')
     and not exists (select 1 from pg_roles where rolname = 'misura_runtime') then
    alter role hibi_runtime rename to misura_runtime;
  end if;
end $$;
