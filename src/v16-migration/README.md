# V16 migration tools (Milestone D)

Planned components:

- `DrupalExporter` — read-only V16 config/state export with dry-run
- `CatalogCrosswalk` — Drupal NID/SKU → Magento product/child/category
- `MagentoImporter` — preflight, idempotent import, rollback checkpoints

**Status:** scaffold only; blocked on portability archive + owner GO for production row reads.