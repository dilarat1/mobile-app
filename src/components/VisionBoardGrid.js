import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import InstaxFrame from './InstaxFrame';
import CassettePlayer from './CassettePlayer';
import PostItNote from './PostItNote';
import VideoMemoryCard from './VideoMemoryCard';

export default function VisionBoardGrid({
  memories = [],
  fallbackAuthor,
  fallbackTitle,
  fallbackDescription,
}) {
  const [zoomedItem, setZoomedItem] = useState(null);

  const items =
    memories && memories.length > 0
      ? memories
      : [
          {
            id: 'fallback_note',
            type: 'postit',
            content: fallbackDescription || fallbackTitle || 'Anı',
            author: fallbackAuthor || 'Kullanıcı',
            color: '#FFF6D1',
            pinColor: colors.pinRed,
          },
        ];

  const isThreeCol = items.length >= 5;
  const tileWidth = items.length === 1 ? '100%' : isThreeCol ? '31.5%' : '48%';
  const photoHeight = isThreeCol ? 64 : items.length === 1 ? 140 : 88;

  const renderZoomModal = () => {
    if (!zoomedItem) return null;

    const modalContent = (
      <View style={styles.zoomOverlay}>
        <TouchableOpacity
          style={styles.zoomBackdropTap}
          activeOpacity={1}
          onPress={() => setZoomedItem(null)}
        />
        <View style={styles.zoomCard}>
          <View style={styles.zoomTopRow}>
            <Text style={styles.zoomAuthorText}>
              Ekleyen: {zoomedItem.author || fallbackAuthor || 'Kullanıcı'}
            </Text>
            <TouchableOpacity
              style={styles.zoomCloseBtn}
              onPress={() => setZoomedItem(null)}
            >
              <Ionicons name="close" size={18} color={colors.burgundyDark} />
            </TouchableOpacity>
          </View>

          <View style={styles.zoomBody}>
            {zoomedItem.type === 'polaroid' && (
              <InstaxFrame
                image={zoomedItem.image}
                caption={zoomedItem.caption}
                date={zoomedItem.date}
                author={zoomedItem.author || fallbackAuthor}
                rotation="0deg"
                tapeColor={zoomedItem.tapeColor}
              />
            )}
            {zoomedItem.type === 'cassette' && (
              <CassettePlayer
                title={zoomedItem.title}
                duration={zoomedItem.duration}
                author={zoomedItem.author || fallbackAuthor}
                audioUri={zoomedItem.audioUri}
                embedUrl={zoomedItem.embedUrl}
                externalUrl={zoomedItem.externalUrl}
                platform={zoomedItem.platform}
                coverUrl={zoomedItem.coverUrl}
              />
            )}
            {zoomedItem.type === 'postit' && (
              <PostItNote
                content={zoomedItem.content}
                author={zoomedItem.author || fallbackAuthor}
                color={zoomedItem.color}
                pinColor={zoomedItem.pinColor}
              />
            )}
            {zoomedItem.type === 'video' && (
              <VideoMemoryCard
                uri={zoomedItem.uri}
                caption={zoomedItem.caption}
                date={zoomedItem.date}
                author={zoomedItem.author || fallbackAuthor}
                tapeColor={zoomedItem.tapeColor}
              />
            )}
          </View>
        </View>
      </View>
    );

    if (Platform.OS === 'web') {
      return (
        <View style={[StyleSheet.absoluteFill, { zIndex: 2000 }]}>
          {modalContent}
        </View>
      );
    }

    return (
      <Modal
        visible={!!zoomedItem}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomedItem(null)}
      >
        {modalContent}
      </Modal>
    );
  };

  return (
    <View style={styles.boardWrap}>
      <View style={styles.boardGrid}>
        {items.map((mem, idx) => {
          const tilt = idx % 2 === 0 ? '-1deg' : '1deg';
          const authorName = (mem.author || fallbackAuthor || '').split(' ')[0];

          if (mem.type === 'polaroid') {
            return (
              <TouchableOpacity
                key={mem.id}
                style={[
                  styles.polaroidTile,
                  { width: tileWidth, transform: [{ rotate: tilt }] },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.miniTape,
                    { backgroundColor: mem.tapeColor || colors.washiKraft },
                  ]}
                />
                <Image
                  source={{ uri: mem.image }}
                  style={[styles.miniPhoto, { height: photoHeight }]}
                  resizeMode="cover"
                />
                <Text style={styles.miniCaption} numberOfLines={1}>
                  {mem.caption || 'Fotoğraf'}
                </Text>
                {authorName ? (
                  <Text style={styles.miniAuthor} numberOfLines={1}>
                    {authorName}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          }

          if (mem.type === 'postit') {
            return (
              <TouchableOpacity
                key={mem.id}
                style={[
                  styles.postitTile,
                  {
                    width: tileWidth,
                    backgroundColor: mem.color || '#FFF6D1',
                    transform: [{ rotate: tilt }],
                  },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.miniPin,
                    { backgroundColor: mem.pinColor || colors.pinRed },
                  ]}
                />
                <Text style={styles.miniPostitText} numberOfLines={isThreeCol ? 3 : 4}>
                  "{mem.content}"
                </Text>
                <Text style={styles.miniAuthor} numberOfLines={1}>
                  — {authorName || 'Not'}
                </Text>
              </TouchableOpacity>
            );
          }

          if (mem.type === 'cassette') {
            return (
              <TouchableOpacity
                key={mem.id}
                style={[
                  styles.cassetteTile,
                  { width: tileWidth, transform: [{ rotate: tilt }] },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.85}
              >
                <View style={styles.miniCassetteTop}>
                  <Ionicons name="musical-notes" size={14} color={colors.burgundy} />
                  <Text style={styles.miniCassetteTag} numberOfLines={1}>
                    {mem.platform === 'spotify'
                      ? 'SPOTIFY'
                      : mem.platform === 'ytmusic'
                      ? 'YT MUSIC'
                      : 'SES'}
                  </Text>
                </View>
                <Text style={styles.miniCassetteTitle} numberOfLines={2}>
                  {mem.title || 'Ses Kaydı'}
                </Text>
                <View style={styles.miniCassetteFooter}>
                  <Text style={styles.miniCassettePlay}>▶ Dinle</Text>
                  {authorName ? (
                    <Text style={styles.miniCassetteAuthor} numberOfLines={1}>
                      {authorName}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }

          if (mem.type === 'video') {
            return (
              <TouchableOpacity
                key={mem.id}
                style={[
                  styles.videoTile,
                  { width: tileWidth, transform: [{ rotate: tilt }] },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.85}
              >
                <View style={styles.miniVideoBox}>
                  <Ionicons name="play-circle" size={26} color="#FFFFFF" />
                </View>
                <Text style={styles.miniCaption} numberOfLines={1}>
                  {mem.caption || 'Video'}
                </Text>
                {authorName ? (
                  <Text style={styles.miniAuthor} numberOfLines={1}>
                    {authorName}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          }

          return null;
        })}
      </View>

      <Text style={styles.tapHintText}>
        Büyütmek veya dinlemek için herhangi bir parçaya dokun
      </Text>

      {renderZoomModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  boardWrap: {
    width: '100%',
  },
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  polaroidTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5DDD0',
    padding: 5,
    paddingBottom: 6,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  miniTape: {
    width: 34,
    height: 8,
    borderRadius: 1,
    marginBottom: -4,
    zIndex: 5,
    opacity: 0.85,
  },
  miniPhoto: {
    width: '100%',
    borderRadius: 3,
    backgroundColor: '#EAD9C0',
    marginBottom: 4,
  },
  miniCaption: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3A2828',
    textAlign: 'center',
  },
  miniAuthor: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.burgundy,
    marginTop: 1,
    textAlign: 'center',
  },
  postitTile: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    padding: 9,
    paddingTop: 14,
    justifyContent: 'space-between',
    minHeight: 102,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  miniPin: {
    position: 'absolute',
    top: 5,
    alignSelf: 'center',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  miniPostitText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    color: '#3A2828',
    lineHeight: 14,
  },
  cassetteTile: {
    backgroundColor: '#353535',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#222',
    padding: 8,
    justifyContent: 'space-between',
    minHeight: 102,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  miniCassetteTop: {
    backgroundColor: '#FDFBF5',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniCassetteTag: {
    fontSize: 8.5,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  miniCassetteTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  miniCassetteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniCassettePlay: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.goldStar,
  },
  miniCassetteAuthor: {
    fontSize: 9,
    color: '#DDD',
  },
  videoTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5DDD0',
    padding: 5,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  miniVideoBox: {
    width: '100%',
    height: 76,
    borderRadius: 4,
    backgroundColor: '#251D1E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tapHintText: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  zoomOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 8, 12, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomBackdropTap: {
    ...StyleSheet.absoluteFillObject,
  },
  zoomCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.parchment,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.cardBorder,
    padding: 14,
    alignItems: 'center',
    zIndex: 10,
  },
  zoomTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  zoomAuthorText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.burgundy,
  },
  zoomCloseBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 5,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  zoomBody: {
    width: '100%',
    alignItems: 'center',
  },
});
