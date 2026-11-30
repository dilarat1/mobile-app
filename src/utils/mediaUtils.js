import { Platform } from 'react-native';

// Seçilen fotoğrafı kalıcı (sayfa yenilenince silinmeyen ve Firestore'a sığan) Base64 Data URI'ye dönüştürür
export async function toPersistentImageUri(asset) {
  if (!asset) return null;

  // Web tarayıcısında geçici blob: URL'yi kalıcı ve sıkıştırılmış JPEG data:image/jpeg;base64'e çevir
  if (Platform.OS === 'web' && typeof window !== 'undefined' && asset.uri) {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const img = new window.Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          const MAX_DIM = 720;
          let width = img.width || 600;
          let height = img.height || 450;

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
          resolve(canvas.toDataURL('image/jpeg', 0.68));
        };
        img.onerror = (e) => reject(e);
        img.src = asset.uri;
      });
      return dataUrl;
    } catch (e) {
      // Canvas başarısız olursa varsa base64 alanını kullan
      if (asset.base64) {
        return `data:image/jpeg;base64,${asset.base64}`;
      }
      return asset.uri;
    }
  }

  // Mobil (iOS/Android) için base64 varsa kalıcı data URI olarak döndür
  if (asset.base64) {
    return `data:image/jpeg;base64,${asset.base64}`;
  }

  return asset.uri;
}
