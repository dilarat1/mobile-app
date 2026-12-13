import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';
import CapsuleCard from '../components/CapsuleCard';
import CapsuleGridTile from '../components/CapsuleGridTile';

const VIEW_OPTIONS = [
  { cols: 1, icon: 'square-outline' },
  { cols: 2, icon: 'grid-outline' },
  { cols: 3, icon: 'apps-outline' },
];

export default function FriendProfileModal({
  visible,
  friend,
  capsules = [],
  currentUser,
  myFriends = [],
  incomingRequests = [],
  outgoingRequests = [],
  onClose,
  onSelectCapsule,
  onUnlockCapsule,
  onDeleteCapsule,
  onSelectFriend,
}) {
  const [activeTab, setActiveTab] = useState('capsules'); // 'capsules' | 'friends'
  const [friendConnections, setFriendConnections] = useState([]);
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [columns, setColumns] = useState(2);

  useEffect(() => {
    AsyncStorage.getItem('@timecapsule_view_mode_v1')
      .then((v) => {
        const n = Number(v);
        if ([1, 2, 3].includes(n)) setColumns(n);
      })
      .catch(() => {});
  }, [visible]);

  const changeColumns = (n) => {
    setColumns(n);
    AsyncStorage.setItem('@timecapsule_view_mode_v1', String(n)).catch(() => {});
  };

  const isSelf = Boolean(friend?.id && currentUser?.id && friend.id === currentUser.id);
  const isFriendWithMe =
    isSelf || Boolean(friend?.id && myFriends.some((f) => f.id === friend.id));

  useEffect(() => {
    setActiveTab('capsules');
    setActionMsg('');
    if (!visible || !friend?.id || !isFriendWithMe) {
      setFriendConnections([]);
      return;
    }

    let isMounted = true;
    setIsLoadingFriends(true);
    storageService
      .loadFriendships(friend.id)
      .then((res) => {
        if (isMounted && res?.friends) {
          setFriendConnections(res.friends);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingFriends(false);
      });

    return () => {
      isMounted = false;
    };
  }, [visible, friend?.id, isFriendWithMe]);

  if (!friend) return null;

  // Arkadaşın yalnızca Ana Akış'ta paylaştığı veya kullanıcının ortak olduğu kapsülleri göster
  const visibleCapsules = capsules.filter((c) => {
    if (c.visibility === 'inbox' || c.visibility === 'self' || c.isPublic === false) {
      return false;
    }
    const isByFriend =
      (c.author?.id && friend.id && c.author.id === friend.id) ||
      (c.author?.name && friend.name && c.author.name === friend.name);
    return isByFriend;
  });

  const unlockedCount = visibleCapsules.filter((c) => c.isUnlocked).length;

  const getRelationStatus = (targetId) => {
    if (currentUser?.id && targetId === currentUser.id) return 'self';
    if (myFriends.some((f) => f.id === targetId)) return 'friend';
    if (outgoingRequests.some((r) => r.id === targetId)) return 'outgoing';
    if (incomingRequests.some((r) => r.id === targetId)) return 'incoming';
    return 'none';
  };

  const handleSendFriendReq = async (targetUser) => {
    setActionMsg('');
    const res = await storageService.sendFriendRequest(currentUser, targetUser);
    if (res.ok) {
      setActionMsg(`${targetUser.name} kişisine arkadaşlık isteği gönderildi.`);
    } else {
      setActionMsg(res.error || 'İstek gönderilemedi.');
    }
  };

  const mainRelation = getRelationStatus(friend.id);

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

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 12,
                backgroundColor: friend.isVerified ? '#EAF5EC' : '#FFF4E2',
                borderWidth: 1,
                borderColor: friend.isVerified ? '#B8DEC0' : '#EED1A2',
              }}
            >
              <Ionicons
                name={friend.isVerified ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                size={12}
                color={friend.isVerified ? '#215C32' : '#9C5C14'}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '700',
                  color: friend.isVerified ? '#215C32' : '#9C5C14',
                }}
              >
                {friend.isVerified ? 'Doğrulanmış Hesap' : 'Doğrulanmamış Hesap'}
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
                name={friend.isPrivateAccount ? 'lock-closed-outline' : 'globe-outline'}
                size={12}
                color={colors.burgundy}
              />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.burgundy }}>
                {friend.isPrivateAccount ? 'Gizli Hesap' : 'Açık Hesap'}
              </Text>
            </View>
          </View>

          {/* Arkadaş değilse hızlı Arkadaş Ekle butonu */}
          {!isSelf && mainRelation === 'none' && (
            <TouchableOpacity
              style={styles.profileAddBtn}
              onPress={() => handleSendFriendReq(friend)}
            >
              <Ionicons name="person-add" size={14} color="#FFF" />
              <Text style={styles.profileAddBtnText}>Arkadaş Ekle</Text>
            </TouchableOpacity>
          )}
          {!isSelf && mainRelation === 'outgoing' && (
            <View style={styles.profileBadgeMuted}>
              <Text style={styles.profileBadgeMutedText}>İstek Gönderildi</Text>
            </View>
          )}

          <View style={styles.statsRow}>
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => setActiveTab('capsules')}
            >
              <Text style={styles.statValue}>{visibleCapsules.length}</Text>
              <Text style={styles.statLabel}>Kapsül</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{unlockedCount}</Text>
              <Text style={styles.statLabel}>Açılmış</Text>
            </View>
            <View style={styles.statDivider} />
            <TouchableOpacity
              style={styles.statBox}
              onPress={() => setActiveTab('friends')}
            >
              <Text style={styles.statValue}>
                {isFriendWithMe ? friendConnections.length : '—'}
              </Text>
              <Text style={styles.statLabel}>Arkadaş</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sekme Geçişi: Kapsülleri / Arkadaşları */}
        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'capsules' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('capsules')}
          >
            <Ionicons
              name="albums-outline"
              size={15}
              color={activeTab === 'capsules' ? '#FFF' : colors.burgundyDark}
            />
            <Text
              style={[
                styles.segmentText,
                activeTab === 'capsules' && styles.segmentTextActive,
              ]}
            >
              Kapsülleri ({visibleCapsules.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'friends' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('friends')}
          >
            <Ionicons
              name="people-outline"
              size={15}
              color={activeTab === 'friends' ? '#FFF' : colors.burgundyDark}
            />
            <Text
              style={[
                styles.segmentText,
                activeTab === 'friends' && styles.segmentTextActive,
              ]}
            >
              Arkadaşları {isFriendWithMe ? `(${friendConnections.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {actionMsg ? (
          <View style={styles.actionBanner}>
            <Text style={styles.actionBannerText}>{actionMsg}</Text>
          </View>
        ) : null}

        {/* SEKME 1: KAPSÜLLERİ */}
        {activeTab === 'capsules' && (
          <>
            {friend.isPrivateAccount && !isFriendWithMe && !isSelf ? (
              <View style={styles.emptyCard}>
                <Ionicons name="lock-closed-outline" size={30} color={colors.burgundy} />
                <Text style={styles.emptyTitle}>Bu Hesap Gizli</Text>
                <Text style={styles.emptySub}>
                  Bu kullanıcının kapsüllerini görebilmek için önce arkadaş olmalısınız.
                </Text>
              </View>
            ) : visibleCapsules.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="hourglass-outline" size={30} color={colors.burgundy} />
                <Text style={styles.emptyTitle}>Henüz Paylaşılan Kapsül Yok</Text>
                <Text style={styles.emptySub}>
                  Bu kullanıcının henüz paylaştığı bir zaman kapsülü yok.
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.gridHeaderRow}>
                  <Text style={styles.gridHeaderText}>
                    Kapsüller ({visibleCapsules.length})
                  </Text>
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

                {columns === 1 ? (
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
                ) : (
                  <View
                    style={[
                      styles.gridContainer,
                      { paddingHorizontal: columns >= 3 ? 9 : 11 },
                    ]}
                  >
                    {visibleCapsules.map((cap) => (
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
              </>
            )}
          </>
        )}

        {/* SEKME 2: ARKADAŞLARI */}
        {activeTab === 'friends' && (
          <View style={styles.friendsCard}>
            {!isFriendWithMe ? (
              <View style={styles.emptyCardInner}>
                <Ionicons name="lock-closed-outline" size={28} color={colors.burgundy} />
                <Text style={styles.emptyTitle}>Arkadaş Listesi Gizli</Text>
                <Text style={styles.emptySub}>
                  Bu kullanıcının arkadaş listesini görebilmek için önce arkadaş olmalısınız.
                </Text>
              </View>
            ) : isLoadingFriends ? (
              <ActivityIndicator size="small" color={colors.burgundy} style={{ marginVertical: 20 }} />
            ) : friendConnections.length === 0 ? (
              <View style={styles.emptyCardInner}>
                <Ionicons name="people-outline" size={28} color={colors.burgundy} />
                <Text style={styles.emptyTitle}>Henüz Arkadaşı Yok</Text>
                <Text style={styles.emptySub}>
                  Bu kullanıcının henüz ekli bir arkadaşı görünmüyor.
                </Text>
              </View>
            ) : (
              friendConnections.map((person) => {
                const rel = getRelationStatus(person.id);
                return (
                  <View key={person.id} style={styles.userRow}>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                      onPress={() => {
                        if (rel === 'self') {
                          onClose && onClose();
                        } else if (onSelectFriend) {
                          onSelectFriend(person);
                        }
                      }}
                      activeOpacity={0.75}
                    >
                      <Image source={{ uri: person.avatar }} style={styles.smallAvatar} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName}>
                          {person.name} {rel === 'self' ? '(Sen)' : ''}
                        </Text>
                        <Text style={styles.rowHandle}>
                          {person.username ? `@${person.username}` : 'TimeCapsule Üyesi'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {rel === 'self' ? null : rel === 'friend' ? (
                      <View style={styles.pillGreen}>
                        <Ionicons name="checkmark" size={12} color="#215C32" />
                        <Text style={styles.pillGreenText}>Arkadaşsınız</Text>
                      </View>
                    ) : rel === 'outgoing' ? (
                      <View style={styles.pillMuted}>
                        <Text style={styles.pillMutedText}>İstek Gönderildi</Text>
                      </View>
                    ) : rel === 'incoming' ? (
                      <View style={styles.pillMuted}>
                        <Text style={styles.pillMutedText}>İstek Bekliyor</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.smallAddBtn}
                        onPress={() => handleSendFriendReq(person)}
                      >
                        <Ionicons name="person-add" size={12} color="#FFF" />
                        <Text style={styles.smallAddBtnText}>Ekle</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}
          </View>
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
  profileAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    marginTop: 10,
  },
  profileAddBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  profileBadgeMuted: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    marginTop: 10,
  },
  profileBadgeMutedText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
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
    marginHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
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
  actionBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#B5DFB9',
    borderRadius: 10,
    padding: 10,
  },
  actionBannerText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#215C32',
    textAlign: 'center',
  },
  cardWrap: {
    marginBottom: 4,
  },
  friendsCard: {
    marginHorizontal: 16,
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE7DA',
  },
  smallAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  rowName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rowHandle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.burgundy,
    marginTop: 1,
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  smallAddBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  pillGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#B5DFB9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  pillGreenText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#215C32',
  },
  pillMuted: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  pillMutedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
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
  emptyCardInner: {
    paddingVertical: 22,
    paddingHorizontal: 12,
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
  gridHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  gridHeaderText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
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
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
