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
import { storageService } from '../services/storageService';
import { isTimeReached } from '../utils/lockUtils';

export function buildNotifications({ capsules = [], incomingRequests = [], currentUser }) {
  const uid = currentUser?.id;
  if (!uid) return [];
  const items = [];

  // 1. Gelen arkadaşlık istekleri
  incomingRequests.forEach((req) => {
    items.push({
      id: `notif_req_${req.friendshipId}`,
      type: 'friend_request',
      title: `${req.name} sana arkadaşlık isteği gönderdi`,
      subtitle: req.username ? `@${req.username}` : 'Arkadaşlar sekmesinden onaylayabilirsin',
      avatar: req.avatar,
      friendshipId: req.friendshipId,
      user: req,
      sortTs: Date.now(),
    });
  });

  // 2. Sana gelen gizli Kutum kapsülleri, etiketlendiğin grup kapsülleri ve zamanı dolmuş kapsüller
  capsules.forEach((cap) => {
    const isAuthor = cap.author?.id === uid;
    const isCollab =
      Array.isArray(cap.collaboratorIds) && cap.collaboratorIds.includes(uid);

    if (cap.visibility === 'inbox' && !isAuthor && isCollab) {
      items.push({
        id: `notif_inbox_${cap.id}`,
        type: 'private_capsule',
        title: `${cap.author?.name || 'Bir arkadaşın'} sana gizli kapsül gönderdi`,
        subtitle: `"${cap.title}" • Kutum sekmesinde`,
        avatar: cap.author?.avatar,
        capsule: cap,
        sortTs: cap.createdAtMs || 0,
      });
    } else if (cap.visibility !== 'inbox' && cap.isGroup && !isAuthor && isCollab) {
      items.push({
        id: `notif_group_${cap.id}`,
        type: 'group_tag',
        title: `${cap.author?.name || 'Bir arkadaşın'} seni bir grup kapsülüne etiketledi`,
        subtitle: `"${cap.title}"`,
        avatar: cap.author?.avatar,
        capsule: cap,
        sortTs: cap.createdAtMs || 0,
      });
    }

    if (
      !cap.isUnlocked &&
      (isAuthor || isCollab) &&
      cap.locks?.time?.enabled &&
      isTimeReached(cap.locks.time)
    ) {
      items.push({
        id: `notif_ready_${cap.id}`,
        type: 'time_ready',
        title: `"${cap.title}" kapsülünün açılış vakti geldi`,
        subtitle: 'Kilidi açıp anıları inceleyebilirsin',
        avatar: cap.author?.avatar,
        capsule: cap,
        sortTs: (cap.createdAtMs || 0) + 1,
      });
    }
  });

  return items.sort((a, b) => (b.sortTs || 0) - (a.sortTs || 0));
}

export default function NotificationsModal({
  visible,
  notifications = [],
  readIds = [],
  onMarkAllRead,
  onClose,
  onSelectCapsule,
  onSelectFriend,
}) {
  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

  const handleRespond = async (friendshipId, accept) => {
    await storageService.respondFriendRequest(friendshipId, accept);
  };

  const getIconForType = (type) => {
    switch (type) {
      case 'friend_request':
        return 'person-add-outline';
      case 'private_capsule':
        return 'mail-unread-outline';
      case 'group_tag':
        return 'people-outline';
      case 'time_ready':
        return 'hourglass-outline';
      default:
        return 'notifications-outline';
    }
  };

  const body = (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={onClose}>
          <Text style={styles.backButtonText}>← Kapat</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Bildirimler</Text>
        {unreadCount > 0 && onMarkAllRead ? (
          <TouchableOpacity style={styles.markReadBtn} onPress={onMarkAllRead}>
            <Text style={styles.markReadText}>Okundu</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 64 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="notifications-off-outline" size={36} color={colors.burgundy} />
            <Text style={styles.emptyTitle}>Henüz Bildirim Yok</Text>
            <Text style={styles.emptySub}>
              Arkadaşlık istekleri, sana gönderilen gizli kapsüller, grup etiketlemeleri ve açılış vakti gelen kapsüller burada görünecek.
            </Text>
          </View>
        ) : (
          notifications.map((item) => {
            const isUnread = !readIds.includes(item.id);
            return (
              <View
                key={item.id}
                style={[styles.notifCard, isUnread && styles.notifCardUnread]}
              >
                <TouchableOpacity
                  style={styles.notifMainRow}
                  activeOpacity={0.75}
                  onPress={() => {
                    if (item.capsule && onSelectCapsule) {
                      onClose();
                      onSelectCapsule(item.capsule);
                    } else if (item.user && onSelectFriend) {
                      onClose();
                      onSelectFriend(item.user);
                    }
                  }}
                >
                  {item.avatar ? (
                    <Image source={{ uri: item.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={styles.iconCircle}>
                      <Ionicons
                        name={getIconForType(item.type)}
                        size={18}
                        color={colors.burgundy}
                      />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>{item.title}</Text>
                    <Text style={styles.notifSub}>{item.subtitle}</Text>
                  </View>

                  {isUnread && <View style={styles.unreadDot} />}
                </TouchableOpacity>

                {item.type === 'friend_request' && item.friendshipId && (
                  <View style={styles.reqActionRow}>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => handleRespond(item.friendshipId, true)}
                    >
                      <Text style={styles.acceptBtnText}>Onayla</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => handleRespond(item.friendshipId, false)}
                    >
                      <Text style={styles.rejectBtnText}>Reddet</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );

  if (Platform.OS === 'web') {
    if (!visible) return null;
    return <View style={[StyleSheet.absoluteFill, { zIndex: 995 }]}>{body}</View>;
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
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  markReadBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  markReadText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  notifCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 12,
    marginBottom: 10,
  },
  notifCardUnread: {
    backgroundColor: '#FFFDF6',
    borderColor: colors.goldStar,
  },
  notifMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.burgundyDark,
    lineHeight: 17,
  },
  notifSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#C62828',
  },
  reqActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  acceptBtn: {
    backgroundColor: colors.burgundy,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  acceptBtnText: {
    color: '#FFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  rejectBtn: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  rejectBtnText: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 32,
    alignItems: 'center',
    marginTop: 12,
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
    lineHeight: 17,
  },
});
