const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const admin = require('firebase-admin');

const app = express();

app.use(cors());
app.use(express.json());

admin.initializeApp({
  credential: admin.credential.cert(require('./serviceAccountKey.json')),
});

const otpStore = {};

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'zmoh1268@gmail.com',
    pass: 'ydme bnnp sqgc hsvh',
  },
});

function generateOTP() {
  return Math.floor(10000 + Math.random() * 90000).toString();
}

app.get('/', (req, res) => {
  res.send('Sozy Server is running 🚀');
});

// إرسال رمز OTP
app.post('/send-otp', async (req, res) => {
  try {
    const { email, purpose } = req.body;

    if (!email) {
      return res.json({ success: false, message: 'no_email' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const otp = generateOTP();

    otpStore[cleanEmail] = {
      otp,
      purpose: purpose || 'general',
      expiresAt: Date.now() + 5 * 60 * 1000,
    };

    console.log('OTP for', cleanEmail, ':', otp);

    await transporter.sendMail({
      from: `"SOOZY" <zmoh1268@gmail.com>`,
      to: cleanEmail,
      subject: 'رمز التحقق من SOOZY',
      html: `
        <div style="text-align:center; font-family: Arial;">
          <h2 style="color:#C87368;">SOOZY</h2>
          <p>رمز التحقق الخاص بك:</p>
          <h1 style="letter-spacing:5px;">${otp}</h1>
          <p>الرمز صالح لمدة 5 دقائق</p>
        </div>
      `,
    });

    res.json({ success: true });
  } catch (error) {
    console.log('SEND OTP ERROR:', error);
    res.json({ success: false, message: 'send_failed' });
  }
});

// التحقق من الرمز
app.post('/verify-otp', (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.json({ success: false, message: 'missing_data' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();

    const saved = otpStore[cleanEmail];

    if (!saved) {
      return res.json({ success: false, message: 'no_otp' });
    }

    if (Date.now() > saved.expiresAt) {
      delete otpStore[cleanEmail];
      return res.json({ success: false, message: 'expired' });
    }

    if (saved.otp !== cleanOtp) {
      return res.json({ success: false, message: 'wrong' });
    }

    delete otpStore[cleanEmail];

    res.json({ success: true });
  } catch (error) {
    console.log('VERIFY OTP ERROR:', error);
    res.json({ success: false, message: 'verify_failed' });
  }
});

// تحديث كلمة المرور في Firebase Auth
app.post('/reset-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.json({
        success: false,
        message: 'missing_data',
      });
    }

    if (newPassword.length < 8) {
      return res.json({
        success: false,
        message: 'password_too_short',
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const userRecord = await admin.auth().getUserByEmail(cleanEmail);

    await admin.auth().updateUser(userRecord.uid, {
      password: newPassword,
    });

    await transporter.sendMail({
      from: `"SOOZY" <zmoh1268@gmail.com>`,
      to: cleanEmail,
      subject: 'تم تغيير كلمة السر',
      html: `
        <div style="text-align:center; font-family: Arial;">
          <h2 style="color:#C87368;">SOOZY</h2>
          <p>تم تغيير كلمة السر الخاصة بحسابك بنجاح.</p>
          <p>إذا لم تقومي بهذا التغيير، يرجى التواصل مع الدعم.</p>
        </div>
      `,
    });

    res.json({ success: true, message: 'password_updated' });
  } catch (error) {
    console.log('RESET PASSWORD ERROR:', error);

    if (error.code === 'auth/user-not-found') {
      return res.json({
        success: false,
        message: 'account_not_found',
      });
    }

    res.json({
      success: false,
      message: 'reset_failed',
    });
  }
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});