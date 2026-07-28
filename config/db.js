const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');

let dbInstance = null;

async function getDbConnection() {
  if (dbInstance) {
    return dbInstance;
  }

  // Mở kết nối đến file cơ sở dữ liệu quan_ly_bao_com.db
  dbInstance = await open({
    filename: path.join(__dirname, '..', 'quan_ly_bao_com.db'),
    driver: sqlite3.Database
  });

  // Bật tính năng ràng buộc khóa ngoại trong SQLite
  await dbInstance.run('PRAGMA foreign_keys = ON;');

  // Khởi tạo các bảng dữ liệu
  await initTables(dbInstance);

  return dbInstance;
}

async function initTables(db) {
  // Bảng Bếp ăn
  await db.exec(`
    CREATE TABLE IF NOT EXISTS kitchens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Bảng Phòng ban
  await db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Bảng Người dùng
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT CHECK(role IN ('ADMIN', 'USER')) DEFAULT 'USER',
      kitchen_id INTEGER,
      department_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE SET NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
    );
  `);

  // Bảng Đăng ký suất ăn
  await db.exec(`
    CREATE TABLE IF NOT EXISTS meal_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      meal_type TEXT CHECK(meal_type IN ('LUNCH', 'DINNER')) NOT NULL,
      status TEXT CHECK(status IN ('REGISTERED', 'CANCELLED')) DEFAULT 'REGISTERED',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, date, meal_type)
    );
  `);

  // Chèn dữ liệu khởi tạo ban đầu
  await seedInitialData(db);
}

async function seedInitialData(db) {
  // Tạo Bếp ăn & Phòng ban mặc định
  await db.run(`INSERT OR IGNORE INTO kitchens (id, name) VALUES (1, 'Bếp Chính');`);
  await db.run(`INSERT OR IGNORE INTO departments (id, name) VALUES (1, 'Phòng Kỹ Thuật');`);

  // Mã hóa mật khẩu mặc định "123456"
  const defaultPasswordHash = await bcrypt.hash('123456', 10);

  // Tài khoản Admin mẫu
  await db.run(`
    INSERT OR IGNORE INTO users (phone, password, name, role, kitchen_id, department_id)
    VALUES ('0999999999', ?, 'Quản Trị Viên', 'ADMIN', 1, 1);
  `, [defaultPasswordHash]);

  // Tài khoản User mẫu
  await db.run(`
    INSERT OR IGNORE INTO users (phone, password, name, role, kitchen_id, department_id)
    VALUES ('0987654321', ?, 'Nguyễn Văn A', 'USER', 1, 1);
  `, [defaultPasswordHash]);
}

module.exports = getDbConnection;