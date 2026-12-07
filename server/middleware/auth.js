const crypto = require('crypto');

const SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours
const revokedTokens = new Set();

function getAuthSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const seed = `${process.env.DB_HOST || 'localhost'}|${process.env.DB_USER || 'root'}|${process.env.DB_PASSWORD || 'hms-local'}|hms-auth-v1`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
}

function createSession(user) {
  const payload = {
    user,
    iat: Date.now(),
    exp: Date.now() + SESSION_TIMEOUT_MS
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function getSession(token) {
  if (!token || typeof token !== 'string' || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  const expectedSig = signPayload(encodedPayload);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!payload || !payload.user || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return { user: payload.user, lastActivity: payload.iat };
  } catch {
    return null;
  }
}

function destroySession(token) {
  if (token) revokedTokens.add(token);
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const session = getSession(token);
  if (!session) {
    return res.status(401).json({ error: 'Session expired or unauthorized. Please log in.' });
  }
  req.user = session.user;
  req.token = token;
  next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    if (allowedRoles.length === 0) {
      return next();
    }
    if (!allowedRoles.includes(req.user.role_name)) {
      return res.status(403).json({ error: `Access denied for role: ${req.user.role_name}` });
    }
    next();
  };
}

module.exports = {
  createSession,
  getSession,
  destroySession,
  authenticate,
  authorize,
  SESSION_TIMEOUT_MS
};
