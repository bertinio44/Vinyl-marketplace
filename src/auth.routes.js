const { Router } = require('express');
const auth = require('./services/auth.service');
const requireAuth = require('./middlewares/requireAuth');
const listings = require('./controllers/listing.controller');
const exportListings = require('./controllers/export.controller');
const HttpError = require('./HttpError');

const router = Router();

function credentials(body, signup = false) {
  const allowed = signup ? ['username', 'email', 'password'] : ['email', 'password'];
  if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some(key => !allowed.includes(key))
      || allowed.some(key => typeof body[key] !== 'string')) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid account fields');
  }
  const email = body.email.trim().toLowerCase();
  const username = body.username?.trim();
  const { password } = body;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid email');
  }
  if (signup && (!username || username.length > 50)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid username');
  }
  if (!password.trim() || (signup && [...password].length < 8) || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid password length');
  }
  return { username, email, password };
}

router.post('/auth/register', async (req, res) => {
  res.status(201).json(await auth.register(credentials(req.body, true)));
});

router.post('/auth/login', async (req, res) => {
  const token = await auth.login(credentials(req.body));
  res.set('Cache-Control', 'no-store').json({ token });
});

router.get('/auth/me', requireAuth, (req, res) => res.json(req.user));
router.get('/users/me/listings', requireAuth, listings.mine);
router.get('/users/me/listings.csv', requireAuth, exportListings);
router.get('/users/me/purchases', requireAuth, listings.purchases);

module.exports = router;
