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
    lines.push('--- Kapsül İçindeki Anılar ---');
    memories.forEach((mem, idx) => {
      const authorPart = mem.author ? ` (${mem.author})` : '';
      if (mem.type === 'postit') {
        lines.push(`${idx + 1}. Not${authorPart}: ${mem.content || ''}`);
      } else if (mem.type === 'polaroid') {
        lines.push(`${idx + 1}. Fotoğraf${authorPart}: ${mem.caption || 'Anı fotoğrafı'}`);
      } else if (mem.type === 'cassette') {
        const extra = mem.externalUrl ? ` — ${mem.externalUrl}` : '';
        lines.push(`${idx + 1}. Ses / Şarkı${authorPart}: ${mem.title || 'Ses kaydı'}${extra}`);
      } else if (mem.type === 'video') {
        lines.push(`${idx + 1}. Video${authorPart}: ${mem.caption || 'Video anısı'}`);
      }
    });
  }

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
