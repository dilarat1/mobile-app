import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Alert, TextInput } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../theme/colors';
import { toPersistentImageUri } from '../utils/mediaUtils';
import { isTimeReached, formatRemainingTime, checkLocationLock } from '../utils/lockUtils';
import LockBadges from './LockBadges';
import InstaxFrame from './InstaxFrame';
import CassettePlayer from './CassettePlayer';
import PostItNote from './PostItNote';
import VideoMemoryCard from './VideoMemoryCard';

export default function CapsuleCard({
  capsule,
  currentUser,
  onUnlockSuccess,
  onPressCard,
  onAddMemory,
}) {
  const [isUnlocked, setIsUnlocked] = useState(capsule.isUnlocked);
  const [showRiddleModal, setShowRiddleModal] = useState(false);
  const [riddleAnswer, setRiddleAnswer] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [isCheckingLoc, setIsCheckingLoc] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(capsule.collaboratorCount * 3 + 2);
  const [isExpanded, setIsExpanded] = useState(capsule.isUnlocked);

  const unlocked = isUnlocked || capsule.isUnlocked;

  // Kilit açma butonu tıklama mantığı
  const handleUnlockPress = async () => {
    setStatusMsg('');
    const timeOk = isTimeReached(capsule.locks.time);

    // 1. Zaman kilidi henüz dolmadıysa
    if (capsule.locks.time?.enabled && !timeOk) {
      const msg = `Açılış vakti henüz gelmedi: ${formatRemainingTime(capsule.locks.time)}`;
      setStatusMsg(msg);
      Alert.alert('Açılış Zamanı Gelmedi', msg);
      return;
    }

    // 2. Şifre / bilmece kilidi varsa ve çözülmediyse
    if (capsule.locks.riddle?.enabled && !capsule.locks.riddle.isSolved) {
      setShowRiddleModal(true);
      return;
    }

    // 3. Mekan kilidi varsa gerçek GPS konumunu kontrol et
    if (capsule.locks.location?.enabled) {
      setIsCheckingLoc(true);
      try {
        const locRes = await checkLocationLock(capsule.locks.location, currentUser);
        if (!locRes.ok) {
          setStatusMsg(locRes.msg);
          Alert.alert('Mekan Şartı', locRes.msg);
          return;
        }
      } finally {
        setIsCheckingLoc(false);
      }
    }

    // Tüm şartlar sağlandı -> Kapsülü Aç!
    setIsUnlocked(true);
    setIsExpanded(true);
    if (onUnlockSuccess) onUnlockSuccess(capsule.id);
    Alert.alert('Kapsül Açıldı!', 'Tüm kilit şartları sağlandı, anıların açığa çıktı.');
  };

  // Bilmece cevabını kontrol etme (Türkçe büyük/küçük harf duyarsız)
  const handleCheckAnswer = async () => {
    setStatusMsg('');
    const correctAnswer = (capsule.locks.riddle?.answer || '')
      .toLocaleLowerCase('tr-TR')
      .trim();
    if (riddleAnswer.toLocaleLowerCase('tr-TR').trim() === correctAnswer) {
      setShowRiddleModal(false);
      if (capsule.locks.location?.enabled) {
        setIsCheckingLoc(true);
        try {
          const locRes = await checkLocationLock(capsule.locks.location, currentUser);
          if (!locRes.ok) {
            setStatusMsg(`Şifre doğru! Ancak konum şartı sağlanmadı: ${locRes.msg}`);
            return;
          }
        } finally {
          setIsCheckingLoc(false);
        }
      }
      setIsUnlocked(true);
      setIsExpanded(true);
      if (onUnlockSuccess) onUnlockSuccess(capsule.id);
      Alert.alert('Kapsül Açıldı!', 'Gizli cevabı doğru bildin, anılar açığa çıktı.');
    } else {
      const msg = 'Cevap hatalı! İpucunu tekrar oku ve dene.';
      setStatusMsg(msg);
      Alert.alert('Yanlış Cevap', msg);
    }
  };

  // Beğeni toggle
  const toggleLike = () => {
    setIsLiked(!isLiked);
    setLikeCount(isLiked ? likeCount - 1 : likeCount + 1);
  };

  // Eksik / yüklenemeyen Polaroid çerçevesine doğrudan galeriden kalıcı fotoğraf seçme
  const handlePickPhotoForCapsule = async (memoryId = null) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 6,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0 && onAddMemory) {
        const converted = [];
        for (const asset of result.assets) {
          const uri = await toPersistentImageUri(asset);
          if (uri) converted.push(uri);
        }
        if (converted.length === 0) return;

        if (memoryId) {
          // İlk seçilen görseli mevcut çerçeveye koy
          await onAddMemory(
            capsule.id,
            { image: converted[0] },
            { replaceMemoryId: memoryId }
          );
          // Birden fazla seçildiyse kalanları yeni polaroid olarak ekle
          if (converted.length > 1) {
            const extraPolaroids = converted.slice(1).map((uri, idx) => ({
              id: `mem_${Date.now()}_extra_${idx}`,
              type: 'polaroid',
              image: uri,
              caption: capsule.title,
              date: capsule.createdAt,
              rotation: idx % 2 === 0 ? '2deg' : '-2deg',
              tapeColor: colors.washiKraft,
            }));
            await onAddMemory(capsule.id, extraPolaroids);
          }
        } else {
          // previewCover çerçevesi için seçilen tüm fotoğrafları polaroid listesine ekle
          const newPolaroids = converted.map((uri, idx) => ({
            id: `mem_${Date.now()}_img_${idx}`,
            type: 'polaroid',
            image: uri,
            caption: capsule.title,
            date: capsule.createdAt,
            rotation: idx % 2 === 0 ? '-2deg' : '2deg',
            tapeColor: colors.washiKraft,
          }));
          await onAddMemory(capsule.id, newPolaroids);
        }
      }
    } catch (e) {
      Alert.alert('Hata', 'Görsel seçilirken bir sorun oluştu.');
    }
  };

  return (
    <View style={styles.cardContainer}>
      {/* Kartın Sol Üstündeki Sevimli Washi Bant Efekti */}
      <View style={styles.topTape} />

      {/* 1. ÜST BİLGİ ALANI (Yazar, Grup Bilgisi, Tarih) */}
      <View style={styles.headerRow}>
        <Image source={{ uri: capsule.author.avatar }} style={styles.avatar} />
        <View style={styles.authorInfo}>
          <Text style={styles.authorName}>{capsule.author.name}</Text>
          <Text style={styles.createdDate}>{capsule.createdAt}</Text>
        </View>

        {/* Grup veya Tekil Etiketi */}
        <View
          style={[
            styles.typeBadge,
            { backgroundColor: capsule.isGroup ? colors.groupTagBg : colors.soloTagBg },
          ]}
        >
          <Text style={styles.typeBadgeText}>
            {capsule.isGroup ? `👥 Grup (${capsule.collaboratorCount})` : '🔒 Kişisel'}
          </Text>
        </View>
      </View>

      {/* 2. BAŞLIK VE AÇIKLAMA */}
      <Text style={styles.titleText}>{capsule.title}</Text>
      <Text style={styles.descText}>{capsule.description}</Text>

      {/* 3. MODÜLER KİLİT ROZETLERİ */}
      <LockBadges
        locks={capsule.locks}
        lockType={capsule.lockType}
        isUnlocked={unlocked}
      />

      {statusMsg ? (
        <View style={styles.statusBanner}>
          <Text style={styles.statusBannerText}>{statusMsg}</Text>
        </View>
      ) : null}

      {/* 4. KİLİTLİ DURUM GÖRSELİ VEYA AÇILMIŞ SCRAPBOOK İÇERİĞİ */}
      {!unlocked ? (
        // KİLİTLİ GÖRÜNÜM
        <View style={styles.lockedCoverWrapper}>
          <Image source={{ uri: capsule.previewCover }} style={styles.lockedCoverImage} blurRadius={12} />
          <View style={styles.lockedOverlay}>
            <Text style={styles.lockedLockIcon}>🔐</Text>
            <Text style={styles.lockedTitle}>İçerik Kilitli</Text>
            <Text style={styles.lockedSub}>
              {capsule.memoryCount} Gizli Anı (Polaroidler, Ses Kasetleri & Notlar)
            </Text>

            {/* Kilit Açma Butonu */}
            <TouchableOpacity
              style={styles.unlockActionBtn}
              onPress={handleUnlockPress}
              disabled={isCheckingLoc}
            >
              <Text style={styles.unlockActionBtnText}>
                {isCheckingLoc
                  ? 'Konum Kontrol Ediliyor...'
                  : capsule.locks.time?.enabled && !isTimeReached(capsule.locks.time)
                  ? `Açılış Bekleniyor (${formatRemainingTime(capsule.locks.time)})`
                  : capsule.locks.riddle?.enabled
                  ? 'Şifreyi / Soruyu Yanıtla'
                  : capsule.locks.location?.enabled
                  ? 'Konumu Doğrula ve Aç'
                  : 'Kapsülü Aç'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        // KİLİDİ AÇILMIŞ SCRAPBOOK ALBÜMÜ
        <View style={styles.unlockedScrapbookArea}>
          <View style={styles.scrapbookBanner}>
            <Text style={styles.scrapbookBannerText}>🎀 Nostalji Albümü Açıldı 🎀</Text>
          </View>

          {/* Eğer kapakta seçilmiş gerçek bir fotoğraf varsa ve memories listesinde polaroid yoksa onu da göster */}
          {capsule.previewCover &&
            !capsule.previewCover.includes('images.unsplash.com') &&
            !(capsule.memories || []).some((m) => m.type === 'polaroid') && (
              <InstaxFrame
                image={capsule.previewCover}
                caption={capsule.title}
                date={capsule.createdAt}
                rotation="-2deg"
                tapeColor={colors.washiKraft}
                onPickReplacement={() => handlePickPhotoForCapsule(null)}
              />
            )}

          {/* Anılar Listesi (Polaroid, Video, Kaset, Post-it) */}
          {capsule.memories && capsule.memories.length > 0 ? (
            capsule.memories.map((mem) => {
              if (mem.type === 'polaroid') {
                return (
                  <InstaxFrame
                    key={mem.id}
                    image={mem.image}
                    caption={mem.caption}
                    date={mem.date}
                    rotation={mem.rotation}
                    tapeColor={mem.tapeColor}
                    onPickReplacement={() => handlePickPhotoForCapsule(mem.id)}
                  />
                );
              }
              if (mem.type === 'video') {
                return (
                  <VideoMemoryCard
                    key={mem.id}
                    uri={mem.uri}
                    caption={mem.caption}
                    date={mem.date}
                    tapeColor={mem.tapeColor}
                  />
                );
              }
              if (mem.type === 'cassette') {
                return (
                  <CassettePlayer
                    key={mem.id}
                    title={mem.title}
                    duration={mem.duration}
                    author={mem.author}
                  />
                );
              }
              if (mem.type === 'postit') {
                return (
                  <PostItNote
                    key={mem.id}
                    content={mem.content}
                    author={mem.author}
                    color={mem.color}
                    pinColor={mem.pinColor}
                  />
                );
              }
              return null;
            })
          ) : (
            <PostItNote
              content={capsule.description || capsule.title}
              author={capsule.author?.name}
              color="#FFF6D1"
              pinColor={colors.pinRed}
            />
          )}
        </View>
      )}

      {/* ŞİFRE / BİLMECE GİRİŞ KUTUSU (Gerekliyse açılır) */}
      {showRiddleModal && (
        <View style={styles.riddleBox}>
          <Text style={styles.riddleBoxTitle}>🧩 Gizli Soruyu Cevapla</Text>
          <Text style={styles.riddleBoxQuestion}>"{capsule.locks.riddle?.question}"</Text>
          <Text style={styles.riddleBoxHint}>İpucu: {capsule.locks.riddle?.hint}</Text>

          <TextInput
            style={styles.riddleInput}
            placeholder="Cevabını buraya yaz..."
            placeholderTextColor="#999"
            value={riddleAnswer}
            onChangeText={setRiddleAnswer}
            autoCapitalize="none"
          />

          <View style={styles.riddleBtnRow}>
            <TouchableOpacity
              style={styles.riddleCancelBtn}
              onPress={() => setShowRiddleModal(false)}
            >
              <Text style={styles.riddleCancelText}>Vazgeç</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.riddleSubmitBtn}
              onPress={handleCheckAnswer}
            >
              <Text style={styles.riddleSubmitText}>Kilidi Aç ✨</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 5. ALT ETKİLEŞİM ÇUBUĞU (Kalp/Beğeni, Anı Ekle, Paylaş) */}
      <View style={styles.footerRow}>
        <TouchableOpacity style={styles.likeBtn} onPress={toggleLike} activeOpacity={0.7}>
          <Text style={styles.likeIcon}>{isLiked ? '❤️' : '🤍'}</Text>
          <Text style={styles.likeCountText}>{likeCount} Nostalji</Text>
        </TouchableOpacity>

        {capsule.isGroup && (
          <TouchableOpacity
            style={styles.addMemoryBtn}
            onPress={onPressCard || (() => Alert.alert('📸 Anı Ekle', 'Kapsül detayında anı ekleme penceresi açılıyor.'))}
          >
            <Text style={styles.addMemoryBtnText}>➕ Anı Ekle</Text>
          </TouchableOpacity>
        )}

        {onPressCard && (
          <TouchableOpacity style={styles.detailBtn} onPress={onPressCard}>
            <Text style={styles.detailBtnText}>Detay & Aç →</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  detailBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  detailBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.burgundy,
  },
  cardContainer: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    marginHorizontal: 16,
    marginVertical: 12,
    padding: 16,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 3,
  },
  topTape: {
    position: 'absolute',
    top: -8,
    left: '40%',
    width: 60,
    height: 16,
    backgroundColor: colors.washiKraft,
    borderRadius: 2,
    opacity: 0.85,
    zIndex: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: colors.burgundy,
  },
  authorInfo: {
    marginLeft: 10,
    flex: 1,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  createdDate: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFF',
  },
  titleText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 4,
  },
  descText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 6,
  },
  lockedCoverWrapper: {
    height: 180,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E8DBC6',
  },
  lockedCoverImage: {
    width: '100%',
    height: '100%',
  },
  lockedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(40, 15, 20, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  lockedLockIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  lockedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  lockedSub: {
    fontSize: 11,
    color: '#F0E2E2',
    textAlign: 'center',
    marginTop: 4,
  },
  unlockActionBtn: {
    backgroundColor: colors.burgundy,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.goldStar,
  },
  unlockActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  unlockedScrapbookArea: {
    backgroundColor: colors.parchment,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2D3BE',
    padding: 10,
    marginVertical: 8,
    alignItems: 'center',
  },
  scrapbookBanner: {
    backgroundColor: colors.burgundy,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 6,
  },
  scrapbookBannerText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  riddleBox: {
    backgroundColor: '#F9F1EB',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.burgundy,
    padding: 12,
    marginVertical: 8,
  },
  riddleBoxTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  riddleBoxQuestion: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginVertical: 4,
  },
  riddleBoxHint: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  riddleInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#CCC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    marginBottom: 8,
  },
  riddleBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  riddleCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#E0D6CE',
  },
  riddleCancelText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#555',
  },
  riddleSubmitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: colors.burgundy,
  },
  riddleSubmitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EFE6D8',
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  likeIcon: {
    fontSize: 16,
    marginRight: 4,
  },
  likeCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  addMemoryBtn: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.burgundy,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  addMemoryBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundy,
  },
  statusBanner: {
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#E5A3A3',
    borderRadius: 8,
    padding: 8,
    marginVertical: 6,
  },
  statusBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8B1E1E',
  },
});
