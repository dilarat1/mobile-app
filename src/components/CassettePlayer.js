import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { formatAudioSeconds } from '../utils/mediaUtils';

export default function CassettePlayer({
  title,
  duration = '00:15',
  author,
  audioUri,
  embedUrl,
  externalUrl,
  platform,
  coverUrl,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch (e) {
          // ignore
        }
        audioRef.current = null;
      }
    };
  }, []);

  const togglePlay = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && audioUri) {
      if (isPlaying && audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
        return;
      }

      if (!audioRef.current) {
        const audio = new window.Audio(audioUri);
        audio.ontimeupdate = () => {
          setElapsedSec(Math.floor(audio.currentTime || 0));
        };
        audio.onended = () => {
          setIsPlaying(false);
          setElapsedSec(0);
        };
        audio.onerror = () => {
          setIsPlaying(false);
        };
        audioRef.current = audio;
      }

      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
      return;
    }

    if (externalUrl) {
      Linking.openURL(externalUrl);
      return;
    }

    setIsPlaying(!isPlaying);
  };

  const platformBadge =
    platform === 'spotify'
      ? 'SPOTIFY • RETRO KASET'
      : platform === 'ytmusic'
      ? 'YOUTUBE MUSIC • RETRO KASET'
      : platform === 'youtube'
      ? 'YOUTUBE • RETRO KASET'
      : 'SIDE A • RETRO KASET';

  return (
    <View style={styles.container}>
      {/* Kaset Gövdesi */}
      <View style={styles.cassetteBody}>
        {/* Üst Başlık & Yazar Etiketi */}
        <View style={styles.labelSticker}>
          <View style={styles.labelRow}>
            {coverUrl ? (
              <Image source={{ uri: coverUrl }} style={styles.albumThumb} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.cassetteSide}>{platformBadge}</Text>
              <Text style={styles.titleText} numberOfLines={1}>
                {title || 'Sesli Anı Kaydı'}
              </Text>
              <Text style={styles.authorText}>Kaydeden: {author}</Text>
            </View>
          </View>
        </View>

        {/* Eğer Spotify veya YouTube Music Embed Linki Varsa Web'de Doğrudan Oynatıcıyı Göster */}
        {Platform.OS === 'web' && embedUrl ? (
          <View style={styles.embedContainer}>
            {React.createElement('iframe', {
              src: embedUrl,
              width: '100%',
              height: platform === 'spotify' ? '80' : '135',
              frameBorder: '0',
              allow:
                'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
              style: {
                borderRadius: 8,
                border: 'none',
              },
            })}
          </View>
        ) : (
          /* Standart Kaset Makaraları & Şeffaf Pencere */
          <View style={styles.tapeWindow}>
            {/* Sol Makara */}
            <View style={[styles.spool, isPlaying && styles.spoolRotating]}>
              <View style={styles.spoolCenter} />
              <View style={styles.spoolTeeth1} />
              <View style={styles.spoolTeeth2} />
            </View>

            {/* Kaset Manyetik Bandı Çizgisi */}
            <View style={styles.tapeBridge}>
              <Text style={styles.playStateText}>
                {isPlaying ? '▶ ÇALIYOR...' : '⏸ HAZIR'}
              </Text>
              <Text style={styles.durationText}>
                {isPlaying && audioUri
                  ? `${formatAudioSeconds(elapsedSec)} / ${duration}`
                  : duration}
              </Text>
            </View>

            {/* Sağ Makara */}
            <View style={[styles.spool, isPlaying && styles.spoolRotating]}>
              <View style={styles.spoolCenter} />
              <View style={styles.spoolTeeth1} />
              <View style={styles.spoolTeeth2} />
            </View>
          </View>
        )}

        {/* Alt Çalma Kontrolü veya Harici Platform Bağlantısı */}
        {(!embedUrl || Platform.OS !== 'web') && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={togglePlay}
            activeOpacity={0.8}
          >
            <Text style={styles.playButtonText}>
              {isPlaying
                ? '⏸ Sesi Duraklat'
                : externalUrl && !audioUri
                ? `▶ ${
                    platform === 'spotify'
                      ? "Spotify'da Dinle"
                      : "YouTube Music'te Dinle"
                  }`
                : '▶ Ses Kaydını Dinle'}
            </Text>
          </TouchableOpacity>
        )}

        {externalUrl ? (
          <TouchableOpacity
            style={styles.externalLinkBtn}
            onPress={() => Linking.openURL(externalUrl)}
          >
            <Ionicons name="open-outline" size={12} color="#E6D5A8" />
            <Text style={styles.externalLinkText}>
              {platform === 'spotify'
                ? "Spotify'da Tam Şarkıyı Aç"
                : "YouTube Music'te Aç"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 4,
  },
  cassetteBody: {
    width: 265,
    backgroundColor: '#353535',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#222222',
    padding: 10,
    position: 'relative',
  },
  labelSticker: {
    backgroundColor: '#FDFBF5',
    borderRadius: 6,
    padding: 8,
    borderBottomWidth: 3,
    borderBottomColor: colors.burgundy,
    marginBottom: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  albumThumb: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: '#EAD9C0',
  },
  cassetteSide: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.burgundyDark,
    letterSpacing: 1,
  },
  titleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C1C',
    marginTop: 2,
  },
  authorText: {
    fontSize: 10,
    color: '#776565',
    fontStyle: 'italic',
    marginTop: 1,
  },
  embedContainer: {
    width: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#1E1E1E',
  },
  tapeWindow: {
    backgroundColor: '#1E1E1E',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#4A4A4A',
  },
  spool: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#999999',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  spoolRotating: {
    borderColor: colors.goldStar,
  },
  spoolCenter: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2A2A2A',
  },
  spoolTeeth1: {
    position: 'absolute',
    width: 22,
    height: 2,
    backgroundColor: '#666666',
  },
  spoolTeeth2: {
    position: 'absolute',
    width: 2,
    height: 22,
    backgroundColor: '#666666',
  },
  tapeBridge: {
    alignItems: 'center',
  },
  playStateText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.goldStar,
    letterSpacing: 0.5,
  },
  durationText: {
    fontSize: 10,
    color: '#CCCCCC',
    marginTop: 2,
  },
  playButton: {
    backgroundColor: colors.burgundy,
    borderRadius: 6,
    paddingVertical: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  externalLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 6,
  },
  externalLinkText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E6D5A8',
  },
});
