-- Apply only to a fresh, separately provisioned PostgreSQL database llx_draft_stage_*
-- via a migration role distinct from the existing restricted llx_draft_runtime role.
BEGIN;
DO $$ BEGIN
 IF current_database() !~ '^llx_draft_stage_[a-z0-9_]+$' THEN RAISE EXCEPTION 'Staging database required'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='llx_draft_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb) THEN RAISE EXCEPTION 'Restricted runtime role required'; END IF;
 IF pg_has_role('llx_draft_runtime',current_user,'MEMBER') THEN RAISE EXCEPTION 'Separate migration owner required'; END IF;
END $$;
CREATE SCHEMA llx_draft_stage;
REVOKE ALL ON SCHEMA llx_draft_stage FROM PUBLIC;
CREATE TABLE llx_draft_stage.draft (
 id uuid PRIMARY KEY, owner_subject text NOT NULL CHECK(length(owner_subject) BETWEEN 1 AND 300),
 service_id text NOT NULL CHECK(service_id ~ '^P[1-5]/[0-9]+$'), source_path text NOT NULL CHECK(length(source_path) BETWEEN 1 AND 1024),
 source_sha256 text NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,owner_subject)
);
CREATE TABLE llx_draft_stage.revision (
 draft_id uuid NOT NULL, owner_subject text NOT NULL, version integer NOT NULL CHECK(version>0),
 payload bytea NOT NULL CHECK(octet_length(payload) BETWEEN 1 AND 4000000), payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[0-9a-f]{64}$'),
 text_sha256 text NOT NULL CHECK(text_sha256 ~ '^[0-9a-f]{64}$'), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(draft_id,version), FOREIGN KEY(draft_id,owner_subject) REFERENCES llx_draft_stage.draft(id,owner_subject)
);
ALTER TABLE llx_draft_stage.draft ENABLE ROW LEVEL SECURITY;
ALTER TABLE llx_draft_stage.draft FORCE ROW LEVEL SECURITY;
ALTER TABLE llx_draft_stage.revision ENABLE ROW LEVEL SECURITY;
ALTER TABLE llx_draft_stage.revision FORCE ROW LEVEL SECURITY;
CREATE POLICY draft_read ON llx_draft_stage.draft FOR SELECT TO llx_draft_runtime USING(owner_subject=current_setting('larenlex.draft_owner',true));
CREATE POLICY draft_append ON llx_draft_stage.draft FOR INSERT TO llx_draft_runtime WITH CHECK(owner_subject=current_setting('larenlex.draft_owner',true));
CREATE POLICY revision_read ON llx_draft_stage.revision FOR SELECT TO llx_draft_runtime USING(owner_subject=current_setting('larenlex.draft_owner',true));
CREATE POLICY revision_append ON llx_draft_stage.revision FOR INSERT TO llx_draft_runtime WITH CHECK(owner_subject=current_setting('larenlex.draft_owner',true));
REVOKE ALL ON ALL TABLES IN SCHEMA llx_draft_stage FROM PUBLIC;
GRANT USAGE ON SCHEMA llx_draft_stage TO llx_draft_runtime;
GRANT SELECT, INSERT ON llx_draft_stage.draft,llx_draft_stage.revision TO llx_draft_runtime;
COMMIT;
