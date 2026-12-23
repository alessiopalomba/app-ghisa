-- Every change we send to Hevy leaves one row here (ADR 0015, 0018): the version Hevy had before and the body we
-- sent, so a bad write can be undone by hand. The row is written before the request, so a failed attempt shows too:
-- completed_at stays empty then. hevy_updated_after is Hevy's own update time in its answer.
CREATE TABLE hevy_write_audit (
    id                    UUID         PRIMARY KEY,
    user_id               UUID         NOT NULL,
    resource_kind         VARCHAR(40)  NOT NULL,
    resource_id           VARCHAR(100) NOT NULL,
    attempted_at          TIMESTAMPTZ  NOT NULL,
    previous_payload      JSONB        NOT NULL,
    sent_payload          JSONB        NOT NULL,
    hevy_updated_before   TIMESTAMPTZ,
    hevy_updated_after    TIMESTAMPTZ,
    completed_at          TIMESTAMPTZ
);
CREATE INDEX hevy_write_audit_resource_idx ON hevy_write_audit (user_id, resource_kind, resource_id, attempted_at DESC);
