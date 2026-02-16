-- Ensure users can update body_composition records for their organization
DROP POLICY IF EXISTS "Enable update for users based on organization_id" ON public.body_composition;

CREATE POLICY "Enable update for users based on organization_id"
ON public.body_composition
FOR UPDATE
TO authenticated
USING (
  organization_id IN (
    SELECT organization_id FROM public.organization_members
    WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  organization_id IN (
    SELECT organization_id FROM public.organization_members
    WHERE user_id = auth.uid()
  )
);
