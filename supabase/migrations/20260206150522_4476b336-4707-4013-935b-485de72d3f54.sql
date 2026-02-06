-- Trigger to reset design_approval_status when design_document_url changes
CREATE OR REPLACE FUNCTION public.reset_design_approval_on_new_upload()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.design_document_url IS DISTINCT FROM NEW.design_document_url 
     AND NEW.design_document_url IS NOT NULL THEN
    NEW.design_approval_status = 'pending';
    NEW.design_rejection_reason = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER reset_design_approval_on_upload
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.reset_design_approval_on_new_upload();