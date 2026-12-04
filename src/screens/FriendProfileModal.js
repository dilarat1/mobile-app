import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import CapsuleCard from '../components/CapsuleCard';

export default function FriendProfileModal({
  visible,
  friend,
  capsules = [],
  currentUser,
  onClose,
  onSelectCapsule,
  onUnlockCapsule,
  onDeleteCapsule,
}) {
  if (!friend) return null;

  // Arkadaşın yalnızca Ana Akış'ta paylaştığı veya kullanıcının ortak olduğu kapsülleri göster
  const visibleCapsules = capsules.filter((c) => {
    const isByFriend =
      (c.author?.id && friend.id && c.author.id === friend.id) ||
      (c.author?.name && friend.name && c.author.name === friend.name);
    if (!isByFriend) return false;
    if (c.visibility !== 'inbox') return true;
    const isCollab =
      Array.isArray(c.collaboratorIds) &&
      currentUser?.id &&
      c.collaboratorIds.includes(currentUser.id);
    return isCollab || friend.id === currentUser?.id;
  });

  const unlockedCount = visibleCapsules.filter((c) => c.isUnlocked).length;
  const lockedCount = visibleCapsules.length - unlockedCount;

  const body = (
    <View style={styles.container}>
      {/* Üst Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={onClose}>
          <Text style={styles.backButtonText}>← Geri Dön</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {friend.username ? `@${friend.username}` : friend.name}
        </Text>
        <View style={{ width: 70 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profil Özet Kartı (E-posta ve Telefon Gizli) */}
        <View style={styles.profileCard}>
          <View style={styles.topTape} />
          <Image
            source={{
              uri:
                friend.avatar ||
                'https://ui-avatars.com/api/?name=' +
                  encodeURIComponent(friend.name || 'User') +
                  '&background=731C28&color=FAF7F2',
            }}
            style={styles.avatar}
          />
          <Text style={styles.userName}>{friend.name || 'Kullanıcı'}</Text>
          {friend.username ? (
            <Text style={styles.userHandle}>@{friend.username}</Text>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{visibleCapsules.length}</Text>
              <Text style={styles.statLabel}>Paylaşılan Kapsül</Text>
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

        {/* Arkadaşın Kapsül Akışı */}
        <Text style={styles.sectionHeading}>
          {friend.name?.split(' ')[0]}'ın Kapsülleri
        </Text>

        {visibleCapsules.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="hourglass-outline" size={30} color={colors.burgundy} />
            <Text style={styles.emptyTitle}>Henüz Paylaşılan Kapsül Yok</Text>
            <Text style={styles.emptySub}>
              Bu kullanıcı henüz Ana Akış'ta bir zaman kapsülü paylaşmamış.
            </Text>
          </View>
        ) : (
          visibleCapsules.map((cap) => (
            <View key={cap.id} style={styles.cardWrap}>
              <CapsuleCard
                capsule={cap}
                currentUser={currentUser}
                onPressCard={() => onSelectCapsule && onSelectCapsule(cap)}
                onUnlockSuccess={onUnlockCapsule}
                onDelete={onDeleteCapsule}
              />
            </View>
          ))
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    </View>
  );

  if (Platform.OS === 'web') {
    if (!visible) return null;
    return <View style={[StyleSheet.absoluteFill, { zIndex: 990 }]}>{body}</View>;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      {body}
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
    paddingVertical: 16,
  },
  profileCard: {
    marginHorizontal: 16,
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 18,
    alignItems: 'center',
    position: 'relative',
    marginBottom: 18,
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
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: colors.burgundy,
    marginTop: 6,
    marginBottom: 10,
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
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginHorizontal: 18,
    marginBottom: 6,
  },
  cardWrap: {
    marginBottom: 4,
  },
  emptyCard: {
    marginHorizontal: 16,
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
  },
});
