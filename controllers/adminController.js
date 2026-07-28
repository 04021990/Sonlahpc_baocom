const getDbConnection = require('../config/db');

// ==========================================
// 1. QUẢN LÝ TÀI KHOẢN USER (APPROVAL WORKFLOW)
// ==========================================

// Lấy danh sách các User đang chờ duyệt (status = 'PENDING')
exports.getPendingUsers = async (req, res) => {
  try {
    const db = await getDbConnection();
    const pendingUsers = await db.all(
      `SELECT u.id, u.full_name, u.email, u.phone, u.status, u.created_at,
              k.name AS kitchen_name, d.name AS department_name
       FROM users u
       LEFT JOIN kitchens k ON u.kitchen_id = k.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.status = 'PENDING'
       ORDER BY u.id DESC`
    );

    return res.status(200).json({ success: true, data: pendingUsers });
  } catch (error) {
    console.error('Lỗi lấy danh sách PENDING:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Cập nhật trạng thái duyệt tài khoản ('APPROVED' hoặc 'REJECTED')
exports.approveUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.body; // Expect: 'APPROVED' hoặc 'REJECTED'

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ message: 'Trạng thái không hợp lệ! (Chỉ chấp nhận APPROVED hoặc REJECTED)' });
    }

    const db = await getDbConnection();
    const user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);

    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng này!' });
    }

    await db.run('UPDATE users SET status = ? WHERE id = ?', [status, userId]);

    return res.status(200).json({
      success: true,
      message: `Đã ${status === 'APPROVED' ? 'phe duyệt' : 'tu choi'} tài khoản thành công!`
    });
  } catch (error) {
    console.error('Lỗi duyệt tài khoản:', error);
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// ==========================================
// 2. QUẢN LÝ BẾP ĂN (KITCHENS)
// ==========================================

// Lấy danh sách tất cả Bếp ăn
exports.getKitchens = async (req, res) => {
  try {
    const db = await getDbConnection();
    const kitchens = await db.all('SELECT * FROM kitchens ORDER BY id DESC');
    return res.status(200).json({ success: true, data: kitchens });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Thêm Bếp ăn mới
exports.createKitchen = async (req, res) => {
  try {
    const { name, location } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Tên bếp ăn không được để trống!' });
    }

    const db = await getDbConnection();
    const result = await db.run('INSERT INTO kitchens (name, location) VALUES (?, ?)', [name, location || '']);

    return res.status(201).json({
      success: true,
      message: 'Thêm bếp ăn thành công!',
      data: { id: result.lastID, name, location }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Cập nhật Bếp ăn
exports.updateKitchen = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, location } = req.body;

    const db = await getDbConnection();
    await db.run('UPDATE kitchens SET name = ?, location = ? WHERE id = ?', [name, location, id]);

    return res.status(200).json({ success: true, message: 'Cập nhật bếp ăn thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Xóa Bếp ăn
exports.deleteKitchen = async (req, res) => {
  try {
    const { id } = req.params;
    const db = await getDbConnection();
    await db.run('DELETE FROM kitchens WHERE id = ?', [id]);

    return res.status(200).json({ success: true, message: 'Xóa bếp ăn thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ hoặc Bếp ăn đang có User thuộc về!' });
  }
};

// ==========================================
// 3. QUẢN LÝ ĐƠN VỊ / PHÒNG BAN (DEPARTMENTS)
// ==========================================

// Lấy danh sách Đơn vị
exports.getDepartments = async (req, res) => {
  try {
    const db = await getDbConnection();
    const departments = await db.all('SELECT * FROM departments ORDER BY id DESC');
    return res.status(200).json({ success: true, data: departments });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Thêm Đơn vị mới
exports.createDepartment = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Tên đơn vị không được để trống!' });
    }

    const db = await getDbConnection();
    const result = await db.run('INSERT INTO departments (name) VALUES (?)', [name]);

    return res.status(201).json({
      success: true,
      message: 'Thêm đơn vị thành công!',
      data: { id: result.lastID, name }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Cập nhật Đơn vị
exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    const db = await getDbConnection();
    await db.run('UPDATE departments SET name = ? WHERE id = ?', [name, id]);

    return res.status(200).json({ success: true, message: 'Cập nhật đơn vị thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ!' });
  }
};

// Xóa Đơn vị
exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const db = await getDbConnection();
    await db.run('DELETE FROM departments WHERE id = ?', [id]);

    return res.status(200).json({ success: true, message: 'Xóa đơn vị thành công!' });
  } catch (error) {
    return res.status(500).json({ message: 'Lỗi máy chủ hoặc Đơn vị đang có User thuộc về!' });
  }
};

// API Lấy báo cáo thống kê suất ăn theo ngày
exports.getMealReport = async (req, res) => {
  try {
    const { date } = req.query; // Nhận ngày từ query params, vd: ?date=2026-07-27
    
    if (!date) {
      return res.status(400).json({ message: 'Vui lòng cung cấp ngày cần xem báo cáo (YYYY-MM-DD)!' });
    }

    const db = await getDbConnection();

    // Thống kê tổng số suất ăn đăng ký theo Bếp và Phòng ban
    const reportData = await db.all(`
      SELECT 
        k.name AS kitchen_name,
        d.name AS department_name,
        mr.meal_type,
        COUNT(mr.id) AS total_meals
      FROM meal_registrations mr
      JOIN users u ON mr.user_id = u.id
      LEFT JOIN kitchens k ON u.kitchen_id = k.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE mr.date = ? AND mr.status = 'REGISTERED'
      GROUP BY k.name, d.name, mr.meal_type
    `, [date]);

    // Tổng số lượng suất ăn trong ngày
    const summary = await db.get(`
      SELECT COUNT(*) AS grand_total 
      FROM meal_registrations 
      WHERE date = ? AND status = 'REGISTERED'
    `, [date]);

    return res.status(200).json({
      success: true,
      date,
      grand_total: summary.grand_total || 0,
      details: reportData
    });

  } catch (error) {
    console.error('Lỗi xuất báo cáo:', error);
    return res.status(500).json({ message: 'Lỗi hệ thống máy chủ!' });
  }
};