import * as Location from 'expo-location';
import { calculateDistanceMeters } from './locationUtils';

// Zaman kilidinin açılış vaktinin gelip gelmediğini kontrol eder
export function isTimeReached(timeLock) {
  if (!timeLock || !timeLock.enabled) return true;
  if (!timeLock.unlockDateISO) return false;
  return new Date(timeLock.unlockDateISO).getTime() <= Date.now();
}

// Kalan süreyi okunaklı Türkçe metne çevirir
export function formatRemainingTime(timeLock) {
  if (!timeLock || !timeLock.enabled) return '';
  if (!timeLock.unlockDateISO) {
    return timeLock.remainingDays ? `${timeLock.remainingDays} gün sonra` : timeLock.label;
  }

  const diffMs = new Date(timeLock.unlockDateISO).getTime() - Date.now();
  if (diffMs <= 0) {
    return 'Zamanı Geldi (Açılabilir)';
  }

  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} dakika sonra`;
  }
  const totalHours = Math.ceil(diffMs / 3600000);
  if (totalHours < 24) {
    return `${totalHours} saat sonra`;
  }
  const totalDays = Math.ceil(diffMs / 86400000);
  return `${totalDays} gün sonra (${timeLock.label})`;
}

// Kullanıcının gerçek GPS konumunu alıp mekan kilidini doğrular
export async function checkLocationLock(locationLock, currentUser) {
  if (!locationLock || !locationLock.enabled) {
    return { ok: true };
  }

  const currentUserId = currentUser?.id || 'self';
  const currentUserName = (currentUser?.name || '').toLowerCase().trim();

  // Hedef koordinatı belirle (ortak veya kişiye özel)
  let target = null;
  if (locationLock.mode === 'perUser' && locationLock.perUserLocations) {
    const entries = Object.values(locationLock.perUserLocations);
    target =
      locationLock.perUserLocations[currentUserId] ||
      entries.find(
        (e) => (e.userName || '').toLowerCase().trim() === currentUserName
      ) ||
      entries[0] ||
      null;
  } else {
    target = locationLock;
  }

  if (
    !target ||
    typeof target.latitude !== 'number' ||
    typeof target.longitude !== 'number'
  ) {
    // Eski kapsüllerde koordinat yoksa kilidi açmaya izin ver
    return { ok: true };
  }

  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        msg: 'Konum izni verilmedi. Lütfen tarayıcı/telefon konum iznini aç.',
      };
    }

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const distance = calculateDistanceMeters(
      pos.coords.latitude,
      pos.coords.longitude,
      target.latitude,
      target.longitude
    );

    const radius = target.radiusMeters || locationLock.radiusMeters || 100;
    // Bilgisayar tarayıcısı veya iç mekan GPS sapmasını tolere et
    const accuracyBuffer = Math.max(250, Math.min(pos.coords.accuracy || 0, 2000));

    if (distance !== null && distance <= radius + accuracyBuffer) {
      return { ok: true, distance };
    }

    return {
      ok: false,
      distance,
      msg: `Hedef konuma (${target.name}) yaklaşık ${distance}m uzaktasın (Sınır: ${radius}m).`,
    };
  } catch (err) {
    return {
      ok: false,
      msg: 'Anlık konumun alınamadı. Lütfen cihazının konum servisini kontrol et.',
    };
  }
}
