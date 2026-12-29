const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { validateSession, updateSessionActivity } = require('../services/authSessionService');

module.exports = async (req, res, next) => {
  const isDev = process.env.NODE_ENV === 'development';
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    if (isDev) console.log('❌ No valid authorization header found');
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'No token, authorization denied' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      if (isDev) console.log('❌ User not found in database for ID:', decoded.id);
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'User not found' });
    }

    const currentAuthVersion = user.authVersion || 1;
    if (decoded.av !== undefined && decoded.av !== currentAuthVersion) {
      return res.status(401).json({
        code: 'SESSION_EXPIRED',
        message: 'Session expired. Please sign in again.',
      });
    }

    if (decoded.sid) {
      const check = await validateSession({
        userId: user._id,
        sessionId: decoded.sid,
      });
      if (!check.valid) {
        return res.status(401).json({
          code: check.reason === 'revoked' ? 'SESSION_REVOKED' : 'SESSION_EXPIRED',
          message: 'Session expired. Please sign in again.',
        });
      }
      void updateSessionActivity(check.session);
      req.sessionId = decoded.sid;
    } else {
      req.sessionId = null;
    }

    req.user = user;
    next();
  } catch (err) {
    if (isDev) console.error('❌ Auth error:', err.message);
    return res.status(401).json({
      code: 'TOKEN_INVALID',
      message: 'Token is not valid',
      error: err.message,
    });
  }
};
