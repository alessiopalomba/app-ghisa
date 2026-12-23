-- Original Hevy JSON of the reference data the UI and the metrics need besides workouts (ADR 0015):
-- routines, body measurements and exercise templates. One row per resource and user; `kind` tells them apart.
-- Hevy has no change events for these, so each sync replaces the whole set (rows missing from Hevy get deleted_at).
CREATE TABLE hevy_resource_raw (
    user_id          UUID        NOT NULL,
    kind             TEXT        NOT NULL,
    hevy_id          TEXT        NOT NULL,  -- routine id, template id, or the date of a body measurement
    payload          JSONB       NOT NULL,
    hevy_updated_at  TIMESTAMPTZ,           -- only routines carry it
    synced_at        TIMESTAMPTZ NOT NULL,
    deleted_at       TIMESTAMPTZ,
    PRIMARY KEY (user_id, kind, hevy_id)
);
