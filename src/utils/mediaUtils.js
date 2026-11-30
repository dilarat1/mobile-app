import { Platform } from 'react-native';

export function fileToDataUrl(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result || null);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(fileOrBlob);
  });
}

export function formatAudioSeconds(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function getAudioDurationWeb(dataUrl) {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      resolve('00:30');
      return;
    }
    const audio = new window.Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (audio.duration && isFinite(audio.duration)) {
        resolve(formatAudioSeconds(audio.duration));
      } else {
        resolve('00:15');
      }
    };
    audio.onerror = () => resolve('00:15');
    audio.src = dataUrl;
  });
}

export function pickAudioFileWeb() {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = async () => {
      const file = input.files && input.files[0];
      document.body.removeChild(input);
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const dataUrl = await fileToDataUrl(file);
        const duration = await getAudioDurationWeb(dataUrl);
        resolve({
          uri: dataUrl,
          fileName: file.name.replace(/\.[^/.]+$/, ''),
          duration,
        });
      } catch (e) {
        resolve(null);
      }
    };

    input.oncancel = () => {
      if (input.parentNode) document.body.removeChild(input);
      resolve(null);
    };

    input.click();
  });
}

// Spotify veya YouTube / YouTube Music linkini ayrıştırıp resmi Embed URL'sine çevirir
export function parseMusicLink(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();

  // 1. Spotify Linki (open.spotify.com/track/... veya intl-tr/track/...)
  const spotifyMatch = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i
  );
  if (spotifyMatch) {
    const kind = spotifyMatch[1].toLowerCase();
    const id = spotifyMatch[2];
    return {
      platform: 'spotify',
      label: 'Spotify',
      embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
      externalUrl: trimmed,
    };
  }

  // 2. YouTube veya YouTube Music Linki (music.youtube.com/watch?v=..., youtube.com/watch?v=..., youtu.be/...)
  const ytMatch =
    trimmed.match(/(?:music\.)?youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{6,})/i) ||
    trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/i) ||
    trimmed.match(/youtube\.com\/(?:embed|shorts)\/([a-zA-Z0-9_-]{6,})/i);

  if (ytMatch) {
    const videoId = ytMatch[1];
    const isYtMusic = /music\.youtube\.com/i.test(trimmed);
    return {
      platform: isYtMusic ? 'ytmusic' : 'youtube',
      label: isYtMusic ? 'YouTube Music' : 'YouTube',
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}?playsinline=1`,
      externalUrl: trimmed,
    };
  }

  return null;
}

// Şarkı veya sanatçı adına göre katalogdan gerçek 30 sn çalınabilir ses akışı + kapak arar
export async function searchSongsCatalog(queryText) {
  const q = (queryText || '').trim();
  if (!q) return [];
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      q
    )}&entity=song&limit=5&country=TR`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data || !Array.isArray(data.results)) return [];
    return data.results
      .filter((item) => item.previewUrl)
      .map((item) => ({
        id: String(item.trackId),
        title: `${item.trackName} - ${item.artistName}`,
        trackName: item.trackName,
        artistName: item.artistName,
        coverUrl: item.artworkUrl100,
        audioUri: item.previewUrl,
        duration: '00:30',
      }));
  } catch (e) {
    return [];
  }
}

function compressDataUrl(sourceUrl) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const MAX_DIM = 520;
        let width = img.naturalWidth || img.width || 520;
        let height = img.naturalHeight || img.height || 390;

        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height >= width && height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.62));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = (err) => reject(err);
    img.src = sourceUrl;
  });
}

// Seçilen fotoğrafı kapsül oluşturulurken kalıcı Base64 Data URI'ye dönüştürür
export async function toPersistentImageUri(asset) {
  if (!asset) return null;

  const mime = asset.mimeType || 'image/jpeg';
  let rawDataUrl = asset.base64 ? `data:${mime};base64,${asset.base64}` : null;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (!rawDataUrl && asset.file) {
      try {
        rawDataUrl = await fileToDataUrl(asset.file);
      } catch (e) {
        // ignore
      }
    }

    const srcToCompress = rawDataUrl || asset.uri;
    if (srcToCompress) {
      try {
        const compressed = await compressDataUrl(srcToCompress);
        if (compressed && compressed.startsWith('data:image/')) {
          return compressed;
        }
      } catch (e) {
        // Canvas sıkıştırması başarısız olursa ham base64 data URL'yi döndür
      }
    }

    if (rawDataUrl) {
      return rawDataUrl;
    }
  }

  if (rawDataUrl) {
    return rawDataUrl;
  }

  return asset.uri;
}
