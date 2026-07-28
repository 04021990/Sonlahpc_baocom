const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken, isAdmin } = require('../middleware/auth');

// Yêu cầu Đăng nhập (verifyToken) và phải là Admin (isAdmin) cho TẤT CẢ các route bên dưới
router.use(verifyToken, isAdmin);

// 1. Quản lý duyệt tài khoản User
router.get('/pending-users', adminController.getPendingUsers);
router.put('/users/:userId/status', adminController.approveUser);

// 2. Quản lý Bếp ăn (Kitchens)
router.get('/kitchens', adminController.getKitchens);
router.post('/kitchens', adminController.createKitchen);
router.put('/kitchens/:id', adminController.updateKitchen);
router.delete('/kitchens/:id', adminController.deleteKitchen);

// 3. Quản lý Đơn vị (Departments)
router.get('/departments', adminController.getDepartments);
router.post('/departments', adminController.createDepartment);
router.put('/departments/:id', adminController.updateDepartment);
router.delete('/departments/:id', adminController.deleteDepartment);
// API xuất báo cáo (Chỉ Admin mới có quyền truy cập)
router.get('/report', verifyToken, isAdmin, adminController.getMealReport);
module.exports = router;