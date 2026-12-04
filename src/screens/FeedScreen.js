import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import GinghamHeader from '../components/GinghamHeader';
import CapsuleCard from '../components/CapsuleCard';

export default function FeedScreen({
  capsules = [],
  currentUser,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onNavigateToCreate,
  onSelectCapsule,
  onPressAuthor,
  onUnlockCapsule,
  onDeleteCapsule,
}) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.burgundyDark} />

      <GinghamHeader
        title="TimeCapsule"
        subtitle="Anılarını Kilitle, Zamanı Gelince Aç"
        rightAction={
          onOpenNotifications ? (
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={onOpenNotifications}
              activeOpacity={0.75}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.burgundyDark} />
              {unreadNotificationsCount > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ) : null
        }
      />

      {/* Instagram Tarzı Saf Kapsül Akışı */}
      <FlatList
        data={capsules}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CapsuleCard
            capsule={item}
            currentUser={currentUser}
            onPressCard={() => onSelectCapsule && onSelectCapsule(item)}
            onPressAuthor={onPressAuthor}
            onUnlockSuccess={onUnlockCapsule}
            onDelete={onDeleteCapsule}
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <View style={styles.emptyTape} />
            <Ionicons
              name="sparkles"
              size={13}
              color={colors.goldStar}
              style={styles.emptyCornerLeft}
            />
            <Ionicons
              name="sparkles"
              size={13}
              color={colors.goldStar}
              style={styles.emptyCornerRight}
            />

            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="hourglass-outline"
                size={28}
                color={colors.burgundy}
              />
            </View>

            <Text style={styles.emptyTitle}>Akışın Henüz Boş</Text>

            <Text style={styles.emptySub}>
              Arkadaşlarınla ya da kendine özel sakladığın tüm kapsüller burada akışta görünecek.
            </Text>

            {onNavigateToCreate && (
              <TouchableOpacity
                style={styles.emptyCtaBtn}
                onPress={onNavigateToCreate}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
                <Text style={styles.emptyCtaText}>İlk Kapsülü Oluştur</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bellBtn: {
    padding: 4,
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -1,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#C62828',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 40,
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 24,
    backgroundColor: colors.cardBg,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
    elevation: 3,
  },
  emptyTape: {
    position: 'absolute',
    top: -8,
    width: 66,
    height: 16,
    backgroundColor: colors.washiKraft,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  emptyCornerLeft: {
    position: 'absolute',
    top: 14,
    left: 16,
  },
  emptyCornerRight: {
    position: 'absolute',
    top: 14,
    right: 16,
  },
  emptyIconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.parchment,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.burgundyDark,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  emptyCtaBtn: {
    marginTop: 18,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
