// Ücretsiz otomatik e-posta gönderimi için EmailJS ayarları (ayda 200 e-posta ücretsiz).
// https://www.emailjs.com adresinden ücretsiz hesap açıp aşağıdaki 3 değeri doldurabilirsin.
// Boş bırakılırsa otomatik arka plan maili devre dışı kalır; uygulama içi "E-posta ile Gönder" (mailto) çalışmaya devam eder.

export const emailConfig = {
  serviceId: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID || 'service_hrfcma6',
  templateId: process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID || 'template_shqgrqa',
  publicKey: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY || 'j5mTGqkVWPQcdDvjU',
};

export const isEmailJsConfigured = () =>
  Boolean(emailConfig.serviceId && emailConfig.templateId && emailConfig.publicKey);
