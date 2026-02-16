-- Reset MX3 player mappings to allow for a clean re-mapping
DELETE FROM public.player_external_mapping 
WHERE platform_name = 'mx3';
