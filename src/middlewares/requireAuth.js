const { authenticate } = require('../services/auth.service');

module.exports = async function requireAuth(req, res, next) {
  const { user } = await authenticate(req.get('Authorization'));
  req.user = user;
  next();
};
