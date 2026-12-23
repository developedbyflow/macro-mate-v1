-- A meal made once, whose recipes and foods can be put in any plan or in the journal.
CREATE TABLE saved_meals (
    id uuid PRIMARY KEY,
    name text NOT NULL,
    items jsonb NOT NULL,
    created_by uuid NOT NULL,
    kitchen_id uuid NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    deleted_at timestamptz,
    version bigint NOT NULL
);

CREATE INDEX ix_saved_meals_kitchen_id ON saved_meals (kitchen_id);
CREATE INDEX ix_saved_meals_version ON saved_meals (version);
