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

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hms_db',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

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

async function initDatabase() {
  try {
    await pool.query('SELECT 1');
    console.log(`Connected to MariaDB database "${process.env.DB_NAME || 'hms_db'}" on ${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}`);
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
  } catch (err) {
    console.error('MariaDB connection warning:', err.message);
    console.error('Make sure you imported server/db/schema.sql in phpMyAdmin and set DB_PASSWORD in .env');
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
