import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCapsuleHtmlDocument(capsule) {
  const title = escapeHtml(capsule?.title || 'Zaman Kapsülü');
  const description = escapeHtml(capsule?.description || '');
  const author = escapeHtml(capsule?.author?.name || '');
  const createdAt = escapeHtml(capsule?.createdAt || '');
  const mood = escapeHtml(capsule?.mood || '');
  const memories = Array.isArray(capsule?.memories) ? capsule.memories : [];

  const cardsHtml = memories
    .map((mem) => {
      const memAuthor = escapeHtml(mem.author || author);
      if (mem.type === 'polaroid') {
        const imgSrc = escapeHtml(mem.image || '');
        const caption = escapeHtml(mem.caption || '');
        return `
          <div class="card polaroid">
            ${imgSrc ? `<img src="${imgSrc}" alt="${caption}" />` : ''}
            <div class="caption">${caption}</div>
            ${memAuthor ? `<div class="meta">— ${memAuthor}</div>` : ''}
          </div>
        `;
      }
      if (mem.type === 'postit') {
        const content = escapeHtml(mem.content || '');
        return `
          <div class="card postit">
            <div class="note-text">${content}</div>
            ${memAuthor ? `<div class="meta">— ${memAuthor}</div>` : ''}
          </div>
        `;
      }
      if (mem.type === 'cassette') {
        const songTitle = escapeHtml(mem.title || 'Sesli Anı');
        const audioSrc = escapeHtml(mem.audioUri || '');
        const extUrl = escapeHtml(mem.externalUrl || '');
        return `
          <div class="card cassette">
            <div class="cassette-title">${songTitle}</div>
            ${audioSrc ? `<audio controls src="${audioSrc}"></audio>` : ''}
            ${
              extUrl
                ? `<a class="ext-link" href="${extUrl}" target="_blank" rel="noopener">Şarkıyı Aç</a>`
                : ''
            }
            ${memAuthor ? `<div class="meta">— ${memAuthor}</div>` : ''}
          </div>
        `;
      }
      if (mem.type === 'video') {
        const vidSrc = escapeHtml(mem.uri || '');
        const caption = escapeHtml(mem.caption || 'Video Anısı');
        return `
          <div class="card video-card">
            ${vidSrc ? `<video controls playsinline src="${vidSrc}"></video>` : ''}
            <div class="caption">${caption}</div>
            ${memAuthor ? `<div class="meta">— ${memAuthor}</div>` : ''}
          </div>
        `;
      }
      return '';
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — TimeCapsule</title>
  <style>
    body {
      margin: 0;
      padding: 28px 16px 48px;
      background: #F6EFE4;
      color: #2C1E1A;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .board {
      max-width: 860px;
      margin: 0 auto;
      background: #FFFDF8;
      border: 2px dashed #D8C4A8;
      border-radius: 22px;
      padding: 28px 22px;
      box-shadow: 0 12px 32px rgba(44, 30, 26, 0.08);
    }
    .header {
      text-align: center;
      border-bottom: 1px solid #EFE4D4;
      padding-bottom: 18px;
      margin-bottom: 22px;
    }
    .badge {
      display: inline-block;
      background: #731C28;
      color: #FAF7F2;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.2px;
      padding: 4px 12px;
      border-radius: 999px;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 26px;
      color: #4A1119;
    }
    .subtitle {
      font-size: 13px;
      color: #7D6A62;
      margin-bottom: 10px;
    }
    .desc {
      font-size: 15px;
      line-height: 1.55;
      color: #463732;
      max-width: 620px;
      margin: 0 auto;
    }
    .print-btn {
      margin-top: 14px;
      background: #731C28;
      color: #FFF;
      border: none;
      padding: 9px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 18px;
      align-items: start;
    }
    .card {
      background: #FFFFFF;
      border-radius: 14px;
      padding: 12px;
      border: 1px solid #EADDCB;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    }
    .polaroid img, .video-card video {
      width: 100%;
      border-radius: 8px;
      display: block;
      margin-bottom: 10px;
      max-height: 300px;
      object-fit: cover;
      background: #1A1311;
    }
    .postit {
      background: #FFF7D6;
      border-color: #EBD896;
      background-image: repeating-linear-gradient(
        transparent,
        transparent 25px,
        rgba(195, 168, 108, 0.28) 26px
      );
    }
    .note-text {
      font-size: 14px;
      line-height: 26px;
      white-space: pre-wrap;
      margin-bottom: 8px;
    }
    .cassette {
      background: #F4ECE1;
    }
    .cassette-title {
      font-weight: 700;
      font-size: 14px;
      margin-bottom: 10px;
      color: #4A1119;
    }
    audio {
      width: 100%;
      margin-bottom: 8px;
    }
    .ext-link {
      display: inline-block;
      background: #731C28;
      color: #FFF;
      text-decoration: none;
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .caption {
      font-size: 13.5px;
      line-height: 1.45;
      color: #3B2D28;
      margin-bottom: 6px;
    }
    .meta {
      font-size: 11.5px;
      color: #8A776F;
      font-weight: 600;
    }
    @media print {
      body { background: #FFF; padding: 0; }
      .print-btn { display: none; }
      .board { box-shadow: none; border: none; }
    }
  </style>
</head>
<body>
  <div class="board">
    <div class="header">
      <div class="badge">TimeCapsule Hatıra Panosu</div>
      <h1>${title}</h1>
      <div class="subtitle">
        ${author ? `Oluşturan: ${author}` : ''}
        ${createdAt ? ` • ${createdAt}` : ''}
        ${mood ? ` • Ruh Hali: ${mood}` : ''}
      </div>
      ${description ? `<p class="desc">${description}</p>` : ''}
      <button class="print-btn" onclick="window.print()">PDF Olarak Kaydet / Yazdır</button>
    </div>
    <div class="grid">
      ${cardsHtml}
    </div>
  </div>
</body>
</html>`;
}

export async function exportCapsuleHtml(capsule) {
  if (!capsule) return { ok: false, error: 'Kapsül bulunamadı.' };

  const safeSlug = (capsule.title || 'zaman-kapsulu')
    .toLowerCase()
    .replace(/[^a-z0-9çğıöşü]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'zaman-kapsulu';
  const fileName = `${safeSlug}.html`;
  const htmlContent = buildCapsuleHtmlDocument(capsule);

  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true, fileName };
    } catch (e) {
      return { ok: false, error: e?.message || 'Dosya indirilemedi.' };
    }
  }

  try {
    const file = new File(Paths.cache, fileName);
    file.write(htmlContent);
    await Share.share({
      title: capsule.title || 'TimeCapsule Hatırası',
      url: file.uri,
      message: `${capsule.title || 'TimeCapsule'} hatıra dosyası`,
    });
    return { ok: true, fileName };
  } catch (e) {
    return { ok: false, error: e?.message || 'Dosya paylaşılamadı.' };
  }
}
