-- Exporta a estrutura completa do schema public (tabelas, tipos, funções,
-- constraints, índices, RLS, policies, triggers e views) como SQL.
-- Rode no banco ANTIGO (SQL Editor do Lovable Cloud / Supabase) e exporte o
-- resultado (coluna "ddl", em ordem de "ord") para um arquivo .sql.
-- Somente leitura: não altera nada.
WITH
enums AS (
  SELECT 10 AS ord, t.typname::text AS name,
    format('DO $e$ BEGIN CREATE TYPE public.%I AS ENUM (%s); EXCEPTION WHEN duplicate_object THEN NULL; END $e$;',
      t.typname, string_agg(quote_literal(e.enumlabel), ', ' ORDER BY e.enumsortorder)) AS ddl
  FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
  JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public' GROUP BY t.typname
),
tbls AS (
  SELECT 20 AS ord, c.relname::text AS name,
    format(E'CREATE TABLE IF NOT EXISTS public.%I (\n%s\n);', c.relname,
      string_agg(format('  %I %s%s%s', a.attname, format_type(a.atttypid, a.atttypmod),
        CASE WHEN d.adbin IS NOT NULL THEN ' DEFAULT ' || pg_get_expr(d.adbin, d.adrelid) ELSE '' END,
        CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE '' END), E',\n' ORDER BY a.attnum)) AS ddl
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
  WHERE n.nspname = 'public' AND c.relkind = 'r' GROUP BY c.relname
),
cons AS (
  SELECT CASE WHEN co.contype = 'f' THEN 40 ELSE 30 END AS ord, c.relname::text AS name,
    format('ALTER TABLE public.%I ADD CONSTRAINT %I %s;', c.relname, co.conname, pg_get_constraintdef(co.oid)) AS ddl
  FROM pg_constraint co JOIN pg_class c ON c.oid = co.conrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND co.contype IN ('p','u','c','f','x')
),
idx AS (
  SELECT 50 AS ord, c.relname::text AS name, pg_get_indexdef(i.indexrelid) || ';' AS ddl
  FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND NOT EXISTS (SELECT 1 FROM pg_constraint co WHERE co.conindid = i.indexrelid)
),
funcs AS (
  SELECT 60 AS ord, p.proname::text AS name, pg_get_functiondef(p.oid) || ';' AS ddl
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prokind IN ('f','p')
    AND NOT EXISTS (SELECT 1 FROM pg_depend dp WHERE dp.objid = p.oid AND dp.deptype = 'e')
),
views AS (
  SELECT 70 AS ord, c.relname::text AS name,
    format('CREATE OR REPLACE VIEW public.%I AS %s', c.relname, pg_get_viewdef(c.oid)) AS ddl
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'v'
),
rls AS (
  SELECT 80 AS ord, c.relname::text AS name,
    format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', c.relname) AS ddl
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
),
pols AS (
  SELECT 90 AS ord, p.tablename::text AS name,
    format('CREATE POLICY %I ON public.%I AS %s FOR %s TO %s%s%s;', p.policyname, p.tablename,
      p.permissive, p.cmd, array_to_string(p.roles, ', '),
      CASE WHEN p.qual IS NOT NULL THEN ' USING (' || p.qual || ')' ELSE '' END,
      CASE WHEN p.with_check IS NOT NULL THEN ' WITH CHECK (' || p.with_check || ')' ELSE '' END) AS ddl
  FROM pg_policies p WHERE p.schemaname = 'public'
),
trg AS (
  SELECT 100 AS ord, c.relname::text AS name, pg_get_triggerdef(t.oid) || ';' AS ddl
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND NOT t.tgisinternal
),
authtrg AS (
  SELECT 110 AS ord, c.relname::text AS name, pg_get_triggerdef(t.oid) || ';' AS ddl
  FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'auth' AND NOT t.tgisinternal
),
buckets AS (
  SELECT 120 AS ord, b.id::text AS name,
    format('INSERT INTO storage.buckets (id, name, public) VALUES (%L, %L, %s) ON CONFLICT (id) DO NOTHING;', b.id, b.name, b.public) AS ddl
  FROM storage.buckets b
),
storagepols AS (
  SELECT 130 AS ord, p.policyname::text AS name,
    format('CREATE POLICY %I ON storage.%I AS %s FOR %s TO %s%s%s;', p.policyname, p.tablename,
      p.permissive, p.cmd, array_to_string(p.roles, ', '),
      CASE WHEN p.qual IS NOT NULL THEN ' USING (' || p.qual || ')' ELSE '' END,
      CASE WHEN p.with_check IS NOT NULL THEN ' WITH CHECK (' || p.with_check || ')' ELSE '' END) AS ddl
  FROM pg_policies p WHERE p.schemaname = 'storage'
)
SELECT ord, name, ddl FROM (
  SELECT * FROM enums UNION ALL SELECT * FROM tbls UNION ALL SELECT * FROM cons
  UNION ALL SELECT * FROM idx UNION ALL SELECT * FROM funcs UNION ALL SELECT * FROM views
  UNION ALL SELECT * FROM rls UNION ALL SELECT * FROM pols UNION ALL SELECT * FROM trg
  UNION ALL SELECT * FROM authtrg UNION ALL SELECT * FROM buckets UNION ALL SELECT * FROM storagepols
) x ORDER BY ord, name, ddl;
