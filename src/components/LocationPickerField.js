import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export default function LocationPickerField({ selectedLocation, onSelectLocation }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isGettingGps, setIsGettingGps] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(
    selectedLocation?.radiusMeters || 100
  );

  // OpenStreetMap Nominatim ile gerçek harita araması (Ücretsiz & API Key gerektirmez)
  const handleSearchPlaces = async () => {
    setErrorMsg('');
    const q = searchQuery.trim();
    if (!q) return;

    setIsSearching(true);
    try {
      const url =
        'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&accept-language=tr&q=' +
        encodeURIComponent(q);

      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });
      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        setResults([]);
        setErrorMsg('Bu isimle bir konum bulunamadı. Daha genel bir yer adı dene.');
        return;
      }

      const mapped = data.map((item) => {
        const parts = (item.display_name || '').split(',');
        const shortName = parts.slice(0, 2).join(',').trim();
        return {
          placeId: String(item.place_id),
          name: shortName || item.display_name,
          fullAddress: item.display_name,
          latitude: parseFloat(item.lat),
          longitude: parseFloat(item.lon),
        };
      });
      setResults(mapped);
    } catch (err) {
      setErrorMsg('Harita araması sırasında bağlantı hatası oluştu.');
    } finally {
      setIsSearching(false);
    }
  };

  // Cihazın anlık GPS konumunu al
  const handleUseCurrentLocation = async () => {
    setErrorMsg('');
    setIsGettingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Konum izni verilmedi. Lütfen tarayıcı/telefon ayarlarından izin ver.');
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;

      // Koordinattan açık adres bul
      let placeName = `Konum (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
      let fullAddress = '';
      try {
        const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=tr&lat=${lat}&lon=${lon}`;
        const res = await fetch(revUrl);
        const revData = await res.json();
        if (revData?.display_name) {
          const parts = revData.display_name.split(',');
          placeName = parts.slice(0, 2).join(',').trim();
          fullAddress = revData.display_name;
        }
      } catch (_) {}

      onSelectLocation({
        name: placeName,
        fullAddress,
        latitude: lat,
        longitude: lon,
        radiusMeters,
      });
      setResults([]);
    } catch (err) {
      setErrorMsg('Anlık konum alınamadı.');
    } finally {
      setIsGettingGps(false);
    }
  };

  const handlePickPlace = (place) => {
    onSelectLocation({
      ...place,
      radiusMeters,
    });
    setResults([]);
  };

  const handleRadiusChange = (rad) => {
    setRadiusMeters(rad);
    if (selectedLocation) {
      onSelectLocation({
        ...selectedLocation,
        radiusMeters: rad,
      });
    }
  };

  const openInGoogleMaps = () => {
    if (!selectedLocation?.latitude || !selectedLocation?.longitude) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${selectedLocation.latitude},${selectedLocation.longitude}`;
    Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      {/* Seçili Mekan Özeti */}
      {selectedLocation ? (
        <View style={styles.selectedCard}>
          <View style={styles.selectedTopRow}>
            <Ionicons name="location" size={16} color={colors.burgundy} />
            <Text style={styles.selectedName} numberOfLines={1}>
              {selectedLocation.name}
            </Text>
            <TouchableOpacity onPress={() => onSelectLocation(null)}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {selectedLocation.fullAddress ? (
            <Text style={styles.selectedAddress} numberOfLines={2}>
              {selectedLocation.fullAddress}
            </Text>
          ) : null}
          <View style={styles.coordsRow}>
            <Text style={styles.coordsText}>
              {selectedLocation.latitude?.toFixed(5)}, {selectedLocation.longitude?.toFixed(5)}
            </Text>
            <TouchableOpacity style={styles.mapsLinkBtn} onPress={openInGoogleMaps}>
              <Ionicons name="map-outline" size={12} color={colors.burgundy} />
              <Text style={styles.mapsLinkText}>Google Maps'te Gör</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Arama Kutusu */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Mekan, okul, kafe veya mahalle ara..."
          placeholderTextColor="#998"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearchPlaces}
        />
        <TouchableOpacity
          style={styles.searchBtn}
          onPress={handleSearchPlaces}
          disabled={isSearching}
        >
          {isSearching ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.searchBtnText}>Ara</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Anlık GPS Konumu Butonu */}
      <TouchableOpacity
        style={styles.gpsBtn}
        onPress={handleUseCurrentLocation}
        disabled={isGettingGps}
      >
        {isGettingGps ? (
          <ActivityIndicator size="small" color={colors.burgundy} />
        ) : (
          <Ionicons name="navigate-outline" size={15} color={colors.burgundy} />
        )}
        <Text style={styles.gpsBtnText}>
          {isGettingGps ? 'Konum alınıyor...' : 'Şu Anki Konumumu Kullan (GPS)'}
        </Text>
      </TouchableOpacity>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {/* Arama Sonuçları */}
      {results.length > 0 && (
        <View style={styles.resultsList}>
          {results.map((item) => (
            <TouchableOpacity
              key={item.placeId}
              style={styles.resultItem}
              onPress={() => handlePickPlace(item)}
            >
              <Ionicons name="pin-outline" size={15} color={colors.burgundy} />
              <View style={styles.resultTextCol}>
                <Text style={styles.resultName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.resultAddress} numberOfLines={1}>
                  {item.fullAddress}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Mesafe / Yarıçap Seçici */}
      <Text style={styles.radiusLabel}>Kilit Açılma Yarıçapı:</Text>
      <View style={styles.radiusRow}>
        {[50, 100, 250, 500].map((rad) => {
          const active = radiusMeters === rad;
          return (
            <TouchableOpacity
              key={rad}
              style={[styles.radiusPill, active && styles.radiusPillActive]}
              onPress={() => handleRadiusChange(rad)}
            >
              <Text
                style={[styles.radiusText, active && styles.radiusTextActive]}
              >
                {rad}m
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
  },
  selectedCard: {
    backgroundColor: '#F6E6E7',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.burgundy,
    padding: 10,
    marginBottom: 10,
  },
  selectedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  selectedAddress: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 14,
  },
  coordsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(115, 28, 40, 0.15)',
  },
  coordsText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  mapsLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mapsLinkText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.burgundy,
    textDecorationLine: 'underline',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#FFFDF9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: colors.textPrimary,
  },
  searchBtn: {
    backgroundColor: colors.burgundy,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 58,
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFDF9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: 8,
    marginTop: 8,
  },
  gpsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.burgundyDark,
  },
  errorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8B1E1E',
    marginTop: 6,
  },
  resultsList: {
    backgroundColor: '#FFFDF9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginTop: 8,
    overflow: 'hidden',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F0E8DC',
  },
  resultTextCol: {
    flex: 1,
  },
  resultName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  resultAddress: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  radiusLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  radiusPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
  },
  radiusPillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  radiusText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  radiusTextActive: {
    color: '#FFFFFF',
  },
});
