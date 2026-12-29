const nodemailer = require('nodemailer');

let cachedTransporter = null;
let overrideTransporter = null;

function setMailTransportOverride(customTransporter) {
  overrideTransporter = customTransporter;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const rawFrom = (process.env.EMAIL_FROM || '').trim();
  const isPlaceholderFrom =
    !rawFrom || rawFrom === 'your.gmail@gmail.com' || rawFrom === 'noreply@example.com';
  return {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || 'true').toLowerCase() !== 'false',
    user,
    pass: process.env.SMTP_PASS || '',
    fromEmail: isPlaceholderFrom ? user : rawFrom,
    fromName: process.env.SMTP_FROM_NAME || 'KrishiGuard Security',
  };
}

function isSmtpConfigured() {
  const cfg = getSmtpConfig();
  return Boolean(cfg.user && cfg.pass && cfg.pass.trim().length > 0);
}

function createMailTransport() {
  if (overrideTransporter) return overrideTransporter;
  if (cachedTransporter) return cachedTransporter;

  const cfg = getSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    const err = new Error('Email service is not configured');
    err.statusCode = 503;
    err.code = 'EMAIL_SERVICE_UNAVAILABLE';
    throw err;
  }

  cachedTransporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return cachedTransporter;
}

async function verifyMailTransport() {
  const transporter = createMailTransport();
  await transporter.verify();
  return { ok: true };
}

function buildKrishiGuardEmail({ heading, bodyText, otp, expiryMinutes, warningText, footerText }) {
  const safeHeading = escapeHtml(heading);
  const safeBody = escapeHtml(bodyText);
  const safeWarning = escapeHtml(warningText);
  const safeFooter = escapeHtml(footerText);
  const safeOtp = otp ? escapeHtml(otp) : null;

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background-color:#F6F8F4;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:520px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DCE5D7;">
          <tr>
            <td style="background-color:#142A10;padding:22px 24px;text-align:left;">
              <div style="color:#A3D95C;font-size:20px;font-weight:bold;">KrishiGuard</div>
              <div style="color:#E2E8F0;font-size:12px;margin-top:4px;">Smart Farming Assistant</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;color:#142A10;">
              <h2 style="margin:0 0 12px 0;font-size:18px;color:#142A10;">${safeHeading}</h2>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:21px;color:#3F523D;">${safeBody}</p>
              ${
                safeOtp
                  ? `<div style="background:#EDF6E5;border:1px solid #A3D95C;border-radius:12px;padding:16px;text-align:center;margin:16px 0;">
                      <div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#142A10;">${safeOtp}</div>
                      <div style="font-size:12px;color:#536052;margin-top:8px;">Valid for ${Number(expiryMinutes || 5)} minutes</div>
                    </div>`
                  : ''
              }
              <p style="margin:16px 0 0 0;font-size:12.5px;line-height:19px;color:#92400E;background:#FEF3C7;padding:12px;border-radius:10px;">
                ${safeWarning}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#F6F8F4;border-top:1px solid #E6ECE3;font-size:12px;color:#536052;">
              ${safeFooter}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'KrishiGuard — Smart Farming Assistant',
    '',
    heading,
    bodyText,
    otp ? `Verification Code: ${otp} (Valid for ${Number(expiryMinutes || 5)} minutes)` : '',
    warningText,
    '',
    footerText,
  ]
    .filter(Boolean)
    .join('\n');

  return { html, text };
}

