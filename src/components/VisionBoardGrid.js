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

// Kapsülün başlığına, notlarına ve içeriklerine göre görsel panonun estetik temasını belirler
function getBoardVibe(title = '', description = '', items = []) {
  const text = `${title} ${description} ${items
    .map((m) => m.caption || m.content || m.title || '')
    .join(' ')}`.toLocaleLowerCase('tr-TR');

  if (/(aşk|kalp|sevgili|yıldönümü|romantik|seni|love|biz)/.test(text)) {
    return {
      label: 'Romantik Anı Panosu',
      boardBg: '#FDF4F5',
      boardBorder: '#E4BDC4',
      accent: '#9E2A3B',
      tapeA: '#EAB8C0',
      tapeB: '#E2CA9E',
      stickerIcon: 'heart',
    };
  }
  if (/(deniz|sahil|yaz|tatil|üsküdar|boğaz|güneş|gün batımı|plaj)/.test(text)) {
    return {
      label: 'Sahil & Esinti Panosu',
      boardBg: '#F4F8F8',
      boardBorder: '#BFD4D6',
      accent: '#3B6E75',
      tapeA: '#B8D4D8',
      tapeB: '#E2CA9E',
      stickerIcon: 'sunny-outline',
    };
  }
  if (items.some((m) => m.type === 'cassette') && items.every((m) => m.type !== 'polaroid')) {
    return {
      label: 'Retro Plak & Kaset Panosu',
      boardBg: '#FAF5EC',
      boardBorder: '#D8C29D',
      accent: '#731C28',
      tapeA: '#E2CA9E',
      tapeB: '#C7D3BF',
      stickerIcon: 'musical-notes',
    };
  }
  if (/(doğum|parti|mezuniyet|kutlama|arkadaş|ekip|gezi|kamp)/.test(text)) {
    return {
      label: 'Kutlama & Dostluk Panosu',
      boardBg: '#FDF9EE',
      boardBorder: '#DFC9A6',
      accent: '#8A3B46',
      tapeA: '#E7C8D2',
      tapeB: '#C7D3BF',
      stickerIcon: 'sparkles',
    };
  }
  return {
    label: 'Vintage Anı Panosu',
    boardBg: '#FAF4EA',
    boardBorder: '#DFCBB2',
    accent: colors.burgundy,
    tapeA: '#E2CA9E',
    tapeB: '#E7C8D2',
    stickerIcon: 'sparkles',
  };
}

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

  const vibe = getBoardVibe(fallbackTitle, fallbackDescription, items);
  const isThreeCol = items.length >= 5;
  const tilts = ['-2.2deg', '1.8deg', '-1.4deg', '2.4deg', '-1.8deg', '1.2deg'];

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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Ionicons name={vibe.stickerIcon} size={14} color={colors.burgundy} />
              <Text style={styles.zoomAuthorText}>
                Ekleyen: {zoomedItem.author || fallbackAuthor || 'Kullanıcı'}
              </Text>
            </View>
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
                tapeColor={zoomedItem.tapeColor || vibe.tapeA}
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
                tapeColor={zoomedItem.tapeColor || vibe.tapeB}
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
    <View
      style={[
        styles.boardCanvas,
        { backgroundColor: vibe.boardBg, borderColor: vibe.boardBorder },
      ]}
    >
      {/* Üst Köşelerde Dekoratif Çapraz Washi Bantlar */}
      <View
        style={[
          styles.cornerTapeLeft,
          { backgroundColor: vibe.tapeA },
        ]}
      />
      <View
        style={[
          styles.cornerTapeRight,
          { backgroundColor: vibe.tapeB },
        ]}
      />

      {/* Pano Vibe Etiketi + Köşe Süsleri */}
      <View style={styles.vibeHeaderRow}>
        <Ionicons name="sparkles" size={12} color={colors.goldStar} />
        <View style={[styles.vibePill, { borderColor: vibe.boardBorder }]}>
          <Ionicons name={vibe.stickerIcon} size={11} color={vibe.accent} />
          <Text style={[styles.vibePillText, { color: vibe.accent }]}>
            {vibe.label}
          </Text>
        </View>
        <Ionicons name="sparkles" size={12} color={colors.goldStar} />
      </View>

      {/* Asimetrik Scrapbook Kolaj Alanı */}
      <View style={styles.boardGrid}>
        {items.map((mem, idx) => {
          const tilt = tilts[idx % tilts.length];
          const authorName = (mem.author || fallbackAuthor || '').split(' ')[0];
          const isHero = items.length === 1 || (items.length === 3 && idx === 0);
          const tileWidth = isHero ? '100%' : isThreeCol ? '31.2%' : '47.8%';
          const photoHeight = isHero ? 142 : isThreeCol ? 68 : 96;

          if (mem.type === 'polaroid') {
            return (
              <TouchableOpacity
                key={mem.id}
                style={[
                  styles.polaroidTile,
                  { width: tileWidth, transform: [{ rotate: tilt }] },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.86}
              >
                <View
                  style={[
                    styles.miniTape,
                    { backgroundColor: mem.tapeColor || (idx % 2 === 0 ? vibe.tapeA : vibe.tapeB) },
                  ]}
                />
                <View style={styles.photoFrameInner}>
                  <Image
                    source={{ uri: mem.image }}
                    style={[styles.miniPhoto, { height: photoHeight }]}
                    resizeMode="cover"
                  />
                  <Text style={styles.cornerGoldSparkle}>✦</Text>
                </View>
                <Text style={styles.miniCaption} numberOfLines={1}>
                  {mem.caption || 'Anı Karesi'}
                </Text>
                {authorName ? (
                  <View style={[styles.authorChip, { backgroundColor: vibe.boardBg }]}>
                    <Text style={[styles.miniAuthor, { color: vibe.accent }]} numberOfLines={1}>
                      {authorName}
                    </Text>
                  </View>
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
                    backgroundColor: mem.color || '#FFF7D6',
                    transform: [{ rotate: tilt }],
                  },
                ]}
                onPress={() => setZoomedItem(mem)}
                activeOpacity={0.86}
              >
                {/* Raptiye */}
                <View
                  style={[
                    styles.miniPin,
                    { backgroundColor: mem.pinColor || colors.pinRed },
                  ]}
                >
                  <View style={styles.miniPinShine} />
                </View>

                {/* Defter Çizgisi Efekti */}
                <View style={styles.ruledLinesOverlay} pointerEvents="none">
                  <View style={styles.ruledLine} />
                  <View style={styles.ruledLine} />
                  <View style={styles.ruledLine} />
                </View>

                <Text style={styles.miniPostitText} numberOfLines={isThreeCol ? 3 : 4}>
                  “{mem.content}”
                </Text>
                <View style={styles.postitBottomRow}>
                  <Ionicons name="heart" size={9} color={vibe.accent} />
                  <Text style={[styles.miniAuthor, { color: vibe.accent }]} numberOfLines={1}>
                    {authorName || 'Not'}
                  </Text>
                </View>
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
                activeOpacity={0.86}
              >
                <View style={styles.miniCassetteTop}>
                  <Ionicons name="musical-notes" size={12} color={colors.burgundy} />
                  <Text style={styles.miniCassetteTag} numberOfLines={1}>
                    {mem.platform === 'spotify'
                      ? 'SPOTIFY'
                      : mem.platform === 'ytmusic'
                      ? 'YT MUSIC'
                      : 'KASET'}
                  </Text>
                </View>

                <View style={styles.miniCassetteWindow}>
                  <View style={styles.miniSpool} />
                  <View style={styles.miniTapeStrip} />
                  <View style={styles.miniSpool} />
                </View>

                <Text style={styles.miniCassetteTitle} numberOfLines={1}>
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
                activeOpacity={0.86}
              >
                <View
                  style={[
                    styles.miniTape,
                    { backgroundColor: mem.tapeColor || vibe.tapeB },
                  ]}
                />
                <View style={[styles.miniVideoBox, { height: photoHeight - 10 }]}>
                  <Ionicons name="play-circle" size={26} color="#FFFFFF" />
                </View>
                <Text style={styles.miniCaption} numberOfLines={1}>
                  {mem.caption || 'Video'}
                </Text>
                {authorName ? (
                  <Text style={[styles.miniAuthor, { color: vibe.accent }]} numberOfLines={1}>
                    {authorName}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          }

          return null;
        })}
      </View>

      <View style={styles.boardFooterRow}>
        <Text style={styles.tapHintText}>
          Büyütmek veya dinlemek için panodaki herhangi bir anıya dokun
        </Text>
      </View>

      {renderZoomModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  boardCanvas: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 12,
    paddingTop: 10,
    position: 'relative',
    overflow: 'visible',
  },
  cornerTapeLeft: {
    position: 'absolute',
    top: -6,
    left: 14,
    width: 42,
    height: 12,
    borderRadius: 2,
    opacity: 0.85,
    transform: [{ rotate: '-18deg' }],
    zIndex: 10,
  },
  cornerTapeRight: {
    position: 'absolute',
    top: -6,
    right: 14,
    width: 42,
    height: 12,
    borderRadius: 2,
    opacity: 0.85,
    transform: [{ rotate: '18deg' }],
    zIndex: 10,
  },
  vibeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  vibePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  vibePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    alignItems: 'flex-start',
  },
  polaroidTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    padding: 6,
    paddingBottom: 7,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#3A2024',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  miniTape: {
    width: 38,
    height: 9,
    borderRadius: 1.5,
    marginBottom: -5,
    zIndex: 5,
    opacity: 0.9,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  photoFrameInner: {
    width: '100%',
    position: 'relative',
  },
  miniPhoto: {
    width: '100%',
    borderRadius: 3,
    backgroundColor: '#EAD9C0',
    marginBottom: 5,
  },
  cornerGoldSparkle: {
    position: 'absolute',
    bottom: 8,
    right: 4,
    fontSize: 10,
    color: colors.goldStar,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  miniCaption: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#3A2828',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  authorChip: {
    marginTop: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  miniAuthor: {
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
  },
  postitTile: {
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(130, 95, 50, 0.14)',
    padding: 10,
    paddingTop: 16,
    justifyContent: 'space-between',
    minHeight: 112,
    position: 'relative',
    shadowColor: '#3A2024',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  miniPin: {
    position: 'absolute',
    top: 5,
    alignSelf: 'center',
    width: 10,
    height: 10,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 1,
  },
  miniPinShine: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.6)',
    marginTop: -2,
    marginLeft: -2,
  },
  ruledLinesOverlay: {
    ...StyleSheet.absoluteFillObject,
    top: 24,
    paddingHorizontal: 8,
    justifyContent: 'space-evenly',
  },
  ruledLine: {
    height: 1,
    backgroundColor: 'rgba(135, 110, 75, 0.12)',
    width: '100%',
  },
  miniPostitText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    color: '#3A2828',
    lineHeight: 15,
    zIndex: 2,
  },
  postitBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 6,
  },
  cassetteTile: {
    backgroundColor: '#353535',
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#222',
    padding: 8,
    justifyContent: 'space-between',
    minHeight: 112,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  miniCassetteTop: {
    backgroundColor: '#FDFBF5',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderBottomWidth: 2,
    borderBottomColor: colors.burgundy,
  },
  miniCassetteTag: {
    fontSize: 8.5,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  miniCassetteWindow: {
    backgroundColor: '#1E1E1E',
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 5,
  },
  miniSpool: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFF',
    borderWidth: 2.5,
    borderColor: '#888',
  },
  miniTapeStrip: {
    flex: 1,
    height: 3,
    backgroundColor: '#5B3D30',
    marginHorizontal: 6,
  },
  miniCassetteTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  miniCassetteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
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
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#EAE1D3',
    padding: 6,
    alignItems: 'center',
    shadowColor: '#3A2024',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  miniVideoBox: {
    width: '100%',
    borderRadius: 4,
    backgroundColor: '#251D1E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  boardFooterRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  tapHintText: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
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
