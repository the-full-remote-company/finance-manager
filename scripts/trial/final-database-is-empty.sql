-- Trial of feature 012, removed in phase 2.
-- The trial never writes to the final database. This proves it.
\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_database() = 'trial' THEN
    RAISE EXCEPTION 'this is the database of the trial, not the final one';
  END IF;
  IF EXISTS (
    SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r', 'p') AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
  ) THEN
    RAISE EXCEPTION 'the final database is not empty';
  END IF;
END
$$;

\echo 'The final database is empty.'
