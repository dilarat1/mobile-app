import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { colors } from '../theme/colors';
import {
  formatAudioSeconds,
  dataUrlToPlayableNativeUri,
  resolveMusicLinkDetails,
} from '../utils/mediaUtils';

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
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [resolvedAudioUri, setResolvedAudioUri] = useState(audioUri || null);
  const [resolvedTitle, setResolvedTitle] = useState(title || '');
  const [resolvedCover, setResolvedCover] = useState(coverUrl || null);
  const [playError, setPlayError] = useState('');

  const webAudioRef = useRef(null);
  const nativePlayerRef = useRef(null);
  const nativeSubRef = useRef(null);

  useEffect(() => {
    setResolvedAudioUri(audioUri || null);
    setResolvedTitle(title || '');
    setResolvedCover(coverUrl || null);
    setPlayError('');
  }, [audioUri, title, coverUrl]);

  // Eski kaydedilmiş Spotify/YouTube linklerinde doğrudan çalınabilir ses yoksa açılır açılmaz arkada çöz
  useEffect(() => {
    let active = true;
    if (!audioUri && externalUrl && (platform === 'spotify' || platform === 'youtube' || platform === 'ytmusic')) {
      resolveMusicLinkDetails({ platform, externalUrl, label: platform }).then((details) => {
        if (!active || !details) return;
        if (details.audioUri) setResolvedAudioUri(details.audioUri);
        if (details.title && (!title || title.includes('Şarkısı'))) {
          setResolvedTitle(details.title);
        }
        if (details.coverUrl && !coverUrl) setResolvedCover(details.coverUrl);
      });
    }
    return () => {
      active = false;
    };
  }, [audioUri, externalUrl, platform, title, coverUrl]);

  const cleanupPlayers = () => {
    if (webAudioRef.current) {
      try {
        webAudioRef.current.pause();
      } catch (e) {
        // ignore
      }
      webAudioRef.current = null;
    }
    if (nativeSubRef.current) {
      try {
        nativeSubRef.current.remove();
      } catch (e) {
        // ignore
      }
      nativeSubRef.current = null;
    }
    if (nativePlayerRef.current) {
      try {
        nativePlayerRef.current.pause();
        nativePlayerRef.current.remove();
      } catch (e) {
        // ignore
      }
      nativePlayerRef.current = null;
    }
  };

  useEffect(() => {
    return () => cleanupPlayers();
  }, []);

  // Audio kaynağı değiştiğinde eski player'ı temizle
  useEffect(() => {
    cleanupPlayers();
    setIsPlaying(false);
    setElapsedSec(0);
  }, [resolvedAudioUri]);

  const togglePlay = async () => {
    setPlayError('');

    // Eğer ses URI'si yoksa ama Spotify/YouTube linki varsa önce çözmeyi dene, olmazsa uygulamada aç
    let activeUri = resolvedAudioUri;
    if (!activeUri && externalUrl) {
      setIsLoadingAudio(true);
      try {
        const details = await resolveMusicLinkDetails({
          platform: platform || 'spotify',
          externalUrl,
          label: platform || 'Müzik',
        });
        if (details?.audioUri) {
          activeUri = details.audioUri;
          setResolvedAudioUri(details.audioUri);
          if (details.coverUrl && !resolvedCover) setResolvedCover(details.coverUrl);
          if (details.title && (!resolvedTitle || resolvedTitle.includes('Şarkısı'))) {
            setResolvedTitle(details.title);
          }
        }
      } finally {
        setIsLoadingAudio(false);
      }

      if (!activeUri) {
        Linking.openURL(externalUrl);
        return;
      }
    }

    if (!activeUri) {
      setPlayError('Bu kasette oynatılacak ses kaydı bulunamadı.');
      return;
    }

    // 1. WEB OYNATICI
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (isPlaying && webAudioRef.current) {
        webAudioRef.current.pause();
        setIsPlaying(false);
        return;
      }

      if (!webAudioRef.current) {
        const audio = new window.Audio(activeUri);
        audio.ontimeupdate = () => {
          setElapsedSec(Math.floor(audio.currentTime || 0));
        };
        audio.onended = () => {
          setIsPlaying(false);
          setElapsedSec(0);
        };
        audio.onerror = () => {
          setIsPlaying(false);
          setPlayError('Ses tarayıcıda oynatılamadı.');
        };
        webAudioRef.current = audio;
      }

      webAudioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setPlayError('Ses oynatılamadı, tekrar dokun.');
        });
      return;
    }

    // 2. MOBİL (iOS / Android) EXPO-AUDIO OYNATICI
    try {
      if (isPlaying && nativePlayerRef.current) {
        nativePlayerRef.current.pause();
        setIsPlaying(false);
        return;
      }

      setIsLoadingAudio(true);
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (!nativePlayerRef.current) {
        const playableUri = await dataUrlToPlayableNativeUri(activeUri);
        const player = createAudioPlayer(playableUri);
        nativePlayerRef.current = player;

        nativeSubRef.current = player.addListener('playbackStatusUpdate', (status) => {
          if (typeof status.currentTime === 'number') {
            setElapsedSec(Math.floor(status.currentTime));
          }
          if (status.didJustFinish) {
            setIsPlaying(false);
            setElapsedSec(0);
            try {
              player.seekTo(0);
            } catch (e) {
              // ignore
            }
          }
        });
      }

      nativePlayerRef.current.play();
      setIsPlaying(true);
    } catch (err) {
      setIsPlaying(false);
      setPlayError('Ses cihazda oynatılamadı.');
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const platformBadge =
    platform === 'spotify'
      ? 'SPOTIFY • RETRO KASET'
      : platform === 'ytmusic'
      ? 'YOUTUBE MUSIC • RETRO KASET'
      : platform === 'youtube'
      ? 'YOUTUBE • RETRO KASET'
      : 'SIDE A • RETRO KASET';

  const showWebIframeOnly = Platform.OS === 'web' && embedUrl && !resolvedAudioUri;

  return (
    <View style={styles.container}>
      {/* Kaset Gövdesi */}
      <View style={styles.cassetteBody}>
        {/* Üst Başlık & Yazar Etiketi */}
        <View style={styles.labelSticker}>
          <View style={styles.labelRow}>
            {resolvedCover ? (
              <Image source={{ uri: resolvedCover }} style={styles.albumThumb} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.cassetteSide}>{platformBadge}</Text>
              <Text style={styles.titleText} numberOfLines={1}>
                {resolvedTitle || 'Sesli Anı Kaydı'}
              </Text>
              <Text style={styles.authorText}>Kaydeden: {author}</Text>
            </View>
          </View>
        </View>

        {/* Eğer Web'de direkt ses akışı yoksa resmi Embed oynatıcıyı göster */}
        {showWebIframeOnly ? (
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
                {isLoadingAudio
                  ? 'YÜKLENİYOR...'
                  : isPlaying
                  ? '▶ ÇALIYOR...'
                  : '⏸ HAZIR'}
              </Text>
              <Text style={styles.durationText}>
                {isPlaying && resolvedAudioUri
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

        {playError ? <Text style={styles.errorText}>{playError}</Text> : null}

        {/* Alt Çalma Kontrolü */}
        {!showWebIframeOnly && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={togglePlay}
            activeOpacity={0.8}
            disabled={isLoadingAudio}
          >
            {isLoadingAudio ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.playButtonText}>
                {isPlaying
                  ? '⏸ Sesi Duraklat'
                  : resolvedAudioUri
                  ? '▶ Ses Kaydını Dinle'
                  : externalUrl
                  ? `▶ ${
                      platform === 'spotify'
                        ? "Spotify'da Dinle"
                        : "YouTube Music'te Dinle"
                    }`
                  : '▶ Ses Kaydını Dinle'}
              </Text>
            )}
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
  errorText: {
    color: '#FFB4B4',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 6,
  },
  playButton: {
    backgroundColor: colors.burgundy,
    borderRadius: 6,
    paddingVertical: 7,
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
