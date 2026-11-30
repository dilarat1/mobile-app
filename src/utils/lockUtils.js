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
