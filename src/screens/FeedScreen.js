import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import GinghamHeader from '../components/GinghamHeader';
import CapsuleCard from '../components/CapsuleCard';
import CapsuleGridTile from '../components/CapsuleGridTile';

const VIEW_MODE_KEY = '@timecapsule_view_mode_v1';
const VIEW_OPTIONS = [
  { cols: 1, icon: 'square-outline' },
  { cols: 2, icon: 'grid-outline' },
  { cols: 3, icon: 'apps-outline' },
];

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
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'self' | 'friends'
  const [columns, setColumns] = useState(2);

  useEffect(() => {
    AsyncStorage.getItem(VIEW_MODE_KEY)
      .then((v) => {
        const n = Number(v);
        if ([1, 2, 3].includes(n)) setColumns(n);
      })
      .catch(() => {});
  }, []);

  const changeColumns = (n) => {
    setColumns(n);
    AsyncStorage.setItem(VIEW_MODE_KEY, String(n)).catch(() => {});
  };

  const filteredCapsules = useMemo(() => {
    if (filterMode === 'self') {
      return capsules.filter(
        (c) => c.visibility === 'self' || c.visibility === 'self_public' || !c.isGroup
      );
    }
    if (filterMode === 'friends') {
      return capsules.filter((c) => c.isGroup);
    }
    return capsules;
  }, [capsules, filterMode]);

  // Galeri düzeninde son satır eşit genişlikte kalsın diye boş dolgu kutuları ekle
  const gridData = useMemo(() => {
    if (columns === 1 || filteredCapsules.length === 0) return filteredCapsules;
    const remainder = filteredCapsules.length % columns;
    if (remainder === 0) return filteredCapsules;
    const fillers = Array.from({ length: columns - remainder }).map((_, i) => ({
      id: `__filler_${i}`,
      __filler: true,
    }));
    return [...filteredCapsules, ...fillers];
  }, [filteredCapsules, columns]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.burgundyDark} />

      <GinghamHeader
        title="Kapsüllerim"
        subtitle="Gelecekteki Kendine ve Sevdiklerine"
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

      {/* Kişisel / Ortak Filtre Çubuğu + Görünüm Seçici */}
      <View style={styles.filterBar}>
        <View style={styles.filterPillsRow}>
          {[
            { id: 'all', label: 'Tümü' },
            { id: 'self', label: 'Kendime' },
            { id: 'friends', label: 'Arkadaşlarla' },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilterMode(tab.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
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

      {/* Kişisel & Ortak Zaman Kapsülleri Listesi (Liste veya Galeri Düzeni) */}
      <FlatList
        key={`cols-${columns}`}
        data={gridData}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          if (item.__filler) {
            return <View style={{ flex: 1, margin: columns >= 3 ? 3 : 5 }} />;
          }
          if (columns === 1) {
            return (
              <CapsuleCard
                capsule={item}
                currentUser={currentUser}
                onPressCard={() => onSelectCapsule && onSelectCapsule(item)}
                onPressAuthor={onPressAuthor}
                onUnlockSuccess={onUnlockCapsule}
                onDelete={onDeleteCapsule}
              />
            );
          }
          return (
            <CapsuleGridTile
              capsule={item}
              columns={columns}
              onPress={() => onSelectCapsule && onSelectCapsule(item)}
            />
          );
        }}
        contentContainerStyle={columns === 1 ? styles.listContent : styles.gridContent}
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

            <Text style={styles.emptyTitle}>Zaman Kapsüllerin Boş</Text>

            <Text style={styles.emptySub}>
              Gelecekteki kendine mektuplar bırakabilir ya da yakın arkadaşlarınla ortak kapsüller mühürleyebilirsin.
            </Text>

            {onNavigateToCreate && (
              <TouchableOpacity
                style={styles.emptyCtaBtn}
                onPress={onNavigateToCreate}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
                <Text style={styles.emptyCtaText}>Kendine İlk Kapsülü Mühürle</Text>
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
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 1,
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
  gridContent: {
    paddingHorizontal: 7,
    paddingTop: 4,
    paddingBottom: 110,
  },
  filterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFDF8',
    borderWidth: 1,
    borderColor: '#E8D9C5',
  },
  filterPillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundy,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
});
