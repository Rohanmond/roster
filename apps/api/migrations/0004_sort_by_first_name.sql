-- The list shows "Arjun Khan", so A-Z follows the first name, then the last.
-- Postgres 16 can't change a generated column's expression, so rebuild it.
-- Dropping the column drops contacts_name_idx with it.
ALTER TABLE contacts
  DROP COLUMN sort_name,
  ADD COLUMN sort_name text GENERATED ALWAYS AS (
    lower(first_name || coalesce(' ' || last_name, ''))) STORED;
CREATE INDEX contacts_name_idx ON contacts (account_id, sort_name, id);
