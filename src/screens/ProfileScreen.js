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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';
import GinghamHeader from '../components/GinghamHeader';

export default function ProfileScreen({
  currentUser,
  capsules = [],
  onUserUpdated,
  onLogout,
}) {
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
    setUsernameInput(currentUser?.username || '');
    setIsEditingUsername(!currentUser?.username);
  }, [currentUser?.username]);

  useEffect(() => {
    setPhoneInput(currentUser?.phoneDisplay || currentUser?.phone || '');
    setIsEditingPhone(!currentUser?.phone);
  }, [currentUser?.phone, currentUser?.phoneDisplay]);

  const userCapsules = capsules.filter(
    (c) => c.author?.id === currentUser?.id || c.author?.name === currentUser?.name
  );
  const unlockedCount = userCapsules.filter((c) => c.isUnlocked).length;
  const lockedCount = userCapsules.length - unlockedCount;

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
        text: `Kullanıcı adın @${res.user.username} olarak kaydedildi. Arkadaşların artık seni bu isimle bulabilir.`,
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
        setFeedback({ type: 'error', text: res.error || 'Numara eşlenemedi.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setIsEditingPhone(false);
      setFeedback({
        type: 'success',
        text: 'Telefon numaran doğrulandı ve hesabına kaydedildi. Artık hem e-postanla hem telefon numaranla giriş yapabilirsin.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <GinghamHeader
        title="Profilim"
        subtitle="Hesap Bilgilerin ve Kapsül Özeti"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Kullanıcı Özet Kartı */}
        <View style={styles.profileCard}>
          <View style={styles.topTape} />
          <Image
            source={{
              uri:
                currentUser?.avatar ||
                'https://ui-avatars.com/api/?name=' +
                  encodeURIComponent(currentUser?.name || 'User') +
                  '&background=731C28&color=FAF7F2',
            }}
            style={styles.avatar}
          />
          <Text style={styles.userName}>{currentUser?.name || 'Kullanıcı'}</Text>
          <Text style={[styles.userEmail, { fontWeight: '700', color: colors.burgundy }]}>
            {currentUser?.username ? `@${currentUser.username}` : '@kullaniciadi_belirlenmedi'}
          </Text>
          <Text style={styles.userEmail}>{currentUser?.email || ''}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{userCapsules.length}</Text>
              <Text style={styles.statLabel}>Toplam Kapsül</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{lockedCount}</Text>
              <Text style={styles.statLabel}>Mühürlü</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{unlockedCount}</Text>
              <Text style={styles.statLabel}>Açılmış</Text>
            </View>
          </View>
        </View>

        {/* Hesap Doğrulama Kartı (E-posta & Telefon Numarası) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.burgundy} />
            <Text style={styles.sectionTitle}>Hesap Doğrulama (Mail & Telefon)</Text>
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
                placeholder="Örn: dilaratoraman"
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

          {feedback.text ? (
            <View
              style={[
                styles.feedbackBox,
                feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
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
        </View>

        {/* Çıkış Yap Butonu */}
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={17} color={colors.burgundyDark} />
          <Text style={styles.logoutBtnText}>Oturumu Kapat</Text>
        </TouchableOpacity>
      </ScrollView>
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
    marginBottom: 14,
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
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: colors.burgundy,
    marginTop: 6,
    marginBottom: 10,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  userEmail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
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
    marginTop: 10,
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
