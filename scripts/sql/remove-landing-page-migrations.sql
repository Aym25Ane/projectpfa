DELETE FROM "_prisma_migrations"
WHERE migration_name IN (
  '20251211132011_add_seller_landing_pages',
  '20251211133501_add_primary_color_to_landing_pages',
  '20251211135623_add_blocks_settings_to_landing_pages',
  '20251211154626_add_landing_page_order_staging'
);
