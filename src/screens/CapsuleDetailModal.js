import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  TextInput,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { colors } from '../theme/colors';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import {
  toPersistentImageUri,
  fileToDataUrl,
  formatAudioSeconds,
  pickAudioFile,
  nativeAudioFileToDataUrl,
  parseMusicLink,
  searchSongsCatalog,
  resolveMusicLinkDetails,
} from '../utils/mediaUtils';
import { isTimeReached, formatRemainingTime, checkLocationLock } from '../utils/lockUtils';
import LockBadges from '../components/LockBadges';
import InstaxFrame from '../components/InstaxFrame';
import CassettePlayer from '../components/CassettePlayer';
import PostItNote from '../components/PostItNote';
import VideoMemoryCard from '../components/VideoMemoryCard';

export default function CapsuleDetailModal({
  visible,
  capsule,
  currentUser,
  onClose,
  onUnlock,
  onAddMemory,
  onDelete,
}) {
  const [isUnlocked, setIsUnlocked] = useState(capsule?.isUnlocked || false);
  const [showRiddleInput, setShowRiddleInput] = useState(false);
  const [riddleAnswer, setRiddleAnswer] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isCheckingLoc, setIsCheckingLoc] = useState(false);
  const [showAddMemoryModal, setShowAddMemoryModal] = useState(false);
  const [newPickedImages, setNewPickedImages] = useState([]);
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPostItText, setNewPostItText] = useState('');

  // Grup ses / müzik ekleme state'leri
  const [newAudioUri, setNewAudioUri] = useState(null);
  const [newAudioDuration, setNewAudioDuration] = useState('00:15');
  const [newAudioTitle, setNewAudioTitle] = useState('');
  const [newSongCover, setNewSongCover] = useState(null);
  const [newMusicEmbed, setNewMusicEmbed] = useState(null);
  const [songQuery, setSongQuery] = useState('');
  const [songResults, setSongResults] = useState([]);
  const [isSearchingSongs, setIsSearchingSongs] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [audioError, setAudioError] = useState('');
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const recordingSecRef = useRef(0);
  const nativeRecorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, []);

  if (!capsule) return null;

  const unlocked = isUnlocked || capsule.isUnlocked;
  const isGroupParticipant = Boolean(
    capsule.isGroup &&
      currentUser?.id &&
      (capsule.author?.id === currentUser.id ||
        (Array.isArray(capsule.collaboratorIds) &&
          capsule.collaboratorIds.includes(currentUser.id)))
  );

  // Kilit açma işlemi
  const handleTryUnlock = async () => {
    setStatusMsg('');
    const timeOk = isTimeReached(capsule.locks.time);

    if (capsule.locks.time?.enabled && !timeOk) {
      const msg = `Açılış vakti henüz gelmedi: ${formatRemainingTime(capsule.locks.time)}`;
      setStatusMsg(msg);
      Alert.alert('Açılış Zamanı Gelmedi', msg);
      return;
    }

    if (capsule.locks.riddle?.enabled && !capsule.locks.riddle.isSolved) {
      setShowRiddleInput(true);
      return;
    }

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

    setIsUnlocked(true);
    if (onUnlock) onUnlock(capsule.id);
    Alert.alert('Kapsül Açıldı!', 'Tüm kilit şartları sağlandı, mühür kırıldı.');
  };

  // Bilmece cevabı kontrolü (Türkçe büyük/küçük harf duyarsız)
  const handleCheckRiddle = async () => {
    setStatusMsg('');
    const correct = (capsule.locks.riddle?.answer || '')
      .toLocaleLowerCase('tr-TR')
      .trim();
    if (riddleAnswer.toLocaleLowerCase('tr-TR').trim() === correct) {
      setShowRiddleInput(false);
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
      if (onUnlock) onUnlock(capsule.id);
      Alert.alert('Doğru Cevap!', 'Tebrikler! Mühür kırıldı ve tüm anılar açıldı!');
    } else {
      const msg = 'Yanlış cevap! İpucuna tekrar bakarak dene.';
      setStatusMsg(msg);
      Alert.alert('Hatalı', msg);
    }
  };

  // Grup katılımcısı için fotoğraf seçme
  const handlePickGroupPhotos = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 5,
        quality: Platform.OS === 'web' ? 0.5 : 0.35,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const converted = [];
        for (const asset of result.assets) {
          const uri = await toPersistentImageUri(asset);
          if (uri) converted.push(uri);
        }
        setNewPickedImages((prev) => [...prev, ...converted]);
      }
    } catch (e) {
      Alert.alert('Hata', 'Fotoğraf seçilemedi.');
    }
  };

  // Grup katılımcısı için mikrofonla canlı ses kaydı
  const handleToggleGroupRecord = async () => {
    setAudioError('');
    if (isRecordingAudio) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecordingAudio(false);
      if (Platform.OS === 'web') {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        return;
      }
      try {
        await nativeRecorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const uri = nativeRecorder.uri;
        if (uri) {
          const dataUrl = await nativeAudioFileToDataUrl(uri);
          setNewAudioUri(dataUrl || uri);
          setNewAudioDuration(formatAudioSeconds(Math.max(1, recordingSecRef.current)));
          setNewSongCover(null);
          setNewMusicEmbed(null);
        }
      } catch (e) {
        setAudioError('Ses kaydı tamamlanamadı.');
      }
      return;
    }

    if (Platform.OS !== 'web') {
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setAudioError('Mikrofon izni verilmedi.');
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await nativeRecorder.prepareToRecordAsync();
        nativeRecorder.record();
        recordingSecRef.current = 0;
        setRecordingSec(0);
        setIsRecordingAudio(true);
        recordTimerRef.current = setInterval(async () => {
          recordingSecRef.current += 1;
          setRecordingSec(recordingSecRef.current);
          if (recordingSecRef.current >= 45) {
            clearInterval(recordTimerRef.current);
            recordTimerRef.current = null;
            setIsRecordingAudio(false);
            try {
              await nativeRecorder.stop();
              await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
              const uri = nativeRecorder.uri;
              if (uri) {
                const dataUrl = await nativeAudioFileToDataUrl(uri);
                setNewAudioUri(dataUrl || uri);
                setNewAudioDuration(formatAudioSeconds(recordingSecRef.current));
              }
            } catch (e) {
              // ignore
            }
          }
        }, 1000);
      } catch (e) {
        setAudioError('Mikrofon başlatılamadı.');
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setAudioError('Tarayıcıda mikrofon erişimi desteklenmiyor.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options =
        typeof MediaRecorder !== 'undefined' &&
        MediaRecorder.isTypeSupported &&
        MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 32000 }
          : { audioBitsPerSecond: 32000 };
      const recorder = new MediaRecorder(stream, options);
      audioChunksRef.current = [];
      recordingSecRef.current = 0;
      setRecordingSec(0);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const dataUrl = await fileToDataUrl(blob);
        if (dataUrl) {
          setNewAudioUri(dataUrl);
          setNewAudioDuration(formatAudioSeconds(Math.max(1, recordingSecRef.current)));
          setNewSongCover(null);
          setNewMusicEmbed(null);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
      recordTimerRef.current = setInterval(() => {
        recordingSecRef.current += 1;
        setRecordingSec(recordingSecRef.current);
        if (recordingSecRef.current >= 45 && recorder.state === 'recording') {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
          recorder.stop();
          setIsRecordingAudio(false);
        }
      }, 1000);
    } catch (e) {
      setAudioError('Mikrofon izni verilmedi veya ses dosyası seçin.');
    }
  };

  const handlePickGroupAudioFile = async () => {
    setAudioError('');
    const picked = await pickAudioFile();
    if (picked && picked.uri) {
      setNewAudioUri(picked.uri);
      setNewAudioDuration(picked.duration || '00:30');
      setNewSongCover(null);
      setNewMusicEmbed(null);
      if (!newAudioTitle.trim() && picked.fileName) {
        setNewAudioTitle(picked.fileName);
      }
    }
  };

  const handleSearchGroupMusic = async () => {
    setAudioError('');
    const q = songQuery.trim();
    if (!q) return;
    const parsedLink = parseMusicLink(q);
    if (parsedLink) {
      setIsSearchingSongs(true);
      try {
        setNewMusicEmbed(parsedLink);
        setSongResults([]);
        const details = await resolveMusicLinkDetails(parsedLink);
        if (details) {
          setNewAudioUri(details.audioUri || null);
          setNewAudioDuration(details.duration || '00:30');
          setNewSongCover(details.coverUrl || null);
          setNewAudioTitle(details.title || `${parsedLink.label} Şarkısı`);
        } else {
          setNewAudioUri(null);
          setNewSongCover(null);
          if (!newAudioTitle.trim()) setNewAudioTitle(`${parsedLink.label} Şarkısı`);
        }
        setSongQuery('');
      } finally {
        setIsSearchingSongs(false);
      }
      return;
    }

    setIsSearchingSongs(true);
    try {
      const results = await searchSongsCatalog(q);
      setSongResults(results);
      if (results.length === 0) setAudioError('Şarkı bulunamadı.');
    } finally {
      setIsSearchingSongs(false);
    }
  };

  const resetGroupAddModal = () => {
    setNewPickedImages([]);
    setNewPhotoCaption('');
    setNewPostItText('');
    setNewAudioUri(null);
    setNewAudioDuration('00:15');
    setNewAudioTitle('');
    setNewSongCover(null);
    setNewMusicEmbed(null);
    setSongQuery('');
    setSongResults([]);
    setAudioError('');
    setShowAddMemoryModal(false);
  };

  // Grup katılımcısının yeni anısını (Fotoğraf + Ses/Müzik + Post-it) kaydetme
  const handleSaveGroupMemory = async () => {
    if (
      newPickedImages.length === 0 &&
      !newPostItText.trim() &&
      !newAudioUri &&
      !newMusicEmbed &&
      !newAudioTitle.trim()
    ) {
      return;
    }

    const todayStr = new Date().toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const authorLabel = currentUser?.name || 'Grup Üyesi';
    const itemsToAdd = [];

    newPickedImages.forEach((uri, idx) => {
      itemsToAdd.push({
        id: `mem_${Date.now()}_grp_img_${idx}`,
        type: 'polaroid',
        image: uri,
        caption: newPhotoCaption.trim() || capsule.title,
        date: todayStr,
        author: authorLabel,
        rotation: idx % 2 === 0 ? '-2deg' : '2deg',
        tapeColor: colors.washiRose,
      });
    });

    if (newAudioUri || newMusicEmbed || newAudioTitle.trim()) {
      itemsToAdd.push({
        id: `mem_${Date.now()}_grp_aud`,
        type: 'cassette',
        title:
          newAudioTitle.trim() ||
          (newMusicEmbed ? `${newMusicEmbed.label} Şarkısı` : 'Sesli Anı Kaydı'),
        duration: newAudioDuration || '00:30',
        author: authorLabel,
        audioUri: newAudioUri || null,
        embedUrl: newMusicEmbed?.embedUrl || null,
        externalUrl: newMusicEmbed?.externalUrl || null,
        platform: newMusicEmbed?.platform || null,
        coverUrl: newSongCover || null,
      });
    }

    if (newPostItText.trim()) {
      itemsToAdd.push({
        id: `mem_${Date.now()}_grp_not`,
        type: 'postit',
        content: newPostItText.trim(),
        author: authorLabel,
        color: '#FFF6D1',
        pinColor: colors.pinRed,
      });
    }

    if (onAddMemory && itemsToAdd.length > 0) {
      await onAddMemory(capsule.id, itemsToAdd);
      setSuccessMsg(
        unlocked
          ? 'Anın grup kapsülüne eklendi!'
          : 'Anın mühürlü grup kapsülünün içine eklendi! Vakti gelince herkes görecek.'
      );
    }

    resetGroupAddModal();
  };

  const content = (
      <View style={styles.container}>
        {/* Üst Bar: Geri Dön Butonu ve Başlık */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backButton} onPress={onClose}>
            <Text style={styles.backButtonText}>← Geri Dön</Text>
          </TouchableOpacity>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {capsule.title}
          </Text>
          {onDelete && currentUser?.id && capsule.author?.id === currentUser.id ? (
            <TouchableOpacity
              style={{ width: 70, alignItems: 'flex-end' }}
              onPress={() => onDelete(capsule.id)}
            >
              <Ionicons name="trash-outline" size={20} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 70 }} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Üst Başlık Kartı */}
          <View style={styles.headerCard}>
            <View style={styles.topTape} />
            <Text style={styles.titleText}>{capsule.title}</Text>
            <Text style={styles.descText}>{capsule.description}</Text>

            {/* Yazar & Grup Bilgisi */}
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>Oluşturan: {capsule.author?.name}</Text>
              <Text style={styles.metaDot}>•</Text>
              <Text style={styles.metaText}>{capsule.createdAt}</Text>
            </View>

            {/* Grup Ortakları Çipleri */}
            {capsule.isGroup && (
              <View style={styles.collaboratorsSection}>
                <Text style={styles.collabTitle}>👥 Grup Ortakları ({capsule.collaboratorCount} kişi):</Text>
                <View style={styles.chipsRow}>
                  {capsule.collaborators ? (
                    capsule.collaborators.map((c) => (
                      <View key={c} style={styles.chip}>
                        <Text style={styles.chipText}>{c}</Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.metaText}>Ortak üyeler mevcut</Text>
                  )}
                </View>
              </View>
            )}

            {/* Kilit Rozetleri */}
            <LockBadges
              locks={capsule.locks}
              lockType={capsule.lockType}
              isUnlocked={isUnlocked}
            />
          </View>

          {/* EĞER KİLİTLİYSE: KİLİT AÇMA VE ŞART ALANI (İçerik tamamen gizli) */}
          {!unlocked ? (
            <View style={styles.lockedArea}>
              <View
                style={[
                  styles.lockedCover,
                  {
                    backgroundColor: colors.burgundyDark,
                    borderWidth: 1.5,
                    borderColor: colors.goldStar,
                  },
                ]}
              />
              <View style={[styles.lockedOverlay, { backgroundColor: 'rgba(65, 16, 24, 0.94)' }]}>
                <Ionicons name="lock-closed" size={32} color={colors.goldStar} style={{ marginBottom: 8 }} />
                <Text style={styles.lockedHeading}>Bu Kapsül Henüz Mühürlü</Text>
                <Text style={styles.lockedDesc}>
                  İçinde saklanan {capsule.memoryCount || 1} gizli anı kilit açılana kadar tamamen gizlidir.
                </Text>

                {successMsg ? (
                  <Text
                    style={{
                      color: '#C8F7C5',
                      fontSize: 12,
                      fontWeight: '700',
                      textAlign: 'center',
                      marginBottom: 10,
                    }}
                  >
                    {successMsg}
                  </Text>
                ) : null}

                {statusMsg ? (
                  <Text
                    style={{
                      color: '#FFD2D2',
                      fontSize: 12,
                      fontWeight: '700',
                      textAlign: 'center',
                      marginBottom: 10,
                    }}
                  >
                    {statusMsg}
                  </Text>
                ) : null}

                <TouchableOpacity
                  style={styles.unlockBtn}
                  onPress={handleTryUnlock}
                  disabled={isCheckingLoc}
                >
                  <Text style={styles.unlockBtnText}>
                    {isCheckingLoc
                      ? 'Konum Kontrol Ediliyor...'
                      : capsule.locks.time?.enabled && !isTimeReached(capsule.locks.time)
                      ? `Açılış Bekleniyor (${formatRemainingTime(capsule.locks.time)})`
                      : capsule.locks.riddle?.enabled
                      ? 'Gizli Soruyu Cevapla & Aç'
                      : capsule.locks.location?.enabled
                      ? 'Konumu Doğrula ve Aç'
                      : 'Kapsülü Aç'}
                  </Text>
                </TouchableOpacity>

                {isGroupParticipant && onAddMemory && (
                  <TouchableOpacity
                    style={[
                      styles.unlockBtn,
                      {
                        marginTop: 10,
                        backgroundColor: 'rgba(255,255,255,0.18)',
                        borderWidth: 1,
                        borderColor: '#FFF',
                      },
                    ]}
                    onPress={() => {
                      setSuccessMsg('');
                      setShowAddMemoryModal(true);
                    }}
                  >
                    <Text style={styles.unlockBtnText}>+ Grup Kapsülüne Anı Ekle</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Şifre Giriş Kutusu */}
              {showRiddleInput && (
                <View style={styles.riddleBox}>
                  <Text style={styles.riddleQuestion}>"{capsule.locks.riddle?.question}"</Text>
                  {capsule.locks.riddle?.hint && (
                    <Text style={styles.riddleHint}>İpucu: {capsule.locks.riddle?.hint}</Text>
                  )}
                  <TextInput
                    style={styles.riddleInput}
                    placeholder="Şifreyi / cevabı yaz..."
                    placeholderTextColor="#999"
                    value={riddleAnswer}
                    onChangeText={setRiddleAnswer}
                    autoCapitalize="none"
                  />
                  <View style={styles.riddleBtnRow}>
                    <TouchableOpacity
                      style={styles.riddleCancel}
                      onPress={() => setShowRiddleInput(false)}
                    >
                      <Text style={styles.riddleCancelText}>Vazgeç</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.riddleSubmit}
                      onPress={handleCheckRiddle}
                    >
                      <Text style={styles.riddleSubmitText}>Mührü Aç ✨</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ) : (
            // EĞER KİLİDİ AÇILDIYSA: DERLİ TOPLU GRUPLANMIŞ ALBÜM DÜZENİ
            <View style={styles.unlockedGalleryArea}>
              <View style={styles.celebrationBanner}>
                <Ionicons name="lock-open" size={14} color={colors.goldStar} />
                <Text style={styles.celebrationText}>
                  Mühür Açıldı • {(capsule.memories || []).length} Anı
                </Text>
              </View>

              {(() => {
                const allMems = capsule.memories || [];
                const photos = allMems.filter((m) => m.type === 'polaroid');
                const audios = allMems.filter((m) => m.type === 'cassette');
                const notes = allMems.filter((m) => m.type === 'postit');
                const videos = allMems.filter((m) => m.type === 'video');

                if (allMems.length === 0) {
                  return (
                    <PostItNote
                      content={capsule.description || capsule.title}
                      author={capsule.author?.name}
                      color="#FFF6D1"
                      pinColor={colors.pinRed}
                    />
                  );
                }

                return (
                  <View style={{ width: '100%' }}>
                    {/* 1. FOTOĞRAFLAR (Yatay Kaydırmalı Kompakt Albüm) */}
                    {photos.length > 0 && (
                      <View style={styles.groupSection}>
                        <View style={styles.groupSectionHeader}>
                          <Ionicons name="camera-outline" size={14} color={colors.burgundyDark} />
                          <Text style={styles.groupSectionTitle}>
                            Fotoğraflar ({photos.length})
                          </Text>
                        </View>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ paddingHorizontal: 4, paddingVertical: 4 }}
                        >
                          {photos.map((mem) => (
                            <InstaxFrame
                              key={mem.id}
                              image={mem.image}
                              caption={mem.caption}
                              date={mem.date}
                              author={mem.author || capsule.author?.name}
                              rotation={mem.rotation || '-1deg'}
                              tapeColor={mem.tapeColor}
                              compact
                            />
                          ))}
                        </ScrollView>
                      </View>
                    )}

                    {/* 2. SES & MÜZİK */}
                    {audios.length > 0 && (
                      <View style={styles.groupSection}>
                        <View style={styles.groupSectionHeader}>
                          <Ionicons name="musical-notes-outline" size={14} color={colors.burgundyDark} />
                          <Text style={styles.groupSectionTitle}>
                            Ses & Müzik ({audios.length})
                          </Text>
                        </View>
                        {audios.map((mem) => (
                          <CassettePlayer
                            key={mem.id}
                            title={mem.title}
                            duration={mem.duration}
                            author={mem.author || capsule.author?.name}
                            audioUri={mem.audioUri}
                            embedUrl={mem.embedUrl}
                            externalUrl={mem.externalUrl}
                            platform={mem.platform}
                            coverUrl={mem.coverUrl}
                          />
                        ))}
                      </View>
                    )}

                    {/* 3. POST-İT NOTLAR */}
                    {notes.length > 0 && (
                      <View style={styles.groupSection}>
                        <View style={styles.groupSectionHeader}>
                          <Ionicons name="document-text-outline" size={14} color={colors.burgundyDark} />
                          <Text style={styles.groupSectionTitle}>
                            Notlar ({notes.length})
                          </Text>
                        </View>
                        {notes.length > 1 ? (
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ paddingHorizontal: 4, gap: 10 }}
                          >
                            {notes.map((mem) => (
                              <View key={mem.id} style={{ width: 220 }}>
                                <PostItNote
                                  content={mem.content}
                                  author={mem.author || capsule.author?.name}
                                  color={mem.color}
                                  pinColor={mem.pinColor}
                                />
                              </View>
                            ))}
                          </ScrollView>
                        ) : (
                          notes.map((mem) => (
                            <PostItNote
                              key={mem.id}
                              content={mem.content}
                              author={mem.author || capsule.author?.name}
                              color={mem.color}
                              pinColor={mem.pinColor}
                            />
                          ))
                        )}
                      </View>
                    )}

                    {/* 4. KISA VİDEOLAR */}
                    {videos.length > 0 && (
                      <View style={styles.groupSection}>
                        <View style={styles.groupSectionHeader}>
                          <Ionicons name="videocam-outline" size={14} color={colors.burgundyDark} />
                          <Text style={styles.groupSectionTitle}>
                            Videolar ({videos.length})
                          </Text>
                        </View>
                        {videos.map((mem) => (
                          <VideoMemoryCard
                            key={mem.id}
                            uri={mem.uri}
                            caption={mem.caption}
                            date={mem.date}
                            author={mem.author || capsule.author?.name}
                            tapeColor={mem.tapeColor}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                );
              })()}

              {isGroupParticipant && onAddMemory && (
                <TouchableOpacity
                  style={styles.addMemoryFullBtn}
                  onPress={() => {
                    setSuccessMsg('');
                    setShowAddMemoryModal(true);
                  }}
                >
                  <Text style={styles.addMemoryFullBtnText}>+ Grup Kapsülüne Anı Ekle</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* Grup Katılımcısı İçin Anı Ekleme Modalı (Fotoğraf + Ses/Müzik + Post-it) */}
        {showAddMemoryModal && (
          <View style={styles.newMemoryModalOverlay}>
            <View style={[styles.newMemoryModalCard, { maxHeight: '85%' }]}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.newMemoryModalTitle}>
                  Grup Kapsülüne Anı Ekle
                </Text>

                {/* 1. FOTOĞRAF */}
                <TouchableOpacity
                  style={styles.modalPickPhotoBtn}
                  onPress={handlePickGroupPhotos}
                >
                  <Ionicons name="image-outline" size={16} color={colors.burgundy} />
                  <Text style={styles.modalPickPhotoText}>
                    {newPickedImages.length > 0
                      ? `Fotoğraf Ekle (Seçilen: ${newPickedImages.length})`
                      : 'Fotoğraf Seç (Çoklu)'}
                  </Text>
                </TouchableOpacity>

                {newPickedImages.length > 0 && (
                  <>
                    <View style={styles.modalPhotosRow}>
                      {newPickedImages.map((uri, idx) => (
                        <View key={idx} style={styles.modalPhotoWrap}>
                          <Image source={{ uri }} style={styles.modalPhotoThumb} />
                          <TouchableOpacity
                            style={styles.modalPhotoRemove}
                            onPress={() =>
                              setNewPickedImages((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                          >
                            <Ionicons
                              name="close-circle"
                              size={18}
                              color={colors.burgundy}
                            />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                    <TextInput
                      style={[styles.newMemoryInput, { height: 40, minHeight: 40, marginBottom: 10 }]}
                      placeholder="Fotoğraf altı yazısı (isteğe bağlı)..."
                      placeholderTextColor="#999"
                      value={newPhotoCaption}
                      onChangeText={setNewPhotoCaption}
                    />
                  </>
                )}

                {/* 2. SES / MÜZİK */}
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.modalPickPhotoBtn,
                      { flex: 1, marginBottom: 0 },
                      isRecordingAudio && { backgroundColor: colors.burgundy, borderStyle: 'solid' },
                    ]}
                    onPress={handleToggleGroupRecord}
                  >
                    <Ionicons
                      name={isRecordingAudio ? 'stop-circle' : 'mic-outline'}
                      size={15}
                      color={isRecordingAudio ? '#FFF' : colors.burgundy}
                    />
                    <Text
                      style={[
                        styles.modalPickPhotoText,
                        { fontSize: 11 },
                        isRecordingAudio && { color: '#FFF' },
                      ]}
                    >
                      {isRecordingAudio
                        ? `Bitir (${formatAudioSeconds(recordingSec)})`
                        : 'Ses Kaydet'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalPickPhotoBtn, { flex: 1, marginBottom: 0 }]}
                    onPress={handlePickGroupAudioFile}
                    disabled={isRecordingAudio}
                  >
                    <Ionicons name="folder-open-outline" size={15} color={colors.burgundy} />
                    <Text style={[styles.modalPickPhotoText, { fontSize: 11 }]}>
                      Ses Dosyası
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                  <TextInput
                    style={[
                      styles.newMemoryInput,
                      { flex: 1, height: 40, minHeight: 40, marginBottom: 0, backgroundColor: '#FFFDF9' },
                    ]}
                    placeholder="Şarkı ara veya Spotify/YouTube linki..."
                    placeholderTextColor="#999"
                    autoCapitalize="none"
                    value={songQuery}
                    onChangeText={setSongQuery}
                    onSubmitEditing={handleSearchGroupMusic}
                  />
                  <TouchableOpacity
                    style={{
                      backgroundColor: colors.burgundy,
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      justifyContent: 'center',
                    }}
                    onPress={handleSearchGroupMusic}
                    disabled={isSearchingSongs}
                  >
                    {isSearchingSongs ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>
                        Bul
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>

                {songResults.length > 0 && (
                  <View style={{ marginBottom: 8, backgroundColor: '#FFFDF9', borderRadius: 8, borderWidth: 1, borderColor: colors.cardBorder }}>
                    {songResults.map((song) => (
                      <TouchableOpacity
                        key={song.id}
                        style={{ flexDirection: 'row', alignItems: 'center', padding: 6, gap: 8, borderBottomWidth: 1, borderBottomColor: '#F0E8DC' }}
                        onPress={() => {
                          setNewAudioUri(song.audioUri);
                          setNewAudioDuration(song.duration || '00:30');
                          setNewSongCover(song.coverUrl || null);
                          setNewMusicEmbed(null);
                          setNewAudioTitle(song.title);
                          setSongResults([]);
                          setSongQuery('');
                        }}
                      >
                        {song.coverUrl ? (
                          <Image source={{ uri: song.coverUrl }} style={{ width: 28, height: 28, borderRadius: 4 }} />
                        ) : null}
                        <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: colors.textPrimary }} numberOfLines={1}>
                          {song.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {audioError ? (
                  <Text style={{ fontSize: 11, color: '#B3261E', marginBottom: 6 }}>{audioError}</Text>
                ) : null}

                {(newAudioUri || newMusicEmbed) && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EDF7EE', padding: 8, borderRadius: 8, marginBottom: 8 }}>
                    <Ionicons name="musical-notes" size={14} color="#215C32" />
                    <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: '#215C32' }} numberOfLines={1}>
                      {newAudioTitle || 'Ses / Şarkı Eklendi'} ({newAudioDuration})
                    </Text>
                    <TouchableOpacity onPress={() => { setNewAudioUri(null); setNewMusicEmbed(null); setNewAudioTitle(''); }}>
                      <Ionicons name="close-circle" size={16} color={colors.burgundy} />
                    </TouchableOpacity>
                  </View>
                )}

                {/* 3. POST-IT NOT */}
                <TextInput
                  style={styles.newMemoryInput}
                  placeholder="Grup kapsülüne Post-it notu yaz..."
                  placeholderTextColor="#999"
                  value={newPostItText}
                  onChangeText={setNewPostItText}
                  multiline
                  numberOfLines={3}
                />

                <View style={styles.newMemoryBtnRow}>
                  <TouchableOpacity
                    style={styles.newMemoryCancelBtn}
                    onPress={resetGroupAddModal}
                  >
                    <Text style={styles.newMemoryCancelText}>İptal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.newMemorySaveBtn}
                    onPress={handleSaveGroupMemory}
                  >
                    <Text style={styles.newMemorySaveText}>Kapsüle Ekle</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        )}
      </View>
  );

  if (Platform.OS === 'web') {
    if (!visible) return null;
    return <View style={[StyleSheet.absoluteFill, { zIndex: 999 }]}>{content}</View>;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    backgroundColor: colors.burgundyDark,
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    backgroundColor: colors.parchment,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  backButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  scrollContent: {
    padding: 16,
  },
  headerCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 16,
    position: 'relative',
    marginBottom: 16,
  },
  topTape: {
    position: 'absolute',
    top: -8,
    left: '42%',
    width: 60,
    height: 16,
    backgroundColor: colors.washiKraft,
    borderRadius: 2,
    opacity: 0.85,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  titleText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 6,
    marginBottom: 6,
  },
  descText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metaText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  metaDot: {
    fontSize: 11,
    color: colors.textMuted,
    marginHorizontal: 6,
  },
  collaboratorsSection: {
    marginTop: 6,
    marginBottom: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  collabTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundyDark,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    backgroundColor: '#EBE2D4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  lockedArea: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    position: 'relative',
  },
  lockedCover: {
    width: '100%',
    height: 320,
  },
  lockedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(40, 15, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lockedBigIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  lockedHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 0.5,
  },
  lockedDesc: {
    fontSize: 12,
    color: '#F4ECE1',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },
  unlockBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
  },
  unlockBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800',
  },
  riddleBox: {
    backgroundColor: '#FAF5EE',
    padding: 16,
    borderRadius: 12,
    margin: 12,
    borderWidth: 1.5,
    borderColor: colors.burgundy,
  },
  riddleQuestion: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.burgundyDark,
    marginBottom: 4,
  },
  riddleHint: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  riddleInput: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CCC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 10,
  },
  riddleBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  riddleCancel: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E0D6CE',
  },
  riddleCancelText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#555',
  },
  riddleSubmit: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.burgundy,
  },
  riddleSubmitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
  },
  unlockedGalleryArea: {
    backgroundColor: colors.parchment,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 14,
    alignItems: 'center',
  },
  celebrationBanner: {
    backgroundColor: colors.burgundy,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  celebrationStar: {
    color: colors.goldStar,
    fontSize: 14,
    fontWeight: 'bold',
  },
  celebrationText: {
    color: '#FFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  groupSection: {
    width: '100%',
    marginBottom: 12,
    backgroundColor: '#FFFDF9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFD1',
    padding: 10,
  },
  groupSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  groupSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  emptyMemories: {
    padding: 20,
    alignItems: 'center',
  },
  emptyMemoriesText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  addMemoryFullBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginTop: 12,
  },
  addMemoryFullBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  newMemoryModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  newMemoryModalCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    padding: 18,
    width: '100%',
    borderWidth: 2,
    borderColor: colors.cardBorder,
  },
  newMemoryModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 10,
  },
  newMemoryInput: {
    backgroundColor: '#FFF6D1',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E6D5A8',
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    fontSize: 13,
    marginBottom: 12,
  },
  newMemoryBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  newMemoryCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#E0D6CE',
  },
  newMemoryCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555',
  },
  newMemorySaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.burgundy,
  },
  newMemorySaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFF',
  },
  modalPickPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.parchment,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.burgundy,
    borderRadius: 10,
    paddingVertical: 10,
    marginBottom: 10,
  },
  modalPickPhotoText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.burgundy,
  },
  modalPhotosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  modalPhotoWrap: {
    position: 'relative',
  },
  modalPhotoThumb: {
    width: 64,
    height: 64,
    borderRadius: 6,
    backgroundColor: '#EAD9C0',
  },
  modalPhotoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
});
