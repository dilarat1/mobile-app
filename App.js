import React, { useState, useEffect, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './src/theme/colors';
import { isFirebaseConfigured } from './src/config/firebase';
import { storageService } from './src/services/storageService';
import { emailService } from './src/services/emailService';
import { isTimeReached } from './src/utils/lockUtils';
import AuthScreen from './src/screens/AuthScreen';
import FeedScreen from './src/screens/FeedScreen';
import CreateScreen from './src/screens/CreateScreen';
import InboxScreen from './src/screens/InboxScreen';
import FriendsScreen from './src/screens/FriendsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import FriendProfileModal from './src/screens/FriendProfileModal';
import NotificationsModal, { buildNotifications } from './src/screens/NotificationsModal';
import CapsuleDetailModal from './src/screens/CapsuleDetailModal';
import OnboardingModal from './src/screens/OnboardingModal';
import GinghamHeader from './src/components/GinghamHeader';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || String(error) };
  }
  componentDidCatch(error) {
    console.warn('App ErrorBoundary caught:', error?.message || error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.burgundyDark, marginBottom: 8 }}>
            Bir Hata Oluştu
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginBottom: 16 }}>
            {this.state.errorMsg}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: colors.burgundy, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 }}
            onPress={() => this.setState({ hasError: false, errorMsg: '' })}
          >
            <Text style={{ color: '#FFF', fontWeight: '700' }}>Tekrar Dene</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

