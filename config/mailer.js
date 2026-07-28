const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER, // Email gửi đi (VD: admin@gmail.com)
    pass: process.env.EMAIL_PASS  // Mật khẩu ứng dụng Gmail (App Password - 16 ký tự)
  }
});

// Hàm hỗ trợ gửi Email
const sendMail = async (to, subject, htmlContent) => {
  try {
    const mailOptions = {
      from: `"Hệ thống Đăng ký Cơm" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html: htmlContent
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('✉️ Email gửi thành công:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Lỗi gửi email:', error);
    return false;
  }
};

module.exports = sendMail;