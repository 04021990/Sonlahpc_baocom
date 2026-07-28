const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('./database.sqlite');

db.serialize(async () => {
  console.log('🔄 Đang nâng cấp cấu trúc CSDL cho các Module mới...');

  // 1. Bảng Users (Bổ sung status, department, kitchen)
  db.run(`DROP TABLE IF EXISTS users`);
  db.run(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone_or_email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      department TEXT,
      kitchen_id INTEGER,
      role TEXT DEFAULT 'USER',
      status TEXT DEFAULT 'PENDING', -- PENDING (Chờ duyệt), APPROVED (Đã duyệt), REJECTED (Từ chối)
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Bảng Bếp ăn
  db.run(`DROP TABLE IF EXISTS kitchens`);
  db.run(`
    CREATE TABLE kitchens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    )
  `);

  // 3. Bảng Cấu hình hệ thống (Khung giờ chốt báo/cắt cơm)
  db.run(`DROP TABLE IF EXISTS settings`);
  db.run(`
    CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // --- NẠP DỮ LIỆU MẪU ---
  const hashedPassword = await bcrypt.hash('123456', 10);

  // Thêm danh sách Bếp mặc định
  db.run(`INSERT INTO kitchens (id, name) VALUES (1, 'Bếp ăn Lai Châu'), (2, 'Bếp ăn Sơn La')`);

  // Thêm Cấu hình giờ chốt cơm mặc định (Ví dụ: Chốt báo cơm trưa trước 09:00, cơm tối trước 15:00)
  db.run(`INSERT INTO settings (key, value) VALUES ('LUNCH_CUTOFF_TIME', '09:00'), ('DINNER_CUTOFF_TIME', '15:00')`);

  // Tài khoản Admin (Đã duyệt)
  db.run(`
    INSERT INTO users (full_name, phone_or_email, password, role, status, department, kitchen_id)
    VALUES ('Quản Lý Bếp Ăn', 'admin@evn.com.vn', '${hashedPassword}', 'ADMIN', 'APPROVED', 'Phân xưởng Vận hành Lai Châu', 1)
  `);

  // Tài khoản User mẫu (Đã duyệt)
  db.run(`
    INSERT INTO users (full_name, phone_or_email, password, role, status, department, kitchen_id)
    VALUES ('An Văn Bình', '0981147507', '${hashedPassword}', 'USER', 'APPROVED', 'Phân xưởng Vận hành Lai Châu', 1)
  `);

  // Tài khoản User mẫu (Đang chờ duyệt)
  db.run(`
    INSERT INTO users (full_name, phone_or_email, password, role, status, department, kitchen_id)
    VALUES ('Trần Văn Cường', '0973537492', '${hashedPassword}', 'USER', 'PENDING', 'Phân xưởng Sửa chữa', 1)
  `, (err) => {
    if (!err) console.log('✅ Khởi tạo CSDL & Khung Module Mới Thành Công!');
  });
});