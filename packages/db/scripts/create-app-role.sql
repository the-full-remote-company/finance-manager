-- Creates the role `app` on a hosted database, or gives it a new password.
-- Run it with psql, connected as the role that owns the database:
--
--   APP_DB_PASSWORD=... psql "$DATABASE_URL_OWNER" -f packages/db/scripts/create-app-role.sql
--
-- Article I: the application must connect as a role that is neither superuser
-- nor table owner. init-roles.sql does the same for the local container, with
-- a fixed password and the fixed database name `finance`.

\set ON_ERROR_STOP on

-- Read from the environment, so that the password is not visible in the list
-- of processes or in the history of the terminal.
\getenv app_password APP_DB_PASSWORD
\if :{?app_password}
\else
  DO $$ BEGIN RAISE EXCEPTION 'APP_DB_PASSWORD is not set'; END $$;
\endif

SELECT NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app') AS app_is_missing \gset
\if :app_is_missing
  CREATE ROLE app WITH NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
\endif
ALTER ROLE app WITH LOGIN PASSWORD :'app_password';

GRANT CONNECT ON DATABASE :"DBNAME" TO app;
GRANT USAGE ON SCHEMA public TO app;

-- No table grants here: each migration grants what its tables need.
REVOKE CREATE ON SCHEMA public FROM app;
