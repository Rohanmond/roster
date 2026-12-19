CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id    uuid NOT NULL,
  name          text NOT NULL CHECK (name <> ''),
  email         text NOT NULL CHECK (email <> ''),
  password_hash text NOT NULL,
  created_at    timestamptz(3) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));

CREATE TABLE sessions (
  id_hash    bytea PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz(3) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE TABLE contacts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  first_name text NOT NULL CHECK (first_name <> ''),
  last_name  text,
  email      text CHECK (email <> ''),
  phone      text,
  company    text,
  version    integer NOT NULL DEFAULT 1,
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  updated_at timestamptz(3) NOT NULL DEFAULT now(),
  sort_name  text GENERATED ALWAYS AS (
    lower(coalesce(last_name || ' ', '') || first_name)) STORED,
  search_text text GENERATED ALWAYS AS (
    lower(first_name || ' ' || coalesce(last_name, '') || ' ' ||
          coalesce(email, '') || ' ' ||
          regexp_replace(coalesce(phone, ''), '\D', '', 'g'))) STORED
);

CREATE UNIQUE INDEX contacts_email_uq ON contacts (account_id, lower(email));
CREATE INDEX contacts_name_idx    ON contacts (account_id, sort_name, id);
CREATE INDEX contacts_created_idx ON contacts (account_id, created_at DESC, id DESC);
CREATE INDEX contacts_company_idx ON contacts (account_id, lower(company) text_pattern_ops);
CREATE INDEX contacts_search_idx  ON contacts USING gin (search_text gin_trgm_ops);

CREATE TABLE tags (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  name       text NOT NULL CHECK (name <> '')
);
CREATE UNIQUE INDEX tags_name_uq ON tags (account_id, lower(name));

CREATE TABLE contact_tags (
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  tag_id     uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (contact_id, tag_id)
);
CREATE INDEX contact_tags_tag_idx ON contact_tags (tag_id, contact_id);

CREATE TABLE contact_activity (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id uuid NOT NULL,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  type       text NOT NULL CHECK (type IN ('CONTACT_UPDATED', 'TAG_ADDED', 'TAG_REMOVED')),
  payload    jsonb NOT NULL,
  version    integer,
  actor_id   uuid NOT NULL REFERENCES users(id),
  created_at timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX contact_activity_idx ON contact_activity (contact_id, id DESC);