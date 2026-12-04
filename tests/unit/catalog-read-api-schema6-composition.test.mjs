import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCHEMA6_COMMIT = 'c10203fe47e7895a71c2bbc44d8f7beb56dd2872';
const SCHEMA6_TREE = '22a7720f5cf47812c2e40f2c304396157f14efc7';
const OVERLAY = [
  'scripts/catalog-read-api.mjs',
  'src/catalog/read-api/server.mjs',
];

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...options });
}

test('schema 6 composition is the c10203fe tree plus the two adapter files', () => {
  assert.equal(git(['rev-parse', `${SCHEMA6_COMMIT}^{tree}`]).trim(), SCHEMA6_TREE);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-read-api-schema6-'));
  try {
    const archive = execFileSync('git', ['archive', '--format=tar', SCHEMA6_COMMIT], { cwd: ROOT, maxBuffer: 16 * 1024 * 1024 });
    execFileSync('tar', ['-x', '-C', dir], { input: archive });
    const listed = new Set(git(['ls-tree', '-r', '--name-only', SCHEMA6_COMMIT]).trim().split('\n'));
    for (const relative of OVERLAY) assert.equal(listed.has(relative), false, relative);
    const schemaRel = 'src/catalog/sqlite/schema.mjs';
    const schemaFromGit = execFileSync('git', ['show', `${SCHEMA6_COMMIT}:${schemaRel}`], { cwd: ROOT });
    assert.deepEqual(fs.readFileSync(path.join(dir, schemaRel)), schemaFromGit);
    assert.match(schemaFromGit.toString('utf8'), /export const CATALOG_SCHEMA_VERSION = 6;/);
    for (const relative of OVERLAY) {
      fs.mkdirSync(path.dirname(path.join(dir, relative)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, relative), path.join(dir, relative));
    }
    const present = new Set();
    const walk = current => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) walk(full);
        else present.add(path.relative(dir, full));
      }
    };
    walk(dir);
    const added = [...present].filter(relative => !listed.has(relative)).sort();
    assert.deepEqual(added, [...OVERLAY].sort());
    const probe = `
      import { CATALOG_SCHEMA_VERSION } from './src/catalog/sqlite/schema.mjs';
      import { CatalogService } from './src/catalog/service/catalog-service.mjs';
      const methods = ['status','searchProducts','getProductPriceFact','getAvailableVariantsFact','getVariantPriceListFact'];
      const missing = methods.filter(name => typeof CatalogService.prototype[name] !== 'function');
      if (CATALOG_SCHEMA_VERSION !== 6 || missing.length) {
        console.error(JSON.stringify({ schema: CATALOG_SCHEMA_VERSION, missing }));
        process.exit(2);
      }
      console.log(JSON.stringify({ schema: CATALOG_SCHEMA_VERSION, methods }));
    `;
    const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', probe], {
      cwd: dir,
      encoding: 'utf8',
    }));
    assert.equal(result.schema, 6);
    assert.deepEqual(result.methods, ['status', 'searchProducts', 'getProductPriceFact', 'getAvailableVariantsFact', 'getVariantPriceListFact']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
