#!/usr/bin/env node
// Read-only pre-send identity check: reports every product/variant of a frozen spool
// that the CatalogService FULL mapper would reject. Exit 0 = PASS, 1 = conflicts,
// 2 = invalid input/runtime failure. Writes nothing except the JSON report on stdout.
import path from 'node:path';
import { runIdentityPrecheck } from '../src/catalog/identity/precheck.mjs';

try {
  const entries = process.argv.slice(2).map(arg => {
    const match = /^--([a-z-]+)=(.+)$/.exec(arg);
    if (!match) throw new Error(`invalid argument: ${arg}`);
    return [match[1], match[2]];
  });
  const args = Object.fromEntries(entries);
  if (new Set(entries.map(([key]) => key)).size !== entries.length ||
      Object.keys(args).sort().join(',') !== 'identity,spool' ||
      !path.isAbsolute(args.spool) || !path.isAbsolute(args.identity)) {
    throw new Error('usage: catalog-identity-precheck --spool=<absolute staged .ready> --identity=<absolute identity.sqlite>');
  }
  const report = runIdentityPrecheck({ spoolPath: args.spool, identityPath: args.identity });
  process.stdout.write(`${JSON.stringify(report)}\n`);
  process.exitCode = report.status === 'PASS' ? 0 : 1;
} catch (error) {
  process.stdout.write(`${JSON.stringify({ schema: 'bp.catalog.identity-precheck/1', status: 'ERROR', error: error.message })}\n`);
  process.exitCode = 2;
}
