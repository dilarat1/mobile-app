import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

function NativeVideoPlayer({ uri }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  return (
    <VideoView
      style={styles.videoPlayer}
      player={player}
      allowsFullscreen
      allowsPictureInPicture
    />
  );
}

export default function VideoMemoryCard({
  uri,
  caption,
  date,
  author,
  tapeColor = colors.washiRose,
}) {
  return (
    <View style={styles.outerContainer}>
      <View style={[styles.washiTape, { backgroundColor: tapeColor }]} />

      <View style={styles.frame}>
        <View style={styles.videoWrapper}>
          {Platform.OS === 'web' ? (
            <video
              src={uri}
              controls
              style={{
                width: '100%',
                height: 180,
                objectFit: 'cover',
                borderRadius: 4,
                backgroundColor: '#1E1A1A',
              }}
            />
          ) : (
            <NativeVideoPlayer uri={uri} />
          )}
          <View style={styles.videoBadge}>
            <Ionicons name="videocam" size={11} color="#FFFFFF" />
            <Text style={styles.videoBadgeText}>Kısa Video</Text>
          </View>
        </View>

        <View style={styles.captionArea}>
          <Text style={styles.captionText}>{caption || 'Kısa Video Anısı'}</Text>
          {date ? <Text style={styles.dateText}>{date}</Text> : null}
          {author ? (
            <Text style={{ fontSize: 9.5, fontWeight: '700', color: colors.burgundy, marginTop: 3 }}>
              Ekleyen: {author}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    marginVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 4,
  },
  washiTape: {
    width: 70,
    height: 16,
    borderRadius: 2,
    opacity: 0.85,
    marginBottom: -8,
    zIndex: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  frame: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    paddingBottom: 14,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ECE5DB',
    width: 250,
    alignItems: 'center',
  },
  videoWrapper: {
    width: 230,
    height: 180,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#1E1A1A',
    position: 'relative',
  },
  videoPlayer: {
    width: 230,
    height: 180,
  },
  videoBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(115, 28, 40, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  videoBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  captionArea: {
    marginTop: 8,
    width: '100%',
    alignItems: 'center',
  },
  captionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3A2828',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  dateText: {
    fontSize: 10,
    color: '#8C7777',
    marginTop: 2,
  },
});
