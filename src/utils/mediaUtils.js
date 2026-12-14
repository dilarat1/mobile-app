import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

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

// Hem Web hem Mobil (iOS/Android) için cihazdan ses dosyası seçme
export async function pickAudioFile() {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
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

  // Mobil (iOS/Android) dosya seçici
  try {
    const picked = await File.pickFileAsync({
      mimeTypes: ['audio/*'],
    });
    if (!picked || picked.canceled || !picked.result) return null;
    const f = Array.isArray(picked.result) ? picked.result[0] : picked.result;
    if (!f) return null;
    const b64 = await f.base64();
    const mime = f.type || 'audio/mp4';
    const rawName = (f.uri || '').split('/').pop() || 'Ses Dosyası';
    return {
      uri: `data:${mime};base64,${b64}`,
      fileName: decodeURIComponent(rawName).replace(/\.[^/.]+$/, ''),
      duration: '00:30',
    };
  } catch (e) {
    return null;
  }
}

export const pickAudioFileWeb = pickAudioFile;

// Mobil (iOS/Android) üzerinde kaydedilen ses dosyasını kalıcı Base64 Data URI'ye çevirir
export async function nativeAudioFileToDataUrl(fileUri) {
  if (!fileUri) return null;
  if (fileUri.startsWith('data:') || fileUri.startsWith('http')) return fileUri;
  try {
    const f = new File(fileUri);
    const b64 = await f.base64();
    const ext = fileUri.toLowerCase().endsWith('.wav')
      ? 'wav'
      : fileUri.toLowerCase().endsWith('.mp3')
      ? 'mpeg'
      : 'mp4';
    return `data:audio/${ext};base64,${b64}`;
  } catch (e) {
    return fileUri;
  }
}

// Mobilde AVPlayer/ExoPlayer için Base64 Data URI'yi geçici oynatılabilir dosya yoluna yazar
export async function dataUrlToPlayableNativeUri(uri) {
  if (!uri || Platform.OS === 'web' || !uri.startsWith('data:audio/')) {
    return uri;
  }
  try {
    const match = uri.match(/^data:audio\/([a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return uri;
    const rawType = match[1].toLowerCase();
    const b64 = match[2];
    const ext = rawType.includes('mpeg') || rawType.includes('mp3')
      ? 'mp3'
      : rawType.includes('wav')
      ? 'wav'
      : rawType.includes('webm')
      ? 'webm'
      : rawType.includes('ogg')
      ? 'ogg'
      : 'm4a';

    // Aynı ses için kararlı kısa dosya adı
    let hash = 0;
    for (let i = 0; i < Math.min(b64.length, 80); i++) {
      hash = (hash * 31 + b64.charCodeAt(i)) | 0;
    }
    const fileName = `tc_audio_${Math.abs(hash)}_${b64.length}.${ext}`;
    const cacheFile = new File(Paths.cache, fileName);
    if (!cacheFile.exists) {
      await cacheFile.write(b64, { encoding: 'base64' });
    }
    return cacheFile.uri;
  } catch (e) {
    return uri;
  }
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

  // 2. YouTube veya YouTube Music Linki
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

// Spotify veya YouTube linkinden gerçek şarkı adını, albüm kapağını ve doğrudan çalınabilir ses akışını getirir
export async function resolveMusicLinkDetails(parsedLink) {
  if (!parsedLink || !parsedLink.externalUrl) return null;
  try {
    let oembedUrl = null;
    if (parsedLink.platform === 'spotify') {
      oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(
        parsedLink.externalUrl
      )}`;
    } else if (
      parsedLink.platform === 'youtube' ||
      parsedLink.platform === 'ytmusic'
    ) {
      oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        parsedLink.externalUrl
      )}&format=json`;
    }

    if (!oembedUrl) return null;
    const res = await fetch(oembedUrl);
    if (!res.ok) return null;
    const meta = await res.json();

    const rawTitle = (meta.title || '')
      .replace(/\(Official.*?\)|\[Official.*?\]|\(Audio\)|\(Lyrics\)/gi, '')
      .trim();
    const authorName = (meta.author_name || '').replace(/ - Topic$/i, '').trim();
    const searchQuery = authorName && !rawTitle.toLowerCase().includes(authorName.toLowerCase())
      ? `${rawTitle} ${authorName}`
      : rawTitle;

    let previewAudio = null;
    let catalogTitle = rawTitle;
    let catalogCover = meta.thumbnail_url || null;

    if (searchQuery) {
      const matches = await searchSongsCatalog(searchQuery);
      if (matches.length > 0) {
        previewAudio = matches[0].audioUri;
        if (!catalogTitle) catalogTitle = matches[0].title;
        if (!catalogCover) catalogCover = matches[0].coverUrl;
      }
    }

    return {
      title: catalogTitle || `${parsedLink.label} Şarkısı`,
      coverUrl: catalogCover,
      audioUri: previewAudio,
      duration: '00:30',
    };
  } catch (e) {
    return null;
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

// Web & mobil tarayıcılar (Android Chrome / iOS Safari) için doğrudan <input type="file"> ile fotoğraf seç / çek
export function pickWebImages({ capture = false, multiple = true } = {}) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve([]);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (capture) {
      input.setAttribute('capture', 'environment');
    } else if (multiple) {
      input.multiple = true;
    }
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);

    let finished = false;
    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    input.onchange = async () => {
      if (finished) return;
      finished = true;
      const files = Array.from(input.files || []);
      cleanup();
      if (files.length === 0) {
        resolve([]);
        return;
      }
      const results = [];
      for (const file of files) {
        try {
          const raw = await fileToDataUrl(file);
          if (raw) {
            const compressed = await compressDataUrl(raw);
            results.push(compressed || raw);
          }
        } catch (e) {
          // skip failed image
        }
      }
      resolve(results);
    };

    input.oncancel = () => {
      if (finished) return;
      finished = true;
      cleanup();
      resolve([]);
    };

    input.click();
  });
}
