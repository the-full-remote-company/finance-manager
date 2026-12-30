-- Trial of feature 012, removed in phase 2.
-- The isolation tests empty every table, so they may only run in this database.
\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_database() <> 'trial' THEN
    RAISE EXCEPTION 'this is not the database of the trial';
  END IF;
END
$$;
