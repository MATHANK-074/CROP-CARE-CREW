# KrishiGuard — Gmail SMTP Setup Guide

## 1. Required Environment Variables (`server/.env`)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=mathankumark.28aid@gmail.com
SMTP_PASS=<your-16-char-gmail-app-password>
SMTP_FROM_NAME=KrishiGuard Security

OTP_EXPIRY_MINUTES=5
OTP_RESEND_SECONDS=60
OTP_MAX_ATTEMPTS=5
PASSWORD_RESET_TOKEN_EXPIRY_MINUTES=10
OTP_HMAC_SECRET=<64-hex-char-random-secret>
```

## 2. Generating a Gmail App Password
1. Enable 2-Step Verification on `mathankumark.28aid@gmail.com`.
2. Open Google Account → Security → App Passwords.
3. Generate an App Password for Mail and set it as `SMTP_PASS` in `server/.env`.
4. Never commit `server/.env` or paste `SMTP_PASS` into source code or documentation.

## 3. Optional Verification Command
From `E:\CROP-CARE-CREW\server`:
```bash
node -e "require('dotenv').config(); require('./services/emailService').verifyMailTransport().then(() => console.log('SMTP OK')).catch((e) => console.error('SMTP FAIL', e.code));"
```
