import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export default function CameraCaptureModal({ visible, onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [errorMsg, setErrorMsg] = useState('');
  const [isReady, setIsReady] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsReady(false);
  };

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') {
      stopStream();
      return;
    }

    let cancelled = false;
    setErrorMsg('');
    setIsReady(false);

    async function startCamera() {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setErrorMsg('Tarayıcında kamera erişimi desteklenmiyor.');
        return;
      }

      try {
        stopStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            if (!cancelled) setIsReady(true);
          };
        }
      } catch (err) {
        setErrorMsg(
          'Kamera izni verilmedi veya cihazda kamera bulunamadı. Tarayıcı adres çubuğundan kamera iznini açabilirsin.'
        );
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [visible, facingMode]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 1080;
    let w = video.videoWidth;
    let h = video.videoHeight;
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    stopStream();
    if (onCapture) onCapture(dataUrl);
    if (onClose) onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
              <Ionicons name="close" size={22} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.title}>Anlık Fotoğraf Çek</Text>
            <TouchableOpacity
              onPress={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              style={styles.iconBtn}
            >
              <Ionicons name="camera-reverse-outline" size={21} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.previewBox}>
            {errorMsg ? (
              <View style={styles.errorWrap}>
                <Ionicons name="videocam-off-outline" size={32} color={colors.goldStar} />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRadius: 14,
                }}
              />
            )}
          </View>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={[styles.shutterBtn, (!isReady || !!errorMsg) && { opacity: 0.45 }]}
              onPress={handleSnap}
              disabled={!isReady || !!errorMsg}
              activeOpacity={0.85}
            >
              <View style={styles.shutterInner} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 10, 12, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1E1416',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.goldStar,
    overflow: 'hidden',
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FAF7F2',
    fontSize: 15,
    fontWeight: '800',
  },
  previewBox: {
    width: '100%',
    aspectRatio: 0.85,
    backgroundColor: '#0E090A',
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorWrap: {
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#F3E6D3',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  controlsRow: {
    paddingTop: 16,
    paddingBottom: 6,
    alignItems: 'center',
  },
  shutterBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 4,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.burgundy,
  },
});
