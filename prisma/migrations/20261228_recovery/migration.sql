BEGIN;
CREATE TABLE "recovery_records" (
  id BIGSERIAL PRIMARY KEY,
  source_table TEXT NOT NULL,
  source_id TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  archived_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "recovery_records_source_table_source_id_idx" ON recovery_records(source_table,source_id);
REVOKE ALL ON recovery_records FROM PUBLIC;
CREATE FUNCTION public.wcm_archive_deleted_row() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO public.recovery_records(source_table, source_id, snapshot)
  VALUES (TG_TABLE_NAME, OLD.id, to_jsonb(OLD));
  RETURN OLD;
END;
$$;
CREATE TRIGGER archive_deleted BEFORE DELETE ON meeting_reports FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON verification_sheets FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON attendance_records FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON after_meeting_reports FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON verification_media FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON evaluation_media FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON reviewer_comments FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON report_audit_logs FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
CREATE TRIGGER archive_deleted BEFORE DELETE ON call_attempts FOR EACH ROW EXECUTE FUNCTION public.wcm_archive_deleted_row();
COMMIT;
