-- 006: indexes that match the queries the website and admin actually run (verified against scripts/db-test.py with EXPLAIN).
-- Additive and idempotent: no table or column is changed, RLS and grants are untouched. Rollback = drop the indexes below.
-- Public site, every first load:  select ... from content_items where published = true order by sort_order, created_at
create index if not exists content_items_published_order_idx on public.content_items (sort_order, created_at) where published;
-- Admin enquiries list / analytics windows: order by created_at desc
create index if not exists enquiries_created_idx on public.enquiries (created_at desc);
-- Admin media library: filter by kind, newest first
create index if not exists media_kind_created_idx on public.media (kind, created_at desc);
-- Existing indexes kept: content_items_collection_idx (collection, sort_order), page_views_created_idx, page_views_visitor_idx (001).
