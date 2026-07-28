const nodemailer = require('nodemailer');

// Cấu hình SMTP (Ví dụ sử dụng Gmail SMTP)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.ADMIN_EMAIL || 'admin.bepan@evn.com.vn', 
    pass: process.env.EMAIL_PASS || 'your_app_password' // Mật khẩu ứng dụng Gmail
  }
});

async function sendMealNotificationToAdmin({ userName, phone, action, fromDate, toDate, mealTypes }) {
  const actionText = action === 'REGISTER' ? 'BÁO CƠM (ĐĂNG KÝ)' : 'CẮT CƠM (HỦY BỮA)';
  const mealsText = mealTypes.map(m => m === 'LUNCH' ? 'Cơm Trưa' : 'Cơm Tối').join(' & ');

  const mailOptions = {
    from: '"Hệ Thống Báo Cơm EVN" <no-reply@evn.com.vn>',
    to: process.env.ADMIN_EMAIL || 'admin.bepan@evn.com.vn', // Email nhận của Admin
    subject: `[EVN-MEAL] Thông báo ${actionText} từ CB-CNV ${userName}`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #005A9C; border-radius: 8px;">
        <h2 style="color: #005A9C;">THÔNG BÁO TỪ HỆ THỐNG BÁO CƠM EVN</h2>
        <p><strong>Cán bộ / Nhân viên:</strong> ${userName} (${phone})</p>
        <p><strong>Hành động:</strong> <span style="color: ${action === 'REGISTER' ? 'green' : 'red'}; font-weight: bold;">${actionText}</span></p>
        <p><strong>Từ ngày:</strong> ${fromDate} - <strong>Đến ngày:</strong> ${toDate}</p>
        <p><strong>Bữa ăn áp dụng:</strong> ${mealsText}</p>
        <hr style="border: 0.5px solid #eee;">
        <p style="font-size: 12px; color: #777;">Email này được gửi tự động từ Hệ thống Quản lý Báo cơm EVN.</p>
      </div>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✉️ Đã gửi email thông báo cho Admin thành công!`);
  } catch (error) {
    console.error('❌ Lỗi gửi Email:', error);
  }
}

module.exports = { sendMealNotificationToAdmin };