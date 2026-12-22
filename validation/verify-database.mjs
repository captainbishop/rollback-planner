import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { decision } from '../app/decision.mjs';
import { planChain } from '../app/chain-planner.mjs';
import { reportFromResults } from '../integration/ci-results.mjs';
import { reportSource } from '../integration/report-source.mjs';

const database = 'Customer database';
const table = 'CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, email TEXT)';
const customer = "INSERT INTO customers (name, email) VALUES ('Ada', 'ada@example.com')";

const schemas = {
  '0042_rename_name': ['ALTER TABLE customers RENAME COLUMN name TO full_name'],
  '0042_add_full_name': ['ALTER TABLE customers ADD COLUMN full_name TEXT', 'UPDATE customers SET full_name = name'],
};

const services = [
  { name: 'Receipts', current: '3.1.0', target: '3.0.0', queries: { '3.1.0': 'SELECT id, email FROM customers', '3.0.0': 'SELECT email FROM customers' } },
  { name: 'Billing', current: '2.0.0', target: '1.9.0', queries: { '2.0.0': 'SELECT full_name FROM customers', '1.9.0': 'SELECT name FROM customers' } },
];

function check(schema, query) {
  const db = new DatabaseSync(':memory:');
  try {
    for (const statement of [table, customer, ...schemas[schema]]) db.exec(statement);
    assert.ok(db.prepare(query).get());
    return { result: 'pass', detail: 'Read a customer from the migrated table.' };
  } catch (error) {
    if (error.code !== 'ERR_SQLITE_ERROR') throw error;
    return { result: 'fail', detail: error.message };
  } finally {
    db.close();
  }
}

const run = reportSource('local-checks');

function assess(schema) {
  const checks = services.flatMap(({ name, queries }) => Object.entries(queries).map(([version, query]) => ({
    consumer: name, consumerVersion: version, provider: database, providerVersion: schema, ...check(schema, query), ...(run.url && { url: run.url }),
  })));
  for (const { consumer, consumerVersion, result, detail } of checks) console.log(consumer + ' ' + consumerVersion + ' with ' + schema + ': ' + result + ', ' + detail);
  const report = reportFromResults({
    environment: 'migration-check',
    services: services.map(({ name, current, target }) => ({ name, current, target })),
    databases: [{ name: database, schema, usedBy: services.map(service => service.name) }],
    checks,
  }, process.env.ROLLBACK_JIRA_ISSUE, run);
  const plan = planChain(report);
  console.log(decision(plan).slice(1).join('. '));
  return { report, plan };
}

const renamed = assess('0042_rename_name');
assert.equal(renamed.plan.recommendedOrder, null);
assert.match(decision(renamed.plan)[2], /older Billing doesn't work with the current Customer database schema: no such column: name/);

const kept = assess('0042_add_full_name');
assert.equal(kept.plan.status, 'verified');

const output = join(process.env.ROLLBACK_VALIDATION_RUNTIME, 'evidence');
await mkdir(output, { recursive: true });
await writeFile(join(output, 'database-evidence.json'), JSON.stringify(renamed.report, null, 2));
