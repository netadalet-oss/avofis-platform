-- PUBLIC RELEASE SUBSET ONLY. For isolated recovery databases. Not a complete Supabase backup.
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
SET search_path=public,extensions,pg_catalog;
-- Original release receipt is not publicly readable. Only its referenced keys are reconstructed.
CREATE TABLE public.ll_public_release_receipts(release_key text PRIMARY KEY);
CREATE TABLE public.ll_public_service_inventory (
  "service_id" text NOT NULL,
  "service_name" text NOT NULL,
  "group_id" text NOT NULL,
  "forms_count" integer NOT NULL,
  "verified_forms_count" integer NOT NULL,
  "field_count" integer NOT NULL,
  "controls_count" integer NOT NULL,
  "reference_count" integer NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_form_index (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "integrity" text NOT NULL,
  "field_count" integer NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_control_index (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "format" text NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_reference_index (
  "relation_id" integer NOT NULL,
  "service_id" text NOT NULL,
  "kind" text NOT NULL,
  "original" text NOT NULL,
  "verification" text DEFAULT 'UNVERIFIED'::text NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_form_library (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "source_text" text NOT NULL,
  "chunks" jsonb NOT NULL,
  "fields" jsonb NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_control_library (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "source_text" text NOT NULL,
  "format" text NOT NULL,
  "rows" jsonb,
  "release_key" text NOT NULL
);
ALTER TABLE public.ll_public_control_index ADD CONSTRAINT "ll_public_control_index_format_check" CHECK ((format = ANY (ARRAY['csv'::text, 'md'::text])));
ALTER TABLE public.ll_public_control_index ADD CONSTRAINT "ll_public_control_index_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_control_index ADD CONSTRAINT "ll_public_control_index_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_check" CHECK ((encode(digest(convert_to(source_text, 'UTF8'::name), 'sha256'::text), 'hex'::text) = source_sha256));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_check1" CHECK ((((format = 'csv'::text) AND (jsonb_typeof(rows) = 'array'::text)) OR ((format = 'md'::text) AND (rows IS NULL))));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_format_check" CHECK ((format = ANY (ARRAY['csv'::text, 'md'::text])));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_public_form_index ADD CONSTRAINT "ll_public_form_index_integrity_check" CHECK ((integrity = ANY (ARRAY['BYTE_HASH_MATCH'::text, 'UNRESOLVED'::text])));
ALTER TABLE public.ll_public_form_index ADD CONSTRAINT "ll_public_form_index_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_form_index ADD CONSTRAINT "ll_public_form_index_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_check" CHECK ((encode(digest(convert_to(source_text, 'UTF8'::name), 'sha256'::text), 'hex'::text) = source_sha256));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_check1" CHECK ((jsonb_array_length(chunks) = (jsonb_array_length(fields) + 1)));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_chunks_check" CHECK ((jsonb_typeof(chunks) = 'array'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_fields_check" CHECK ((jsonb_typeof(fields) = 'array'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_public_reference_index ADD CONSTRAINT "ll_public_reference_index_kind_check" CHECK ((kind = ANY (ARRAY['official_urls'::text, 'ecli_codes'::text])));
ALTER TABLE public.ll_public_reference_index ADD CONSTRAINT "ll_public_reference_index_pkey" PRIMARY KEY (relation_id);
ALTER TABLE public.ll_public_reference_index ADD CONSTRAINT "ll_public_reference_index_verification_check" CHECK ((verification = 'UNVERIFIED'::text));
ALTER TABLE public.ll_public_service_inventory ADD CONSTRAINT "ll_public_service_inventory_pkey" PRIMARY KEY (service_id);
ALTER TABLE public.ll_public_control_index ADD CONSTRAINT "ll_public_control_index_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_control_index ADD CONSTRAINT "ll_public_control_index_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_path_fkey" FOREIGN KEY (path) REFERENCES ll_public_control_index(path);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_form_index ADD CONSTRAINT "ll_public_form_index_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_form_index ADD CONSTRAINT "ll_public_form_index_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_path_fkey" FOREIGN KEY (path) REFERENCES ll_public_form_index(path);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_reference_index ADD CONSTRAINT "ll_public_reference_index_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_reference_index ADD CONSTRAINT "ll_public_reference_index_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_service_inventory ADD CONSTRAINT "ll_public_service_inventory_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_service_inventory ADD CONSTRAINT "ll_public_service_inventory_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_services(service_id);
ALTER TABLE public.ll_public_service_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_service_inventory FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_index ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_index FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_index ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_index FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_reference_index ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_reference_index FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_library FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_library FORCE ROW LEVEL SECURITY;
CREATE POLICY "public_read" ON public.ll_public_control_index AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_control_library AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_form_index AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_form_library AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_reference_index AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_service_inventory AS PERMISSIVE FOR SELECT TO anon,authenticated USING (true);
GRANT SELECT ON public.ll_public_control_index TO anon;
GRANT SELECT ON public.ll_public_control_index TO authenticated;
GRANT SELECT ON public.ll_public_control_library TO anon;
GRANT SELECT ON public.ll_public_control_library TO authenticated;
GRANT SELECT ON public.ll_public_form_index TO anon;
GRANT SELECT ON public.ll_public_form_index TO authenticated;
GRANT SELECT ON public.ll_public_form_library TO anon;
GRANT SELECT ON public.ll_public_form_library TO authenticated;
GRANT SELECT ON public.ll_public_reference_index TO anon;
GRANT SELECT ON public.ll_public_reference_index TO authenticated;
GRANT SELECT ON public.ll_public_service_inventory TO anon;
GRANT SELECT ON public.ll_public_service_inventory TO authenticated;
