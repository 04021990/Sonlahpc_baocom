const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'evn_secret_key_2026';

const db = new sqlite3.Database('./database.sqlite');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Middleware xác thực JWT Admin
const verifyAdmin = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1] || req.query.token;
  if (!token) return res.status(401).json({ message: 'Chưa cung cấp Token xác thực!' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || decoded.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Quyền hạn không hợp lệ! Chỉ Admin mới có truy cập.' });
    }
    req.user = decoded;
    next();
  });
};

// ==========================================
// 1. API ĐĂNG NHẬP (Chỉ tài khoản APPROVED mới vào được)
// ==========================================
app.post('/api/auth/login', (req, res) => {
  const { phone_or_email, password } = req.body;

  db.get(`SELECT * FROM users WHERE phone_or_email = ?`, [phone_or_email], async (err, user) => {
    if (err || !user) return res.status(401).json({ message: 'Tài khoản hoặc mật khẩu không chính xác!' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Tài khoản hoặc mật khẩu không chính xác!' });

    if (user.status === 'PENDING') {
      return res.status(403).json({ message: 'Tài khoản của bạn đang chờ Admin phê duyệt!' });
    }
    if (user.status === 'REJECTED') {
      return res.status(403).json({ message: 'Tài khoản của bạn đã bị từ chối truy cập!' });
    }

    const token = jwt.sign({ id: user.id, role: user.role, name: user.full_name }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ message: 'Đăng nhập thành công!', token, user: { id: user.id, full_name: user.full_name, role: user.role } });
  });
});

// ==========================================
// 2. API ĐĂNG KÝ TÀI KHOẢN MỚI (User)
// ==========================================
app.post('/api/auth/register', async (req, res) => {
  const { full_name, department, phone, email, password, kitchen_id } = req.body;

  if (!full_name || !department || !phone || !password) {
    return res.status(400).json({ message: 'Vui lòng điền đầy đủ các thông tin bắt buộc!' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const phone_or_email = phone.trim();

  const query = `
    INSERT INTO users (full_name, department, phone, email, phone_or_email, password, kitchen_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')
  `;

  db.run(query, [full_name, department, phone, email, phone_or_email, hashedPassword, kitchen_id || 1], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE')) return res.status(400).json({ message: 'Số điện thoại/Email này đã được đăng ký!' });
      return res.status(500).json({ message: 'Lỗi đăng ký tài khoản!' });
    }
    res.json({ message: 'Đăng ký thành công! Vui lòng chờ Admin phê duyệt tài khoản.' });
  });
});

// ==========================================
// 3. QUẢN LÝ PHÊ DUYỆT TÀI KHOẢN (Admin)
// ==========================================
app.get('/api/admin/pending-users', verifyAdmin, (req, res) => {
  db.all(`SELECT id, full_name, department, phone, email, status, created_at FROM users WHERE status = 'PENDING'`, [], (err, rows) => {
    if (err) return res.status(500).json({ message: 'Lỗi lấy dữ liệu!' });
    res.json(rows || []);
  });
});

app.post('/api/admin/approve-user', verifyAdmin, (req, res) => {
  const { user_id, action } = req.body; // 'APPROVED' hoặc 'REJECTED'
  db.run(`UPDATE users SET status = ? WHERE id = ?`, [action, user_id], function(err) {
    if (err) return res.status(500).json({ message: 'Cập nhật thất bại!' });
    res.json({ message: action === 'APPROVED' ? 'Đã phê duyệt tài khoản!' : 'Đã từ chối tài khoản!' });
  });
});

// ==========================================
// 4. CẤU HÌNH BẾP & KHUNG GIỜ CHỐT CƠM
// ==========================================
app.get('/api/admin/settings', (req, res) => {
  db.all(`SELECT * FROM settings`, [], (err, rows) => {
    const config = {};
    rows?.forEach(r => config[r.key] = r.value);
    res.json(config);
  });
});

app.post('/api/admin/settings/time', verifyAdmin, (req, res) => {
  const { lunch_time, dinner_time } = req.body;
  db.run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('LUNCH_CUTOFF_TIME', ?), ('DINNER_CUTOFF_TIME', ?)`, 
    [lunch_time, dinner_time], (err) => {
      if (err) return res.status(500).json({ message: 'Lỗi lưu cấu hình!' });
      res.json({ message: 'Đã cập nhật khung giờ chốt báo cơm!' });
  });
});

// ==========================================
// 5. QUẢN LÝ BẾP ĂN (THÊM, SỬA, XÓA)
// ==========================================
app.get('/api/admin/kitchens', (req, res) => {
  db.all(`SELECT * FROM kitchens`, [], (err, rows) => {
    if (err) return res.status(500).json({ message: 'Lỗi tải danh sách bếp!' });
    res.json(rows || []);
  });
});

app.post('/api/admin/kitchens', verifyAdmin, (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: 'Tên bếp ăn không được để trống!' });

  db.run(`INSERT INTO kitchens (name) VALUES (?)`, [name.trim()], function(err) {
    if (err) return res.status(500).json({ message: 'Lỗi khi thêm bếp mới!' });
    res.json({ message: 'Thêm bếp ăn thành công!', id: this.lastID });
  });
});

app.put('/api/admin/kitchens/:id', verifyAdmin, (req, res) => {
  const kitchenId = req.params.id;
  const { name } = req.body;

  if (!name || !name.trim()) return res.status(400).json({ message: 'Tên bếp ăn không được để trống!' });

  db.get(`SELECT COUNT(*) as count FROM users WHERE kitchen_id = ?`, [kitchenId], (err, row) => {
    if (err) return res.status(500).json({ message: 'Lỗi kiểm tra dữ liệu!' });
    if (row.count > 0) {
      return res.status(400).json({ message: `Không thể sửa tên bếp này! Hiện có ${row.count} người dùng thuộc bếp.` });
    }

    db.run(`UPDATE kitchens SET name = ? WHERE id = ?`, [name.trim(), kitchenId], function(err) {
      if (err) return res.status(500).json({ message: 'Lỗi cập nhật tên bếp!' });
      res.json({ message: 'Cập nhật tên bếp thành công!' });
    });
  });
});

app.delete('/api/admin/kitchens/:id', verifyAdmin, (req, res) => {
  const kitchenId = req.params.id;

  db.get(`SELECT COUNT(*) as count FROM users WHERE kitchen_id = ?`, [kitchenId], (err, row) => {
    if (err) return res.status(500).json({ message: 'Lỗi kiểm tra dữ liệu!' });
    if (row.count > 0) {
      return res.status(400).json({ message: `Không thể xóa bếp này! Hiện có ${row.count} người dùng thuộc bếp.` });
    }

    db.run(`DELETE FROM kitchens WHERE id = ?`, [kitchenId], function(err) {
      if (err) return res.status(500).json({ message: 'Lỗi khi xóa bếp!' });
      res.json({ message: 'Đã xóa bếp ăn thành công!' });
    });
  });
});

// ==========================================
// 6. XUẤT EXCEL TỔNG HỢP (A-Z & TẦNG ĐƠN VỊ)
// ==========================================
app.get('/api/admin/export-excel', verifyAdmin, async (req, res) => {
  const { month, year } = req.query;

  const query = `
    SELECT u.id, u.full_name, u.department, k.name as kitchen_name 
    FROM users u
    LEFT JOIN kitchens k ON u.kitchen_id = k.id
    WHERE u.status = 'APPROVED' AND u.role = 'USER'
    ORDER BY u.department ASC, u.full_name COLLATE LOCALIZED ASC
  `;

  db.all(query, [], async (err, users) => {
    if (err) return res.status(500).send('Lỗi xuất Excel');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(`Bao_Cao_Thang_${month}_${year}`);

    worksheet.columns = [
      { header: 'STT', key: 'stt', width: 8 },
      { header: 'Đơn Vị / Phân Xưởng', key: 'department', width: 30 },
      { header: 'Họ và Tên', key: 'full_name', width: 25 },
      { header: 'Bếp Đăng Ký', key: 'kitchen_name', width: 20 },
      { header: 'Tổng Suất Ăn', key: 'total_meals', width: 15 },
      { header: 'Thành Tiền (VNĐ)', key: 'total_money', width: 20 }
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '003399' } };

    users.forEach((user, index) => {
      worksheet.addRow({
        stt: index + 1,
        department: user.department,
        full_name: user.full_name,
        kitchen_name: user.kitchen_name || 'Chưa chọn',
        total_meals: 0,
        total_money: 0
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=Tong_Hop_Suat_An_Thang_${month}_${year}.xlsx`);

    await workbook.xlsx.write(res);
    res.end();
  });
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));