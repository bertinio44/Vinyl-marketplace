const { Router } = require('express');
const controller = require('./controllers/listing.controller');
const requireAuth = require('./middlewares/requireAuth');
const HttpError = require('./HttpError');

const router = Router();

router.param('id', (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(400, 'INVALID_ID', 'Invalid listing ID');
  next();
});


router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', requireAuth, controller.create);
router.patch('/:id', requireAuth, controller.update);
router.delete('/:id', requireAuth, controller.withdraw);

router.post('/:id/purchase', requireAuth, controller.purchase);

module.exports = router;
