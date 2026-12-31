-- The company and its recovery code. The key allows only one row.
CREATE TABLE installation (
    only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
    company_name text NOT NULL CHECK (char_length(btrim(company_name)) BETWEEN 1 AND 100),
    recovery_code_hash text NOT NULL
);

-- The usernames are always in lower case, so UNIQUE is enough.
CREATE TABLE users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,30}$'),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
    role text NOT NULL CHECK (role IN ('admin', 'hr', 'read_only')),
    password_hash text NOT NULL,
    password_is_temporary boolean NOT NULL,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Only the hash of each key is kept, so nobody can use what is read here.
CREATE TABLE sessions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users,
    key_hash bytea NOT NULL UNIQUE,
    opened_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    ended_at timestamptz
);

CREATE INDEX sessions_open_by_user ON sessions (user_id) WHERE ended_at IS NULL;

-- subject is the name that what changed had at that moment. before and after
-- have only the fields that changed.
CREATE TABLE activity (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    happened_at timestamptz NOT NULL DEFAULT now(),
    user_id bigint NOT NULL REFERENCES users,
    action text NOT NULL,
    subject text,
    before jsonb,
    after jsonb
);

CREATE FUNCTION refuse_to_alter_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'the activity history is never changed or deleted';
END
$$;

CREATE TRIGGER activity_never_altered BEFORE UPDATE OR DELETE ON activity
    FOR EACH ROW EXECUTE FUNCTION refuse_to_alter_activity();

CREATE TRIGGER activity_never_emptied BEFORE TRUNCATE ON activity
    FOR EACH STATEMENT EXECUTE FUNCTION refuse_to_alter_activity();
