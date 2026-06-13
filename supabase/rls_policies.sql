-- POIP RLS Policies — Run this second, after schema.sql

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE seed_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE profitability ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sourcing_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_log ENABLE ROW LEVEL SECURITY;

-- Allow all ops for authenticated users only
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY['categories','seed_terms','product_terms','products',
    'marketplace_listings','review_insights','suppliers','profitability',
    'community_posts','community_insights','opportunities',
    'sourcing_recommendations','job_log'];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Auth users full access" ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY "Auth users full access" ON %I FOR ALL USING (auth.role() = ''authenticated'')',
      tbl
    );
  END LOOP;
END $$;
