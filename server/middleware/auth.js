const crypto = require('crypto');

// In-memory session store with automatic session timeout (Section 4: Security)
const sessions = new Map();
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    user,
    lastActivity: Date.now()
  });
  return token;
}

function getSession(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() - session.lastActivity > SESSION_TIMEOUT_MS) {
    sessions.delete(token);
    return null;
  }
  session.lastActivity = Date.now();
  return session;
}

function destroySession(token) {
  if (token) sessions.delete(token);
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
