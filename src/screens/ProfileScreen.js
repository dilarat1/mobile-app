import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  ActivityIndicator,
  Modal,
  Platform,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';
import { toPersistentImageUri } from '../utils/mediaUtils';
import { PRESET_AVATARS } from '../constants/avatars';
import GinghamHeader from '../components/GinghamHeader';
import CapsuleGridTile from '../components/CapsuleGridTile';
import CapsuleCard from '../components/CapsuleCard';

const VIEW_OPTIONS = [
  { cols: 1, icon: 'square-outline' },
  { cols: 2, icon: 'grid-outline' },
  { cols: 3, icon: 'apps-outline' },
];

export default function ProfileScreen({
  currentUser,
  capsules = [],
  friendsCount = 0,
  onSelectCapsule,
  onNavigateToFriends,
  onNavigateToCreate,
  onUserUpdated,
  onLogout,
}) {
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [archiveFilter, setArchiveFilter] = useState('all'); // 'all' | 'locked' | 'unlocked'
  const [columns, setColumns] = useState(2);

  useEffect(() => {
    AsyncStorage.getItem('@timecapsule_view_mode_v1')
      .then((v) => {
        const n = Number(v);
        if ([1, 2, 3].includes(n)) setColumns(n);
      })
      .catch(() => {});
  }, []);

  const changeColumns = (n) => {
    setColumns(n);
    AsyncStorage.setItem('@timecapsule_view_mode_v1', String(n)).catch(() => {});
  };

  const [isEditingBio, setIsEditingBio] = useState(false);
  const [nameInput, setNameInput] = useState(currentUser?.name || '');
  const [bioInput, setBioInput] = useState(currentUser?.bio || '');
  const [isSavingBio, setIsSavingBio] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);

  const [usernameInput, setUsernameInput] = useState(currentUser?.username || '');
  const [isEditingUsername, setIsEditingUsername] = useState(!currentUser?.username);
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  const [phoneInput, setPhoneInput] = useState(
    currentUser?.phoneDisplay || currentUser?.phone || ''
  );
  const [isEditingPhone, setIsEditingPhone] = useState(!currentUser?.phone);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setNameInput(currentUser?.name || '');
    setBioInput(currentUser?.bio || '');
  }, [currentUser?.name, currentUser?.bio]);

  useEffect(() => {
    setUsernameInput(currentUser?.username || '');
    setIsEditingUsername(!currentUser?.username);
  }, [currentUser?.username]);

  useEffect(() => {
    setPhoneInput(currentUser?.phoneDisplay || currentUser?.phone || '');
    setIsEditingPhone(!currentUser?.phone);
  }, [currentUser?.phone, currentUser?.phoneDisplay]);

  const userCapsules = capsules.filter(
    (c) =>
      c.visibility !== 'inbox' &&
      (c.author?.id === currentUser?.id || c.author?.name === currentUser?.name)
  );
  const unlockedCount = userCapsules.filter((c) => c.isUnlocked).length;
  const lockedCount = userCapsules.length - unlockedCount;

  const filteredArchive = userCapsules.filter((c) => {
    if (archiveFilter === 'locked') return !c.isUnlocked;
    if (archiveFilter === 'unlocked') return c.isUnlocked;
    return true;
  });

  const handleSaveProfileDetails = async () => {
    setFeedback({ type: '', text: '' });
    setIsSavingBio(true);
    try {
      const res = await storageService.updateProfileDetails(currentUser, {
        name: nameInput,
        bio: bioInput,
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Profil güncellenemedi.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setIsEditingBio(false);
      setFeedback({ type: 'success', text: 'Profil bilgilerin güncellendi.' });
    } finally {
      setIsSavingBio(false);
    }
  };

  const handlePickAvatar = async () => {
    setFeedback({ type: '', text: '' });
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setFeedback({ type: 'error', text: 'Fotoğraf seçmek için galeri izni gerekiyor.' });
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });
      if (result.canceled || !result.assets?.[0]) return;

      setIsSavingAvatar(true);
      const persistentUri = await toPersistentImageUri(result.assets[0]);
      if (!persistentUri) {
        setFeedback({ type: 'error', text: 'Fotoğraf işlenemedi.' });
        return;
      }
      const res = await storageService.updateProfileAvatar(currentUser, persistentUri);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Fotoğraf kaydedilemedi.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setFeedback({ type: 'success', text: 'Profil fotoğrafın güncellendi!' });
    } catch (e) {
      setFeedback({ type: 'error', text: 'Fotoğraf seçilemedi: ' + (e?.message || '') });
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleSaveUsername = async () => {
    setFeedback({ type: '', text: '' });
    if (!usernameInput.trim()) {
      setFeedback({ type: 'error', text: 'Lütfen bir kullanıcı adı yaz.' });
      return;
    }

    setIsSavingUsername(true);
    try {
      const res = await storageService.updateUsername(currentUser, usernameInput);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Kullanıcı adı kaydedilemedi.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setIsEditingUsername(false);
      setFeedback({
        type: 'success',
        text: `Kullanıcı adın @${res.user.username} olarak kaydedildi.`,
      });
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleLinkPhone = async () => {
    setFeedback({ type: '', text: '' });
    if (!phoneInput.trim()) {
      setFeedback({ type: 'error', text: 'Lütfen telefon numaranı yaz.' });
      return;
    }

    setIsSaving(true);
    try {
      const res = await storageService.linkPhoneToAccount(currentUser, phoneInput);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Numara doğrulanamadı.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setIsEditingPhone(false);
      setFeedback({
        type: 'success',
        text: 'Telefon numaran doğrulandı ve hesabına kaydedildi.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const needsAttention = !currentUser?.username || !currentUser?.phone;

  return (
    <View style={styles.container}>
      <GinghamHeader
        title="Profilim"
        subtitle="Kapsül Arşivin & Anıların"
        rightAction={
          <TouchableOpacity
            style={{ padding: 4, position: 'relative' }}
            onPress={() => setShowSettingsModal(true)}
            activeOpacity={0.75}
          >
            <Ionicons name="settings-outline" size={20} color={colors.burgundyDark} />
            {needsAttention && (
              <View
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: '#C62828',
                }}
              />
            )}
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Kullanıcı Özet Kartı */}
        <View style={styles.profileCard}>
          <View style={styles.topTape} />

          <TouchableOpacity
            style={styles.editBioBtn}
            onPress={() => {
              setIsEditingBio(!isEditingBio);
              setFeedback({ type: '', text: '' });
            }}
          >
            <Ionicons
              name={isEditingBio ? 'close' : 'create-outline'}
              size={15}
              color={colors.burgundy}
            />
            <Text style={styles.editBioBtnText}>
              {isEditingBio ? 'Kapat' : 'Düzenle'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePickAvatar}
            disabled={isSavingAvatar}
            activeOpacity={0.85}
            style={{ position: 'relative', marginBottom: 8 }}
          >
            <Image
              source={{
                uri:
                  currentUser?.avatar ||
                  'https://ui-avatars.com/api/?name=' +
                    encodeURIComponent(currentUser?.name || 'User') +
                    '&background=731C28&color=FAF7F2',
              }}
              style={[styles.avatar, { marginBottom: 0 }]}
            />
            <View style={styles.avatarCamBadge}>
              {isSavingAvatar ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="camera" size={13} color="#FFF" />
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.userName}>{currentUser?.name || 'Kullanıcı'}</Text>
          <Text style={styles.userHandle}>
            {currentUser?.username ? `@${currentUser.username}` : '@kullaniciadi_belirlenmedi'}
          </Text>
          <Text style={styles.userBio}>
            {currentUser?.bio
              ? currentUser.bio
              : 'Zaman kapsülleriyle anılarını mühürleyen TimeCapsule üyesi'}
          </Text>

          {/* Hesap Doğrulama & Gizlilik Durumu Rozetleri */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: currentUser?.phone ? '#EAF5EC' : '#FFF4E2',
                borderWidth: 1,
                borderColor: currentUser?.phone ? '#B8DEC0' : '#EED1A2',
              }}
            >
              <Ionicons
                name={currentUser?.phone ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                size={12}
                color={currentUser?.phone ? '#215C32' : '#9C5C14'}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '700',
                  color: currentUser?.phone ? '#215C32' : '#9C5C14',
                }}
              >
                {currentUser?.phone ? 'Doğrulanmış Hesap' : 'Doğrulanmamış Hesap'}
              </Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: '#F6EFE4',
                borderWidth: 1,
                borderColor: '#E8D9C5',
              }}
            >
              <Ionicons
                name={currentUser?.isPrivateAccount ? 'lock-closed-outline' : 'globe-outline'}
                size={12}
                color={colors.burgundy}
              />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.burgundy }}>
                {currentUser?.isPrivateAccount ? 'Gizli Hesap' : 'Açık Hesap'}
              </Text>
            </View>
          </View>

          {/* Ad Soyad, Fotoğraf & Bio Düzenleme Formu */}
          {isEditingBio && (
            <View style={styles.bioEditBox}>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 9,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: colors.burgundy,
                    backgroundColor: '#FFFDF8',
                  }}
                  onPress={handlePickAvatar}
                  disabled={isSavingAvatar}
                >
                  <Ionicons name="camera-outline" size={16} color={colors.burgundy} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.burgundy }}>
                    {isSavingAvatar ? 'Yükleniyor...' : 'Profil Fotoğrafı Seç'}
                  </Text>
                </TouchableOpacity>
                {currentUser?.avatar && !String(currentUser.avatar).includes('ui-avatars.com') && (
                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 10,
                      justifyContent: 'center',
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: '#E8D9C5',
                      backgroundColor: '#FFF',
                    }}
                    onPress={async () => {
                      const res = await storageService.updateProfileAvatar(currentUser, '');
                      if (res.ok && onUserUpdated) {
                        onUserUpdated(res.user);
                        setFeedback({ type: 'success', text: 'Profil fotoğrafı kaldırıldı.' });
                      }
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.burgundy} />
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.inputLabel}>Veya Hazır Avatar Seç</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 4, marginBottom: 8 }}
              >
                {PRESET_AVATARS.map((av) => {
                  const isSelected = currentUser?.avatar === av.uri;
                  return (
                    <TouchableOpacity
                      key={av.id}
                      onPress={async () => {
                        setIsSavingAvatar(true);
                        try {
                          const res = await storageService.updateProfileAvatar(currentUser, av.uri);
                          if (res.ok && onUserUpdated) {
                            onUserUpdated(res.user);
                            setFeedback({ type: 'success', text: `${av.label} avatarı seçildi!` });
                          }
                        } finally {
                          setIsSavingAvatar(false);
                        }
                      }}
                      style={{ alignItems: 'center', width: 52 }}
                      disabled={isSavingAvatar}
                    >
                      <Image
                        source={{ uri: av.uri }}
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 22,
                          borderWidth: isSelected ? 2.5 : 1,
                          borderColor: isSelected ? colors.burgundy : '#D8C4A8',
                          backgroundColor: '#FAF7F2',
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 10,
                          marginTop: 2,
                          fontWeight: isSelected ? '800' : '600',
                          color: isSelected ? colors.burgundy : colors.textSecondary,
                        }}
                        numberOfLines={1}
                      >
                        {av.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Ad Soyad</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Ad Soyad"
                placeholderTextColor="#998"
                value={nameInput}
                onChangeText={setNameInput}
              />
              <Text style={styles.inputLabel}>Kısa Biyografi</Text>
              <TextInput
                style={[styles.textInput, { minHeight: 54, textAlignVertical: 'top' }]}
                placeholder="Kendinden veya anılarından kısaca bahset..."
                placeholderTextColor="#998"
                multiline
                maxLength={140}
                value={bioInput}
                onChangeText={setBioInput}
              />
              <TouchableOpacity
                style={styles.savePhoneBtn}
                onPress={handleSaveProfileDetails}
                disabled={isSavingBio}
              >
                {isSavingBio ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.savePhoneBtnText}>Profili Kaydet</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* İstatistik Satırı */}
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => setArchiveFilter('all')}
            >
              <Text style={styles.statValue}>{userCapsules.length}</Text>
              <Text style={styles.statLabel}>Kapsül</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => setArchiveFilter('locked')}
            >
              <Text style={styles.statValue}>{lockedCount}</Text>
              <Text style={styles.statLabel}>Mühürlü</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => setArchiveFilter('unlocked')}
            >
              <Text style={styles.statValue}>{unlockedCount}</Text>
              <Text style={styles.statLabel}>Açılmış</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => onNavigateToFriends && onNavigateToFriends()}
            >
              <Text style={styles.statValue}>{friendsCount}</Text>
              <Text style={styles.statLabel}>Arkadaş</Text>
            </TouchableOpacity>
          </View>
        </View>

        {feedback.text && !showSettingsModal ? (
          <View
            style={[
              styles.feedbackBox,
              feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
              { marginBottom: 12 },
            ]}
          >
            <Ionicons
              name={feedback.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
              size={15}
              color={feedback.type === 'success' ? '#215C32' : colors.burgundy}
            />
            <Text
              style={[
                styles.feedbackText,
                { color: feedback.type === 'success' ? '#215C32' : colors.burgundyDark },
              ]}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        {/* KAPSÜL ARŞİVİ BAŞLIĞI + GÖRÜNÜM SEÇİCİ */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="images-outline" size={16} color={colors.burgundyDark} />
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.burgundyDark }}>
              Kapsül Arşivim ({userCapsules.length})
            </Text>
          </View>
          <View style={styles.viewToggle}>
            {VIEW_OPTIONS.map((opt) => {
              const active = columns === opt.cols;
              return (
                <TouchableOpacity
                  key={opt.cols}
                  style={[styles.viewBtn, active && styles.viewBtnActive]}
                  onPress={() => changeColumns(opt.cols)}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={14}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View>
            <View style={styles.filterPillsRow}>
              {[
                { id: 'all', label: `Tümü (${userCapsules.length})` },
                { id: 'locked', label: `Mühürlü (${lockedCount})` },
                { id: 'unlocked', label: `Açılmış (${unlockedCount})` },
              ].map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[
                    styles.filterPill,
                    archiveFilter === f.id && styles.filterPillActive,
                  ]}
                  onPress={() => setArchiveFilter(f.id)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      archiveFilter === f.id && styles.filterPillTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {filteredArchive.length === 0 ? (
              <View style={styles.emptyArchiveCard}>
                <Ionicons name="albums-outline" size={32} color={colors.burgundy} />
                <Text style={styles.emptyTitle}>Bu Kategoride Kapsül Yok</Text>
                <Text style={styles.emptySub}>
                  Oluştur sekmesinden fotoğraf, ses ve notlarla yeni bir zaman kapsülü mühürleyebilirsin.
                </Text>
                {onNavigateToCreate && (
                  <TouchableOpacity
                    style={styles.emptyCtaBtn}
                    onPress={onNavigateToCreate}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#FFF" />
                    <Text style={styles.emptyCtaText}>Yeni Kapsül Oluştur</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : columns === 1 ? (
              <View style={{ marginHorizontal: -16 }}>
                {filteredArchive.map((cap) => (
                  <CapsuleCard
                    key={cap.id}
                    capsule={cap}
                    currentUser={currentUser}
                    onPressCard={() => onSelectCapsule && onSelectCapsule(cap)}
                  />
                ))}
              </View>
            ) : (
              <View style={[styles.archiveGrid, { marginHorizontal: columns >= 3 ? -3 : -5 }]}>
                {filteredArchive.map((cap) => (
                  <View
                    key={cap.id}
                    style={{ width: columns === 3 ? '33.333%' : '50%' }}
                  >
                    <CapsuleGridTile
                      capsule={cap}
                      columns={columns}
                      onPress={() => onSelectCapsule && onSelectCapsule(cap)}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
      </ScrollView>

      {/* HESAP AYARLARI MODALI (Sağ üst dişli ikonundan açılır) */}
      {showSettingsModal && (() => {
        const settingsBody = (
          <View style={styles.container}>
            <View
              style={{
                backgroundColor: colors.burgundyDark,
                paddingTop: 48,
                paddingBottom: 14,
                paddingHorizontal: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <TouchableOpacity
                style={{
                  backgroundColor: colors.parchment,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 12,
                }}
                onPress={() => setShowSettingsModal(false)}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.burgundyDark }}>
                  ← Kapat
                </Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#FFFFFF' }}>
                Hesap Ayarları
              </Text>
              <View style={{ width: 64 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {feedback.text ? (
                <View
                  style={[
                    styles.feedbackBox,
                    feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                    { marginBottom: 12 },
                  ]}
                >
                  <Ionicons
                    name={feedback.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                    size={15}
                    color={feedback.type === 'success' ? '#215C32' : colors.burgundy}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: feedback.type === 'success' ? '#215C32' : colors.burgundyDark },
                    ]}
                  >
                    {feedback.text}
                  </Text>
                </View>
              ) : null}

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.burgundy} />
                  <Text style={styles.sectionTitle}>Hesap Gizliliği</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textPrimary }}>
                      {currentUser?.isPrivateAccount ? 'Gizli Hesap' : 'Açık Hesap'}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, lineHeight: 16 }}>
                      {currentUser?.isPrivateAccount
                        ? 'Profilindeki açık kapsülleri yalnızca onayladığın arkadaşların görebilir.'
                        : 'Profiline giren diğer kullanıcılar herkese açık kapsüllerini görebilir.'}
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(currentUser?.isPrivateAccount)}
                    onValueChange={async (val) => {
                      const res = await storageService.updateAccountPrivacy(currentUser, val);
                      if (res.ok && onUserUpdated) {
                        onUserUpdated(res.user);
                        setFeedback({
                          type: 'success',
                          text: val ? 'Hesabın Gizli Hesap olarak ayarlandı.' : 'Hesabın Açık Hesap olarak ayarlandı.',
                        });
                      } else if (!res.ok) {
                        setFeedback({ type: 'error', text: res.error || 'Gizlilik güncellenemedi.' });
                      }
                    }}
                    trackColor={{ false: '#D4C6B6', true: colors.burgundy }}
                    thumbColor={currentUser?.isPrivateAccount ? colors.parchment : '#F4F3F4'}
                  />
                </View>
              </View>

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={colors.burgundy} />
                  <Text style={styles.sectionTitle}>Hesap Doğrulama (Kullanıcı Adı & İletişim)</Text>
                </View>
                <Text style={styles.sectionSub}>
                  Arkadaşların seni yalnızca kullanıcı adınla görür; e-posta ve telefon numaran gizli kalır.
                </Text>

                {/* Kullanıcı Adı satırı */}
                <View style={styles.infoRow}>
                  <View style={styles.infoLeft}>
                    <Ionicons name="at-outline" size={16} color={colors.burgundy} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoLabel}>Kullanıcı Adı</Text>
                      <Text style={styles.infoValue}>
                        {currentUser?.username ? `@${currentUser.username}` : 'Henüz belirlenmedi'}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.changeBtn}
                    onPress={() => {
                      setIsEditingUsername(!isEditingUsername);
                      setFeedback({ type: '', text: '' });
                    }}
                  >
                    <Text style={styles.changeBtnText}>
                      {isEditingUsername ? 'Vazgeç' : currentUser?.username ? 'Güncelle' : 'Belirle'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {isEditingUsername && (
                  <View style={[styles.phoneForm, { marginBottom: 10 }]}>
                    <Text style={styles.inputLabel}>Kullanıcı Adın (@ olmadan)</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Örn: ayşetoretto"
                      placeholderTextColor="#998"
                      autoCapitalize="none"
                      value={usernameInput}
                      onChangeText={setUsernameInput}
                    />
                    <TouchableOpacity
                      style={styles.savePhoneBtn}
                      onPress={handleSaveUsername}
                      disabled={isSavingUsername}
                      activeOpacity={0.85}
                    >
                      {isSavingUsername ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="at-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.savePhoneBtnText}>Kullanıcı Adını Kaydet</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {/* E-posta satırı */}
                <View style={styles.infoRow}>
                  <View style={styles.infoLeft}>
                    <Ionicons name="mail-outline" size={16} color={colors.burgundy} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoLabel}>E-posta Adresi</Text>
                      <Text style={styles.infoValue}>{currentUser?.email || 'Kayıtlı değil'}</Text>
                    </View>
                  </View>
                  <View style={styles.badgeSuccess}>
                    <Ionicons name="checkmark-circle" size={13} color="#215C32" />
                    <Text style={styles.badgeSuccessText}>Doğrulandı</Text>
                  </View>
                </View>

                {/* Telefon satırı */}
                <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <View style={styles.infoLeft}>
                    <Ionicons name="call-outline" size={16} color={colors.burgundy} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoLabel}>Telefon Numarası</Text>
                      <Text style={styles.infoValue}>
                        {currentUser?.phoneDisplay || currentUser?.phone || 'Henüz doğrulanmadı'}
                      </Text>
                    </View>
                  </View>
                  {currentUser?.phone ? (
                    <TouchableOpacity
                      style={styles.changeBtn}
                      onPress={() => {
                        setIsEditingPhone(!isEditingPhone);
                        setFeedback({ type: '', text: '' });
                      }}
                    >
                      <Text style={styles.changeBtnText}>
                        {isEditingPhone ? 'Vazgeç' : 'Güncelle'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.badgeWarn}>
                      <Ionicons name="alert-circle" size={13} color={colors.burgundy} />
                      <Text style={styles.badgeWarnText}>Doğrulanmadı</Text>
                    </View>
                  )}
                </View>

                {/* Telefon Doğrulama Formu */}
                {isEditingPhone && (
                  <View style={styles.phoneForm}>
                    <Text style={styles.inputLabel}>Telefon Numaran</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Örn: 0532 123 45 67"
                      placeholderTextColor="#998"
                      keyboardType="phone-pad"
                      value={phoneInput}
                      onChangeText={setPhoneInput}
                    />
                    <TouchableOpacity
                      style={styles.savePhoneBtn}
                      onPress={handleLinkPhone}
                      disabled={isSaving}
                      activeOpacity={0.85}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="shield-checkmark-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.savePhoneBtnText}>
                            {currentUser?.phone ? 'Numarayı Güncelle' : 'Telefon Numarasını Doğrula'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Çıkış Yap Butonu */}
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={() => {
                  setShowSettingsModal(false);
                  onLogout && onLogout();
                }}
                activeOpacity={0.85}
              >
                <Ionicons name="log-out-outline" size={17} color={colors.burgundyDark} />
                <Text style={styles.logoutBtnText}>Oturumu Kapat</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        );

        if (Platform.OS === 'web') {
          return <View style={[StyleSheet.absoluteFill, { zIndex: 995 }]}>{settingsBody}</View>;
        }
        return (
          <Modal visible={showSettingsModal} animationType="slide" transparent={false}>
            {settingsBody}
          </Modal>
        );
      })()}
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
    paddingBottom: 40,
  },
  profileCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 18,
    alignItems: 'center',
    position: 'relative',
    marginBottom: 12,
  },
  topTape: {
    position: 'absolute',
    top: -8,
    width: 66,
    height: 16,
    backgroundColor: colors.washiKraft,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  editBioBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  editBioBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundy,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: colors.burgundy,
    marginTop: 6,
    marginBottom: 8,
  },
  avatarCamBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.burgundy,
    borderWidth: 2,
    borderColor: '#FFFDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  userHandle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.burgundy,
    marginTop: 2,
  },
  userBio: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 10,
    lineHeight: 16,
  },
  bioEditBox: {
    width: '100%',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.burgundy,
  },
  statLabel: {
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: '#E5DBC9',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.cardBg,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
  },
  segmentBtnActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  filterPillActive: {
    backgroundColor: colors.burgundyDark,
    borderColor: colors.burgundyDark,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: '#FFFDF8',
    borderWidth: 1,
    borderColor: '#E8D9C5',
    borderRadius: 14,
    padding: 2,
    gap: 2,
  },
  viewBtn: {
    width: 26,
    height: 24,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewBtnActive: {
    backgroundColor: colors.burgundy,
  },
  archiveGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  archiveCard: {
    width: '48%',
    backgroundColor: colors.cardBg,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    overflow: 'hidden',
    position: 'relative',
  },
  archiveCover: {
    width: '100%',
    height: 115,
    backgroundColor: '#EAD9C0',
  },
  archiveBadgeRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  archiveStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  archiveStatusText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  privateTag: {
    backgroundColor: colors.burgundy,
    padding: 4,
    borderRadius: 8,
  },
  archiveBody: {
    padding: 9,
  },
  archiveTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  archiveDate: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  emptyArchiveCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 26,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 8,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 12,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyCtaText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 16,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  sectionSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 16,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE7DA',
    gap: 8,
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  infoLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 1,
  },
  badgeSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#B5DFB9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeSuccessText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#215C32',
  },
  badgeWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDECEE',
    borderWidth: 1,
    borderColor: '#E5B8BE',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeWarnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.burgundy,
  },
  changeBtn: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  changeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  phoneForm: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.burgundyDark,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#FFFDF9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  savePhoneBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  savePhoneBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#EDF7EE',
    borderColor: '#B5DFB9',
  },
  feedbackError: {
    backgroundColor: '#FDECEE',
    borderColor: '#E5B8BE',
  },
  feedbackText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  logoutBtn: {
    backgroundColor: colors.parchment,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
});
