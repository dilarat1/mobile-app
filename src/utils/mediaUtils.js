import { Platform } from 'react-native';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result || null);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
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
