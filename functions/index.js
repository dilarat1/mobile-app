const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const APP_WEB_URL = process.env.APP_WEB_URL || 'https://timecapsule-a11ba.web.app';
const FROM_EMAIL = process.env.FROM_EMAIL || 'TimeCapsule <onboarding@resend.dev>';

function isCapsuleDueForEmail(capsule, nowMs) {
  if (!capsule || capsule.unlockEmailSent === true) return false;
  if (capsule.isUnlocked === true) return true;

  const timeLock = capsule.locks?.time;
  if (timeLock?.enabled && timeLock?.unlockDateISO) {
    const unlockMs = Date.parse(timeLock.unlockDateISO);
    if (!Number.isNaN(unlockMs) && unlockMs <= nowMs) {
      return true;
    }
  }
  return false;
}

function buildUnlockEmailHtml({ recipientName, capsuleTitle, authorName, capsuleUrl }) {
  return `
    <div style="background:#FAF7F2;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2C1E1A;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E8DFD3;border-radius:18px;padding:28px;box-shadow:0 8px 24px rgba(44,30,26,0.06);">
        <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#731C28;font-weight:700;margin-bottom:8px;">
          TIMECAPSULE • ZAMAN KAPSÜLÜ
        </div>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#2C1E1A;">
          Zaman Kapsülün Açıldı
        </h1>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#5A4943;">
          Merhaba ${recipientName || 'Arkadaşım'},<br/>
          <strong>${authorName || 'Bir arkadaşın'}</strong> tarafından hazırlanan
          <strong>"${capsuleTitle || 'Zaman Kapsülü'}"</strong> adlı kapsülün vakti geldi ve artık açılabilir!
        </p>
        <div style="margin:24px 0;">
          <a href="${capsuleUrl}" style="display:inline-block;background:#731C28;color:#FAF7F2;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:12px;">
            Kapsülü Tarayıcıda Aç
          </a>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#8C7A73;">
          Uygulamayı silmiş olsan bile yukarıdaki bağlantıya tıklayıp hesabınla giriş yaparak tüm fotoğraf, not ve ses kayıtlarını görüntüleyebilirsin.
        </p>
      </div>
    </div>
  `;
}

async function sendResendEmail({ apiKey, to, subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend API error (${res.status}): ${body}`);
  }
  return res.json();
}

async function processDueCapsules(apiKey) {
  if (!apiKey) {
    throw new Error('RESEND_API_KEY secret is not configured.');
  }

  const nowMs = Date.now();
  const snap = await db.collection('capsules').get();
  let sentCount = 0;

  for (const docSnap of snap.docs) {
    const capsule = docSnap.data();
    if (!isCapsuleDueForEmail(capsule, nowMs)) continue;

    const uids = Array.from(
      new Set([capsule.author?.id, ...(capsule.collaboratorIds || [])].filter(Boolean))
    );
    if (uids.length === 0) continue;

    const userSnaps = await Promise.all(uids.map((uid) => db.collection('users').doc(uid).get()));
    const recipients = userSnaps
      .filter((u) => u.exists && u.data()?.email)
      .map((u) => ({ id: u.id, ...u.data() }));

    if (recipients.length === 0) continue;

    const capsuleUrl = `${APP_WEB_URL}/?capsule=${encodeURIComponent(capsule.id || docSnap.id)}`;
    let deliveredAny = false;

    for (const person of recipients) {
      try {
        await sendResendEmail({
          apiKey,
          to: person.email,
          subject: `Zaman Kapsülün Açıldı: ${capsule.title || 'Anı Kapsülü'}`,
          html: buildUnlockEmailHtml({
            recipientName: person.name,
            capsuleTitle: capsule.title,
            authorName: capsule.author?.name,
            capsuleUrl,
          }),
        });
        deliveredAny = true;
        sentCount += 1;
      } catch (err) {
        console.error(`Email failed for ${person.email}:`, err.message);
      }
    }

    if (deliveredAny) {
      await docSnap.ref.update({
        unlockEmailSent: true,
        unlockEmailSentAt: new Date().toISOString(),
      });
    }
  }

  return { checked: snap.size, sentCount };
}

exports.deliverDueCapsuleEmails = onSchedule(
  {
    schedule: 'every 60 minutes',
    secrets: [RESEND_API_KEY],
    region: 'europe-west1',
  },
  async () => {
    const result = await processDueCapsules(RESEND_API_KEY.value());
    console.log('deliverDueCapsuleEmails result:', result);
  }
);

exports.triggerDueCapsuleEmails = onRequest(
  {
    secrets: [RESEND_API_KEY],
    region: 'europe-west1',
  },
  async (req, res) => {
    const expectedSecret = process.env.CRON_SECRET;
    if (expectedSecret && req.headers.authorization !== `Bearer ${expectedSecret}`) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }
    try {
      const result = await processDueCapsules(RESEND_API_KEY.value());
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  }
);
