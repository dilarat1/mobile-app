import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';
import GinghamHeader from '../components/GinghamHeader';
import DatePickerField from '../components/DatePickerField';
import LocationPickerField from '../components/LocationPickerField';
import CassettePlayer from '../components/CassettePlayer';
import CameraCaptureModal from '../components/CameraCaptureModal';
import {
  toPersistentImageUri,
  pickWebImages,
  fileToDataUrl,
  formatAudioSeconds,
  pickAudioFile,
  nativeAudioFileToDataUrl,
  parseMusicLink,
  searchSongsCatalog,
  resolveMusicLinkDetails,
} from '../utils/mediaUtils';

export default function CreateScreen({ currentUser, friends = [], onCapsuleCreated }) {
  const userName = currentUser?.name || 'Kullanıcı';
  const userAvatar =
    currentUser?.avatar ||
    'https://ui-avatars.com/api/?name=' +
      encodeURIComponent(userName) +
      '&background=731C28&color=FAF7F2';

  // 0. Hedef / Kapsül Türü Seçimi ('self' | 'inbox')
  const [destination, setDestination] = useState('self');
  const [selectedMood, setSelectedMood] = useState('');
  const [isSelfPublic, setIsSelfPublic] = useState(false);
  const [isSecretInbox, setIsSecretInbox] = useState(true);

  // 1. Temel Bilgiler & Gerçek Arkadaş Etiketleme
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isGroup, setIsGroup] = useState(false);
  const [friendQuery, setFriendQuery] = useState('');
  const [isSearchingFriend, setIsSearchingFriend] = useState(false);
  const [friendError, setFriendError] = useState('');
  const [taggedUsers, setTaggedUsers] = useState([
    {
      id: currentUser?.id || 'self',
      name: userName,
      username: currentUser?.username || '',
    },
  ]);

  // 2. Modüler Kilit State'leri
  const [timeLockEnabled, setTimeLockEnabled] = useState(true);
  const [selectedTimePreset, setSelectedTimePreset] = useState('1hafta');
  const [selectedDateObj, setSelectedDateObj] = useState(
    new Date(Date.now() + 7 * 86400000)
  );

  const [locationLockEnabled, setLocationLockEnabled] = useState(false);
  const [locationMode, setLocationMode] = useState('shared'); // 'shared' | 'perUser'
  const [selectedLocationObj, setSelectedLocationObj] = useState(null);
  const [perUserLocations, setPerUserLocations] = useState({});
  const [activeLocationUserId, setActiveLocationUserId] = useState(
    currentUser?.id || 'self'
  );

  const [riddleLockEnabled, setRiddleLockEnabled] = useState(false);
  const [riddleQuestion, setRiddleQuestion] = useState('');
  const [riddleAnswer, setRiddleAnswer] = useState('');
  const [riddleHint, setRiddleHint] = useState('');

  // 3. İlk Anı / Scrapbook Öğesi (Birden fazla fotoğraf destekli)
  const [memoryType, setMemoryType] = useState('polaroid'); // 'polaroid', 'video', 'cassette', 'postit'
  const [pickedImages, setPickedImages] = useState([]);
  const [polaroidCaption, setPolaroidCaption] = useState('');
  const [pickedVideoUri, setPickedVideoUri] = useState(null);
  const [videoCaption, setVideoCaption] = useState('');
  const [tapeColor, setTapeColor] = useState(colors.washiKraft);
  const [cassetteTitle, setCassetteTitle] = useState('');
  const [voiceAudioUri, setVoiceAudioUri] = useState(null);
  const [voiceAudioDuration, setVoiceAudioDuration] = useState('00:15');
  const [songTitle, setSongTitle] = useState('');
  const [pickedAudioUri, setPickedAudioUri] = useState(null);
  const [pickedAudioDuration, setPickedAudioDuration] = useState('00:15');
  const [pickedSongCover, setPickedSongCover] = useState(null);
  const [musicEmbed, setMusicEmbed] = useState(null);
  const [songSearchQuery, setSongSearchQuery] = useState('');
  const [songResults, setSongResults] = useState([]);
  const [isSearchingSongs, setIsSearchingSongs] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const recordingSecRef = useRef(0);
  const nativeRecorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const [postItContent, setPostItContent] = useState('');
  const [postItColor, setPostItColor] = useState('#FFF6D1');

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  // Form hata ve gönderim durumu
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);

  // Anlık kamera ile fotoğraf çekme (Mobil tarayıcıda gerçek kamera, masaüstünde canlı kamera modalı, native'de kamera)
  const handleTakePhoto = async () => {
    setFormError('');
    if (Platform.OS === 'web') {
      const isMobileWeb =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      if (isMobileWeb) {
        const imgs = await pickWebImages({ capture: true, multiple: false });
        if (imgs.length > 0) {
          setPickedImages((prev) => [...prev, ...imgs]);
        }
        return;
      }
      setShowCameraModal(true);
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Kamera İzni', 'Fotoğraf çekmek için kamera iznine ihtiyaç var.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.4,
      });
      if (!result.canceled && result.assets?.[0]) {
        const persistentUri = await toPersistentImageUri(result.assets[0]);
        if (persistentUri) {
          setPickedImages((prev) => [...prev, persistentUri]);
        }
      }
    } catch (err) {
      Alert.alert('Hata', 'Kamera açılırken bir sorun oluştu.');
    }
  };

  // Galeriden fotoğraf seçme (Çoklu seçim + kalıcı Base64 dönüşümü)
  const handlePickImage = async () => {
    if (Platform.OS === 'web') {
      const imgs = await pickWebImages({ capture: false, multiple: true });
      if (imgs.length > 0) {
        setPickedImages((prev) => [...prev, ...imgs]);
      }
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        base64: true,
        quality: Platform.OS === 'web' ? 0.5 : 0.35,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const converted = [];
        for (const asset of result.assets) {
          const persistentUri = await toPersistentImageUri(asset);
          if (persistentUri) {
            converted.push(persistentUri);
          }
        }
        setPickedImages((prev) => [...prev, ...converted]);
      }
    } catch (err) {
      Alert.alert('Hata', 'Fotoğraf seçilirken bir sorun oluştu.');
    }
  };

  // Galeriden kısa video seçme (maks. 30 saniye)
  const handlePickVideo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: 30,
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPickedVideoUri(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Hata', 'Video seçilirken bir sorun oluştu.');
    }
  };

  // Mikrofonla canlı ses kaydet / durdur (Hem Web hem iOS/Android uyumlu)
  const handleToggleRecordAudio = async () => {
    setFormError('');

    // KAYDI DURDURMA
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

      // Mobil (iOS / Android) kaydı durdur ve kalıcı Base64'e çevir
      try {
        await nativeRecorder.stop();
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
        const uri = nativeRecorder.uri;
        if (uri) {
          const dataUrl = await nativeAudioFileToDataUrl(uri);
          setVoiceAudioUri(dataUrl || uri);
          setVoiceAudioDuration(formatAudioSeconds(Math.max(1, recordingSecRef.current)));
        }
      } catch (err) {
        setFormError('Ses kaydı tamamlanırken bir sorun oluştu.');
      }
      return;
    }

    // KAYDA BAŞLAMA — MOBİL (iOS / Android)
    if (Platform.OS !== 'web') {
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setFormError('Mikrofon izni verilmedi. Telefon ayarlarından mikrofon iznini aç.');
          return;
        }
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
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
                setVoiceAudioUri(dataUrl || uri);
                setVoiceAudioDuration(formatAudioSeconds(recordingSecRef.current));
              }
            } catch (e) {
              // ignore
            }
          }
        }, 1000);
      } catch (err) {
        setFormError('Mikrofon başlatılamadı: ' + (err?.message || ''));
      }
      return;
    }

    // KAYDA BAŞLAMA — WEB
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setFormError('Tarayıcında mikrofon erişimi desteklenmiyor.');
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
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        try {
          const dataUrl = await fileToDataUrl(blob);
          if (dataUrl) {
            setVoiceAudioUri(dataUrl);
            setVoiceAudioDuration(formatAudioSeconds(Math.max(1, recordingSecRef.current)));
          }
        } catch (err) {
          setFormError('Ses kaydı işlenirken bir hata oluştu.');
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
    } catch (err) {
      setFormError(
        'Mikrofon izni verilmedi. Tarayıcı adres çubuğundan mikrofon iznini aç veya ses dosyası yükle.'
      );
    }
  };

  // Bilgisayardan / cihazdan ses dosyası (.mp3, .m4a, .wav) seçme
  const handlePickAudioFile = async () => {
    setFormError('');
    const picked = await pickAudioFile();
    if (picked && picked.uri) {
      setVoiceAudioUri(picked.uri);
      setVoiceAudioDuration(picked.duration || '00:30');
      if (!cassetteTitle.trim() && picked.fileName) {
        setCassetteTitle(picked.fileName);
      }
    }
  };

  // Spotify / YouTube Music linki yapıştırma veya şarkı adı arama
  const handleSearchOrPasteMusic = async () => {
    setFormError('');
    const q = songSearchQuery.trim();
    if (!q) return;

    // 1. Önce Spotify veya YouTube / YouTube Music linki mi kontrol et
    const parsedLink = parseMusicLink(q);
    if (parsedLink) {
      setIsSearchingSongs(true);
      try {
        setMusicEmbed(parsedLink);
        setSongResults([]);
        const details = await resolveMusicLinkDetails(parsedLink);
        if (details) {
          setPickedAudioUri(details.audioUri || null);
          setPickedAudioDuration(details.duration || '00:30');
          setPickedSongCover(details.coverUrl || null);
          setSongTitle(details.title || `${parsedLink.label} Şarkısı`);
        } else {
          setPickedAudioUri(null);
          setPickedSongCover(null);
          setSongTitle(`${parsedLink.label} Şarkısı`);
        }
        setSongSearchQuery('');
      } finally {
        setIsSearchingSongs(false);
      }
      return;
    }

    // 2. Link değilse şarkı / sanatçı adına göre katalogda ara
    setIsSearchingSongs(true);
    try {
      const results = await searchSongsCatalog(q);
      setSongResults(results);
      if (results.length === 0) {
        setFormError(
          'Şarkı bulunamadı. Başka bir şarkı adı yaz veya Spotify / YouTube Music linki yapıştır.'
        );
      }
    } finally {
      setIsSearchingSongs(false);
    }
  };

  const handleSelectCatalogSong = (song) => {
    setPickedAudioUri(song.audioUri);
    setPickedAudioDuration(song.duration || '00:30');
    setPickedSongCover(song.coverUrl || null);
    setMusicEmbed(null);
    setSongTitle(song.title);
    setSongResults([]);
    setSongSearchQuery('');
  };

  // Yalnızca gerçek arkadaşların arasından arama ve etiketleme
  const handleAddFriend = async () => {
    setFriendError('');
    const trimmed = friendQuery.trim();
    if (!trimmed) return;

    const norm = trimmed.replace(/^@+/, '').toLocaleLowerCase('tr-TR');
    const matchedFriend = friends.find((f) => {
      const uname = (f.username || '').toLocaleLowerCase('tr-TR');
      const fullName = (f.name || '').toLocaleLowerCase('tr-TR');
      return (uname && uname.includes(norm)) || (fullName && fullName.includes(norm));
    });

    if (!matchedFriend) {
      setFriendError(
        'Arkadaşların arasında böyle biri yok. Önce Arkadaşlar sekmesinden arkadaş olarak ekleyebilirsin.'
      );
      return;
    }

    const alreadyTagged = taggedUsers.some((u) => u.id && u.id === matchedFriend.id);
    if (alreadyTagged) {
      setFriendError('Bu arkadaşın zaten etiketlendi.');
      return;
    }

    setTaggedUsers([
      ...taggedUsers,
      {
        id: matchedFriend.id,
        name: matchedFriend.name,
        username: matchedFriend.username || '',
      },
    ]);
    setFriendQuery('');
  };

  const handleToggleQuickFriend = (friend) => {
    setFriendError('');
    const exists = taggedUsers.some((u) => u.id === friend.id);
    if (exists) {
      handleRemoveFriend(friend.id);
    } else {
      setTaggedUsers([
        ...taggedUsers,
        {
          id: friend.id,
          name: friend.name,
          username: friend.username || '',
        },
      ]);
    }
  };

  const handleRemoveFriend = (id) => {
    if (id === (currentUser?.id || 'self')) return;
    setTaggedUsers(taggedUsers.filter((u) => u.id !== id));
  };

  // Dinamik Kilit Kombinasyonu Etiketi
  const getLockCombinationLabel = () => {
    const list = [];
    if (timeLockEnabled) list.push('Zaman');
    if (locationLockEnabled) list.push('Mekan');
    if (riddleLockEnabled) list.push('Şifre');
    if (list.length === 0) return 'Kilitsiz (Hemen Açık)';
    return list.join(' + ');
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setSelectedMood('');
    setFriendQuery('');
    setFriendError('');
    setFormError('');
    setTaggedUsers([
      {
        id: currentUser?.id || 'self',
        name: userName,
        email: currentUser?.email || '',
      },
    ]);
    setSelectedTimePreset('1hafta');
    setSelectedDateObj(new Date(Date.now() + 7 * 86400000));
    setLocationMode('shared');
    setSelectedLocationObj(null);
    setPerUserLocations({});
    setActiveLocationUserId(currentUser?.id || 'self');
    setRiddleQuestion('');
    setRiddleAnswer('');
    setRiddleHint('');
    setPickedImages([]);
    setPolaroidCaption('');
    setPickedVideoUri(null);
    setVideoCaption('');
    setCassetteTitle('');
    setVoiceAudioUri(null);
    setVoiceAudioDuration('00:15');
    setSongTitle('');
    setPickedAudioUri(null);
    setPickedAudioDuration('00:15');
    setPickedSongCover(null);
    setMusicEmbed(null);
    setSongSearchQuery('');
    setSongResults([]);
    setIsRecordingAudio(false);
    setRecordingSec(0);
    setPostItContent('');
  };

  // Kapsülü Mühürle & Kaydet
  const handleSealCapsule = async () => {
    setFormError('');

    if (!title.trim()) {
      setFormError('Lütfen kapsülüne bir başlık yaz.');
      return;
    }

    if (destination === 'inbox' && taggedUsers.length < 2) {
      setFormError('Gizli Mesaj Kutusu kapsülü için en az bir arkadaşını seçmelisin.');
      return;
    }

    const isPerUserLoc = locationLockEnabled && locationMode === 'perUser' && taggedUsers.length > 1;
    if (locationLockEnabled && !isPerUserLoc && !selectedLocationObj) {
      setFormError('Mekan kilidi seçtiysen haritadan veya GPS ile bir konum seç.');
      return;
    }
    if (isPerUserLoc) {
      const missingUsers = taggedUsers.filter((u) => !perUserLocations[u.id]);
      if (missingUsers.length > 0) {
        setFormError(
          `Lütfen tüm kişiler için konum seç: ${missingUsers.map((u) => u.name).join(', ')}`
        );
        return;
      }
    }

    if (riddleLockEnabled && (!riddleQuestion.trim() || !riddleAnswer.trim())) {
      setFormError('Şifre kilidi için hem gizli soruyu hem de doğru cevabı girmelisin.');
      return;
    }

    const targetDate = selectedDateObj || new Date(Date.now() + 7 * 86400000);
    const resolvedTimeLabel = targetDate.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }) +
      ', ' +
      String(targetDate.getHours()).padStart(2, '0') +
      ':' +
      String(targetDate.getMinutes()).padStart(2, '0');

    const calculatedRemainingDays = Math.max(
      0,
      Math.ceil((targetDate.getTime() - Date.now()) / 86400000)
    );

    const todayStr = new Date().toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const initialMemories = [];
    // 1. Fotoğraf / Polaroid (Seçilen her fotoğrafı ayrı Polaroid çerçevesi olarak ekle)
    if (pickedImages.length > 0) {
      pickedImages.forEach((imgUri, idx) => {
        initialMemories.push({
          id: `mem_${Date.now()}_img_${idx}`,
          type: 'polaroid',
          image: imgUri,
          caption: polaroidCaption.trim() || title.trim(),
          date: todayStr,
          author: userName,
          authorId: currentUser?.id || null,
          rotation: idx % 2 === 0 ? '-2deg' : '2deg',
          tapeColor: tapeColor,
        });
      });
    } else if (polaroidCaption.trim()) {
      // Fotoğraf seçilmeden sadece açıklama yazıldıysa stok görsel koyma, not olarak sakla
      initialMemories.push({
        id: `mem_${Date.now()}_img`,
        type: 'postit',
        content: polaroidCaption.trim(),
        author: userName,
        authorId: currentUser?.id || null,
        color: postItColor,
        pinColor: colors.pinRed,
      });
    }
    // 2. Kısa Video (Doldurulduysa ekle)
    if (pickedVideoUri || videoCaption.trim()) {
      initialMemories.push({
        id: `mem_${Date.now()}_vid`,
        type: 'video',
        uri: pickedVideoUri || '',
        caption: videoCaption.trim() || 'Kısa Video Anısı',
        date: todayStr,
        author: userName,
        authorId: currentUser?.id || null,
        tapeColor: tapeColor,
      });
    }
    // 3a. Seçilen Şarkı (varsa ayrı kaset olarak ekle)
    if (pickedAudioUri || musicEmbed || pickedSongCover) {
      initialMemories.push({
        id: `mem_${Date.now()}_song`,
        type: 'cassette',
        title:
          songTitle.trim() ||
          (musicEmbed ? `${musicEmbed.label} Şarkısı` : 'Seçilen Şarkı'),
        duration: pickedAudioDuration || '00:30',
        author: userName,
        authorId: currentUser?.id || null,
        audioUri: pickedAudioUri || null,
        embedUrl: musicEmbed?.embedUrl || null,
        externalUrl: musicEmbed?.externalUrl || null,
        platform: musicEmbed?.platform || null,
        coverUrl: pickedSongCover || null,
      });
    }
    // 3b. Ses Kaydı / Ses Dosyası (şarkıdan tamamen bağımsız ayrı kaset)
    if (voiceAudioUri || cassetteTitle.trim()) {
      initialMemories.push({
        id: `mem_${Date.now()}_aud`,
        type: 'cassette',
        title: cassetteTitle.trim() || 'Sesli Anı Kaydı',
        duration: voiceAudioDuration || '00:15',
        author: userName,
        authorId: currentUser?.id || null,
        audioUri: voiceAudioUri || null,
        embedUrl: null,
        externalUrl: null,
        platform: null,
        coverUrl: null,
      });
    }
    // 4. Post-it Notu (Doldurulduysa ekle)
    if (postItContent.trim()) {
      initialMemories.push({
        id: `mem_${Date.now()}_not`,
        type: 'postit',
        content: postItContent.trim(),
        author: userName,
        authorId: currentUser?.id || null,
        color: postItColor,
        pinColor: colors.pinRed,
      });
    }
    // Eğer alt sekmelerden hiçbiri doldurulmadıysa üstteki açıklama/başlığı Post-it anısı olarak ekle
    if (initialMemories.length === 0) {
      initialMemories.push({
        id: `mem_${Date.now()}_def`,
        type: 'postit',
        content: description.trim() || title.trim(),
        author: userName,
        authorId: currentUser?.id || null,
        color: postItColor,
        pinColor: colors.pinRed,
      });
    }

    const isInitiallyUnlocked =
      !timeLockEnabled && !locationLockEnabled && !riddleLockEnabled;

    const isSelfCapsule = destination === 'self';
    const finalVisibility = isSelfCapsule
      ? isSelfPublic
        ? 'self_public'
        : 'self'
      : isSecretInbox
      ? 'inbox'
      : 'shared';
    const collaboratorNames = isSelfCapsule ? [userName] : taggedUsers.map((u) => u.name);
    const collaboratorIds = isSelfCapsule
      ? [currentUser?.id || 'self']
      : taggedUsers.map((u) => u.id);

    const newCapsule = {
      id: `cap_${Date.now()}`,
      title: title.trim(),
      description:
        description.trim() ||
        (isSelfCapsule
          ? 'Gelecekteki kendime mühürlenen özel mektup.'
          : 'Geleceğe bırakılan özel bir kapsül.'),
      author: {
        id: currentUser?.id || 'self',
        name: userName,
        avatar: userAvatar,
      },
      createdAt: todayStr,
      visibility: finalVisibility, // 'self' | 'self_public' | 'inbox' | 'shared'
      isPublic: finalVisibility === 'shared' || finalVisibility === 'self_public',
      mood: isSelfCapsule ? selectedMood : '',
      isGroup: !isSelfCapsule && collaboratorIds.length > 1,
      collaborators: collaboratorNames,
      collaboratorIds: collaboratorIds,
      collaboratorCount: collaboratorIds.length,
      lockType: 'custom',
      locks: {
        time: {
          enabled: timeLockEnabled,
          unlockDateISO: targetDate.toISOString(),
          label:
            selectedTimePreset === 'surpriz'
              ? 'Sürpriz Tarih'
              : resolvedTimeLabel,
          isSurpriseDate: selectedTimePreset === 'surpriz',
          remainingDays: calculatedRemainingDays,
        },
        location: {
          enabled: locationLockEnabled,
          mode: isPerUserLoc ? 'perUser' : 'shared',
          name: isPerUserLoc
            ? 'Kişiye Özel Konumlar'
            : selectedLocationObj?.name || '',
          fullAddress: isPerUserLoc ? '' : selectedLocationObj?.fullAddress || '',
          latitude: isPerUserLoc ? null : selectedLocationObj?.latitude || null,
          longitude: isPerUserLoc ? null : selectedLocationObj?.longitude || null,
          radiusMeters: isPerUserLoc ? 100 : selectedLocationObj?.radiusMeters || 100,
          perUserLocations: isPerUserLoc ? perUserLocations : null,
          distanceMeters: 0,
          isNearby: false,
        },
        riddle: {
          enabled: riddleLockEnabled,
          question: riddleQuestion.trim(),
          answer: riddleAnswer.trim(),
          hint: riddleHint.trim(),
          isSolved: false,
        },
      },
      isUnlocked: isInitiallyUnlocked,
      memoryCount: initialMemories.length,
      previewCover: pickedImages[0] || '',
      tag:
        destination === 'self'
          ? 'Gelecekteki Kendime'
          : 'Arkadaşlara Özel Kapsül',
      memories: initialMemories,
    };

    setIsSubmitting(true);
    try {
      if (onCapsuleCreated) {
        await onCapsuleCreated(newCapsule);
      }
      resetForm();
    } catch (err) {
      setFormError('Kapsül kaydedilirken bir hata oluştu: ' + (err?.message || ''));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <GinghamHeader
        title="Yeni Kapsül Oluştur"
        subtitle="Anını tasarla, kilidini seç ve mühürle"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Canlı Kilit Kombinasyonu Önizleme Kartı */}
        <View style={styles.previewBanner}>
          <Text style={styles.previewLabel}>MÜHÜR TÜRÜ:</Text>
          <Text style={styles.previewBadge}>{getLockCombinationLabel()}</Text>
        </View>

        {formError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color="#8B1E1E" />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        {/* 0. BÖLÜM: KAPSÜL TÜRÜ SEÇİMİ (Gelecekteki Kendime | Arkadaşlarıma) */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>1. Kime Mühürleniyor?</Text>
          <Text style={styles.sectionSubtitle}>
            Gelecekteki kendine tamamen gizli bir mektup bırakabilir ya da arkadaşlarına özel gönderebilirsin.
          </Text>

          <View style={styles.destRow}>
            <TouchableOpacity
              style={[
                styles.destCard,
                destination === 'self' && styles.destCardActive,
              ]}
              onPress={() => {
                setDestination('self');
                setIsGroup(false);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="person-outline"
                size={22}
                color={destination === 'self' ? '#FFFFFF' : colors.burgundy}
              />
              <Text
                style={[
                  styles.destTitle,
                  destination === 'self' && styles.destTitleActive,
                ]}
              >
                Gelecekteki Kendime
              </Text>
              <Text
                style={[
                  styles.destSub,
                  destination === 'self' && styles.destSubActive,
                ]}
              >
                Tamamen gizli, sadece ben
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.destCard,
                destination === 'inbox' && styles.destCardActive,
              ]}
              onPress={() => setDestination('inbox')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="people-outline"
                size={22}
                color={destination === 'inbox' ? '#FFFFFF' : colors.burgundy}
              />
              <Text
                style={[
                  styles.destTitle,
                  destination === 'inbox' && styles.destTitleActive,
                ]}
              >
                Arkadaşlarıma / Kutum
              </Text>
              <Text
                style={[
                  styles.destSub,
                  destination === 'inbox' && styles.destSubActive,
                ]}
              >
                Seçtiğin kişilerle özel
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 1. BÖLÜM: TEMEL BİLGİLER & KAYITLI ARKADAŞ ETİKETLEME */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>2. Kapsül Bilgileri & Kişiler</Text>

          <Text style={styles.inputLabel}>Kapsül Başlığı *</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Kapsülüne bir isim ver..."
            placeholderTextColor="#998"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.inputLabel}>Açıklama / Mesaj</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Geleceğe veya arkadaşlarına kısa bir not yaz..."
            placeholderTextColor="#998"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          {/* Gelecekteki Kendime Özel: Ruh Hali & İlham Soruları | Arkadaşlarıma: Alıcı Seçimi */}
          {destination === 'self' ? (
            <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: '#EFE7DA', paddingTop: 12 }}>
              <Text style={styles.inputLabel}>Bugünkü Ruh Halin (İsteğe Bağlı)</Text>
              <View style={styles.friendChipsWrap}>
                {['Huzurlu', 'Mutlu', 'Heyecanlı', 'Düşünceli', 'Umutlu', 'Yorgun'].map((mood) => {
                  const active = selectedMood === mood;
                  return (
                    <TouchableOpacity
                      key={mood}
                      style={[
                        styles.friendChip,
                        active && { backgroundColor: colors.burgundy, borderColor: colors.burgundyDark },
                      ]}
                      onPress={() => setSelectedMood(active ? '' : mood)}
                    >
                      <Text style={[styles.friendChipText, active && { color: '#FFFFFF' }]}>
                        {mood}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>
                Ne Yazacağını Bilmiyorsan Bir Soru Seç (Nota Ekler)
              </Text>
              <View style={styles.friendChipsWrap}>
                {[
                  '1 yıl sonraki ben, şu an en çok neyi merak ediyorsun?',
                  'Bugün seni en çok ne mutlu etti veya zorladı?',
                  'Şu an hayatındaki en büyük hedefin ne?',
                ].map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={styles.friendChip}
                    onPress={() => {
                      setMemoryType('postit');
                      setPostItContent((prev) => (prev ? `${prev}\n\n${prompt}\n` : `${prompt}\n`));
                    }}
                  >
                    <Text style={styles.friendChipText}>{prompt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={[styles.switchRow, { marginTop: 12, borderTopWidth: 1, borderTopColor: '#EFE7DA', paddingTop: 10 }]}>
                <View style={styles.switchTextCol}>
                  <Text style={styles.switchTitle}>Arkadaşlarım Profilimde Görebilsin</Text>
                  <Text style={styles.switchSub}>
                    {isSelfPublic
                      ? 'Profiline giren arkadaşların bu kapsülü görebilir.'
                      : 'Tamamen gizli kalır, sadece sen görebilirsin.'}
                  </Text>
                </View>
                <Switch
                  value={isSelfPublic}
                  onValueChange={setIsSelfPublic}
                  trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                  thumbColor={isSelfPublic ? colors.parchment : '#F4F3F4'}
                />
              </View>
            </View>
          ) : (
            <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: '#EFE7DA', paddingTop: 10 }]}>
              <View style={styles.switchTextCol}>
                <Text style={styles.switchTitle}>Gizli Gönder (Sadece Kutum'da)</Text>
                <Text style={styles.switchSub}>
                  {isSecretInbox
                    ? "Profilinde ve ana ekranda gizli kalır; yalnızca seçtiğin kişilerin Kutum sekmesinde görünür."
                    : "Profilinde ve Kapsüllerim'de ortak görünür (profiline girenler görebilir)."}
                </Text>
              </View>
              <Switch
                value={isSecretInbox}
                onValueChange={setIsSecretInbox}
                trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                thumbColor={isSecretInbox ? colors.parchment : '#F4F3F4'}
              />
            </View>
          )}

          {destination === 'inbox' && (
            <View style={styles.groupAddArea}>
              {friends.length > 0 && (
                <View style={{ marginBottom: 10 }}>
                  <Text style={styles.inputLabel}>Arkadaşlarından Hızlı Seç</Text>
                  <View style={styles.friendChipsWrap}>
                    {friends.map((f) => {
                      const isTagged = taggedUsers.some((u) => u.id === f.id);
                      return (
                        <TouchableOpacity
                          key={f.id}
                          style={[
                            styles.friendChip,
                            isTagged && { backgroundColor: colors.burgundy, borderColor: colors.burgundyDark },
                          ]}
                          onPress={() => handleToggleQuickFriend(f)}
                        >
                          <Text
                            style={[
                              styles.friendChipText,
                              isTagged && { color: '#FFFFFF' },
                            ]}
                          >
                            {f.username ? `@${f.username}` : f.name}
                          </Text>
                          <Ionicons
                            name={isTagged ? 'checkmark-circle' : 'add-circle-outline'}
                            size={14}
                            color={isTagged ? '#FFFFFF' : colors.burgundy}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <Text style={styles.inputLabel}>
                Kullanıcı Adı (@...) veya Ad Soyad ile Ara
              </Text>
              <View style={styles.addFriendRow}>
                <TextInput
                  style={[styles.textInput, styles.friendInput]}
                  placeholder="@kullaniciadi veya ad soyad..."
                  placeholderTextColor="#998"
                  autoCapitalize="none"
                  value={friendQuery}
                  onChangeText={(t) => {
                    setFriendQuery(t);
                    setFriendError('');
                  }}
                />
                <TouchableOpacity
                  style={styles.addFriendBtn}
                  onPress={handleAddFriend}
                  disabled={isSearchingFriend}
                >
                  {isSearchingFriend ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.addFriendBtnText}>Etiketle</Text>
                  )}
                </TouchableOpacity>
              </View>

              {friendError ? (
                <Text style={styles.friendErrorText}>{friendError}</Text>
              ) : null}

              <View style={styles.friendChipsWrap}>
                {taggedUsers.map((u) => {
                  const isSelf = u.id === (currentUser?.id || 'self');
                  const label = u.username ? `${u.name} (@${u.username})` : u.name;
                  return (
                    <View key={u.id} style={styles.friendChip}>
                      <Text style={styles.friendChipText}>
                        {isSelf ? `${u.name} (Sen)` : label}
                      </Text>
                      {!isSelf && (
                        <TouchableOpacity onPress={() => handleRemoveFriend(u.id)}>
                          <Ionicons
                            name="close-circle"
                            size={15}
                            color={colors.burgundy}
                          />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        {/* 2. BÖLÜM: MODÜLER KİLİT ŞARTLARI */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>3. Kilit Seçenekleri</Text>
          <Text style={styles.sectionSubtitle}>
            İstediğin kilitleri açıp kapatabilir, hepsini bir arada kullanabilirsin.
          </Text>

          {/* KİLİT 1: ZAMAN KİLİDİ */}
          <View style={styles.lockBox}>
            <View style={styles.lockHeaderRow}>
              <View style={styles.lockTitleRow}>
                <Ionicons name="hourglass-outline" size={18} color={colors.burgundy} />
                <Text style={styles.lockTitle}>Zaman Kilidi</Text>
              </View>
              <Switch
                value={timeLockEnabled}
                onValueChange={setTimeLockEnabled}
                trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                thumbColor={timeLockEnabled ? colors.parchment : '#F4F3F4'}
              />
            </View>

            {timeLockEnabled && (
              <View style={styles.lockDetails}>
                <Text style={styles.presetLabel}>Açılış Tarihini İşaretle:</Text>
                <View style={styles.presetPillsRow}>
                  {[
                    { id: '1gun', label: '1 Gün Sonra', days: 1 },
                    { id: '1hafta', label: '1 Hafta Sonra', days: 7 },
                    { id: '1ay', label: '1 Ay Sonra', days: 30 },
                    { id: '1yil', label: '1 Yıl Sonra', days: 365 },
                    { id: 'surpriz', label: 'Beni Şaşırt', days: null },
                    { id: 'takvim', label: 'Takvimden Seç', days: null },
                  ].map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.presetPill,
                        selectedTimePreset === p.id && styles.presetPillActive,
                      ]}
                      onPress={() => {
                        setSelectedTimePreset(p.id);
                        if (p.id === 'surpriz') {
                          const randomDays = Math.floor(90 + Math.random() * 640);
                          setSelectedDateObj(new Date(Date.now() + randomDays * 86400000));
                        } else if (p.days) {
                          setSelectedDateObj(new Date(Date.now() + p.days * 86400000));
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.presetPillText,
                          selectedTimePreset === p.id && styles.presetPillTextActive,
                        ]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {selectedTimePreset === 'takvim' ? (
                  <DatePickerField
                    selectedDate={selectedDateObj}
                    onSelectDate={setSelectedDateObj}
                  />
                ) : selectedTimePreset === 'surpriz' ? (
                  <View style={styles.selectedDateBanner}>
                    <Ionicons name="sparkles-outline" size={14} color={colors.burgundy} />
                    <Text style={styles.selectedDateBannerText}>
                      Sürpriz Tarih: 3 ay – 2 yıl arası gizli bir gün seçildi
                    </Text>
                  </View>
                ) : (
                  <View style={styles.selectedDateBanner}>
                    <Ionicons name="calendar-outline" size={14} color={colors.burgundy} />
                    <Text style={styles.selectedDateBannerText}>
                      Seçili Tarih:{' '}
                      {selectedDateObj.toLocaleDateString('tr-TR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* KİLİT 2: MEKAN KİLİDİ */}
          <View style={styles.lockBox}>
            <View style={styles.lockHeaderRow}>
              <View style={styles.lockTitleRow}>
                <Ionicons name="location-outline" size={18} color={colors.burgundy} />
                <Text style={styles.lockTitle}>Mekan Kilidi</Text>
              </View>
              <Switch
                value={locationLockEnabled}
                onValueChange={setLocationLockEnabled}
                trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                thumbColor={locationLockEnabled ? colors.parchment : '#F4F3F4'}
              />
            </View>

            {locationLockEnabled && (
              <View style={styles.lockDetails}>
                {taggedUsers.length > 1 && (
                  <View style={styles.locModeRow}>
                    <TouchableOpacity
                      style={[
                        styles.locModePill,
                        locationMode === 'shared' && styles.locModePillActive,
                      ]}
                      onPress={() => setLocationMode('shared')}
                    >
                      <Text
                        style={[
                          styles.locModeText,
                          locationMode === 'shared' && styles.locModeTextActive,
                        ]}
                      >
                        Ortak Tek Konum
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.locModePill,
                        locationMode === 'perUser' && styles.locModePillActive,
                      ]}
                      onPress={() => {
                        setLocationMode('perUser');
                        setActiveLocationUserId(taggedUsers[0].id);
                      }}
                    >
                      <Text
                        style={[
                          styles.locModeText,
                          locationMode === 'perUser' && styles.locModeTextActive,
                        ]}
                      >
                        Kişiye Özel Konum
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {locationMode === 'perUser' && taggedUsers.length > 1 ? (
                  <View>
                    <Text style={styles.presetLabel}>
                      Konum atamak için kişiyi seç:
                    </Text>
                    <View style={styles.perUserPillsRow}>
                      {taggedUsers.map((u) => {
                        const isActive = activeLocationUserId === u.id;
                        const hasLoc = !!perUserLocations[u.id];
                        return (
                          <TouchableOpacity
                            key={u.id}
                            style={[
                              styles.perUserPill,
                              isActive && styles.perUserPillActive,
                            ]}
                            onPress={() => setActiveLocationUserId(u.id)}
                          >
                            <Text
                              style={[
                                styles.perUserPillText,
                                isActive && styles.perUserPillTextActive,
                              ]}
                            >
                              {u.name}
                            </Text>
                            {hasLoc && (
                              <Ionicons
                                name="checkmark-circle"
                                size={13}
                                color={isActive ? '#FFFFFF' : '#2E6B3E'}
                              />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <LocationPickerField
                      key={activeLocationUserId}
                      selectedLocation={perUserLocations[activeLocationUserId] || null}
                      onSelectLocation={(place) => {
                        const targetUser = taggedUsers.find(
                          (u) => u.id === activeLocationUserId
                        );
                        setPerUserLocations((prev) => {
                          const next = { ...prev };
                          if (!place) {
                            delete next[activeLocationUserId];
                          } else {
                            next[activeLocationUserId] = {
                              ...place,
                              userId: activeLocationUserId,
                              userName: targetUser?.name || 'Kullanıcı',
                            };
                          }
                          return next;
                        });
                      }}
                    />
                  </View>
                ) : (
                  <>
                    <Text style={styles.inputLabel}>
                      Açılacağı Mekanı Ara veya GPS ile Seç *
                    </Text>
                    <LocationPickerField
                      selectedLocation={selectedLocationObj}
                      onSelectLocation={setSelectedLocationObj}
                    />
                  </>
                )}
              </View>
            )}
          </View>

          {/* KİLİT 3: ŞİFRE / BİLMECE KİLİDİ */}
          <View style={styles.lockBox}>
            <View style={styles.lockHeaderRow}>
              <View style={styles.lockTitleRow}>
                <Ionicons name="key-outline" size={18} color={colors.burgundy} />
                <Text style={styles.lockTitle}>Şifre / Gizli Soru Kilidi</Text>
              </View>
              <Switch
                value={riddleLockEnabled}
                onValueChange={setRiddleLockEnabled}
                trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                thumbColor={riddleLockEnabled ? colors.parchment : '#F4F3F4'}
              />
            </View>

            {riddleLockEnabled && (
              <View style={styles.lockDetails}>
                <Text style={styles.inputLabel}>Gizli Soru *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Arkadaşlarının bileceği bir soru sor..."
                  placeholderTextColor="#998"
                  value={riddleQuestion}
                  onChangeText={setRiddleQuestion}
                />

                <Text style={styles.inputLabel}>
                  Doğru Cevap (Şifre) * (Büyük/küçük harf duyarsız)
                </Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Kilidi açacak cevabı yaz..."
                  placeholderTextColor="#998"
                  value={riddleAnswer}
                  onChangeText={setRiddleAnswer}
                  autoCapitalize="none"
                />

                <Text style={styles.inputLabel}>İpucu (İsteğe bağlı)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Küçük bir ipucu..."
                  placeholderTextColor="#998"
                  value={riddleHint}
                  onChangeText={setRiddleHint}
                />
              </View>
            )}
          </View>
        </View>

        {/* 3. BÖLÜM: ANIYI EKLE */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionTitle}>4. İçerik / Anı Ekle</Text>
          <Text style={styles.sectionSubtitle}>
            Fotoğraf, kısa video, ses ve notların hepsini aynı kapsülün içine birlikte ekleyebilirsin:
          </Text>

          <View style={styles.memoryTypeRow}>
            {[
              {
                id: 'polaroid',
                label: 'Fotoğraf',
                icon: 'camera-outline',
                added: !!(pickedImages.length > 0 || polaroidCaption.trim()),
              },
              {
                id: 'video',
                label: 'Kısa Video',
                icon: 'videocam-outline',
                added: !!(pickedVideoUri || videoCaption.trim()),
              },
              {
                id: 'cassette',
                label: 'Ses',
                icon: 'mic-outline',
                added: !!(pickedAudioUri || musicEmbed || pickedSongCover || voiceAudioUri || cassetteTitle.trim()),
              },
              {
                id: 'postit',
                label: 'Not',
                icon: 'document-text-outline',
                added: !!postItContent.trim(),
              },
            ].map((m) => {
              const active = memoryType === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.memoryTypeBtn, active && styles.memoryTypeBtnActive]}
                  onPress={() => setMemoryType(m.id)}
                >
                  <Ionicons
                    name={m.added ? 'checkmark-circle' : m.icon}
                    size={14}
                    color={
                      active
                        ? '#FFFFFF'
                        : m.added
                        ? '#215C32'
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.memoryTypeBtnText,
                      active && styles.memoryTypeBtnTextActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Kapsülün İçine Şu An Eklenmiş Olan Tüm Parçaların Canlı Özeti */}
          {(pickedImages.length > 0 ||
            polaroidCaption.trim() ||
            pickedVideoUri ||
            videoCaption.trim() ||
            pickedAudioUri ||
            musicEmbed ||
            pickedSongCover ||
            voiceAudioUri ||
            cassetteTitle.trim() ||
            postItContent.trim()) && (
            <View style={styles.addedSummaryBox}>
              <Text style={styles.addedSummaryTitle}>
                Kapsüle Dahil Edilen Parçalar:
              </Text>
              <View style={styles.addedChipsRow}>
                {(pickedImages.length > 0 || polaroidCaption.trim()) && (
                  <View style={styles.addedChip}>
                    <Ionicons name="camera" size={12} color={colors.burgundy} />
                    <Text style={styles.addedChipText}>
                      Fotoğraf ({pickedImages.length || 1})
                    </Text>
                  </View>
                )}
                {(pickedVideoUri || videoCaption.trim()) && (
                  <View style={styles.addedChip}>
                    <Ionicons name="videocam" size={12} color={colors.burgundy} />
                    <Text style={styles.addedChipText}>Kısa Video</Text>
                  </View>
                )}
                {(pickedAudioUri || musicEmbed || pickedSongCover) && (
                  <View style={styles.addedChip}>
                    <Ionicons name="musical-notes" size={12} color={colors.burgundy} />
                    <Text style={styles.addedChipText}>
                      {songTitle.trim() || (musicEmbed ? musicEmbed.label : 'Şarkı')}
                    </Text>
                  </View>
                )}
                {(voiceAudioUri || cassetteTitle.trim()) && (
                  <View style={styles.addedChip}>
                    <Ionicons name="mic" size={12} color={colors.burgundy} />
                    <Text style={styles.addedChipText}>
                      {`Ses Kaydı (${voiceAudioDuration})`}
                    </Text>
                  </View>
                )}
                {postItContent.trim() ? (
                  <View style={styles.addedChip}>
                    <Ionicons name="document-text" size={12} color={colors.burgundy} />
                    <Text style={styles.addedChipText}>Post-it Not</Text>
                  </View>
                ) : null}
              </View>
            </View>
          )}

          {memoryType === 'polaroid' && (
            <View style={styles.memoryFormBox}>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <TouchableOpacity
                  style={[styles.pickPhotoBtn, { flex: 1, marginBottom: 0 }]}
                  onPress={handleTakePhoto}
                >
                  <Ionicons name="camera-outline" size={16} color={colors.burgundy} />
                  <Text style={styles.pickPhotoBtnText}>Fotoğraf Çek</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pickPhotoBtn, { flex: 1, marginBottom: 0 }]}
                  onPress={handlePickImage}
                >
                  <Ionicons name="image-outline" size={16} color={colors.burgundy} />
                  <Text style={styles.pickPhotoBtnText}>
                    {pickedImages.length > 0
                      ? `Galeri (${pickedImages.length})`
                      : 'Galeriden Seç'}
                  </Text>
                </TouchableOpacity>
              </View>

              {pickedImages.length > 0 && (
                <View style={styles.multiPhotosRow}>
                  {pickedImages.map((uri, idx) => (
                    <View key={idx} style={styles.multiPhotoItem}>
                      <Image source={{ uri }} style={styles.pickedPreviewImg} />
                      <TouchableOpacity
                        style={styles.removePhotoBtn}
                        onPress={() =>
                          setPickedImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Ionicons name="close-circle" size={20} color={colors.burgundy} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <Text style={styles.inputLabel}>Fotoğraf Altı Yazısı</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Bu kareye bir not düş..."
                placeholderTextColor="#998"
                value={polaroidCaption}
                onChangeText={setPolaroidCaption}
              />

              <Text style={styles.inputLabel}>Washi Bant Rengi:</Text>
              <View style={styles.tapeColorsRow}>
                {[
                  { name: 'Kraft', color: colors.washiKraft },
                  { name: 'Gül', color: colors.washiRose },
                  { name: 'Adaçayı', color: colors.washiSage },
                  { name: 'Ekose', color: colors.washiCheck },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.name}
                    style={[
                      styles.tapeColorItem,
                      { backgroundColor: t.color },
                      tapeColor === t.color && styles.tapeColorItemActive,
                    ]}
                    onPress={() => setTapeColor(t.color)}
                  >
                    <Text style={styles.tapeItemText}>{t.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {memoryType === 'video' && (
            <View style={styles.memoryFormBox}>
              <TouchableOpacity style={styles.pickPhotoBtn} onPress={handlePickVideo}>
                <Ionicons name="videocam-outline" size={16} color={colors.burgundy} />
                <Text style={styles.pickPhotoBtnText}>
                  {pickedVideoUri
                    ? 'Videoyu Değiştir (Maks. 30 sn)'
                    : 'Galeriden Kısa Video Seç (Maks. 30 sn)'}
                </Text>
              </TouchableOpacity>

              {pickedVideoUri && (
                <View style={styles.videoSelectedBanner}>
                  <Ionicons name="checkmark-circle" size={16} color="#215C32" />
                  <Text style={styles.videoSelectedText}>
                    Kısa video kapsüle eklendi
                  </Text>
                </View>
              )}

              <Text style={styles.inputLabel}>Video Altı Açıklaması</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Bu anı videosuna kısa bir not düş..."
                placeholderTextColor="#998"
                value={videoCaption}
                onChangeText={setVideoCaption}
              />
            </View>
          )}

          {memoryType === 'cassette' && (
            <View style={styles.memoryFormBox}>
              {/* 1. SPOTIFY / YOUTUBE MUSIC LINKI VEYA ŞARKI ARAMA */}
              <Text style={styles.inputLabel}>
                Spotify / YouTube Music Linki veya Şarkı Ara
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                <TextInput
                  style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
                  placeholder="Şarkı adı yaz veya Spotify / YouTube linki yapıştır..."
                  placeholderTextColor="#998"
                  value={songSearchQuery}
                  onChangeText={setSongSearchQuery}
                  onSubmitEditing={handleSearchOrPasteMusic}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={{
                    backgroundColor: colors.burgundy,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onPress={handleSearchOrPasteMusic}
                  disabled={isSearchingSongs}
                >
                  {isSearchingSongs ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>
                      Bul / Ekle
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Şarkı Arama Sonuçları Listesi */}
              {songResults.length > 0 && (
                <View
                  style={{
                    backgroundColor: '#FFFDF9',
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.cardBorder,
                    marginBottom: 10,
                    overflow: 'hidden',
                  }}
                >
                  {songResults.map((song) => (
                    <TouchableOpacity
                      key={song.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: 8,
                        borderBottomWidth: 1,
                        borderBottomColor: '#F0E8DC',
                        gap: 8,
                      }}
                      onPress={() => handleSelectCatalogSong(song)}
                    >
                      {song.coverUrl ? (
                        <Image
                          source={{ uri: song.coverUrl }}
                          style={{ width: 36, height: 36, borderRadius: 4 }}
                        />
                      ) : null}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: colors.textPrimary,
                          }}
                          numberOfLines={1}
                        >
                          {song.trackName}
                        </Text>
                        <Text
                          style={{ fontSize: 10.5, color: colors.textSecondary }}
                          numberOfLines={1}
                        >
                          {song.artistName}
                        </Text>
                      </View>
                      <View
                        style={{
                          backgroundColor: colors.burgundy,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '700' }}>
                          Seç
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* 2. MİKROFONLA SES KAYDET VEYA CİHAZDAN DOSYA SEÇ */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.pickPhotoBtn,
                    { flex: 1, marginBottom: 0 },
                    isRecordingAudio && {
                      backgroundColor: colors.burgundy,
                      borderStyle: 'solid',
                    },
                  ]}
                  onPress={handleToggleRecordAudio}
                >
                  <Ionicons
                    name={isRecordingAudio ? 'stop-circle' : 'mic-outline'}
                    size={16}
                    color={isRecordingAudio ? '#FFFFFF' : colors.burgundy}
                  />
                  <Text
                    style={[
                      styles.pickPhotoBtnText,
                      isRecordingAudio && { color: '#FFFFFF' },
                    ]}
                  >
                    {isRecordingAudio
                      ? `Kaydı Bitir (${formatAudioSeconds(recordingSec)})`
                      : 'Mikrofonla Kaydet'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.pickPhotoBtn, { flex: 1, marginBottom: 0 }]}
                  onPress={handlePickAudioFile}
                  disabled={isRecordingAudio}
                >
                  <Ionicons
                    name="folder-open-outline"
                    size={16}
                    color={colors.burgundy}
                  />
                  <Text style={styles.pickPhotoBtnText}>
                    Ses Dosyası Seç
                  </Text>
                </TouchableOpacity>
              </View>

              {(pickedAudioUri || musicEmbed || pickedSongCover) && (
                <View style={{ alignItems: 'center', marginBottom: 12 }}>
                  <CassettePlayer
                    title={
                      songTitle.trim() ||
                      (musicEmbed ? `${musicEmbed.label} Şarkısı` : 'Seçilen Şarkı')
                    }
                    duration={pickedAudioDuration}
                    author={userName}
                    audioUri={pickedAudioUri}
                    embedUrl={musicEmbed?.embedUrl}
                    externalUrl={musicEmbed?.externalUrl}
                    platform={musicEmbed?.platform}
                    coverUrl={pickedSongCover}
                  />
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 4,
                    }}
                    onPress={() => {
                      setPickedAudioUri(null);
                      setPickedAudioDuration('00:15');
                      setPickedSongCover(null);
                      setMusicEmbed(null);
                      setSongTitle('');
                      setSongSearchQuery('');
                    }}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.burgundy} />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: colors.burgundy,
                      }}
                    >
                      Şarkıyı Kaldır
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {voiceAudioUri && (
                <View style={{ alignItems: 'center', marginBottom: 12 }}>
                  <CassettePlayer
                    title={cassetteTitle.trim() || 'Sesli Anı Kaydı'}
                    duration={voiceAudioDuration}
                    author={userName}
                    audioUri={voiceAudioUri}
                  />
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 4,
                    }}
                    onPress={() => {
                      setVoiceAudioUri(null);
                      setVoiceAudioDuration('00:15');
                      setCassetteTitle('');
                    }}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.burgundy} />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: colors.burgundy,
                      }}
                    >
                      Ses Kaydını Sil
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.inputLabel}>Ses Kaydı Başlığı (İsteğe Bağlı)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Ses kaydına bir isim ver..."
                placeholderTextColor="#998"
                value={cassetteTitle}
                onChangeText={setCassetteTitle}
              />
            </View>
          )}

          {memoryType === 'postit' && (
            <View style={styles.memoryFormBox}>
              <Text style={styles.inputLabel}>Post-it Notun</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Notunu buraya yaz..."
                placeholderTextColor="#998"
                value={postItContent}
                onChangeText={setPostItContent}
                multiline
                numberOfLines={3}
              />
              <Text style={styles.inputLabel}>Kağıt Rengi:</Text>
              <View style={styles.tapeColorsRow}>
                {[
                  { name: 'Sarı', color: '#FFF6D1' },
                  { name: 'Pembe', color: '#FCE4EC' },
                  { name: 'Mavi', color: '#E1F5FE' },
                  { name: 'Yeşil', color: '#E8F5E9' },
                ].map((c) => (
                  <TouchableOpacity
                    key={c.name}
                    style={[
                      styles.tapeColorItem,
                      { backgroundColor: c.color },
                      postItColor === c.color && styles.tapeColorItemActive,
                    ]}
                    onPress={() => setPostItColor(c.color)}
                  >
                    <Text style={styles.tapeItemText}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>

        {formError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color="#8B1E1E" />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        {/* 4. MÜHÜRLE BUTONU */}
        <TouchableOpacity
          style={[styles.sealButton, isSubmitting && { opacity: 0.7 }]}
          onPress={handleSealCapsule}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="lock-closed" size={16} color={colors.goldStar} />
          )}
          <Text style={styles.sealButtonText}>
            {isSubmitting
              ? 'Kaydediliyor...'
              : destination === 'self'
              ? 'Gelecekteki Kendime Mühürle'
              : 'Mühürle ve Arkadaşlarıma Gönder'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      <CameraCaptureModal
        visible={showCameraModal}
        onCapture={(dataUrl) => setPickedImages((prev) => [...prev, dataUrl])}
        onClose={() => setShowCameraModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: 16,
  },
  previewBanner: {
    backgroundColor: colors.burgundyDark,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
  },
  previewLabel: {
    color: colors.parchment,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  previewBadge: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: colors.burgundy,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#E5A3A3',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#8B1E1E',
  },
  cardSection: {
    backgroundColor: colors.cardBg,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  destRow: {
    flexDirection: 'row',
    gap: 10,
  },
  destCard: {
    flex: 1,
    backgroundColor: colors.parchment,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  destCardActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  destTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 6,
  },
  destTitleActive: {
    color: '#FFFFFF',
  },
  destSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  destSubActive: {
    color: '#F5E6E8',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: colors.parchment,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  switchTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  switchTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  switchSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 14,
  },
  groupAddArea: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  addFriendRow: {
    flexDirection: 'row',
    gap: 8,
  },
  friendInput: {
    flex: 1,
  },
  addFriendBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 74,
  },
  addFriendBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  friendErrorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8B1E1E',
    marginTop: 6,
  },
  friendChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  friendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EBE2D4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  friendChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  lockBox: {
    backgroundColor: colors.parchment,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    marginTop: 10,
  },
  lockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  lockDetails: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E6D9C6',
  },
  presetLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  presetPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  presetPillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  presetPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  presetPillTextActive: {
    color: '#FFF',
  },
  memoryTypeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  memoryTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  memoryTypeBtnActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  memoryTypeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  memoryTypeBtnTextActive: {
    color: '#FFF',
  },
  memoryFormBox: {
    marginTop: 6,
  },
  pickPhotoBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.parchment,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.burgundy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  pickPhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.burgundy,
  },
  pickedPreviewWrap: {
    alignItems: 'center',
    marginVertical: 8,
  },
  multiPhotosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 8,
  },
  multiPhotoItem: {
    position: 'relative',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  pickedPreviewImg: {
    width: 96,
    height: 96,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.cardBorder,
  },
  tapeColorsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  tapeColorItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  tapeColorItemActive: {
    borderWidth: 2,
    borderColor: colors.burgundy,
  },
  tapeItemText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#333',
  },
  sealButton: {
    backgroundColor: colors.burgundy,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.goldStar,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
    marginTop: 8,
  },
  sealButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  selectedDateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFDF9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
  },
  selectedDateBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  locModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  locModePill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
  },
  locModePillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  locModeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  locModeTextActive: {
    color: '#FFFFFF',
  },
  perUserPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  perUserPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  perUserPillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  perUserPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  perUserPillTextActive: {
    color: '#FFFFFF',
  },
  videoSelectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#B5DFB9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  videoSelectedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#215C32',
  },
  addedSummaryBox: {
    backgroundColor: '#F6E6E7',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5B8BE',
    padding: 10,
    marginBottom: 10,
  },
  addedSummaryTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 6,
  },
  addedChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  addedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  addedChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
});
