const { Pool, types } = require('pg');
const fs = require('fs');
const path = require('path');

// By default node-postgres parses DATE columns into JS Date objects, which
// then serialize to full ISO timestamps ("2026-07-21T00:00:00.000Z") in JSON
// responses. All of this app's code (old SQLite-based logic, date <input>
// fields, string comparisons/splits) expects plain "yyyy-MM-dd" strings, so
// keep dates as the raw text Postgres sends instead of letting pg parse them.
types.setTypeParser(1082, val => val); // 1082 = OID for the `date` type

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
const mockDb = hasDatabaseUrl ? null : require('./mock-db');

const pool = hasDatabaseUrl
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 5),
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
    })
  : {
      query: (...args) => mockDb.query(...args),
      connect: async () => ({ query: (...args) => mockDb.query(...args), release: () => {} }),
    };

function convertSqlitePlaceholders(sql, params) {
  // Support the old route code's ? placeholders.
  if (!Array.isArray(params)) {
    const obj = params || {};
    const values = [];
    const converted = String(sql).replace(/@([A-Za-z_][A-Za-z0-9_]*)/g, (_, key) => {
      values.push(obj[key]);
      return `$${values.length}`;
    });
    return { sql: converted, values };
  }

  let i = 0;
  const converted = String(sql).replace(/\?/g, () => `$${++i}`);
  return { sql: converted, values: params };
}

function prepare(sql) {
  return {
    async get(...params) {
      const q = convertSqlitePlaceholders(sql, params.length === 1 && params[0] && typeof params[0] === 'object' && !Array.isArray(params[0]) ? params[0] : params);
      const result = await query(q.sql, q.values);
      return result.rows[0];
    },
    async all(...params) {
      const q = convertSqlitePlaceholders(sql, params.length === 1 && params[0] && typeof params[0] === 'object' && !Array.isArray(params[0]) ? params[0] : params);
      const result = await query(q.sql, q.values);
      return result.rows;
    },
    async run(...params) {
      const q = convertSqlitePlaceholders(sql, params.length === 1 && params[0] && typeof params[0] === 'object' && !Array.isArray(params[0]) ? params[0] : params);
      const result = await query(q.sql, q.values);
      return { changes: result.rowCount || 0 };
    },
  };
}

const { AsyncLocalStorage } = require('node:async_hooks');
const transactionStorage = new AsyncLocalStorage();

async function query(sql, params = []) {
  if (!hasDatabaseUrl) return mockDb.query(sql, params);
  const client = transactionStorage.getStore();
  if (client) return client.query(sql, params);
  return pool.query(sql, params);
}

function transaction(fn) {
  if (!hasDatabaseUrl) return mockDb.transaction(fn);
  return async (...args) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await transactionStorage.run(client, () => fn(...args));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch (_) {}
      throw error;
    } finally {
      client.release();
    }
  };
}

async function exec(sql) {
  return query(sql);
}

// SQLite compatibility no-op. PostgreSQL enforces foreign keys permanently.

let initializationPromise = null;
async function ensureDatabase() {
  if (!hasDatabaseUrl) return mockDb.ensureDatabase();
  if (initializationPromise) return initializationPromise;
  initializationPromise = (async () => {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
    const bootstrap = fs.readFileSync(path.join(__dirname, 'bootstrap.sql'), 'utf8');
    const version = require('node:crypto').createHash('sha256').update(bootstrap).digest('hex');

    // Fast path: the schema was already applied by an earlier cold start. Most requests
    // must never re-run ~85 DDL statements (they take table locks and hit the statement
    // timeout when several serverless instances start at once).
    const isCurrent = async (client) => {
      const r = await client.query(
        "SELECT to_regclass('public.iems_schema_version') AS t");
      if (!r.rows[0].t) return false;
      const v = await client.query('SELECT 1 FROM iems_schema_version WHERE version = $1', [version]);
      return v.rowCount > 0;
    };

    const client = await pool.connect();
    try {
      if (await isCurrent(client)) return;
      await client.query('BEGIN');
      try {
        // SET LOCAL + xact lock are safe behind connection poolers (no session state).
        await client.query("SET LOCAL statement_timeout = '55s'");
        await client.query('SELECT pg_advisory_xact_lock(82736451)');
        await client.query('CREATE TABLE IF NOT EXISTS iems_schema_version (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        if (!(await isCurrent(client))) {
          await client.query(bootstrap);
          await client.query('DELETE FROM iems_schema_version');
          await client.query('INSERT INTO iems_schema_version (version) VALUES ($1)', [version]);
        }
        await client.query('COMMIT');
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch (_) {}
        throw err;
      }
    } finally {
      client.release();
    }
  })().catch(err => { initializationPromise = null; throw err; });
  return initializationPromise;
}

function pragma() { return undefined; }

function isMock() { return !hasDatabaseUrl; }

module.exports = { pool, query, prepare, transaction, exec, pragma, ensureDatabase, isMock };
