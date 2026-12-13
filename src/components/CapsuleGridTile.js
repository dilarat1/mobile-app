import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { formatRemainingTime } from '../utils/lockUtils';

// Galeri düzeni için kompakt kapsül kutucuğu (2 veya 3 sütun)
export default function CapsuleGridTile({ capsule, columns = 2, onPress }) {
  const unlocked = Boolean(capsule.isUnlocked);
  const compact = columns >= 3;
  const memories = Array.isArray(capsule.memories) ? capsule.memories : [];
  const firstPhoto = memories.find((m) => m.type === 'polaroid' && m.image)?.image;
  const cover = unlocked ? firstPhoto || capsule.previewCover : null;

  const typeIcon =
    capsule.visibility === 'self'
      ? 'person'
      : capsule.isGroup
      ? 'people'
      : 'mail';

  return (
    <TouchableOpacity
      style={[styles.tile, compact && styles.tileCompact]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={[styles.cover, compact && styles.coverCompact]}>
        {unlocked && cover ? (
          <Image source={{ uri: cover }} style={styles.coverImg} resizeMode="cover" />
        ) : unlocked ? (
          <View style={[styles.coverImg, styles.noteCover]}>
            <Ionicons name="document-text-outline" size={compact ? 20 : 28} color={colors.burgundy} />
          </View>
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

        <View style={styles.typeBadge}>
          <Ionicons name={typeIcon} size={10} color="#FFF" />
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
    padding: 4,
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
