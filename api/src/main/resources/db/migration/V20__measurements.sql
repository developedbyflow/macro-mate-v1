-- Body measurements other than the weight: "waist", or a measure someone made, like "Solduri". A measure exists as long as it has a row.
CREATE TABLE measurements (
    id uuid PRIMARY KEY,
    date date NOT NULL,
    measure character varying(40) NOT NULL,
    unit character varying(10) NOT NULL,
    value double precision NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    deleted_at timestamptz,
    version bigint NOT NULL
);

CREATE INDEX ix_measurements_user_id_date ON measurements (user_id, date);
CREATE INDEX ix_measurements_version ON measurements (version);
