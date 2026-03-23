-- Force a schema cache reload for PostgREST
NOTIFY pgrst, 'reload schema';

