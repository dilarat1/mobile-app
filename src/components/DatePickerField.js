import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const DAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export default function DatePickerField({ selectedDate, onSelectDate }) {
  const initial = selectedDate ? new Date(selectedDate) : new Date(Date.now() + 7 * 86400000);

  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedHour, setSelectedHour] = useState(initial.getHours());
  const [selectedMinute, setSelectedMinute] = useState(0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  // Pazartesi = 0 ... Pazar = 6
  const firstDayRaw = new Date(viewYear, viewMonth, 1).getDay();
  const startOffset = firstDayRaw === 0 ? 6 : firstDayRaw - 1;

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const emitDate = (year, month, day, hour, minute) => {
    const dt = new Date(year, month, day, hour, minute, 0, 0);
    onSelectDate(dt);
  };

  const handleDayPress = (day) => {
    const candidate = new Date(viewYear, viewMonth, day);
    if (candidate < today) return;
    emitDate(viewYear, viewMonth, day, selectedHour, selectedMinute);
  };

  const handleHourChange = (hour) => {
    setSelectedHour(hour);
    const cur = selectedDate ? new Date(selectedDate) : initial;
    emitDate(cur.getFullYear(), cur.getMonth(), cur.getDate(), hour, selectedMinute);
  };

  const curSelected = selectedDate ? new Date(selectedDate) : initial;
  const formattedFull = `${curSelected.getDate()} ${MONTHS_TR[curSelected.getMonth()]} ${curSelected.getFullYear()}, ${String(selectedHour).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      {/* Seçili Standart Tarih Önizlemesi */}
      <View style={styles.selectedSummary}>
        <Ionicons name="calendar-outline" size={16} color={colors.burgundy} />
        <Text style={styles.selectedText}>{formattedFull}</Text>
      </View>

      {/* Ay / Yıl Navigasyonu */}
      <View style={styles.monthHeader}>
        <TouchableOpacity style={styles.navBtn} onPress={handlePrevMonth}>
          <Ionicons name="chevron-back" size={18} color={colors.burgundyDark} />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>
          {MONTHS_TR[viewMonth]} {viewYear}
        </Text>
        <TouchableOpacity style={styles.navBtn} onPress={handleNextMonth}>
          <Ionicons name="chevron-forward" size={18} color={colors.burgundyDark} />
        </TouchableOpacity>
      </View>

      {/* Gün Başlıkları */}
      <View style={styles.weekRow}>
        {DAYS_SHORT_TR.map((d) => (
          <Text key={d} style={styles.weekDayText}>
            {d}
          </Text>
        ))}
      </View>

      {/* Takvim Grid */}
      <View style={styles.daysGrid}>
        {cells.map((day, idx) => {
          if (!day) {
            return <View key={`empty-${idx}`} style={styles.dayCell} />;
          }
          const cellDate = new Date(viewYear, viewMonth, day);
          const isPast = cellDate < today;
          const isSelected =
            curSelected.getFullYear() === viewYear &&
            curSelected.getMonth() === viewMonth &&
            curSelected.getDate() === day;

          return (
            <TouchableOpacity
              key={`day-${day}`}
              style={[
                styles.dayCell,
                isSelected && styles.dayCellSelected,
                isPast && styles.dayCellPast,
              ]}
              onPress={() => handleDayPress(day)}
              disabled={isPast}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.dayText,
                  isSelected && styles.dayTextSelected,
                  isPast && styles.dayTextPast,
                ]}
              >
                {day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Saat Seçimi */}
      <Text style={styles.hourLabel}>Açılış Saati Seç:</Text>
      <View style={styles.hoursRow}>
        {[9, 12, 15, 18, 20, 0].map((hr) => {
          const active = selectedHour === hr;
          return (
            <TouchableOpacity
              key={hr}
              style={[styles.hourPill, active && styles.hourPillActive]}
              onPress={() => handleHourChange(hr)}
            >
              <Text style={[styles.hourText, active && styles.hourTextActive]}>
                {String(hr).padStart(2, '0')}:00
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
    backgroundColor: '#FFFDF9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    marginTop: 8,
  },
  selectedSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F6E6E7',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginBottom: 10,
  },
  selectedText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  navBtn: {
    padding: 4,
    borderRadius: 8,
    backgroundColor: colors.parchment,
  },
  monthTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekDayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  dayCellSelected: {
    backgroundColor: colors.burgundy,
  },
  dayCellPast: {
    opacity: 0.3,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayTextPast: {
    color: colors.textMuted,
  },
  hourLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  hoursRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  hourPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  hourPillActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  hourText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  hourTextActive: {
    color: '#FFFFFF',
  },
});
