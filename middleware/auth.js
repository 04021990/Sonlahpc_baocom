const jwt = require('jsonwebtoken');

// Middleware xác thực Token đăng nhập
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Bạn chưa cung cấp Token xác thực!' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'BiMatMacDinh123');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Token không hợp lệ hoặc đã hết hạn!' });
  }
};

// Middleware kiểm tra quyền ADMIN
const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'ADMIN') {
    next();
  } else {
    return res.status(403).json({ message: 'Quyền truy cập bị từ chối! Yêu cầu quyền Admin.' });
  }
};

module.exports = { verifyToken, isAdmin };