import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { formatRemainingTime } from '../utils/lockUtils';

// Kullanıcı fotoğraf eklemediğinde sistemin koyduğu stok görsel (kapakta asla gösterilmez)
const STOCK_PHOTO_MARKER = 'photo-1516589178581';
const isRealPhoto = (uri) =>
  Boolean(uri) && typeof uri === 'string' && !uri.includes(STOCK_PHOTO_MARKER);

// Galeri düzeni için kompakt kapsül kutucuğu (2 veya 3 sütun)
export default function CapsuleGridTile({ capsule, columns = 2, onPress }) {
  const unlocked = Boolean(capsule.isUnlocked);
  const compact = columns >= 3;
  const memories = Array.isArray(capsule.memories) ? capsule.memories : [];
  const realPhoto = memories.find((m) => m.type === 'polaroid' && isRealPhoto(m.image))?.image;
  const songWithCover = memories.find((m) => m.type === 'cassette' && m.coverUrl);
  const anyCassette = memories.find((m) => m.type === 'cassette');
  const firstNote = memories.find((m) => m.type === 'postit' && m.content)?.content;

  const renderUnlockedCover = () => {
    if (realPhoto) {
      return <Image source={{ uri: realPhoto }} style={styles.coverImg} resizeMode="cover" />;
    }
    if (songWithCover) {
      return (
        <View style={[styles.coverImg, styles.songCover]}>
          <Image source={{ uri: songWithCover.coverUrl }} style={styles.albumArt} resizeMode="cover" />
          {!compact && (
            <Text style={styles.songTitle} numberOfLines={2}>
              {songWithCover.title}
            </Text>
          )}
        </View>
      );
    }
    if (firstNote) {
      return (
        <View style={[styles.coverImg, styles.noteCover]}>
          <View style={styles.notePin} />
          <Text
            style={[styles.noteText, compact && styles.noteTextCompact]}
            numberOfLines={compact ? 4 : 6}
          >
            {firstNote}
          </Text>
        </View>
      );
    }
    if (anyCassette) {
      return (
        <View style={[styles.coverImg, styles.cassetteCover]}>
          <View style={styles.cassetteBody}>
            <View style={styles.cassetteWindow}>
              <View style={styles.spool} />
              <View style={styles.spool} />
            </View>
          </View>
          {!compact && (
            <Text style={styles.cassetteLabel} numberOfLines={1}>
              {anyCassette.title || 'Ses Kaydı'}
            </Text>
          )}
        </View>
      );
    }
    return (
      <View style={[styles.coverImg, styles.envelopeCover]}>
        <Ionicons name="mail-open-outline" size={compact ? 22 : 30} color={colors.burgundy} />
      </View>
    );
  };

  const privacyMeta =
    capsule.visibility === 'self'
      ? { icon: 'eye-off-outline', label: 'Gizli', bg: 'rgba(44, 30, 26, 0.84)' }
      : capsule.visibility === 'self_public'
      ? { icon: 'eye-outline', label: 'Açık', bg: 'rgba(115, 28, 40, 0.82)' }
      : capsule.visibility === 'inbox'
      ? { icon: 'mail-outline', label: 'Kutum', bg: 'rgba(115, 28, 40, 0.88)' }
      : capsule.isGroup
      ? { icon: 'people-outline', label: 'Ortak', bg: 'rgba(33, 92, 50, 0.85)' }
      : { icon: 'person-outline', label: 'Kişisel', bg: 'rgba(74, 17, 25, 0.78)' };

  return (
    <TouchableOpacity
      style={[styles.tile, compact && styles.tileCompact]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={[styles.cover, compact && styles.coverCompact]}>
        {unlocked ? (
          renderUnlockedCover()
        ) : (
          <View style={[styles.coverImg, styles.sealedCover]}>
            <View style={styles.sealRing}>
              <Ionicons name="lock-closed" size={compact ? 16 : 22} color={colors.goldStar} />
            </View>
            {!compact && (
              <Text style={styles.sealedTime} numberOfLines={2}>
                {capsule.locks?.time?.enabled
                  ? capsule.locks.time.isSurpriseDate
                    ? 'Sürpriz gün'
                    : formatRemainingTime(capsule.locks.time)
                  : 'Mühürlü'}
              </Text>
            )}
          </View>
        )}

        <View style={[styles.typeBadge, { backgroundColor: privacyMeta.bg }]}>
          <Ionicons name={privacyMeta.icon} size={10} color="#FFF" />
          {!compact && <Text style={styles.typeBadgeText}>{privacyMeta.label}</Text>}
        </View>
        {unlocked && memories.length > 1 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{memories.length}</Text>
          </View>
        )}
      </View>

      <View style={[styles.info, compact && styles.infoCompact]}>
        <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={1}>
          {capsule.title}
        </Text>
        {!compact && (
          <Text style={styles.meta} numberOfLines={1}>
            {unlocked ? 'Açıldı' : 'Mühürlü'}
            {capsule.mood ? ` • ${capsule.mood}` : ''}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    margin: 5,
    backgroundColor: '#FFFDF8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EADDCB',
    overflow: 'hidden',
  },
  tileCompact: {
    margin: 3,
    borderRadius: 8,
  },
  cover: {
    width: '100%',
    aspectRatio: 0.82,
    position: 'relative',
  },
  coverCompact: {
    aspectRatio: 0.85,
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  noteCover: {
    backgroundColor: '#FFF6D1',
    paddingHorizontal: 12,
    paddingTop: 22,
    paddingBottom: 10,
    backgroundImage:
      'repeating-linear-gradient(transparent, transparent 19px, rgba(195,168,108,0.35) 20px)',
  },
  notePin: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    left: '50%',
    marginLeft: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.pinRed || '#B8323A',
  },
  noteText: {
    fontSize: 12,
    lineHeight: 20,
    color: '#3B2D28',
    fontStyle: 'italic',
  },
  noteTextCompact: {
    fontSize: 9.5,
    lineHeight: 15,
  },
  songCover: {
    backgroundColor: '#2A1A1C',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  albumArt: {
    width: '78%',
    aspectRatio: 1,
    borderRadius: 6,
  },
  songTitle: {
    marginTop: 8,
    color: '#F3E6D3',
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  cassetteCover: {
    backgroundColor: '#EFE2CF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  cassetteBody: {
    width: '82%',
    aspectRatio: 1.6,
    backgroundColor: '#3A2A26',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cassetteWindow: {
    width: '70%',
    height: '42%',
    backgroundColor: '#F6EFE4',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  spool: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#3A2A26',
  },
  cassetteLabel: {
    marginTop: 8,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  envelopeCover: {
    backgroundColor: '#F4E9DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealedCover: {
    backgroundColor: colors.burgundyDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  sealRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealedTime: {
    marginTop: 8,
    color: '#F3E6D3',
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  typeBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(74, 17, 25, 0.75)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  typeBadgeText: {
    color: '#FFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  countBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  countText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  info: {
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  infoCompact: {
    paddingHorizontal: 5,
    paddingVertical: 4,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  titleCompact: {
    fontSize: 10.5,
  },
  meta: {
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
