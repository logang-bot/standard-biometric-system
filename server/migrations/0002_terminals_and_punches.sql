CREATE TABLE terminals (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    serial_number text NOT NULL UNIQUE,
    name text CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked')),
    first_contact_at timestamptz NOT NULL DEFAULT now(),
    last_contact_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT approved_terminals_have_a_name CHECK (status <> 'approved' OR name IS NOT NULL)
);

-- The collation makes ALMACÉN and almacén the same name in every installation,
-- whatever the locale of its database.
CREATE UNIQUE INDEX terminals_approved_name ON terminals (lower(name COLLATE "und-x-icu"))
    WHERE status = 'approved';

-- status and method are the terminal's codes as it sent them, or null if it
-- sent none.
CREATE TABLE punches (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    terminal_id bigint NOT NULL REFERENCES terminals,
    employee_number text NOT NULL,
    local_time timestamp NOT NULL,
    instant timestamptz NOT NULL,
    status smallint,
    method smallint,
    received_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX punches_once
    ON punches (terminal_id, employee_number, local_time, COALESCE(status, -1));

CREATE INDEX punches_by_local_time ON punches (local_time, id);

CREATE FUNCTION refuse_to_alter_punches() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'punches are never changed or deleted';
END
$$;

CREATE TRIGGER punches_never_altered BEFORE UPDATE OR DELETE ON punches
    FOR EACH ROW EXECUTE FUNCTION refuse_to_alter_punches();

CREATE TRIGGER punches_never_emptied BEFORE TRUNCATE ON punches
    FOR EACH STATEMENT EXECUTE FUNCTION refuse_to_alter_punches();

CREATE TABLE unreadable_lines (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    terminal_id bigint NOT NULL REFERENCES terminals,
    line text NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now()
);