function MainApp() {
  const { width: windowWidth } = useWindowDimensions();
  const [currentTab, setCurrentTab] = useState('feed'); // 'feed', 'create', 'inbox'
  const [capsulesList, setCapsulesList] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [firebaseAuthUid, setFirebaseAuthUid] = useState(null);
  const [friendshipsState, setFriendshipsState] = useState({
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
  });
  const [publicUsersMap, setPublicUsersMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [iconsReady, setIconsReady] = useState(false);

  useEffect(() => {
    Ionicons.loadFont()
      .then(() => setIconsReady(true))
      .catch(() => setIconsReady(true));
  }, []);
  const [selectedCapsule, setSelectedCapsule] = useState(null);
  const [selectedFriendProfile, setSelectedFriendProfile] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const sentEmailIdsRef = useRef(new Set());
  const sentEmailCacheReadyRef = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem('@timecapsule_sent_emails_v1')
      .then((raw) => {
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            arr.forEach((id) => sentEmailIdsRef.current.add(id));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        sentEmailCacheReadyRef.current = true;
      });
  }, []);
  const [pendingCapsuleId, setPendingCapsuleId] = useState(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        return new URLSearchParams(window.location.search).get('capsule') || null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  // 1. Uygulama açılışında Firebase Auth oturumunu ve yerel profili eşleştirerek yükle
  useEffect(() => {
    let isMounted = true;

    if (!isFirebaseConfigured) {
      async function initLocalOnly() {
        try {
          const [storedUser, storedCapsules] = await Promise.all([
            storageService.loadUserProfile(),
            storageService.loadCapsules(),
          ]);
          if (isMounted && storedUser) setCurrentUser(storedUser);
          if (isMounted && storedCapsules) setCapsulesList(storedCapsules);
        } finally {
          if (isMounted) setIsLoading(false);
        }
      }
      initLocalOnly();
      return () => {
        isMounted = false;
      };
    }

    storageService.handleGoogleRedirectResult().then((res) => {
      if (isMounted && res?.ok && res.user) {
        setCurrentUser(res.user);
        if (res.user.id) setFirebaseAuthUid(res.user.id);
      }
    });

    const unsubAuth = storageService.subscribeToAuthState(async (fbUser) => {
      if (!isMounted) return;

      const isVerified =
        fbUser &&
        (fbUser.emailVerified ||
          (fbUser.providerData || []).some((p) => p.providerId === 'google.com'));

      if (isVerified) {
        setFirebaseAuthUid(fbUser.uid);
        const storedUser = await storageService.loadUserProfile();
        if (!isMounted) return;
        if (storedUser && storedUser.id === fbUser.uid) {
          setCurrentUser(storedUser);
        } else {
          setCurrentUser({
            id: fbUser.uid,
            name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Kullanıcı'),
            email: fbUser.email || '',
            phone: '',
            avatar:
              fbUser.photoURL ||
              'https://ui-avatars.com/api/?name=' +
                encodeURIComponent(fbUser.displayName || fbUser.email || 'User') +
                '&background=731C28&color=FAF7F2',
          });
        }
      } else {
        // Firebase oturumu kapalı veya e-posta doğrulanmamışsa eski yerel oturumu temizle
        setFirebaseAuthUid(null);
        setCurrentUser(null);
        setCapsulesList([]);
      }

      if (isMounted) setIsLoading(false);
    });

    return () => {
      isMounted = false;
      unsubAuth();
    };
  }, []);

  // 2. Firebase Auth oturumu aktif olduğunda ÖNCE yereli senkronize et, SONRA canlı dinlemeyi başlat
  useEffect(() => {
    if (!firebaseAuthUid) return;

    let isMounted = true;
    let unsubCapsules = () => {};
    let unsubUser = () => {};
    let unsubFriends = () => {};
    let unsubPublicUsers = () => {};

    async function startLiveSync() {
      // 1. Varsa yerelde kalmış kapsülleri önce Firestore'a yükle (üzerine yazılmadan önce!)
      await storageService.syncLocalCapsulesToFirestore();
      if (!isMounted) return;

      // 2. Firestore'daki tüm kapsülleri, kullanıcıları ve arkadaşlıkları hemen çek
      const [latestUsersMap, latestCapsules, latestFriends] = await Promise.all([
        storageService.loadPublicUsersMap(),
        storageService.loadCapsules(),
        storageService.loadFriendships(firebaseAuthUid),
      ]);
      if (isMounted && latestUsersMap) {
        setPublicUsersMap(latestUsersMap);
      }
      if (isMounted && latestCapsules) {
        setCapsulesList(latestCapsules);
      }
      if (isMounted && latestFriends) {
        setFriendshipsState(latestFriends);
      }

      // 3. Canlı dinleyicileri başlat (Web <-> Mobil anlık senkron)
      unsubPublicUsers = storageService.subscribeToPublicUsers((map) => {
        if (isMounted && map) setPublicUsersMap(map);
      });

      unsubCapsules = storageService.subscribeToCapsules((liveList) => {
        if (isMounted) setCapsulesList(liveList);
      });

      unsubUser = storageService.subscribeToUserProfile(firebaseAuthUid, (liveUser) => {
        if (isMounted && liveUser) {
          setCurrentUser((prev) => ({ ...(prev || {}), ...liveUser }));
        }
      });

      unsubFriends = storageService.subscribeToFriendships(firebaseAuthUid, (liveFriends) => {
        if (isMounted && liveFriends) {
          setFriendshipsState(liveFriends);
        }
      });
    }

    startLiveSync();

    return () => {
      isMounted = false;
      unsubCapsules();
      unsubUser();
      unsubFriends();
      unsubPublicUsers();
    };
  }, [firebaseAuthUid]);

  // Oturumu kapat
  const handleLogout = async () => {
    await storageService.logoutUser();
    setCurrentUser(null);
    setFirebaseAuthUid(null);
    setFriendshipsState({ friends: [], incomingRequests: [], outgoingRequests: [] });
    setCurrentTab('feed');
  };

  // Yeni kapsül eklendiğinde (Anında ekrana yansıtır + arka planda kalıcı kaydeder)
  const handleCapsuleCreated = async (newCapsule) => {
    const capsuleWithTs = {
      ...newCapsule,
      createdAtMs: Date.now(),
    };
    setCapsulesList((prev) => [capsuleWithTs, ...prev]);
    setCurrentTab(newCapsule.visibility === 'inbox' ? 'inbox' : 'feed');
    await storageService.addCapsule(capsuleWithTs, capsulesList);
  };

  // Kapsül mührü açıldığında
  const handleUnlockCapsule = async (capsuleId) => {
    const target = liveCapsulesList.find((c) => c.id === capsuleId) || capsulesList.find((c) => c.id === capsuleId);
    const updated = await storageService.updateCapsule(
      capsuleId,
      { isUnlocked: true },
      capsulesList
    );
    setCapsulesList(updated);
    if (selectedCapsule && selectedCapsule.id === capsuleId) {
      setSelectedCapsule({ ...selectedCapsule, isUnlocked: true });
    }

    // EmailJS yapılandırılmışsa ve daha önce gönderilmediyse otomatik e-posta at
    if (
      emailService.isConfigured() &&
      target &&
      !target.unlockEmailSent &&
      !sentEmailIdsRef.current.has(capsuleId) &&
      currentUser?.email
    ) {
      sentEmailIdsRef.current.add(capsuleId);
      const res = await emailService.sendUnlockedCapsuleEmail({
        toEmail: currentUser.email,
        toName: currentUser.name,
        capsule: { ...target, isUnlocked: true },
      });
      if (res.ok) {
        try {
          const prevRaw = await AsyncStorage.getItem('@timecapsule_sent_emails_v1');
          const prevArr = prevRaw ? JSON.parse(prevRaw) : [];
          if (!prevArr.includes(capsuleId)) {
            await AsyncStorage.setItem(
              '@timecapsule_sent_emails_v1',
              JSON.stringify([...prevArr, capsuleId])
            );
          }
        } catch (e) {
          // ignore
        }
        const marked = await storageService.updateCapsule(
          capsuleId,
          { unlockEmailSent: true, unlockEmailSentAt: new Date().toISOString() },
          updated
        );
        setCapsulesList(marked);
      }
    }
  };

  // Grup kapsülüne etiketli katılımcı tarafından yeni anı eklendiğinde (sadece mühürlüyken)
  const handleAddMemory = async (capsuleId, newMemoryOrArray) => {
    const target = capsulesList.find((c) => c.id === capsuleId);
    if (!target || target.isUnlocked) return;
    const currentMemories = target?.memories || [];
    const additions = Array.isArray(newMemoryOrArray)
      ? newMemoryOrArray
      : [newMemoryOrArray];
    const memories = [...currentMemories, ...additions];
    const updates = {
      memoryCount: memories.length,
      memories,
    };

    const updated = await storageService.updateCapsule(capsuleId, updates, capsulesList);
    setCapsulesList(updated);
    if (selectedCapsule && selectedCapsule.id === capsuleId) {
      setSelectedCapsule({ ...selectedCapsule, ...updates });
    }
  };

  // Kapsül silindiğinde (Sadece kapsülün sahibi silebilir)
  const handleDeleteCapsule = async (capsuleId) => {
    const target = capsulesList.find((c) => c.id === capsuleId);
    if (!target || !currentUser?.id || target.author?.id !== currentUser.id) {
      return;
    }
    setCapsulesList((prev) => prev.filter((c) => c.id !== capsuleId));
    if (selectedCapsule && selectedCapsule.id === capsuleId) {
      setSelectedCapsule(null);
    }
    const updated = await storageService.deleteCapsule(capsuleId, capsulesList);
    setCapsulesList(updated);
  };

  const wrapForWeb = (node) => {
    if (Platform.OS === 'web' && windowWidth > 540) {
      return (
        <View style={styles.webBackdrop}>
          <View style={styles.phoneFrame}>
            <View style={styles.phoneDynamicIsland} />
            <View style={styles.phoneScreen}>{node}</View>
            <View style={styles.phoneHomeBar} />
          </View>
        </View>
      );
    }
    return node;
  };

  const liveFriendshipsState = useMemo(() => {
    const mergePerson = (person) => {
      if (!person?.id || !publicUsersMap[person.id]) return person;
      return { ...person, ...publicUsersMap[person.id] };
    };
    return {
      friends: (friendshipsState.friends || []).map(mergePerson),
      incomingRequests: (friendshipsState.incomingRequests || []).map(mergePerson),
      outgoingRequests: (friendshipsState.outgoingRequests || []).map(mergePerson),
    };
  }, [friendshipsState, publicUsersMap]);

  const liveCapsulesList = useMemo(() => {
    return (capsulesList || []).map((cap) => {
      const oldAuthorName = cap.author?.name;
      const liveAuthor =
        cap.author?.id && publicUsersMap[cap.author.id]
          ? { ...cap.author, ...publicUsersMap[cap.author.id] }
          : cap.author;

      const liveCollaborators = Array.isArray(cap.collaboratorIds) && cap.collaboratorIds.length > 0
        ? cap.collaboratorIds.map(
            (cid, idx) => publicUsersMap[cid]?.name || cap.collaborators?.[idx] || 'Arkadaş'
          )
        : cap.collaborators;

      const liveMemories = Array.isArray(cap.memories)
        ? cap.memories.map((mem) => {
            if (mem.authorId && publicUsersMap[mem.authorId]) {
              return { ...mem, author: publicUsersMap[mem.authorId].name };
            }
            if (
              !mem.authorId &&
              liveAuthor &&
              oldAuthorName &&
              mem.author === oldAuthorName &&
              liveAuthor.name !== oldAuthorName
            ) {
              return { ...mem, author: liveAuthor.name };
            }
            return mem;
          })
        : cap.memories;

      return {
        ...cap,
        author: liveAuthor,
        collaborators: liveCollaborators,
        memories: liveMemories,
      };
    });
  }, [capsulesList, publicUsersMap]);

  const liveSelectedCapsule = useMemo(() => {
    if (!selectedCapsule) return null;
    return liveCapsulesList.find((c) => c.id === selectedCapsule.id) || selectedCapsule;
  }, [selectedCapsule, liveCapsulesList]);

  const liveSelectedFriendProfile = useMemo(() => {
    if (!selectedFriendProfile) return null;
    if (selectedFriendProfile.id && publicUsersMap[selectedFriendProfile.id]) {
      return { ...selectedFriendProfile, ...publicUsersMap[selectedFriendProfile.id] };
    }
    return selectedFriendProfile;
  }, [selectedFriendProfile, publicUsersMap]);

  // E-posta / Web bağlantısından (?capsule=...) gelen kapsülü otomatik aç
  useEffect(() => {
    if (!pendingCapsuleId || !currentUser || liveCapsulesList.length === 0) return;
    const match = liveCapsulesList.find((c) => c.id === pendingCapsuleId);
    if (!match) return;

    const uid = currentUser.id;
    const isInbox = match.visibility === 'inbox';
    const isSender = match.author?.id === uid;
    const isRecipient =
      Array.isArray(match.collaboratorIds) && match.collaboratorIds.includes(uid);

    if (!isInbox || isSender || isRecipient) {
      if (isInbox) setCurrentTab('inbox');
      setSelectedCapsule(match);
    }
    setPendingCapsuleId(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch (e) {
        // ignore
      }
    }
  }, [pendingCapsuleId, currentUser, liveCapsulesList]);

  // EmailJS yapılandırılmışsa vakti gelen/açılan kapsüller için otomatik e-posta gönder (kapsül başına en fazla 1 kez)
  useEffect(() => {
    if (
      !emailService.isConfigured() ||
      !currentUser?.email ||
      liveCapsulesList.length === 0 ||
      !sentEmailCacheReadyRef.current
    ) {
      return;
    }

    const uid = currentUser.id;
    const dueCapsules = liveCapsulesList.filter((cap) => {
      if (!cap?.id || cap.unlockEmailSent || sentEmailIdsRef.current.has(cap.id)) {
        return false;
      }
      const isMine =
        cap.author?.id === uid ||
        (Array.isArray(cap.collaboratorIds) && cap.collaboratorIds.includes(uid));
      if (!isMine) return false;
      const timeDue = cap.locks?.time?.enabled && isTimeReached(cap.locks.time);
      return cap.isUnlocked || timeDue;
    });

    if (dueCapsules.length === 0) return;

    // Senkron olarak hemen kilitle (herhangi bir await'ten ÖNCE)
    dueCapsules.forEach((cap) => sentEmailIdsRef.current.add(cap.id));
    AsyncStorage.setItem(
      '@timecapsule_sent_emails_v1',
      JSON.stringify(Array.from(sentEmailIdsRef.current))
    ).catch(() => {});

    let cancelled = false;
    (async () => {
      for (const cap of dueCapsules) {
        if (cancelled) break;
        const res = await emailService.sendUnlockedCapsuleEmail({
          toEmail: currentUser.email,
          toName: currentUser.name,
          capsule: cap,
        });
        if (res.ok) {
          const updated = await storageService.updateCapsule(
            cap.id,
            { unlockEmailSent: true, unlockEmailSentAt: new Date().toISOString() },
            capsulesList
          );
          if (!cancelled) {
            setCapsulesList(updated);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [liveCapsulesList, currentUser]);

  if (isLoading) {
    return wrapForWeb(
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.burgundy} />
        <Text style={styles.loadingText}>TimeCapsule Yükleniyor...</Text>
      </View>
    );
  }

  // Kayıtlı / giriş yapmış kullanıcı yoksa Auth ekranını göster
  if (!currentUser) {
    return wrapForWeb(
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <AuthScreen
          onAuthSuccess={(user) => {
            setCurrentUser(user);
            if (user?.id) setFirebaseAuthUid(user.id);
          }}
        />
      </SafeAreaView>
    );
  }

  const notificationsList = buildNotifications({
    capsules: liveCapsulesList,
    incomingRequests: liveFriendshipsState.incomingRequests,
    currentUser,
  });
  const unreadNotificationsCount = notificationsList.filter(
    (n) => !readNotificationIds.includes(n.id)
  ).length;

  const appBody = (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* Ana Ekran Alanı */}
      <View style={styles.contentArea}>
        {/* 1. SEKME: KAPSÜLLERİM (Sadece Kendi & Ortak Kapsüllerim) */}
        {currentTab === 'feed' && (
          <FeedScreen
            capsules={liveCapsulesList.filter((c) => {
              if (c.visibility === 'inbox') return false;
              const uid = currentUser?.id;
              if (!uid) return false;
              const isAuthor = c.author?.id === uid;
              const isCollab =
                Array.isArray(c.collaboratorIds) && c.collaboratorIds.includes(uid);
              if (c.visibility === 'self' || c.visibility === 'self_public') return isAuthor;
              return isAuthor || isCollab;
            })}
            currentUser={currentUser}
            unreadNotificationsCount={unreadNotificationsCount}
            onOpenNotifications={() => setShowNotifications(true)}
            onNavigateToCreate={() => setCurrentTab('create')}
            onSelectCapsule={(cap) => setSelectedCapsule(cap)}
            onPressAuthor={(author) => {
              if (!author) return;
              if (author.id && author.id === currentUser?.id) {
                setCurrentTab('profile');
              } else {
                const matchedFriend = liveFriendshipsState.friends.find(
                  (f) => f.id === author.id
                );
                setSelectedFriendProfile(matchedFriend || author);
              }
            }}
            onUnlockCapsule={handleUnlockCapsule}
            onDeleteCapsule={handleDeleteCapsule}
          />
        )}

        {/* 2. SEKME: ARKADAŞLAR (Kullanıcı Adı ile Arkadaş Bul) */}
        {currentTab === 'friends' && (
          <FriendsScreen
            currentUser={currentUser}
            friends={liveFriendshipsState.friends}
            incomingRequests={liveFriendshipsState.incomingRequests}
            outgoingRequests={liveFriendshipsState.outgoingRequests}
            onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
            onSelectFriend={(friend) => setSelectedFriendProfile(friend)}
          />
        )}

        {/* 3. SEKME: OLUŞTUR */}
        {currentTab === 'create' && (
          <CreateScreen
            currentUser={currentUser}
            friends={liveFriendshipsState.friends}
            onCapsuleCreated={handleCapsuleCreated}
          />
        )}

        {/* 4. SEKME: KUTUM (Gizli Kapsüller — Sadece Gönderen ve Seçilen Alıcılar Görür) */}
        {currentTab === 'inbox' && (
          <InboxScreen
            capsules={liveCapsulesList.filter((c) => {
              if (c.visibility !== 'inbox') return false;
              const uid = currentUser?.id;
              if (!uid) return false;
              const isSender = c.author?.id === uid;
              const isRecipient =
                Array.isArray(c.collaboratorIds) && c.collaboratorIds.includes(uid);
              return isSender || isRecipient;
            })}
            currentUser={currentUser}
            onSelectCapsule={(cap) => setSelectedCapsule(cap)}
            onNavigateToCreate={() => setCurrentTab('create')}
          />
        )}

        {/* 5. SEKME: PROFİL */}
        {currentTab === 'profile' && (
          <ProfileScreen
            currentUser={currentUser}
            capsules={liveCapsulesList}
            friendsCount={liveFriendshipsState.friends.length}
            onSelectCapsule={(cap) => setSelectedCapsule(cap)}
            onNavigateToFriends={() => setCurrentTab('friends')}
            onNavigateToCreate={() => setCurrentTab('create')}
            onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
            onLogout={handleLogout}
          />
        )}
      </View>

      {/* ARKADAŞ PROFİL & KAPSÜL AKIŞI MODALI */}
      {liveSelectedFriendProfile && (
        <FriendProfileModal
          visible={!!liveSelectedFriendProfile}
          friend={liveSelectedFriendProfile}
          capsules={liveCapsulesList}
          currentUser={currentUser}
          myFriends={liveFriendshipsState.friends}
          incomingRequests={liveFriendshipsState.incomingRequests}
          outgoingRequests={liveFriendshipsState.outgoingRequests}
          onClose={() => setSelectedFriendProfile(null)}
          onSelectCapsule={(cap) => setSelectedCapsule(cap)}
          onUnlockCapsule={handleUnlockCapsule}
          onDeleteCapsule={handleDeleteCapsule}
          onSelectFriend={(person) => setSelectedFriendProfile(person)}
        />
      )}

      {/* BİLDİRİMLER MODALI (Ana Akış sağ üst zil ikonundan açılır) */}
      {showNotifications && (
        <NotificationsModal
          visible={showNotifications}
          notifications={notificationsList}
          readIds={readNotificationIds}
          onMarkAllRead={() =>
            setReadNotificationIds(notificationsList.map((n) => n.id))
          }
          onClose={() => setShowNotifications(false)}
          onSelectCapsule={(cap) => setSelectedCapsule(cap)}
          onSelectFriend={(person) => setSelectedFriendProfile(person)}
        />
      )}

      {/* GOOGLE İLE İLK GİRİŞ SONRASI HESAP TAMAMLAMA MODALI */}
      <OnboardingModal
        visible={Boolean(currentUser?.needsOnboarding)}
        currentUser={currentUser}
        onCompleted={(updatedUser) => setCurrentUser(updatedUser)}
      />

      {/* DETAY VE SCRAPBOOK AÇILIŞ MODALI */}
      {liveSelectedCapsule && (
        <CapsuleDetailModal
          visible={!!liveSelectedCapsule}
          capsule={liveSelectedCapsule}
          currentUser={currentUser}
          onClose={() => setSelectedCapsule(null)}
          onUnlock={handleUnlockCapsule}
          onAddMemory={handleAddMemory}
          onDelete={handleDeleteCapsule}
        />
      )}

      {/* 5 Sekmeli Profesyonel Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        <View style={styles.navLace}>
          {Array.from({ length: 24 }).map((_, i) => (
            <View key={`b-lace-${i}`} style={styles.laceDot} />
          ))}
        </View>

        <View key={iconsReady ? 'tabs-ready' : 'tabs-init'} style={styles.tabsRow}>
          <TouchableOpacity
            style={styles.tabButton}
            onPress={() => setCurrentTab('feed')}
            activeOpacity={0.7}
          >
            <View style={styles.tabIconBox}>
              <Ionicons
                name={currentTab === 'feed' ? 'hourglass' : 'hourglass-outline'}
                size={21}
                color={currentTab === 'feed' ? colors.burgundy : colors.textMuted}
              />
            </View>
            <Text style={[styles.tabLabel, currentTab === 'feed' && styles.tabLabelActive]}>
              Kapsüllerim
            </Text>
            {currentTab === 'feed' && <View style={styles.activeDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabButton}
            onPress={() => setCurrentTab('friends')}
            activeOpacity={0.7}
          >
            <View style={[styles.tabIconBox, { position: 'relative' }]}>
              <Ionicons
                name={currentTab === 'friends' ? 'people' : 'people-outline'}
                size={22}
                color={currentTab === 'friends' ? colors.burgundy : colors.textMuted}
              />
              {friendshipsState.incomingRequests.length > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: -5,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: '#C62828',
                  }}
                />
              )}
            </View>
            <Text style={[styles.tabLabel, currentTab === 'friends' && styles.tabLabelActive]}>
              Arkadaşlar
            </Text>
            {currentTab === 'friends' && <View style={styles.activeDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.createButtonWrapper}
            onPress={() => setCurrentTab('create')}
            activeOpacity={0.8}
          >
            <View style={styles.createButton}>
              <Ionicons name="add" size={26} color="#FFFFFF" />
            </View>
            <Text style={[styles.tabLabel, currentTab === 'create' && styles.tabLabelActive]}>
              Oluştur
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabButton}
            onPress={() => setCurrentTab('inbox')}
            activeOpacity={0.7}
          >
            <View style={styles.tabIconBox}>
              <Ionicons
                name={currentTab === 'inbox' ? 'chatbubbles' : 'chatbubbles-outline'}
                size={21}
                color={currentTab === 'inbox' ? colors.burgundy : colors.textMuted}
              />
            </View>
            <Text style={[styles.tabLabel, currentTab === 'inbox' && styles.tabLabelActive]}>
              Kutum
            </Text>
            {currentTab === 'inbox' && <View style={styles.activeDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabButton}
            onPress={() => setCurrentTab('profile')}
            activeOpacity={0.7}
          >
            <View style={styles.tabIconBox}>
              <Ionicons
                name={currentTab === 'profile' ? 'person' : 'person-outline'}
                size={21}
                color={currentTab === 'profile' ? colors.burgundy : colors.textMuted}
              />
            </View>
            <Text style={[styles.tabLabel, currentTab === 'profile' && styles.tabLabelActive]}>
              Profil
            </Text>
            {currentTab === 'profile' && <View style={styles.activeDot} />}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );

  return wrapForWeb(appBody);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.burgundyDark,
    paddingTop: Platform.OS === 'android' ? 30 : 0,
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  onboardingCard: {
    margin: 24,
    marginTop: 40,
    backgroundColor: colors.cardBg,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  onboardingIcon: {
    fontSize: 42,
    marginBottom: 8,
  },
  onboardingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginBottom: 6,
  },
  onboardingSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  onboardingInput: {
    width: '100%',
    backgroundColor: colors.parchment,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 14,
    textAlign: 'center',
  },
  onboardingBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 18,
    paddingHorizontal: 28,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
  },
  onboardingBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  bottomNav: {
    backgroundColor: colors.parchment,
    borderTopWidth: 2,
    borderTopColor: colors.cardBorder,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  navLace: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    position: 'absolute',
    top: -4,
    left: 0,
    right: 0,
  },
  laceDot: {
    width: 6,
    height: 4,
    backgroundColor: colors.cardBorder,
    borderRadius: 3,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
  },
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  tabButtonActive: {
    transform: [{ scale: 1.05 }],
  },
  tabIconBox: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  tabLabelActive: {
    color: colors.burgundy,
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.burgundy,
    marginTop: 3,
  },
  createButtonWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginTop: -16,
  },
  createButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.parchment,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
    marginBottom: 2,
  },
  createButtonIcon: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: -2,
  },
  webBackdrop: {
    flex: 1,
    backgroundColor: '#E8DFD3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  phoneFrame: {
    width: 390,
    height: '100%',
    maxHeight: 830,
    backgroundColor: '#1E1A1A',
    borderRadius: 44,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 16,
    position: 'relative',
    alignItems: 'center',
  },
  phoneDynamicIsland: {
    position: 'absolute',
    top: 18,
    width: 108,
    height: 24,
    backgroundColor: '#111111',
    borderRadius: 12,
    zIndex: 1000,
  },
  phoneScreen: {
    flex: 1,
    width: '100%',
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: colors.burgundyDark,
  },
  phoneHomeBar: {
    position: 'absolute',
    bottom: 16,
    width: 120,
    height: 4,
    backgroundColor: 'rgba(60, 40, 40, 0.35)',
    borderRadius: 2,
    zIndex: 1000,
  },
  placeholderBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 12,
  },
  placeholderDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  placeholderLogoutBtn: {
    marginTop: 20,
    backgroundColor: '#F7EDEE',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5B8BE',
  },
  placeholderLogoutText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.burgundy,
  },
});
