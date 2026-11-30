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
