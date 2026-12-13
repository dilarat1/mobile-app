import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';

export default function OnboardingModal({ visible, currentUser, onCompleted }) {
  const [name, setName] = useState(currentUser?.name || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [phone, setPhone] = useState(currentUser?.phoneDisplay || currentUser?.phone || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible && currentUser) {
      setName(currentUser.name || '');
      setUsername(currentUser.username || '');
      setPhone(currentUser.phoneDisplay || currentUser.phone || '');
      setErrorMsg('');
    }
  }, [visible, currentUser]);

  const handleSave = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const res = await storageService.completeOnboarding(currentUser, {
        name,
        username,
        phone,
        skipped: false,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Bilgiler kaydedilemedi.');
        return;
      }
      if (onCompleted) onCompleted(res.user);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const res = await storageService.completeOnboarding(currentUser, {
        skipped: true,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'İşlem tamamlanamadı.');
        return;
      }
      if (onCompleted) onCompleted(res.user);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.iconCircle}>
              <Ionicons name="sparkles" size={24} color={colors.burgundy} />
            </View>
            <Text style={styles.title}>Hoş Geldin! Hesabını Tamamla</Text>
            <Text style={styles.subtitle}>
              Arkadaşlarının seni bulabilmesi ve hesabının doğrulanması için bilgilerini ekleyebilirsin.
            </Text>

            <Text style={styles.label}>Ad Soyad</Text>
            <TextInput
              style={styles.input}
              placeholder="Adın ve soyadın"
              placeholderTextColor="#998"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Kullanıcı Adı</Text>
            <TextInput
              style={styles.input}
              placeholder="@kullaniciadi"
              placeholderTextColor="#998"
              autoCapitalize="none"
              value={username}
              onChangeText={setUsername}
            />

            <Text style={styles.label}>Telefon Numarası (Hesap Doğrulama)</Text>
            <TextInput
              style={styles.input}
              placeholder="05XX XXX XX XX (İsteğe bağlı)"
              placeholderTextColor="#998"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={14} color={colors.burgundy} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleSave}
              disabled={isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Kaydet ve Devam Et</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.skipBtn}
              onPress={handleSkip}
              disabled={isSubmitting}
            >
              <Text style={styles.skipBtnText}>Şimdilik Atla</Text>
            </TouchableOpacity>

            <Text style={styles.skipNote}>
              Bu adımları atlarsan hesabına kullanıcı adın otomatik tanımlanacaktır; telefon numarası eklemediğin için hesabın "Doğrulanmamış Hesap" olarak görünür.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 14, 16, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '88%',
    backgroundColor: '#FFFDF8',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 20,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F6EFE4',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.burgundyDark,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 17,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.burgundyDark,
    marginBottom: 4,
    marginTop: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1D2BE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDECEC',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  errorText: {
    fontSize: 11.5,
    color: colors.burgundyDark,
    fontWeight: '700',
    flex: 1,
  },
  primaryBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  skipBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  skipBtnText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  skipNote: {
    fontSize: 10.5,
    color: '#8C7A73',
    textAlign: 'center',
    lineHeight: 15,
    marginTop: 2,
  },
});
