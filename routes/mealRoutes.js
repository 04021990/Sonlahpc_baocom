const express = require('express');
const router = express.Router();
const mealController = require('../controllers/mealController');
const authMiddleware = require('../middleware/authMiddleware'); // Đảm bảo khai báo middleware xác thực JWT

// 1. Lấy danh sách suất ăn
router.get('/', authMiddleware, mealController.getUserMeals);

// 2. Báo cơm / Cắt cơm
router.post('/batch-action', authMiddleware, mealController.handleBatchMealAction);

// 3. Đăng ký / Hủy đơn lẻ
router.post('/toggle', authMiddleware, mealController.toggleSingleMeal);

module.exports = router;