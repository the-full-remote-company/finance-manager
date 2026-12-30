-- Stops with an error if the rights of the two roles do not fit. Run it with
-- psql, connected as the role that runs the migrations.
--
--  - That role needs BYPASSRLS. The sign-in looks up an account through a
--    function that runs with the rights of its creator. Without the right it
--    finds nobody, and no one can sign in.
--  - `app` must not have it, not even through another role. Row level security
--    would not apply, and every workspace could read the others (Article I).

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF NOT (SELECT rolbypassrls OR rolsuper FROM pg_roles WHERE rolname = current_user) THEN
    RAISE EXCEPTION 'the role that runs the migrations has no BYPASSRLS: nobody could sign in';
  END IF;

  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app') THEN
    RAISE EXCEPTION 'the role app does not exist';
  END IF;

  IF EXISTS (
    SELECT FROM pg_roles
    WHERE (rolbypassrls OR rolsuper) AND pg_has_role('app', oid, 'MEMBER')
  ) THEN
    RAISE EXCEPTION 'the role app can bypass row level security';
  END IF;
END
$$;

\echo 'Roles: the owner can bypass row level security, app cannot.'
