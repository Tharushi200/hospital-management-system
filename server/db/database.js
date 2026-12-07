const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

// Load .env if present
const envPath = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

function buildPoolConfig() {
  const dbUrl = process.env.DATABASE_URL || process.env.DB_URL;
  const base = {
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true
  };

  let useSsl = ['true', '1', 'required'].includes((process.env.DB_SSL || '').toLowerCase());

  if (dbUrl) {
    const parsed = new URL(dbUrl);
    const sslParam = (parsed.searchParams.get('ssl-mode') || parsed.searchParams.get('ssl') || '').toLowerCase();
    if (sslParam === 'required' || sslParam === 'true') {
      useSsl = true;
    }
    Object.assign(base, {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || process.env.DB_NAME || 'hms_db'
    });
  } else {
    Object.assign(base, {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'hms_db'
    });
  }

  if (useSsl) {
    base.ssl = {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
    };
  }

  return base;
}

const poolConfig = buildPoolConfig();
const pool = mysql.createPool(poolConfig);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function runSchemaSeed() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  if (!fs.existsSync(schemaPath)) return;

  const rawSql = fs.readFileSync(schemaPath, 'utf8');
  const cleanedSql = rawSql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const statements = cleanedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s && !/^CREATE\s+DATABASE\b/i.test(s) && !/^USE\b/i.test(s));

  for (const stmt of statements) {
    await pool.query(stmt);
  }
  console.log('Initialized database tables and seed data from server/db/schema.sql');
}

async function initDatabase() {
  try {
    await pool.query('SELECT 1');
    console.log(`Connected to MySQL/MariaDB database "${poolConfig.database}" on ${poolConfig.host}:${poolConfig.port}`);

    const tables = await query("SHOW TABLES LIKE 'Roles'");
    if (tables.length === 0) {
      await runSchemaSeed();
    }

    const cols = await query('SHOW COLUMNS FROM Medical_Records');
    const colNames = new Set(cols.map((c) => c.Field));
    if (!colNames.has('prescription_status')) {
      await pool.query("ALTER TABLE Medical_Records ADD COLUMN prescription_status VARCHAR(50) DEFAULT 'Pending'");
    }
    if (!colNames.has('dispensed_by')) {
      await pool.query('ALTER TABLE Medical_Records ADD COLUMN dispensed_by VARCHAR(150) NULL');
    }
    if (!colNames.has('dispensed_at')) {
      await pool.query('ALTER TABLE Medical_Records ADD COLUMN dispensed_at VARCHAR(50) NULL');
    }
    return true;
  } catch (err) {
    console.error('Database connection warning:', err.message);
    console.error('Check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, and DB_SSL (or DATABASE_URL) environment variables.');
    return false;
  }
}

async function logAudit(user, action, moduleName, details) {
  try {
    await query(
      'INSERT INTO Audit_Logs (user_id, username, role_name, action, module, details) VALUES (?, ?, ?, ?, ?, ?)',
      [user?.user_id || null, user?.username || 'system', user?.role_name || 'System', action, moduleName, details]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}

module.exports = {
  pool,
  query,
  queryOne,
  initDatabase,
  hashPassword,
  verifyPassword,
  logAudit
};
