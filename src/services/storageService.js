import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase';
import { initialCapsules } from '../data/mockCapsules';

const CAPSULES_STORAGE_KEY = '@timecapsule_real_v3';
const USER_PROFILE_KEY = '@timecapsule_active_user_v3';
const REGISTERED_USERS_KEY = '@timecapsule_users_db_v3';
const FRIENDSHIPS_STORAGE_KEY = '@timecapsule_friends_v3';

// Kullanıcı adını standartlaştır (Türkçe karakterleri korur, boşlukları kaldırır)
export const normalizeUsername = (username) => {
  if (!username) return '';
  return username
    .trim()
    .replace(/^@+/, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9._çğıöşü]/g, '');
};

// Arama eşleştirmesi için Türkçe karakterleri sadeleştir
const foldTurkish = (str) =>
  (str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');

// Kullanıcı adı belirlememiş hesaplar için otomatik benzersiz kullanıcı adı üret
export const generateDefaultUsername = (name, email, uid = '') => {
  const base =
    normalizeUsername(name || (email ? email.split('@')[0] : '') || 'uye').slice(0, 12) ||
    'uye';
  const suffix =
    String(uid || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-4)
      .toLowerCase() || '01';
  return `${base}_${suffix}`;
};

// Başka kullanıcılara gösterilecek gizlilik korumalı profil (E-posta ve telefon gizlenir)
export const toPublicUser = (u) => {
  if (!u) return null;
  const resolvedUsername = u.username || generateDefaultUsername(u.name, u.email, u.id);
  return {
    id: u.id,
    name: u.name || 'Kullanıcı',
    username: resolvedUsername,
    isVerified: Boolean(u.phone),
    isPrivateAccount: Boolean(u.isPrivateAccount),
    avatar:
      u.avatar ||
      'https://ui-avatars.com/api/?name=' +
        encodeURIComponent(u.name || 'User') +
        '&background=731C28&color=FAF7F2',
  };
};

// Telefon numarasını standartlaştır (örn: "0532 111 22 33" -> "5321112233")
export const normalizePhone = (phone) => {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0090') && digits.length === 14) {
    digits = digits.slice(4);
  }
  if (digits.startsWith('90') && digits.length === 12) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return digits;
};

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600';

// Firestore 1 MB doküman sınırını aşmamak için previewCover içindeki çift Base64 kopyasını temizle
function prepareCapsuleForFirestore(capsule) {
  const copy = JSON.parse(JSON.stringify(capsule));
  if (
    copy.previewCover &&
    typeof copy.previewCover === 'string' &&
    copy.previewCover.startsWith('data:') &&
    Array.isArray(copy.memories) &&
    copy.memories.some((m) => m.type === 'polaroid' && m.image === copy.previewCover)
  ) {
    copy.previewCover = '';
  }
  return copy;
}

// Firestore'dan okunan kapsülde kapak görselini polaroid anısından geri bağla (stok görseli temizle)
function hydrateCapsule(capsule) {
  if (!capsule) return capsule;
  const isStockCover =
    typeof capsule.previewCover === 'string' &&
    capsule.previewCover.includes('photo-1516589178581');
  if (!capsule.previewCover || isStockCover) {
    const firstImg = Array.isArray(capsule.memories)
      ? capsule.memories.find(
          (m) =>
            m.type === 'polaroid' &&
            m.image &&
            !String(m.image).includes('photo-1516589178581')
        )?.image
      : null;
    return {
      ...capsule,
      previewCover: firstImg || '',
    };
  }
  return capsule;
}

