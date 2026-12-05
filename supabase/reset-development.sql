-- SOMENTE PARA UM PROJETO DE TESTES SEM DADOS IMPORTANTES.
-- Use se voce executou uma versao antiga do schema e quer recomecar.
drop table if exists public.versions cascade;
drop table if exists public.posts cascade;
drop table if exists public.clients cascade;
delete from storage.objects where bucket_id = 'previews';
delete from storage.buckets where id = 'previews';

-- Depois execute supabase/schema.sql.
