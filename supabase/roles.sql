do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'misura_runtime') then
    create role misura_runtime nologin noinherit;
  end if;

  if not exists (select 1 from pg_roles where rolname = 'misura_runtime_user') then
    create role misura_runtime_user login inherit;
  end if;
end
$$;

grant misura_runtime to misura_runtime_user;