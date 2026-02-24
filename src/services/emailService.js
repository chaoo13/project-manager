const nodemailer = require('nodemailer');
const crypto = require('crypto');

// Create transporter based on environment
let transporter;

if (process.env.SMTP_HOST) {
  // Production: Use configured SMTP
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
} else if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
  // Gmail SMTP
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  });
} else {
  // Development: Use ethereal.email (fake SMTP for testing)
  console.log('⚠️  No email configuration found. Using console output for emails.');
  transporter = null;
}

// Generate verification token
function generateVerificationToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Send verification email
async function sendVerificationEmail(email, name, token, baseUrl) {
  const verificationLink = `${baseUrl}/verify-email.html?token=${token}`;

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.GMAIL_USER || 'noreply@projectmanager.com',
    to: email,
    subject: '[Project Manager] 이메일 인증을 완료해주세요',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #007bff; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .button:hover { background: #0056b3; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          .link { word-break: break-all; color: #007bff; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Project Manager</h1>
          </div>
          <div class="content">
            <h2>안녕하세요, ${name}님!</h2>
            <p>Project Manager에 가입해 주셔서 감사합니다.</p>
            <p>아래 버튼을 클릭하여 이메일 인증을 완료해주세요:</p>
            <p style="text-align: center;">
              <a href="${verificationLink}" class="button">이메일 인증하기</a>
            </p>
            <p>버튼이 작동하지 않으면 아래 링크를 브라우저에 복사하여 붙여넣으세요:</p>
            <p class="link">${verificationLink}</p>
            <p><strong>이 링크는 24시간 동안 유효합니다.</strong></p>
          </div>
          <div class="footer">
            <p>본 메일은 발신 전용입니다.</p>
            <p>© ${new Date().getFullYear()} Project Manager</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
안녕하세요, ${name}님!

Project Manager에 가입해 주셔서 감사합니다.
아래 링크를 클릭하여 이메일 인증을 완료해주세요:

${verificationLink}

이 링크는 24시간 동안 유효합니다.

© ${new Date().getFullYear()} Project Manager
    `
  };

  if (transporter) {
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log('✅ Verification email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Email send error:', error);
      throw error;
    }
  } else {
    // Development mode: log to console
    console.log('========================================');
    console.log('📧 VERIFICATION EMAIL (Dev Mode)');
    console.log('========================================');
    console.log('To:', email);
    console.log('Subject:', mailOptions.subject);
    console.log('Verification Link:', verificationLink);
    console.log('========================================');
    return { success: true, devMode: true };
  }
}

// Send password reset email
async function sendPasswordResetEmail(email, name, token, baseUrl) {
  const resetLink = `${baseUrl}/reset-password.html?token=${token}`;

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.GMAIL_USER || 'noreply@projectmanager.com',
    to: email,
    subject: '[Project Manager] 비밀번호 재설정',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #dc3545; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #dc3545; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
          .link { word-break: break-all; color: #dc3545; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>비밀번호 재설정</h1>
          </div>
          <div class="content">
            <h2>안녕하세요, ${name}님!</h2>
            <p>비밀번호 재설정 요청을 받았습니다.</p>
            <p>아래 버튼을 클릭하여 새 비밀번호를 설정해주세요:</p>
            <p style="text-align: center;">
              <a href="${resetLink}" class="button">비밀번호 재설정</a>
            </p>
            <p>버튼이 작동하지 않으면 아래 링크를 브라우저에 복사하여 붙여넣으세요:</p>
            <p class="link">${resetLink}</p>
            <p><strong>이 링크는 1시간 동안 유효합니다.</strong></p>
            <p>만약 비밀번호 재설정을 요청하지 않으셨다면, 이 메일을 무시하셔도 됩니다.</p>
          </div>
          <div class="footer">
            <p>본 메일은 발신 전용입니다.</p>
            <p>© ${new Date().getFullYear()} Project Manager</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
안녕하세요, ${name}님!

비밀번호 재설정 요청을 받았습니다.
아래 링크를 클릭하여 새 비밀번호를 설정해주세요:

${resetLink}

이 링크는 1시간 동안 유효합니다.

만약 비밀번호 재설정을 요청하지 않으셨다면, 이 메일을 무시하셔도 됩니다.

© ${new Date().getFullYear()} Project Manager
    `
  };

  if (transporter) {
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log('✅ Password reset email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Email send error:', error);
      throw error;
    }
  } else {
    // Development mode: log to console
    console.log('========================================');
    console.log('📧 PASSWORD RESET EMAIL (Dev Mode)');
    console.log('========================================');
    console.log('To:', email);
    console.log('Reset Link:', resetLink);
    console.log('========================================');
    return { success: true, devMode: true };
  }
}

module.exports = {
  generateVerificationToken,
  sendVerificationEmail,
  sendPasswordResetEmail
};
