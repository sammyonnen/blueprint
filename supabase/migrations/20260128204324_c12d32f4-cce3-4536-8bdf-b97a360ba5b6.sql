-- Create a function to consolidate duplicate customers based on first_name + last_name
CREATE OR REPLACE FUNCTION public.consolidate_customers()
RETURNS TABLE(customers_created int, projects_updated int, orphans_deleted int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customers_created int := 0;
  v_projects_updated int := 0;
  v_orphans_deleted int := 0;
  customer_rec RECORD;
  new_customer_id uuid;
BEGIN
  -- For each unique customer name combination, create one customer and update all projects
  FOR customer_rec IN 
    SELECT 
      lower(trim(c.first_name)) as first_name_key,
      lower(trim(c.last_name)) as last_name_key,
      (array_agg(c.id ORDER BY c.created_at))[1] as keep_customer_id,
      array_agg(DISTINCT c.id) as all_customer_ids,
      array_agg(DISTINCT p.id) FILTER (WHERE p.id IS NOT NULL) as project_ids
    FROM customers c
    LEFT JOIN projects p ON p.customer_id = c.id
    GROUP BY lower(trim(c.first_name)), lower(trim(c.last_name))
    HAVING count(DISTINCT c.id) > 1
  LOOP
    -- Update all projects to point to the first (oldest) customer
    UPDATE projects 
    SET customer_id = customer_rec.keep_customer_id
    WHERE customer_id = ANY(customer_rec.all_customer_ids);
    
    v_projects_updated := v_projects_updated + array_length(customer_rec.project_ids, 1);
    
    -- Delete duplicate customers (keep the first one)
    DELETE FROM customers 
    WHERE id = ANY(customer_rec.all_customer_ids) 
    AND id != customer_rec.keep_customer_id;
    
    v_orphans_deleted := v_orphans_deleted + (array_length(customer_rec.all_customer_ids, 1) - 1);
  END LOOP;
  
  -- Count remaining unique customers
  SELECT count(*) INTO v_customers_created FROM customers;
  
  RETURN QUERY SELECT v_customers_created, v_projects_updated, v_orphans_deleted;
END;
$$;

-- Execute the consolidation
SELECT * FROM public.consolidate_customers();

-- Drop the function after use (one-time operation)
DROP FUNCTION public.consolidate_customers();