export const storageService = {
  // Kayıtlı tüm kullanıcıları getir (Yerel fallback)
  async getRegisteredUsers() {
    try {
      const data = await AsyncStorage.getItem(REGISTERED_USERS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },

  // E-posta, Telefon veya Kullanıcı Adı zaten kayıtlı mı kontrol et
  async checkAccountExists({ email, phone, username }) {
    const normEmail = email.trim().toLowerCase();
    const normPhone = normalizePhone(phone);
    const normUsername = normalizeUsername(username);

    if (isFirebaseConfigured && db) {
      try {
        const usersRef = collection(db, 'users');
        const emailSnap = await getDocs(query(usersRef, where('email', '==', normEmail)));
        if (!emailSnap.empty) {
          return { exists: true, reason: 'Bu e-posta adresi zaten bir hesaba bağlı.' };
        }
        if (normPhone) {
          const phoneSnap = await getDocs(query(usersRef, where('phone', '==', normPhone)));
          if (!phoneSnap.empty) {
            return { exists: true, reason: 'Bu telefon numarası zaten bir hesaba bağlı.' };
          }
        }
        if (normUsername) {
          const unameSnap = await getDocs(query(usersRef, where('username', '==', normUsername)));
          if (!unameSnap.empty) {
            return { exists: true, reason: `@${normUsername} kullanıcı adı zaten alınmış.` };
          }
        }
      } catch (err) {
        console.warn('Firestore checkAccountExists warning:', err.code || err.message);
      }
      return { exists: false };
    }

    const users = await this.getRegisteredUsers();
    const emailMatch = users.find((u) => u.email === normEmail);
    if (emailMatch) {
      return { exists: true, reason: 'Bu e-posta adresi zaten bir hesaba bağlı.' };
    }
    if (normPhone) {
      const phoneMatch = users.find((u) => u.phone === normPhone);
      if (phoneMatch) {
        return { exists: true, reason: 'Bu telefon numarası zaten bir hesaba bağlı.' };
      }
    }
    if (normUsername) {
      const unameMatch = users.find((u) => u.username === normUsername);
      if (unameMatch) {
        return { exists: true, reason: `@${normUsername} kullanıcı adı zaten alınmış.` };
      }
    }
    return { exists: false };
  },

  // Gerçek kayıtlı kullanıcı ara (Yalnızca Kullanıcı Adı veya Ad Soyad ile; e-posta ve telefonla arama kapalı)
  async findRegisteredUser(queryText) {
    const raw = (queryText || '').trim();
    if (!raw) return { found: false };

    const normText = raw.toLowerCase();
    const normUname = normalizeUsername(raw);

    if (isFirebaseConfigured && db) {
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        const allUsers = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const match = allUsers.find(
          (u) =>
            (normUname && u.username && u.username.toLowerCase() === normUname) ||
            (u.name && u.name.toLowerCase() === normText)
        );
        if (match) {
          return { found: true, user: toPublicUser(match) };
        }
        return { found: false };
      } catch (err) {
        console.warn('Firestore findRegisteredUser error:', err.code || err.message);
        return { found: false };
      }
    }

    const localUsers = await this.getRegisteredUsers();
    const localMatch = localUsers.find(
      (u) =>
        (normUname && u.username && u.username.toLowerCase() === normUname) ||
        (u.name && u.name.toLowerCase() === normText)
    );
    return localMatch ? { found: true, user: toPublicUser(localMatch) } : { found: false };
  },

  // Arkadaş ekleme ekranı için kullanıcı arama (Yalnızca @kullaniciadi ve ad soyad ile; telefon/e-posta araması kapalı)
  async searchUsersPublic(queryText, currentUid) {
    const raw = (queryText || '').trim();
    if (!raw) return [];

    const normText = raw.toLowerCase();
    const normUname = normalizeUsername(raw);

    let allUsers = [];
    if (isFirebaseConfigured && db) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (e) {
        allUsers = [];
      }
    } else {
      allUsers = await this.getRegisteredUsers();
    }

    return allUsers
      .filter((u) => u && u.id && u.id !== currentUid)
      .filter((u) => {
        const foldedQuery = foldTurkish(normUname || normText);
        const uNameVal = (u.username || '').toLocaleLowerCase('tr-TR');
        const fullNameVal = (u.name || '').toLocaleLowerCase('tr-TR');
        const unameMatch =
          normUname &&
          (uNameVal.includes(normUname) || foldTurkish(uNameVal).includes(foldedQuery));
        const nameMatch =
          fullNameVal.includes(normText) || foldTurkish(fullNameVal).includes(foldedQuery);
        return unameMatch || nameMatch;
      })
      .map(toPublicUser);
  },

  // Birleşik Kayıt: Firebase varsa gerçek doğrulama e-postası gönderir!
  async registerUser({ fullName, username, email, phone, password }) {
    const normEmail = email.trim().toLowerCase();
    const normPhone = normalizePhone(phone);
    const normUsername = normalizeUsername(username);

    const dup = await this.checkAccountExists({
      email: normEmail,
      phone: normPhone,
      username: normUsername,
    });
    if (dup.exists) {
      return { ok: false, error: dup.reason };
    }

    const avatarUrl =
      'https://ui-avatars.com/api/?name=' +
      encodeURIComponent(fullName.trim()) +
      '&background=731C28&color=FAF7F2';

    if (isFirebaseConfigured && auth && db) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, normEmail, password);
        // Gerçek e-posta doğrulama linki gönder!
        await sendEmailVerification(cred.user);

        const userObj = {
          id: cred.user.uid,
          name: fullName.trim(),
          username: normUsername,
          email: normEmail,
          phone: normPhone,
          phoneDisplay: phone.trim(),
          method: 'unified',
          avatar: avatarUrl,
          createdAt: new Date().toISOString(),
        };
        try {
          await setDoc(doc(db, 'users', cred.user.uid), userObj);
        } catch (fsErr) {
          console.warn('Firestore user write warning:', fsErr.code || fsErr.message);
        }
        return { ok: true, user: userObj, requiresEmailVerification: true };
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          return { ok: false, error: 'Bu e-posta adresi zaten kayıtlı.' };
        }
        return { ok: false, error: err.message || 'Firebase kayıt hatası.' };
      }
    }

    const users = await this.getRegisteredUsers();
    const newUser = {
      id: `usr_${Date.now()}`,
      name: fullName.trim(),
      username: normUsername,
      email: normEmail,
      phone: normPhone,
      phoneDisplay: phone.trim(),
      method: 'unified',
      password,
      avatar: avatarUrl,
      createdAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify([...users, newUser]));
    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(newUser));
    return { ok: true, user: newUser, requiresEmailVerification: false };
  },

  // E-posta doğrulama linkine tıklandı mı kontrol et
  async checkEmailVerified() {
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      return { ok: false, error: 'Aktif kayıt oturumu bulunamadı.' };
    }
    try {
      await auth.currentUser.reload();
      if (!auth.currentUser.emailVerified) {
        return {
          ok: false,
          error:
            'E-postan henüz doğrulanmadı! Gelen kutuna (veya Spam klasörüne) gelen linke tıkladıktan sonra tekrar dene.',
        };
      }
      let userData = {
        id: auth.currentUser.uid,
        name: auth.currentUser.email.split('@')[0],
        email: auth.currentUser.email,
        avatar:
          'https://ui-avatars.com/api/?name=' +
          encodeURIComponent(auth.currentUser.email.split('@')[0]) +
          '&background=731C28&color=FAF7F2',
      };
      try {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) userData = userDoc.data();
      } catch (fsErr) {
        console.warn('Firestore user read warning:', fsErr.code || fsErr.message);
      }
      await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userData));
      return { ok: true, user: userData };
    } catch (err) {
      return { ok: false, error: 'Doğrulama kontrol edilirken hata oluştu.' };
    }
  },

  // Doğrulama mailini tekrar gönder
  async resendVerificationEmail() {
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      return { ok: false, error: 'Aktif kullanıcı bulunamadı.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'Biraz bekleyip tekrar dene.' };
    }
  },

  // Giriş yap: E-posta VEYA Telefon No ile aynı tek hesaba girer
  async loginUser({ identifier, password }) {
    const raw = identifier.trim();
    const isEmail = raw.includes('@');
    const normEmail = raw.toLowerCase();
    const normPhone = normalizePhone(raw);

    if (isFirebaseConfigured && auth && db) {
      try {
        let targetEmail = normEmail;
        if (!isEmail) {
          if (!normPhone || normPhone.length < 10) {
            return { ok: false, error: 'Lütfen geçerli bir telefon numarası gir (örn: 05XX XXX XX XX).' };
          }
          const usersRef = collection(db, 'users');
          const snap = await getDocs(query(usersRef, where('phone', '==', normPhone)));
          if (!snap.empty) {
            targetEmail = snap.docs[0].data().email;
          } else {
            // Yerel önbellekte eşleşmiş telefon varsa kontrol et
            const localUsers = await this.getRegisteredUsers();
            const localMatch = localUsers.find((u) => u.phone === normPhone && u.email);
            if (localMatch) {
              targetEmail = localMatch.email;
            } else {
              return {
                ok: false,
                error:
                  'Bu telefon numarası henüz doğrulanmamış. E-postanla giriş yapıp Profil sekmesinden telefon numaranı doğrulayabilirsin.',
              };
            }
          }
        }

        const cred = await signInWithEmailAndPassword(auth, targetEmail, password);
        if (!cred.user.emailVerified) {
          return {
            ok: false,
            needsVerification: true,
            email: targetEmail,
            error: 'E-posta adresin henüz doğrulanmamış. Lütfen mailindeki doğrulama linkine tıkla.',
          };
        }

        let userData = {
          id: cred.user.uid,
          name: cred.user.displayName || targetEmail.split('@')[0],
          email: targetEmail,
          phone: '',
          phoneDisplay: '',
          avatar:
            'https://ui-avatars.com/api/?name=' +
            encodeURIComponent(cred.user.displayName || targetEmail.split('@')[0]) +
            '&background=731C28&color=FAF7F2',
          createdAt: new Date().toISOString(),
        };
        try {
          const userRef = doc(db, 'users', cred.user.uid);
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            userData = { ...userData, ...userDoc.data(), id: cred.user.uid, email: targetEmail };
          } else {
            // Firestore önceden kapalıyken oluşturulan hesabın kullanıcı kaydını şimdi oluştur
            await setDoc(userRef, userData, { merge: true });
          }
        } catch (fsErr) {
          console.warn('Firestore login user read warning:', fsErr.code || fsErr.message);
        }

        await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userData));
        return { ok: true, user: userData };
      } catch (err) {
        if (err.code === 'auth/too-many-requests') {
          return { ok: false, error: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.' };
        }
        if (err.code === 'auth/user-not-found') {
          return { ok: false, error: 'Bu bilgiyle kayıtlı bir hesap bulunamadı. Lütfen önce Kayıt Ol.' };
        }
        return { ok: false, error: 'E-posta/telefon veya şifre hatalı (veya henüz Firebase kaydın yok).' };
      }
    }

    const users = await this.getRegisteredUsers();
    const found = users.find((u) =>
      isEmail ? u.email === normEmail : u.phone === normPhone
    );

    if (!found) {
      return {
        ok: false,
        error: 'Bu e-posta veya telefon numarasıyla kayıtlı hesap bulunamadı. Lütfen önce Kayıt Ol.',
      };
    }

    if (found.method === 'google' && !found.password) {
      return {
        ok: false,
        error: 'Bu hesap Google ile oluşturulmuş. Lütfen "Google ile Bağlan" butonunu kullan.',
      };
    }

    if (found.password !== password) {
      return { ok: false, error: 'Şifre hatalı! Lütfen tekrar dene.' };
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(found));
    return { ok: true, user: found };
  },

  // Google OAuth dönüşünü (redirect sonrası) yakala ve kullanıcı kaydını tamamla
  async _finalizeGoogleUser(gUser) {
    if (!gUser) return { ok: false };
    const userRef = doc(db, 'users', gUser.uid);
    const existingSnap = await getDoc(userRef);

    let userData;
    if (existingSnap.exists()) {
      userData = existingSnap.data();
      if (!userData.username && userData.needsOnboarding === undefined) {
        userData = { ...userData, needsOnboarding: true };
        await setDoc(userRef, { needsOnboarding: true }, { merge: true });
      }
    } else {
      userData = {
        id: gUser.uid,
        name: gUser.displayName || gUser.email.split('@')[0],
        username: '',
        needsOnboarding: true,
        email: gUser.email.toLowerCase(),
        phone: '',
        isPrivateAccount: false,
        method: 'google',
        avatar:
          gUser.photoURL ||
          'https://ui-avatars.com/api/?name=' +
            encodeURIComponent(gUser.displayName || 'User') +
            '&background=731C28&color=FAF7F2',
        createdAt: new Date().toISOString(),
      };
      await setDoc(userRef, userData);
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userData));
    return { ok: true, user: userData };
  },

  async handleGoogleRedirectResult() {
    if (isFirebaseConfigured && auth && db && Platform.OS === 'web') {
      try {
        const result = await getRedirectResult(auth);
        if (result?.user) {
          return await this._finalizeGoogleUser(result.user);
        }
      } catch (err) {
        console.warn('Google redirect result warning:', err.code || err.message);
      }
    }
    return { ok: false };
  },

  // Gerçek Google OAuth (Web'de doğrudan Google hesabına yönlendirir)
  async loginWithGoogleReal() {
    if (isFirebaseConfigured && auth && db && Platform.OS === 'web') {
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithRedirect(auth, provider);
        return { ok: true, redirecting: true };
      } catch (err) {
        // Redirect desteklenmezse popup fallback dene
        if (err?.code === 'auth/operation-not-supported-in-this-environment') {
          try {
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            const result = await signInWithPopup(auth, provider);
            return await this._finalizeGoogleUser(result.user);
          } catch (popErr) {
            return { ok: false, error: popErr.message || 'Google ile giriş iptal edildi.' };
          }
        }
        return { ok: false, error: err.message || 'Google ile giriş yönlendirilemedi.' };
      }
    }
    return { ok: false, fallbackRequired: true };
  },

  // Google hesabı ile bağlan (Mobil fallback)
  async loginWithGoogle({ email, fullName }) {
    const normEmail = email.trim().toLowerCase();
    const displayName = fullName.trim() || normEmail.split('@')[0];
    const avatarUrl =
      'https://ui-avatars.com/api/?name=' +
      encodeURIComponent(displayName) +
      '&background=731C28&color=FAF7F2';

    const users = await this.getRegisteredUsers();
    let user = users.find((u) => u.email === normEmail);
    if (!user) {
      user = {
        id: `usr_g_${Date.now()}`,
        name: displayName,
        email: normEmail,
        phone: '',
        method: 'google',
        password: null,
        avatar: avatarUrl,
        createdAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify([...users, user]));
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
    return { ok: true, user };
  },

  // Şifre sıfırlama
  async resetPassword({ identifier, newPassword }) {
    const raw = identifier.trim();
    const isEmail = raw.includes('@');
    const normEmail = raw.toLowerCase();
    const normPhone = normalizePhone(raw);

    if (isFirebaseConfigured && auth && db) {
      try {
        let targetEmail = normEmail;
        if (!isEmail) {
          const usersRef = collection(db, 'users');
          const snap = await getDocs(query(usersRef, where('phone', '==', normPhone)));
          if (snap.empty) {
            return { ok: false, error: 'Bu telefon numarasına bağlı bir hesap bulunamadı.' };
          }
          targetEmail = snap.docs[0].data().email;
        }
        await sendPasswordResetEmail(auth, targetEmail);
        return { ok: true, firebaseEmailSent: true };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    const users = await this.getRegisteredUsers();
    const index = users.findIndex((u) =>
      isEmail ? u.email === normEmail : u.phone === normPhone
    );

    if (index === -1) {
      return { ok: false, error: 'Bu bilgiyle kayıtlı bir kullanıcı bulunamadı.' };
    }

    if (users[index].method === 'google' && !users[index].password) {
      return { ok: false, error: 'Google hesaplarının şifresi Google üzerinden yönetilir.' };
    }

    users[index].password = newPassword;
    await AsyncStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    return { ok: true };
  },

  // Mevcut e-posta hesabına telefon numarası eşle / güncelle (Tek hesapta mail + telefon birleştirme)
  async linkPhoneToAccount(currentUser, rawPhone) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }

    const normPhone = normalizePhone(rawPhone);
    if (!normPhone || normPhone.length < 10) {
      return {
        ok: false,
        error: 'Lütfen başında 0 olacak veya 10 haneli olacak şekilde geçerli bir telefon numarası gir (örn: 05XX XXX XX XX).',
      };
    }

    const normEmail = (currentUser.email || auth?.currentUser?.email || '').trim().toLowerCase();
    const uid = auth?.currentUser?.uid || currentUser.id;

    if (isFirebaseConfigured && db) {
      try {
        // Başka bir hesaba bu telefon numarası zaten bağlı mı kontrol et
        const usersRef = collection(db, 'users');
        const phoneSnap = await getDocs(query(usersRef, where('phone', '==', normPhone)));
        const conflict = phoneSnap.docs.find((d) => d.id !== uid);
        if (conflict) {
          return {
            ok: false,
            error: 'Bu telefon numarası zaten başka bir hesaba bağlı.',
          };
        }

        const updatedUser = {
          ...currentUser,
          id: uid,
          email: normEmail,
          phone: normPhone,
          phoneDisplay: rawPhone.trim(),
          updatedAt: new Date().toISOString(),
        };

        await setDoc(doc(db, 'users', uid), updatedUser, { merge: true });
        await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));

        // Yerel fallback listesini de güncelle
        const localUsers = await this.getRegisteredUsers();
        const filtered = localUsers.filter((u) => u.id !== uid && u.email !== normEmail);
        await AsyncStorage.setItem(
          REGISTERED_USERS_KEY,
          JSON.stringify([...filtered, updatedUser])
        );

        return { ok: true, user: updatedUser };
      } catch (err) {
        console.warn('Firestore linkPhoneToAccount error:', err.code || err.message);
        return {
          ok: false,
          error: 'Telefon numarası veritabanına kaydedilemedi: ' + (err.message || ''),
        };
      }
    }

    // Yerel (Firebase yoksa)
    const users = await this.getRegisteredUsers();
    const conflict = users.find((u) => u.phone === normPhone && u.id !== currentUser.id);
    if (conflict) {
      return { ok: false, error: 'Bu telefon numarası zaten başka bir hesaba bağlı.' };
    }

    const updatedUser = {
      ...currentUser,
      phone: normPhone,
      phoneDisplay: rawPhone.trim(),
    };
    const nextUsers = users.some((u) => u.id === currentUser.id)
      ? users.map((u) => (u.id === currentUser.id ? updatedUser : u))
      : [...users, updatedUser];

    await AsyncStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(nextUsers));
    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
    return { ok: true, user: updatedUser };
  },

  // Mevcut veya yeni hesap için benzersiz @kullaniciadi belirle / güncelle
  async updateUsername(currentUser, rawUsername) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }
    const normUsername = normalizeUsername(rawUsername);
    if (!normUsername || normUsername.length < 3 || normUsername.length > 24) {
      return {
        ok: false,
        error: 'Kullanıcı adı en az 3, en fazla 24 karakter olmalı (harf, rakam, nokta veya alt çizgi).',
      };
    }

    const uid = auth?.currentUser?.uid || currentUser.id;

    if (isFirebaseConfigured && db) {
      try {
        const usersRef = collection(db, 'users');
        const snap = await getDocs(query(usersRef, where('username', '==', normUsername)));
        const conflict = snap.docs.find((d) => d.id !== uid);
        if (conflict) {
          return {
            ok: false,
            error: `@${normUsername} kullanıcı adı başka bir kullanıcı tarafından alınmış.`,
          };
        }

        const updatedUser = {
          ...currentUser,
          id: uid,
          username: normUsername,
          updatedAt: new Date().toISOString(),
        };

        await setDoc(doc(db, 'users', uid), updatedUser, { merge: true });
        await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
        this._syncPublicUserInFriendships(uid, updatedUser);
        return { ok: true, user: updatedUser };
      } catch (err) {
        return {
          ok: false,
          error: 'Kullanıcı adı kaydedilemedi: ' + (err.message || ''),
        };
      }
    }

    const users = await this.getRegisteredUsers();
    const conflict = users.find((u) => u.username === normUsername && u.id !== currentUser.id);
    if (conflict) {
      return { ok: false, error: `@${normUsername} kullanıcı adı zaten alınmış.` };
    }
    const updatedUser = { ...currentUser, username: normUsername };
    const nextUsers = users.some((u) => u.id === currentUser.id)
      ? users.map((u) => (u.id === currentUser.id ? updatedUser : u))
      : [...users, updatedUser];
    await AsyncStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(nextUsers));
    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
    return { ok: true, user: updatedUser };
  },

  // Profil adı ve kısa biyografi güncelle
  async updateProfileDetails(currentUser, { name, bio }) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }
    const cleanName = (name || '').trim();
    if (cleanName.length < 2) {
      return { ok: false, error: 'Ad soyad en az 2 karakter olmalı.' };
    }
    const cleanBio = (bio || '').trim().slice(0, 140);
    const uid = auth?.currentUser?.uid || currentUser.id;
    const updatedUser = {
      ...currentUser,
      id: uid,
      name: cleanName,
      bio: cleanBio,
      updatedAt: new Date().toISOString(),
    };

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'users', uid), updatedUser, { merge: true });
        this._syncPublicUserInFriendships(uid, updatedUser);
      } catch (err) {
        return { ok: false, error: 'Profil güncellenemedi: ' + (err.message || '') };
      }
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
    return { ok: true, user: updatedUser };
  },

  async updateProfileAvatar(currentUser, avatarUri) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }
    const uid = auth?.currentUser?.uid || currentUser.id;
    const fallbackAvatar =
      'https://ui-avatars.com/api/?name=' +
      encodeURIComponent(currentUser.name || 'User') +
      '&background=731C28&color=FAF7F2';
    const nextAvatar = avatarUri || fallbackAvatar;
    const updatedUser = {
      ...currentUser,
      id: uid,
      avatar: nextAvatar,
      updatedAt: new Date().toISOString(),
    };

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'users', uid), updatedUser, { merge: true });
        this._syncPublicUserInFriendships(uid, updatedUser);
      } catch (err) {
        return { ok: false, error: 'Profil fotoğrafı kaydedilemedi: ' + (err.message || '') };
      }
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
    return { ok: true, user: updatedUser };
  },

  async updateAccountPrivacy(currentUser, isPrivateAccount) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }
    const uid = auth?.currentUser?.uid || currentUser.id;
    const updatedUser = {
      ...currentUser,
      id: uid,
      isPrivateAccount: Boolean(isPrivateAccount),
      updatedAt: new Date().toISOString(),
    };

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'users', uid), updatedUser, { merge: true });
        this._syncPublicUserInFriendships(uid, updatedUser);
      } catch (err) {
        return { ok: false, error: 'Gizlilik ayarı kaydedilemedi: ' + (err.message || '') };
      }
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(updatedUser));
    return { ok: true, user: updatedUser };
  },

  async completeOnboarding(currentUser, { name, username, phone, skipped }) {
    if (!currentUser || !currentUser.id) {
      return { ok: false, error: 'Aktif kullanıcı oturumu bulunamadı.' };
    }
    const uid = auth?.currentUser?.uid || currentUser.id;
    let workingUser = { ...currentUser, id: uid };

    if (!skipped) {
      const cleanName = (name || '').trim();
      if (cleanName && cleanName.length < 2) {
        return { ok: false, error: 'Ad soyad en az 2 karakter olmalı.' };
      }
      if (cleanName) {
        workingUser.name = cleanName;
      }

      if (username && username.trim()) {
        const uRes = await this.updateUsername(workingUser, username.trim());
        if (!uRes.ok) return uRes;
        workingUser = uRes.user;
      }

      if (phone && phone.trim()) {
        const pRes = await this.linkPhoneNumber(workingUser, phone.trim());
        if (!pRes.ok) return pRes;
        workingUser = pRes.user;
      }
    }

    if (!workingUser.username) {
      workingUser.username = generateDefaultUsername(
        workingUser.name,
        workingUser.email,
        uid
      );
    }

    const finalUser = {
      ...workingUser,
      needsOnboarding: false,
      updatedAt: new Date().toISOString(),
    };

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'users', uid), finalUser, { merge: true });
        this._syncPublicUserInFriendships(uid, finalUser);
      } catch (err) {
        return { ok: false, error: 'Bilgiler kaydedilemedi: ' + (err.message || '') };
      }
    }

    await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(finalUser));
    return { ok: true, user: finalUser };
  },

  _publicUsersMap: {},

  async _syncPublicUserInFriendships(uid, updatedUser) {
    if (!isFirebaseConfigured || !db || !uid || !updatedUser) return;
    try {
      const publicProfile = toPublicUser({ ...updatedUser, id: uid });
      const q = query(collection(db, 'friendships'), where('users', 'array-contains', uid));
      const snap = await getDocs(q);
      await Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data();
          if (data.requesterId === uid) {
            await updateDoc(doc(db, 'friendships', d.id), { requesterInfo: publicProfile });
          } else if (data.recipientId === uid) {
            await updateDoc(doc(db, 'friendships', d.id), { recipientInfo: publicProfile });
          }
        })
      );
    } catch (e) {
      // Non-critical background sync; live users map still resolves updated names
    }
  },

  async loadPublicUsersMap() {
    if (isFirebaseConfigured && db && auth?.currentUser) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        const map = {};
        snap.docs.forEach((d) => {
          const pub = toPublicUser({ id: d.id, ...d.data() });
          if (pub) map[d.id] = { ...pub, bio: d.data()?.bio || '' };
        });
        this._publicUsersMap = map;
        return map;
      } catch (e) {
        console.warn('Firestore loadPublicUsersMap warning:', e.code || e.message);
      }
    }
    const localUsers = await this.getRegisteredUsers();
    const map = {};
    localUsers.forEach((u) => {
      if (u?.id) {
        const pub = toPublicUser(u);
        if (pub) map[u.id] = { ...pub, bio: u.bio || '' };
      }
    });
    this._publicUsersMap = map;
    return map;
  },

  subscribeToPublicUsers(onUpdate) {
    if (isFirebaseConfigured && db && auth?.currentUser) {
      try {
        return onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const map = {};
            snap.docs.forEach((d) => {
              const pub = toPublicUser({ id: d.id, ...d.data() });
              if (pub) map[d.id] = { ...pub, bio: d.data()?.bio || '' };
            });
            this._publicUsersMap = map;
            onUpdate(map);
          },
          (err) => {
            console.warn('Firestore public users snapshot warning:', err.code || err.message);
          }
        );
      } catch (e) {
        console.warn('Public users subscribe error:', e.message);
      }
    }
    return () => {};
  },

  // --- ARKADAŞLIK & İSTEK YÖNETİMİ ---
  _parseFriendships(docs, uid, usersMap = this._publicUsersMap || {}) {
    const friends = [];
    const incomingRequests = [];
    const outgoingRequests = [];

    docs.forEach((d) => {
      if (!d || !Array.isArray(d.users) || !d.users.includes(uid)) return;
      const otherId = d.requesterId === uid ? d.recipientId : d.requesterId;
      const otherInfo = d.requesterId === uid ? d.recipientInfo : d.requesterInfo;
      const liveOther = otherId && usersMap[otherId] ? usersMap[otherId] : null;
      const mergedOther = liveOther
        ? { ...(otherInfo || {}), ...liveOther }
        : otherInfo;

      if (d.status === 'accepted') {
        if (mergedOther) friends.push({ ...mergedOther, friendshipId: d.id });
      } else if (d.status === 'pending') {
        if (d.recipientId === uid) {
          const liveReq = d.requesterId && usersMap[d.requesterId] ? usersMap[d.requesterId] : null;
          const reqInfo = liveReq ? { ...(d.requesterInfo || {}), ...liveReq } : d.requesterInfo;
          incomingRequests.push({ ...reqInfo, friendshipId: d.id });
        } else if (d.requesterId === uid) {
          const liveRec = d.recipientId && usersMap[d.recipientId] ? usersMap[d.recipientId] : null;
          const recInfo = liveRec ? { ...(d.recipientInfo || {}), ...liveRec } : d.recipientInfo;
          outgoingRequests.push({ ...recInfo, friendshipId: d.id });
        }
      }
    });

    return { friends, incomingRequests, outgoingRequests };
  },

  async loadFriendships(uid) {
    if (!uid) return { friends: [], incomingRequests: [], outgoingRequests: [] };
    if (isFirebaseConfigured && db && auth?.currentUser) {
      try {
        if (!this._publicUsersMap || Object.keys(this._publicUsersMap).length === 0) {
          await this.loadPublicUsersMap();
        }
        const q = query(collection(db, 'friendships'), where('users', 'array-contains', uid));
        const snap = await getDocs(q);
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        return this._parseFriendships(docs, uid, this._publicUsersMap);
      } catch (e) {
        console.warn('Firestore loadFriendships warning:', e.code || e.message);
      }
    }
    return { friends: [], incomingRequests: [], outgoingRequests: [] };
  },

  subscribeToFriendships(uid, onUpdate) {
    if (!uid) return () => {};
    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, 'friendships'), where('users', 'array-contains', uid));
        return onSnapshot(
          q,
          (snap) => {
            const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            onUpdate(this._parseFriendships(docs, uid, this._publicUsersMap));
          },
          (err) => {
            console.warn('Firestore friendships warning:', err.code || err.message);
          }
        );
      } catch (e) {
        console.warn('Friendships subscribe error:', e.message);
      }
    }
    return () => {};
  },

  async sendFriendRequest(currentUser, targetPublicUser) {
    if (!currentUser?.id || !targetPublicUser?.id) {
      return { ok: false, error: 'Kullanıcı bilgisi eksik.' };
    }
    const pair = [currentUser.id, targetPublicUser.id].sort();
    const friendshipId = `${pair[0]}_${pair[1]}`;

    const payload = {
      id: friendshipId,
      users: pair,
      requesterId: currentUser.id,
      recipientId: targetPublicUser.id,
      requesterInfo: toPublicUser(currentUser),
      recipientInfo: toPublicUser(targetPublicUser),
      status: 'pending',
      updatedAtMs: Date.now(),
    };

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'friendships', friendshipId), payload);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err.code === 'permission-denied'
              ? 'Firebase Firestore Rules içine friendships izni eklenmeli.'
              : err.message || 'İstek gönderilemedi.',
        };
      }
    }

    try {
      const stored = await AsyncStorage.getItem(FRIENDSHIPS_STORAGE_KEY);
      const list = stored ? JSON.parse(stored) : [];
      const next = [...list.filter((x) => x.id !== friendshipId), payload];
      await AsyncStorage.setItem(FRIENDSHIPS_STORAGE_KEY, JSON.stringify(next));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: 'İstek kaydedilemedi.' };
    }
  },

  async respondFriendRequest(friendshipId, accept) {
    if (!friendshipId) return { ok: false };
    if (isFirebaseConfigured && db) {
      try {
        if (accept) {
          await updateDoc(doc(db, 'friendships', friendshipId), {
            status: 'accepted',
            updatedAtMs: Date.now(),
          });
        } else {
          await deleteDoc(doc(db, 'friendships', friendshipId));
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    try {
      const stored = await AsyncStorage.getItem(FRIENDSHIPS_STORAGE_KEY);
      const list = stored ? JSON.parse(stored) : [];
      const next = accept
        ? list.map((x) => (x.id === friendshipId ? { ...x, status: 'accepted' } : x))
        : list.filter((x) => x.id !== friendshipId);
      await AsyncStorage.setItem(FRIENDSHIPS_STORAGE_KEY, JSON.stringify(next));
      return { ok: true };
    } catch (e) {
      return { ok: false };
    }
  },

  // Aktif oturumu yükle
  async loadUserProfile() {
    try {
      const stored = await AsyncStorage.getItem(USER_PROFILE_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      // Firestore'dan en güncel telefon/profil bilgisini senkronize et
      if (isFirebaseConfigured && db && parsed?.id) {
        try {
          const userDoc = await Promise.race([
            getDoc(doc(db, 'users', parsed.id)),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000)),
          ]);
          if (userDoc && userDoc.exists()) {
            const merged = { ...parsed, ...userDoc.data() };
            await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(merged));
            return merged;
          }
        } catch (e) {
          // ignore network timeout, return local profile
        }
      }
      return parsed;
    } catch (e) {
      return null;
    }
  },

  // Firebase Auth oturum durumunu dinle (Mobil + Web oturum kurtarma)
  subscribeToAuthState(callback) {
    if (isFirebaseConfigured && auth) {
      return onAuthStateChanged(auth, (fbUser) => {
        callback(fbUser);
      });
    }
    return () => {};
  },

  // Kullanıcı profilini (telefon numarası dahil) cihazlar arası canlı dinle
  subscribeToUserProfile(uid, onUpdate) {
    if (isFirebaseConfigured && db && uid) {
      try {
        return onSnapshot(
          doc(db, 'users', uid),
          async (snap) => {
            if (snap.exists()) {
              const remoteUser = snap.data();
              try {
                const stored = await AsyncStorage.getItem(USER_PROFILE_KEY);
                const parsed = stored ? JSON.parse(stored) : {};
                const merged = { ...parsed, ...remoteUser, id: uid };
                await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(merged));
                onUpdate(merged);
              } catch (e) {
                onUpdate({ ...remoteUser, id: uid });
              }
            }
          },
          (err) => {
            console.warn('Firestore user profile snapshot warning:', err.code || err.message);
          }
        );
      } catch (e) {
        console.warn('User profile subscribe error:', e.message);
      }
    }
    return () => {};
  },

  // Çıkış yap
  async logoutUser() {
    try {
      if (isFirebaseConfigured && auth) {
        await signOut(auth);
      }
      await AsyncStorage.removeItem(USER_PROFILE_KEY);
    } catch (e) {
      console.warn('Logout error:', e);
    }
  },

  // Daha önce çevrimdışı / kurallar kapalıyken sadece yerelde kalmış kapsülleri Firestore'a yükle
  async syncLocalCapsulesToFirestore() {
    if (!isFirebaseConfigured || !db || !auth?.currentUser) return;
    try {
      const stored = await AsyncStorage.getItem(CAPSULES_STORAGE_KEY);
      if (!stored) return;
      const localList = JSON.parse(stored);
      if (!Array.isArray(localList) || localList.length === 0) return;

      const snap = await getDocs(collection(db, 'capsules'));
      const remoteIds = new Set(snap.docs.map((d) => d.id));

      for (const cap of localList) {
        if (!cap?.id || !String(cap.id).startsWith('cap_')) continue;
        if (remoteIds.has(cap.id)) continue;

        const payload = prepareCapsuleForFirestore({
          ...cap,
          createdAtMs: cap.createdAtMs || Date.now(),
        });
        const byteSize = JSON.stringify(payload).length;
        if (byteSize > 950000) {
          console.warn('Skipping oversized local capsule (>950KB) for Firestore:', cap.id);
          continue;
        }
        try {
          await setDoc(doc(db, 'capsules', cap.id), payload);
        } catch (uploadErr) {
          console.warn('Local capsule sync warning:', uploadErr.code || uploadErr.message);
        }
      }
    } catch (e) {
      console.warn('syncLocalCapsulesToFirestore warning:', e.code || e.message);
    }
  },

  // Kapsülleri canlı dinle (Firebase varsa gerçek zamanlı, cihazlar arası tam senkron)
  subscribeToCapsules(onUpdate) {
    if (isFirebaseConfigured && db && auth?.currentUser) {
      try {
        const colRef = collection(db, 'capsules');
        return onSnapshot(
          colRef,
          async (snapshot) => {
            const remoteList = snapshot.docs.map((d) => hydrateCapsule(d.data()));
            // Boş önbellek (fromCache) snapshot'ı ile ekranı veya yerel kayıtları asla sıfırlama
            if (remoteList.length === 0 && snapshot.metadata.fromCache) {
              return;
            }
            let localList = [];
            try {
              const stored = await AsyncStorage.getItem(CAPSULES_STORAGE_KEY);
              if (stored) localList = JSON.parse(stored);
            } catch (e) {
              // ignore
            }
            const mergedMap = new Map();
            localList.forEach((c) => {
              if (c && c._pendingSync) {
                mergedMap.set(c.id, hydrateCapsule(c));
              }
            });
            remoteList.forEach((rc) => {
              mergedMap.set(rc.id, rc);
            });
            const merged = Array.from(mergedMap.values()).sort(
              (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
            );
            try {
              await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(merged));
            } catch (e) {
              // ignore
            }
            onUpdate(merged);
          },
          (err) => {
            console.warn('Firestore snapshot warning:', err.code || err.message);
          }
        );
      } catch (err) {
        console.warn('Firestore subscribe error:', err.message);
      }
    }
    return () => {};
  },

  // Kapsülleri yükle (Yerel + Firestore birleşik)
  async loadCapsules() {
    let localList = [];
    try {
      const stored = await AsyncStorage.getItem(CAPSULES_STORAGE_KEY);
      localList = stored ? JSON.parse(stored).map(hydrateCapsule) : initialCapsules;
    } catch (e) {
      localList = initialCapsules;
    }

    if (isFirebaseConfigured && db && auth?.currentUser) {
      try {
        const snap = await getDocs(collection(db, 'capsules'));
        const remoteList = snap.docs.map((d) => hydrateCapsule(d.data()));
        const mergedMap = new Map();
        localList.forEach((c) => {
          if (c && c._pendingSync) {
            mergedMap.set(c.id, hydrateCapsule(c));
          }
        });
        remoteList.forEach((rc) => {
          mergedMap.set(rc.id, rc);
        });
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
        );
        try {
          await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(merged));
        } catch (e) {
          // ignore
        }
        return merged;
      } catch (e) {
        console.warn('Firestore load error:', e);
      }
    }
    return localList;
  },

  // Yeni kapsül kaydet (Önce anında yerel kaydeder, sonra Firestore'a yazar)
  async addCapsule(newCapsule, currentList) {
    const cleanCapsule = hydrateCapsule(
      JSON.parse(
        JSON.stringify({
          ...newCapsule,
          createdAtMs: newCapsule.createdAtMs || Date.now(),
        })
      )
    );
    const pendingCapsule = { ...cleanCapsule, _pendingSync: true };
    const updated = [pendingCapsule, ...(currentList || [])];
    try {
      await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(updated));
    } catch (asErr) {
      console.warn('AsyncStorage save warning:', asErr.message);
    }

    if (isFirebaseConfigured && db) {
      try {
        const firestorePayload = prepareCapsuleForFirestore(cleanCapsule);
        await Promise.race([
          setDoc(doc(db, 'capsules', cleanCapsule.id), firestorePayload),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Firestore timeout')), 12000)
          ),
        ]);
        const syncedList = updated.map((c) =>
          c.id === cleanCapsule.id ? cleanCapsule : c
        );
        try {
          await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(syncedList));
        } catch (e) {
          // ignore
        }
        return syncedList;
      } catch (fsErr) {
        console.warn('Firestore addCapsule warning:', fsErr.code || fsErr.message);
      }
    }
    return updated;
  },

  // Kapsül güncelle (kilit açma / yeni anı ekleme)
  async updateCapsule(capsuleId, updates, currentList) {
    const cleanUpdates = JSON.parse(JSON.stringify(updates));
    const updated = (currentList || []).map((c) =>
      c.id === capsuleId ? { ...c, ...cleanUpdates } : c
    );
    try {
      await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(updated));
    } catch (asErr) {
      console.warn('AsyncStorage update warning:', asErr.message);
    }

    if (isFirebaseConfigured && db) {
      try {
        await Promise.race([
          updateDoc(doc(db, 'capsules', capsuleId), cleanUpdates),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Firestore timeout')), 10000)
          ),
        ]);
      } catch (fsErr) {
        console.warn('Firestore updateCapsule warning:', fsErr.code || fsErr.message);
      }
    }
    return updated;
  },

  // Kapsül sil
  async deleteCapsule(capsuleId, currentList) {
    const updated = (currentList || []).filter((c) => c.id !== capsuleId);
    try {
      await AsyncStorage.setItem(CAPSULES_STORAGE_KEY, JSON.stringify(updated));
    } catch (asErr) {
      console.warn('AsyncStorage delete warning:', asErr.message);
    }

    if (isFirebaseConfigured && db) {
      try {
        await Promise.race([
          deleteDoc(doc(db, 'capsules', capsuleId)),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Firestore timeout')), 10000)
          ),
        ]);
      } catch (fsErr) {
        console.warn('Firestore deleteCapsule warning:', fsErr.code || fsErr.message);
      }
    }
    return updated;
  },
};
