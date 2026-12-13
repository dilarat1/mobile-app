import { Platform } from 'react-native';

export function getCapsuleWebUrl(capsuleId) {
  const baseUrl =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://timecapsule-a11ba.web.app';
  return `${baseUrl}/?capsule=${encodeURIComponent(capsuleId || '')}`;
}

export function buildCapsuleEmailContent(capsule, recipientName = '') {
  if (!capsule) {
    return { subject: 'TimeCapsule Anısı', body: '' };
  }

  const lines = [];
  lines.push(`Merhaba${recipientName ? ' ' + recipientName : ''},`);
  lines.push('');
  lines.push(`"${capsule.title || 'Zaman Kapsülü'}" adlı zaman kapsülün açıldı!`);
  if (capsule.author?.name) {
    lines.push(`Oluşturan: ${capsule.author.name}`);
  }
  if (capsule.createdAt) {
    lines.push(`Mühürlenme Tarihi: ${capsule.createdAt}`);
  }
  if (capsule.mood) {
    lines.push(`O Günkü Ruh Hali: ${capsule.mood}`);
  }
  if (capsule.description) {
    lines.push('');
    lines.push(`Açıklama: ${capsule.description}`);
  }

  const memories = Array.isArray(capsule.memories) ? capsule.memories : [];
  if (memories.length > 0) {
    lines.push('');
    lines.push('Kapsülün İçinden:');
    memories.forEach((mem, idx) => {
      const authorPart = mem.author ? ` (${mem.author})` : '';
      if (mem.type === 'postit') {
        lines.push(`• Not${authorPart}: "${mem.content || ''}"`);
      } else if (mem.type === 'polaroid') {
        const photoUrl =
          mem.image && String(mem.image).startsWith('http') ? ` — ${mem.image}` : '';
        lines.push(`• Fotoğraf${authorPart}: ${mem.caption || 'Anı fotoğrafı'}${photoUrl}`);
      } else if (mem.type === 'cassette') {
        const link =
          mem.externalUrl ||
          (mem.audioUri && String(mem.audioUri).startsWith('http') ? mem.audioUri : '');
        const extra = link ? `\n  Dinlemek için: ${link}` : '';
        lines.push(`• Ses / Şarkı${authorPart}: ${mem.title || 'Ses kaydı'}${extra}`);
      } else if (mem.type === 'video') {
        lines.push(`• Video${authorPart}: ${mem.caption || 'Video anısı'}`);
      }
    });
  }

  lines.push('');
  lines.push(
    'Not: Fotoğraf, ses kaydı ve videoları tek dosyada açmak için TimeCapsule içinde "Hatıra Dosyası İndir" butonunu kullanabilirsin.'
  );

  const webUrl = getCapsuleWebUrl(capsule.id);
  if (webUrl && !webUrl.includes('localhost') && !webUrl.includes('127.0.0.1')) {
    lines.push('');
    lines.push(`Kapsülü görüntüle: ${webUrl}`);
  }

  return {
    subject: `TimeCapsule Açıldı: ${capsule.title || 'Anı Kapsülü'}`,
    body: lines.join('\n'),
  };
}
