const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
  // Lấy token từ header Authorization (dạng: Bearer <token>)
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Không tìm thấy token xác thực!' });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_evn_key_2026');
    req.user = verified;
    next(); // Cho phép đi tiếp vào controller
  } catch (err) {
    return res.status(403).json({ message: 'Token không hợp lệ hoặc đã hết hạn!' });
  }
};