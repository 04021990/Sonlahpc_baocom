const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const getDbConnection = require('../config/db');

// API ĐĂNG KÝ TÀI KHOẢN
exports.register = async (req, res) => {
  try {
    const { full_name, email, phone, password, kitchen_id, department_id } = req.body;

    if (!full_name || !email || !phone || !password || !kitchen_id || !department_id) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ tất cả các trường thông tin!' });
    }

    const db = await getDbConnection();

    // Kiểm tra số điện thoại tồn tại
    const existingUser = await db.get('SELECT * FROM users WHERE phone = ?', [phone]);
    if (existingUser) {
      return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng!' });
    }

    // Mã hóa mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Lưu vào DB với status mặc định 'PENDING'
    await db.run(
      `INSERT INTO users (full_name, email, phone, password, kitchen_id, department_id, role, status)
       VALUES (?, ?, ?, ?, ?, ?, 'USER', 'PENDING')`,
      [full_name, email, phone, hashedPassword, kitchen_id, department_id]
    );

    return res.status(201).json({
      success: true,
      message: 'Đăng ký thành công! Tài khoản của bạn đang chờ Admin duyệt.'
    });

  } catch (error) {
    console.error('Lỗi Đăng ký:', error);
    return res.status(500).json({ message: 'Lỗi hệ thống máy chủ!' });
  }
};

// API ĐĂNG NHẬP
exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập Số điện thoại và Mật khẩu!' });
    }

    const db = await getDbConnection();

    // Tìm user theo số điện thoại
    const user = await db.get('SELECT * FROM users WHERE phone = ?', [phone]);
    if (!user) {
      return res.status(400).json({ message: 'Số điện thoại hoặc mật khẩu không chính xác!' });
    }

    // Kiểm tra mật khẩu
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Số điện thoại hoặc mật khẩu không chính xác!' });
    }

    // Kiểm tra trạng thái tài khoản
    if (user.status === 'PENDING') {
      return res.status(403).json({ 
        message: 'Tài khoản của bạn chưa được Admin duyệt. Vui lòng liên hệ Admin!' 
      });
    }

    if (user.status === 'REJECTED') {
      return res.status(403).json({ 
        message: 'Tài khoản của bạn đã bị từ chối truy cập!' 
      });
    }

    // Tạo JWT Token
    const tokenPayload = {
      id: user.id,
      full_name: user.full_name,
      role: user.role,
      kitchen_id: user.kitchen_id,
      department_id: user.department_id
    };

    const token = jwt.sign(
      tokenPayload, 
      process.env.JWT_SECRET || 'BiMatMacDinh123', 
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Lỗi Đăng nhập:', error);
    return res.status(500).json({ message: 'Lỗi hệ thống máy chủ!' });
  }
};