async function sendMailSafe({ to, subject, html, text }) {
  try {
    const transporter = createMailTransport();
    const cfg = getSmtpConfig();
    const info = await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail || cfg.user}>`,
      to,
      subject,
      text,
      html,
    });
    return { accepted: true, messageId: info?.messageId || null };
  } catch (err) {
    const safeCode = err?.code || (err?.responseCode ? `SMTP_${err.responseCode}` : 'SMTP_ERROR');
    if (process.env.NODE_ENV !== 'test') {
      console.error(`[emailService] Mail delivery failed (${safeCode})`);
    }
    const safeErr = new Error('Email service temporarily unavailable');
    safeErr.statusCode = 503;
    safeErr.code = 'EMAIL_SERVICE_UNAVAILABLE';
    safeErr.internalReason = safeCode;
    throw safeErr;
  }
}

async function sendPasswordResetOTP({ to, otp, language = 'en', expiryMinutes = 10 }) {
  const isTa = language === 'ta';
  const subject = 'KrishiGuard — Password Reset Verification Code';
  const content = buildKrishiGuardEmail({
    heading: isTa ? 'கடவுச்சொல் மீட்பு சரிபார்ப்புக் குறியீடு' : 'Password Reset Verification Code',
    bodyText: isTa
      ? 'உங்கள் KrishiGuard கணக்கின் கடவுச்சொல்லை மீட்டமைக்க கீழே உள்ள 6 இலக்கக் குறியீட்டைப் பயன்படுத்தவும்.'
      : 'Use the 6-digit verification code below to reset your KrishiGuard account password.',
    otp,
    expiryMinutes,
    warningText: isTa
      ? 'இந்தக் குறியீட்டை யாருடனும் பகிர வேண்டாம். நீங்கள் இதை கோரவில்லை என்றால் இந்த மின்னஞ்சலைப் புறக்கணிக்கவும்.'
      : 'Never share this OTP with anyone. If you did not request a password reset, please ignore this email.',
    footerText: 'KrishiGuard Security Team',
  });
  return sendMailSafe({ to, subject, ...content });
}

async function sendEmailVerificationOTP({ to, otp, language = 'en', expiryMinutes = 10 }) {
  const isTa = language === 'ta';
  const subject = 'KrishiGuard — Verify Your Email Address';
  const content = buildKrishiGuardEmail({
    heading: isTa ? 'மின்னஞ்சல் முகவரி சரிபார்ப்பு' : 'Verify Your Email Address',
    bodyText: isTa
      ? 'உங்கள் KrishiGuard கணக்கின் மின்னஞ்சல் முகவரியைச் சரிபார்க்க கீழே உள்ள 6 இலக்கக் குறியீட்டை உள்ளிடவும்.'
      : 'Enter the 6-digit verification code below to verify your KrishiGuard registered email address.',
    otp,
    expiryMinutes,
    warningText: isTa
      ? 'இந்தக் குறியீட்டை யாருடனும் பகிர வேண்டாம். நீங்கள் இதை கோரவில்லை என்றால் இந்த மின்னஞ்சலைப் புறக்கணிக்கவும்.'
      : 'Never share this OTP with anyone. If you did not request email verification, please ignore this email.',
    footerText: 'KrishiGuard Security Team',
  });
  return sendMailSafe({ to, subject, ...content });
}

async function sendPasswordChangedNotification({ to, language = 'en' }) {
  const isTa = language === 'ta';
  const subject = 'KrishiGuard — Your Password Has Been Changed';
  const content = buildKrishiGuardEmail({
    heading: isTa ? 'உங்கள் கடவுச்சொல் மாற்றப்பட்டது' : 'Your Password Has Been Changed',
    bodyText: isTa
      ? 'உங்கள் KrishiGuard கணக்கின் கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது. பாதுகாப்புக்காக பிற சாதன அமர்வுகள் முடிக்கப்பட்டன.'
      : 'Your KrishiGuard account password was changed. Other active sessions were signed out for your protection.',
    otp: null,
    warningText: isTa
      ? 'இந்த மாற்றத்தை நீங்கள் செய்யவில்லை என்றால், உடனடியாக உங்கள் கடவுச்சொல்லை மீட்டமைக்கவும்.'
      : 'If you did not make this change, reset your password immediately.',
    footerText: 'KrishiGuard Security Team',
  });
  return sendMailSafe({ to, subject, ...content });
}

async function sendSecurityAlert({ to, title, message, language = 'en' }) {
  const subject = `KrishiGuard — ${title}`;
  const content = buildKrishiGuardEmail({
    heading: title,
    bodyText: message,
    otp: null,
    warningText:
      language === 'ta'
        ? 'நீங்கள் இந்தச் செயலைச் செய்யவில்லை என்றால் உடனடியாக உங்கள் கணக்கு பாதுகாப்பைச் சரிபார்க்கவும்.'
        : 'If you did not perform this action, review your Account Security settings immediately.',
    footerText: 'KrishiGuard Security Team',
  });
  return sendMailSafe({ to, subject, ...content });
}

module.exports = {
  createMailTransport,
  verifyMailTransport,
  isSmtpConfigured,
  setMailTransportOverride,
  sendPasswordResetOTP,
  sendEmailVerificationOTP,
  sendPasswordChangedNotification,
  sendSecurityAlert,
};
