const getDbConnection = require('../config/db');
const { sendMealNotificationToAdmin } = require('../services/emailService');

/**
 * 1. ĐĂNG KÝ HOẶC CẮT CƠM THEO KHOẢNG THỜI GIAN (BATCH ACTION)
 * - Xử lý đăng ký / hủy cho nhiều ngày cùng lúc.
 * - Tự động kích hoạt gửi Email thông báo tới Admin.
 */
exports.handleBatchMealAction = async (req, res) => {
  const { action, fromDate, toDate, mealTypes } = req.body;
  const userId = req.user.id; // Lấy từ JWT Auth Middleware

  // Kiểm tra dữ liệu đầu vào
  if (!fromDate || !toDate || !mealTypes || !Array.isArray(mealTypes) || mealTypes.length === 0) {
    return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ khoảng thời gian và bữa ăn!' });
  }

  if (action !== 'REGISTER' && action !== 'CANCEL') {
    return res.status(400).json({ message: 'Hành động không hợp lệ!' });
  }

  try {
    const db = await getDbConnection();

    // Lấy thông tin cán bộ công nhân viên để đưa vào email
    const user = await db.get('SELECT name, phone FROM users WHERE id = ?', [userId]);

    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin người dùng!' });
    }

    let start = new Date(fromDate);
    let end = new Date(toDate);

    if (start > end) {
      return res.status(400).json({ message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc!' });
    }

    // Duyệt qua từng ngày trong khoảng thời gian được chọn
    for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
      const dateStr = dt.toISOString().split('T')[0];

      for (let mealType of mealTypes) {
        const status = action === 'REGISTER' ? 'REGISTERED' : 'CANCELLED';

        // Sử dụng ON CONFLICT để tự động Cập nhật (UPDATE) nếu ngày đó đã tồn tại bản ghi
        await db.run(`
          INSERT INTO meal_registrations (user_id, date, meal_type, status)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id, date, meal_type) 
          DO UPDATE SET status = excluded.status;
        `, [userId, dateStr, mealType, status]);
      }
    }

    // Gửi email cho Admin không bất đồng bộ (chạy nền để trả phản hồi cho user nhanh hơn)
    sendMealNotificationToAdmin({
      userName: user.name,
      phone: user.phone,
      action,
      fromDate,
      toDate,
      mealTypes
    }).catch(err => console.error('Lỗi gửi mail nền:', err));

    return res.status(200).json({ 
      message: `Đã ${action === 'REGISTER' ? 'báo cơm' : 'cắt cơm'} thành công và gửi thông báo tới Admin!` 
    });

  } catch (error) {
    console.error('Lỗi tại handleBatchMealAction:', error);
    return res.status(500).json({ message: 'Lỗi hệ thống khi cập nhật suất ăn!' });
  }
};

/**
 * 2. LẤY DANH SÁCH SUẤT ĂN CỦA NGƯỜI DÙNG (DÙNG ĐỂ HIỂN THỊ LỊCH THÁNG)
 */
exports.getUserMeals = async (req, res) => {
  const userId = req.user.id;
  const { month, year } = req.query; // Ví dụ: ?month=7&year=2026

  try {
    const db = await getDbConnection();
    let query = 'SELECT date, meal_type, status FROM meal_registrations WHERE user_id = ?';
    let params = [userId];

    if (month && year) {
      const formattedMonth = String(month).padStart(2, '0');
      query += ` AND date LIKE ?`;
      params.push(`${year}-${formattedMonth}-%`);
    }

    const meals = await db.all(query, params);

    // Chuyển đổi dữ liệu về dạng Object cho Frontend dễ tra cứu: { "2026-07-27_LUNCH": "REGISTERED" }
    const mealMap = {};
    meals.forEach(m => {
      mealMap[`${m.date}_${m.meal_type}`] = m.status;
    });

    return res.status(200).json({ meals: mealMap });
  } catch (error) {
    console.error('Lỗi tại getUserMeals:', error);
    return res.status(500).json({ message: 'Lỗi khi tải danh sách suất ăn!' });
  }
};

/**
 * 3. BÁO CƠM / CẮT CƠM ĐƠN LẺ TỪNG NGÀY (KHI CLICK NÚT TRÊN LỊCH)
 */
exports.toggleSingleMeal = async (req, res) => {
  const { date, meal_type, action } = req.body; // action: 'REGISTER' hoặc 'CANCEL'
  const userId = req.user.id;

  if (!date || !meal_type || !action) {
    return res.status(400).json({ message: 'Thiếu thông tin ngày, bữa ăn hoặc hành động!' });
  }

  try {
    const db = await getDbConnection();
    const status = action === 'REGISTER' ? 'REGISTERED' : 'CANCELLED';

    await db.run(`
      INSERT INTO meal_registrations (user_id, date, meal_type, status)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, date, meal_type) 
      DO UPDATE SET status = excluded.status;
    `, [userId, date, meal_type, status]);

    return res.status(200).json({ message: 'Cập nhật bữa ăn thành công!' });
  } catch (error) {
    console.error('Lỗi tại toggleSingleMeal:', error);
    return res.status(500).json({ message: 'Lỗi khi thao tác với bữa ăn!' });
  }
};