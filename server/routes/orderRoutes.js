// server/routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { auth } = require('../middleware/auth');

// Все маршруты заказов требуют авторизации
router.use(auth);

router.post('/', orderController.createOrder);
router.get('/', orderController.getUserOrders);
router.get('/:id', orderController.getOrderDetails);
router.put('/:id/complete', orderController.completeOrder);
router.put('/:id/cancel', orderController.cancelOrder);

module.exports = router;