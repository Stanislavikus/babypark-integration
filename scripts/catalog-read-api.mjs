#!/usr/bin/env node
// Read-only CatalogService transport for the local n8n AI Agent (temporary until Magento).
// Env: CATALOG_STORAGE_DIR, CATALOG_READ_HOST, CATALOG_READ_PORT, CATALOG_READ_TOKEN.
import { CatalogReader } from '../src/catalog/sqlite/generation.mjs';
import { CatalogService } from '../src/catalog/service/catalog-service.mjs';
import { startReadApiServer } from '../src/catalog/read-api/server.mjs';

const env = process.env;
const port = Number(env.CATALOG_READ_PORT);
if (!env.CATALOG_STORAGE_DIR?.startsWith('/') || !env.CATALOG_READ_HOST || !Number.isSafeInteger(port) || port < 1 || port > 65535) {
  process.stderr.write('catalog-read-api: invalid configuration\n');
  process.exit(2);
}
const reader = new CatalogReader(env.CATALOG_STORAGE_DIR);
reader.reloadExpected();
const service = new CatalogService(reader);
const server = await startReadApiServer({
  host: env.CATALOG_READ_HOST,
  port,
  service,
  token: env.CATALOG_READ_TOKEN,
  log: entry => process.stdout.write(`${JSON.stringify(entry)}\n`),
});
process.stdout.write(`${JSON.stringify({ listening: `${env.CATALOG_READ_HOST}:${port}`, generation: reader.generationId })}\n`);
const stop = () => server.close(() => { reader.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
