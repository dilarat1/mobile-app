import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { storageService } from '../services/storageService';
import GinghamHeader from '../components/GinghamHeader';

export default function FriendsScreen({
  currentUser,
  friends = [],
  incomingRequests = [],
  outgoingRequests = [],
  onUserUpdated,
  onSelectFriend,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [friendToRemove, setFriendToRemove] = useState(null);

  const [usernameDraft, setUsernameDraft] = useState('');
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleSetUsername = async () => {
    setFeedback({ type: '', text: '' });
    if (!usernameDraft.trim()) {
      setFeedback({ type: 'error', text: 'Lütfen bir kullanıcı adı yaz.' });
      return;
    }
    setIsSavingUsername(true);
    try {
      const res = await storageService.updateUsername(currentUser, usernameDraft);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'Kullanıcı adı kaydedilemedi.' });
        return;
      }
      if (onUserUpdated) onUserUpdated(res.user);
      setUsernameDraft('');
      setFeedback({
        type: 'success',
        text: `Kullanıcı adın @${res.user.username} olarak kaydedildi.`,
      });
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleSearch = async () => {
    setFeedback({ type: '', text: '' });
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    try {
      const list = await storageService.searchUsersPublic(q, currentUser?.id);
      setSearchResults(list);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (targetUser) => {
    setFeedback({ type: '', text: '' });
    const res = await storageService.sendFriendRequest(currentUser, targetUser);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error || 'İstek gönderilemedi.' });
      return;
    }
    setFeedback({
      type: 'success',
      text: `${targetUser.name} kişisine arkadaşlık isteği gönderildi.`,
    });
  };

  const handleRespond = async (friendshipId, accept) => {
    setFeedback({ type: '', text: '' });
    const res = await storageService.respondFriendRequest(friendshipId, accept);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error || 'İşlem tamamlanamadı.' });
    }
  };

  const getRelationStatus = (targetId) => {
    if (friends.some((f) => f.id === targetId)) return 'friend';
    if (outgoingRequests.some((r) => r.id === targetId)) return 'outgoing';
    if (incomingRequests.some((r) => r.id === targetId)) return 'incoming';
    return 'none';
  };

  return (
    <View style={styles.container}>
      <GinghamHeader
        title="Arkadaşlar"
        subtitle="Kullanıcı Adı ile Arkadaş Bul"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Mevcut hesaplarda kullanıcı adı henüz yoksa buradan hızlıca belirlenebilir */}
        {!currentUser?.username && (
          <View style={styles.alertCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="at-outline" size={18} color={colors.burgundy} />
              <Text style={styles.sectionTitle}>Kullanıcı Adını Belirle</Text>
            </View>
            <Text style={styles.sectionSub}>
              Arkadaşlarının seni e-posta veya telefon numaranı görmeden bulabilmesi için bir kullanıcı adı seç:
            </Text>
            <View style={styles.rowGap}>
              <TextInput
                style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
                placeholder="Örn: dilaratoraman"
                placeholderTextColor="#998"
                autoCapitalize="none"
                value={usernameDraft}
                onChangeText={setUsernameDraft}
              />
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={handleSetUsername}
                disabled={isSavingUsername}
              >
                {isSavingUsername ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.actionBtnText}>Kaydet</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Arama Kutusu */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="person-add-outline" size={18} color={colors.burgundy} />
            <Text style={styles.sectionTitle}>Arkadaş Ara ve Ekle</Text>
          </View>
          <Text style={styles.sectionSub}>
            Kullanıcı adı (@...) veya ad soyad ile ara. E-posta ve telefon numaraları tamamen gizlidir.
          </Text>

          <View style={styles.rowGap}>
            <TextInput
              style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
              placeholder="@kullaniciadi veya ad soyad..."
              placeholderTextColor="#998"
              autoCapitalize="none"
              value={searchQuery}
              onChangeText={(t) => {
                setSearchQuery(t);
                if (!t.trim()) {
                  setSearchResults([]);
                  setHasSearched(false);
                }
              }}
              onSubmitEditing={handleSearch}
            />
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={handleSearch}
              disabled={isSearching}
            >
              {isSearching ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.actionBtnText}>Ara</Text>
              )}
            </TouchableOpacity>
          </View>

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

          {hasSearched && !isSearching && searchResults.length === 0 && (
            <Text style={styles.emptySmallText}>
              Bu bilgiyle eşleşen kullanıcı bulunamadı.
            </Text>
          )}

          {searchResults.map((user) => {
            const rel = getRelationStatus(user.id);
            return (
              <View key={user.id} style={styles.userRow}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  onPress={() => onSelectFriend && onSelectFriend(user)}
                  activeOpacity={0.75}
                >
                  <Image source={{ uri: user.avatar }} style={styles.avatar} />
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{user.name}</Text>
                    <Text style={styles.userHandle}>
                      {user.username ? `@${user.username}` : 'Kullanıcı adı henüz yok'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {rel === 'friend' ? (
                  <View style={styles.statusPillGreen}>
                    <Ionicons name="checkmark" size={12} color="#215C32" />
                    <Text style={styles.statusPillGreenText}>Arkadaşsınız</Text>
                  </View>
                ) : rel === 'outgoing' ? (
                  <View style={styles.statusPillMuted}>
                    <Text style={styles.statusPillMutedText}>İstek Gönderildi</Text>
                  </View>
                ) : rel === 'incoming' ? (
                  <View style={styles.statusPillMuted}>
                    <Text style={styles.statusPillMutedText}>Sana İstek Attı</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.smallAddBtn}
                    onPress={() => handleSendRequest(user)}
                  >
                    <Ionicons name="person-add" size={13} color="#FFF" />
                    <Text style={styles.smallAddBtnText}>Ekle</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        {/* Gelen Arkadaşlık İstekleri */}
        {incomingRequests.length > 0 && (
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Ionicons name="mail-unread-outline" size={18} color={colors.burgundy} />
              <Text style={styles.sectionTitle}>
                Gelen İstekler ({incomingRequests.length})
              </Text>
            </View>
            {incomingRequests.map((req) => (
              <View key={req.friendshipId} style={styles.userRow}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  onPress={() => onSelectFriend && onSelectFriend(req)}
                  activeOpacity={0.75}
                >
                  <Image source={{ uri: req.avatar }} style={styles.avatar} />
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{req.name}</Text>
                    <Text style={styles.userHandle}>
                      {req.username ? `@${req.username}` : 'TimeCapsule Üyesi'}
                      {req.isVerified === false ? ' • Doğrulanmamış' : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.reqBtns}>
                  <TouchableOpacity
                    style={styles.acceptBtn}
                    onPress={() => handleRespond(req.friendshipId, true)}
                  >
                    <Text style={styles.acceptBtnText}>Onayla</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => handleRespond(req.friendshipId, false)}
                  >
                    <Ionicons name="close" size={15} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Arkadaş Listesi */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people-outline" size={18} color={colors.burgundy} />
            <Text style={styles.sectionTitle}>
              Arkadaşlarım ({friends.length})
            </Text>
          </View>

          {friends.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="people-outline" size={32} color={colors.burgundy} />
              <Text style={styles.emptyTitle}>Henüz Arkadaşın Yok</Text>
              <Text style={styles.emptySub}>
                Yukarıdan @kullaniciadi ile arkadaş ekleyebilir, kapsül oluştururken tek dokunuşla etiketleyebilirsin.
              </Text>
            </View>
          ) : (
            friends.map((f) => (
              <View key={f.id} style={styles.userRow}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  onPress={() => onSelectFriend && onSelectFriend(f)}
                  activeOpacity={0.75}
                >
                  <Image source={{ uri: f.avatar }} style={styles.avatar} />
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{f.name}</Text>
                    <Text style={styles.userHandle}>
                      {f.username ? `@${f.username}` : 'TimeCapsule Üyesi'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => setFriendToRemove(f)}
                >
                  <Ionicons name="person-remove-outline" size={15} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Bekleyen Gönderilen İstekler */}
        {outgoingRequests.length > 0 && (
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Ionicons name="time-outline" size={18} color={colors.burgundy} />
              <Text style={styles.sectionTitle}>
                Bekleyen İstekler ({outgoingRequests.length})
              </Text>
            </View>
            {outgoingRequests.map((req) => (
              <View key={req.friendshipId} style={styles.userRow}>
                <Image source={{ uri: req.avatar }} style={styles.avatar} />
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{req.name}</Text>
                  <Text style={styles.userHandle}>
                    {req.username ? `@${req.username}` : 'TimeCapsule Üyesi'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.statusPillMuted}
                  onPress={() => handleRespond(req.friendshipId, false)}
                >
                  <Text style={styles.statusPillMutedText}>İptal Et</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Arkadaş Çıkarma Onay Modalı */}
      <Modal
        visible={!!friendToRemove}
        transparent
        animationType="fade"
        onRequestClose={() => setFriendToRemove(null)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            {friendToRemove?.avatar ? (
              <Image source={{ uri: friendToRemove.avatar }} style={styles.confirmAvatar} />
            ) : null}
            <Text style={styles.confirmTitle}>
              {friendToRemove?.name} Arkadaşlıktan Çıkarılsın mı?
            </Text>
            <Text style={styles.confirmDesc}>
              Bu kişiyi arkadaşlarından çıkarırsan, özellikle hesabı gizliyse kapsüllerini görebilmek için yeniden arkadaşlık isteği göndermen gerekebilir.
            </Text>
            <TouchableOpacity
              style={styles.confirmRemoveBtn}
              onPress={async () => {
                const target = friendToRemove;
                setFriendToRemove(null);
                if (target?.friendshipId) {
                  await handleRespond(target.friendshipId, false);
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmRemoveText}>Arkadaşlıktan Çıkar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmCancelBtn}
              onPress={() => setFriendToRemove(null)}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmCancelText}>Vazgeç</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 14, 16, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFDF8',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 20,
    alignItems: 'center',
  },
  confirmAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: colors.burgundy,
    marginBottom: 10,
  },
  confirmTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.burgundyDark,
    textAlign: 'center',
    marginBottom: 6,
  },
  confirmDesc: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  confirmRemoveBtn: {
    width: '100%',
    backgroundColor: colors.burgundy,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 8,
  },
  confirmRemoveText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  confirmCancelBtn: {
    width: '100%',
    backgroundColor: '#F3ECE1',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  confirmCancelText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  alertCard: {
    backgroundColor: '#FFFDF6',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
    padding: 15,
    marginBottom: 14,
  },
  card: {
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
    marginBottom: 10,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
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
  },
  actionBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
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
  emptySmallText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
    marginTop: 6,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  userHandle: {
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallAddBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  statusPillGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EDF7EE',
    borderWidth: 1,
    borderColor: '#B5DFB9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusPillGreenText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#215C32',
  },
  statusPillMuted: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusPillMutedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  reqBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acceptBtn: {
    backgroundColor: colors.burgundy,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  rejectBtn: {
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 6,
    borderRadius: 8,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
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
