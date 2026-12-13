import { emailConfig, isEmailJsConfigured } from '../config/emailConfig';
import { buildCapsuleEmailContent, getCapsuleWebUrl } from '../utils/emailUtils';

const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

export const emailService = {
  isConfigured: isEmailJsConfigured,

  async sendUnlockedCapsuleEmail({ toEmail, toName, capsule }) {
    if (!isEmailJsConfigured() || !toEmail || !capsule) {
      return { ok: false, skipped: true };
    }

    const { subject, body } = buildCapsuleEmailContent(capsule, toName);

    try {
      const res = await fetch(EMAILJS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: emailConfig.serviceId,
          template_id: emailConfig.templateId,
          user_id: emailConfig.publicKey,
          template_params: {
            to_email: toEmail,
            to_name: toName || 'TimeCapsule Kullanıcısı',
            subject,
            message: body,
            capsule_title: capsule.title || 'Zaman Kapsülü',
            capsule_url: getCapsuleWebUrl(capsule.id),
          },
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        return { ok: false, error: text || `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'E-posta gönderilemedi' };
    }
  },
};
