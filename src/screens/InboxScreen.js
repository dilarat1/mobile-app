import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import GinghamHeader from '../components/GinghamHeader';

export default function InboxScreen({
  capsules = [],
  currentUser,
  onSelectCapsule,
  onNavigateToCreate,
}) {
  const [activeTab, setActiveTab] = useState('received'); // 'received' | 'sent'

  const receivedCapsules = capsules.filter(
    (c) => c.author?.id !== currentUser?.id
  );
  const sentCapsules = capsules.filter(
    (c) => c.author?.id === currentUser?.id
  );

  const displayedCapsules =
    activeTab === 'received' ? receivedCapsules : sentCapsules;

  return (
    <View style={styles.container}>
      <GinghamHeader
        title="Kutum"
        subtitle="Yalnızca Gönderen ve Seçilen Kişilere Özel"
      />

      {/* Gizlilik Bilgi Şeridi */}
      <View style={styles.privacyBanner}>
        <Ionicons name="lock-closed" size={14} color={colors.burgundy} />
        <Text style={styles.privacyBannerText}>
          Buradaki kapsüller Ana Akış'ta görünmez; sadece gönderen ve seçilen alıcılar görebilir.
        </Text>
      </View>

      {/* İki Sekmeli Seçici (Gelenler / Gönderdiklerim) */}
      <View style={styles.tabSelector}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'received' && styles.tabItemActive]}
          onPress={() => setActiveTab('received')}
        >
          <Ionicons
            name="mail-unread-outline"
            size={14}
            color={activeTab === 'received' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabItemText,
              activeTab === 'received' && styles.tabItemTextActive,
            ]}
          >
            Gelenler ({receivedCapsules.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'sent' && styles.tabItemActive]}
          onPress={() => setActiveTab('sent')}
        >
          <Ionicons
            name="paper-plane-outline"
            size={14}
            color={activeTab === 'sent' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabItemText,
              activeTab === 'sent' && styles.tabItemTextActive,
            ]}
          >
            Gönderdiklerim ({sentCapsules.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Gizli Kapsül Kartları Listesi */}
      <FlatList
        data={displayedCapsules}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.inboxCard}
            onPress={() => onSelectCapsule && onSelectCapsule(item)}
            activeOpacity={0.8}
          >
            <View style={styles.washiTop} />

            <View style={styles.cardHeader}>
              <Image source={{ uri: item.author.avatar }} style={styles.avatar} />
              <View style={styles.authorCol}>
                <Text style={styles.authorName}>{item.author.name}</Text>
                <Text style={styles.createdDate}>{item.createdAt}</Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  item.isUnlocked ? styles.unlockedBadge : styles.lockedBadge,
                ]}
              >
                <Ionicons
                  name={item.isUnlocked ? 'lock-open-outline' : 'lock-closed-outline'}
                  size={12}
                  color={item.isUnlocked ? '#2E7D32' : colors.burgundy}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    item.isUnlocked ? styles.unlockedBadgeText : styles.lockedBadgeText,
                  ]}
                >
                  {item.isUnlocked ? 'Açıldı' : 'Mühürlü'}
                </Text>
              </View>
            </View>

            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {item.description}
            </Text>

            <View style={styles.groupInfoRow}>
              <Ionicons name="people-outline" size={14} color={colors.burgundyDark} />
              <Text style={styles.groupMembersText} numberOfLines={1}>
                {item.collaborators && item.collaborators.length > 0
                  ? item.collaborators.join(', ')
                  : 'Özel alıcı'}
              </Text>
            </View>

            <View style={styles.cardFooter}>
              <Text style={styles.footerLockText}>
                {item.locks?.time?.enabled ? item.locks.time.label : 'Zaman kilitsiz'}
                {item.locks?.location?.enabled
                  ? ` • ${item.locks.location.name.split('/')[0]}`
                  : ''}
                {item.locks?.riddle?.enabled ? ' • Şifreli' : ''}
              </Text>
              <Text style={styles.examineText}>Detay & Aç →</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="mail-open-outline" size={36} color={colors.burgundy} />
            <Text style={styles.emptyTitle}>
              {activeTab === 'received'
                ? 'Sana Gelen Gizli Kapsül Yok'
                : 'Henüz Gizli Kapsül Göndermedin'}
            </Text>
            <Text style={styles.emptySub}>
              Oluştur ekranından Yayın Yeri olarak "Mesaj Kutusu" seçip arkadaşlarına sadece onların görebileceği gizli kapsüller gönderebilirsin.
            </Text>
            {onNavigateToCreate && (
              <TouchableOpacity
                style={styles.emptyCtaBtn}
                onPress={onNavigateToCreate}
              >
                <Ionicons name="add-circle-outline" size={16} color="#FFF" />
                <Text style={styles.emptyCtaText}>Gizli Kapsül Oluştur</Text>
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
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#FFFDF6',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  privacyBannerText: {
    flex: 1,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 15,
  },
  tabSelector: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 10,
    backgroundColor: colors.parchment,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  tabItemActive: {
    backgroundColor: colors.burgundy,
  },
  tabItemText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabItemTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  inboxCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 14,
    marginBottom: 14,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  washiTop: {
    position: 'absolute',
    top: -8,
    left: '40%',
    width: 60,
    height: 15,
    backgroundColor: colors.washiRose,
    borderRadius: 2,
    opacity: 0.85,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 4,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: colors.burgundy,
  },
  authorCol: {
    flex: 1,
    marginLeft: 10,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  createdDate: {
    fontSize: 10,
    color: colors.textMuted,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  lockedBadge: {
    backgroundColor: '#F6E6E7',
    borderColor: '#E5B8BE',
  },
  unlockedBadge: {
    backgroundColor: '#E6F5E8',
    borderColor: '#B3DFB8',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  lockedBadgeText: {
    color: colors.burgundy,
  },
  unlockedBadgeText: {
    color: '#2E7D32',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
    marginBottom: 10,
  },
  groupInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.parchment,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  groupMembersText: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0EAE0',
    paddingTop: 8,
  },
  footerLockText: {
    fontSize: 10.5,
    color: colors.textMuted,
    flex: 1,
  },
  examineText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.burgundy,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 44,
    paddingHorizontal: 20,
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 10,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 14,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyCtaText: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
