import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const DAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

export default function DatePickerField({ selectedDate, onSelectDate }) {
  const initial = selectedDate ? new Date(selectedDate) : new Date(Date.now() + 7 * 86400000);
  const currentYear = new Date().getFullYear();
  const YEARS = Array.from({ length: 55 }, (_, i) => currentYear + i);

  const [isOpen, setIsOpen] = useState(true);
  // 'calendar' | 'month' | 'year' | 'time'
  const [pickerMode, setPickerMode] = useState('calendar');

  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedHour, setSelectedHour] = useState(initial.getHours());
  const [selectedMinute, setSelectedMinute] = useState(initial.getMinutes());

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayRaw = new Date(viewYear, viewMonth, 1).getDay();
  const startOffset = firstDayRaw === 0 ? 6 : firstDayRaw - 1;

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const curSelected = selectedDate ? new Date(selectedDate) : initial;

  const emitDate = (year, month, day, hour, minute) => {
    const dt = new Date(year, month, day, hour, minute, 0, 0);
    onSelectDate(dt);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > currentYear) {
        setViewMonth(11);
        setViewYear(viewYear - 1);
      }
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

  const handleDayPress = (day) => {
    const candidate = new Date(viewYear, viewMonth, day);
    if (candidate < today) return;
    emitDate(viewYear, viewMonth, day, selectedHour, selectedMinute);
  };

  const handleSelectMonth = (monthIdx) => {
    setViewMonth(monthIdx);
    const maxDay = new Date(viewYear, monthIdx + 1, 0).getDate();
    const safeDay = Math.min(curSelected.getDate(), maxDay);
    const candidate = new Date(viewYear, monthIdx, safeDay);
    if (candidate >= today) {
      emitDate(viewYear, monthIdx, safeDay, selectedHour, selectedMinute);
    }
    setPickerMode('calendar');
  };

  const handleSelectYear = (year) => {
    setViewYear(year);
    const maxDay = new Date(year, viewMonth + 1, 0).getDate();
    const safeDay = Math.min(curSelected.getDate(), maxDay);
    const candidate = new Date(year, viewMonth, safeDay);
    if (candidate >= today) {
      emitDate(year, viewMonth, safeDay, selectedHour, selectedMinute);
    }
    setPickerMode('calendar');
  };

  const handleHourSelect = (hr) => {
    setSelectedHour(hr);
    emitDate(
      curSelected.getFullYear(),
      curSelected.getMonth(),
      curSelected.getDate(),
      hr,
      selectedMinute
    );
  };

  const handleMinuteSelect = (min) => {
    setSelectedMinute(min);
    emitDate(
      curSelected.getFullYear(),
      curSelected.getMonth(),
      curSelected.getDate(),
      selectedHour,
      min
    );
  };

  const formattedDate = `${curSelected.getDate()} ${MONTHS_TR[curSelected.getMonth()]} ${curSelected.getFullYear()}`;
  const formattedTime = `${String(selectedHour).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      {/* Üst Kompakt Tarih + Saat Kutucukları */}
      <View style={styles.summaryRow}>
        <TouchableOpacity
          style={[
            styles.summaryPill,
            styles.summaryPillDate,
            isOpen && pickerMode !== 'time' && styles.summaryPillActive,
          ]}
          onPress={() => {
            setPickerMode('calendar');
            setIsOpen(true);
          }}
        >
          <Ionicons name="calendar-outline" size={14} color={colors.burgundy} />
          <Text style={styles.summaryText}>{formattedDate}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.summaryPill,
            isOpen && pickerMode === 'time' && styles.summaryPillActive,
          ]}
          onPress={() => {
            setPickerMode('time');
            setIsOpen(true);
          }}
        >
          <Ionicons name="time-outline" size={14} color={colors.burgundy} />
          <Text style={styles.summaryText}>{formattedTime}</Text>
          <Ionicons name="chevron-down" size={12} color={colors.burgundy} />
        </TouchableOpacity>
      </View>

      {/* AÇIKSA: TAKVİM / AY / YIL / SAAT EKRANI */}
      {isOpen && (
        <View style={styles.expandedBody}>
          {/* ================= 1. TAKVİM GÖRÜNÜMÜ ================= */}
          {pickerMode === 'calendar' && (
            <View>
              <View style={styles.monthHeader}>
                <TouchableOpacity style={styles.navBtn} onPress={handlePrevMonth}>
                  <Ionicons name="chevron-back" size={16} color={colors.burgundyDark} />
                </TouchableOpacity>

                <View style={styles.monthYearButtons}>
                  <TouchableOpacity
                    style={styles.selectorChip}
                    onPress={() => setPickerMode('month')}
                  >
                    <Text style={styles.selectorChipText}>{MONTHS_TR[viewMonth]}</Text>
                    <Ionicons name="chevron-down" size={12} color={colors.burgundyDark} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.selectorChip}
                    onPress={() => setPickerMode('year')}
                  >
                    <Text style={styles.selectorChipText}>{viewYear}</Text>
                    <Ionicons name="chevron-down" size={12} color={colors.burgundyDark} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.navBtn} onPress={handleNextMonth}>
                  <Ionicons name="chevron-forward" size={16} color={colors.burgundyDark} />
                </TouchableOpacity>
              </View>

              <View style={styles.weekRow}>
                {DAYS_SHORT_TR.map((d) => (
                  <Text key={d} style={styles.weekDayText}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {cells.map((day, idx) => {
                  if (!day) return <View key={`empty-${idx}`} style={styles.dayCell} />;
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

              {/* ONAY TUŞU: Tarihi onaylar ve takvimi kapatır */}
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={() => setIsOpen(false)}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                <Text style={styles.confirmBtnText}>Onayla</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================= 2. AY SEÇİCİ ================= */}
          {pickerMode === 'month' && (
            <View>
              <View style={styles.subHeader}>
                <Text style={styles.subHeaderTitle}>Ay Seç ({viewYear})</Text>
                <TouchableOpacity onPress={() => setPickerMode('calendar')}>
                  <Text style={styles.closeSubText}>İptal</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.monthGrid}>
                {MONTHS_TR.map((m, idx) => {
                  const active = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.monthGridItem, active && styles.gridItemActive]}
                      onPress={() => handleSelectMonth(idx)}
                    >
                      <Text
                        style={[
                          styles.gridItemText,
                          active && styles.gridItemTextActive,
                        ]}
                      >
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* ================= 3. YIL SEÇİCİ ================= */}
          {pickerMode === 'year' && (
            <View>
              <View style={styles.subHeader}>
                <Text style={styles.subHeaderTitle}>Yıl Seç</Text>
                <TouchableOpacity onPress={() => setPickerMode('calendar')}>
                  <Text style={styles.closeSubText}>İptal</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.yearScroll} nestedScrollEnabled>
                <View style={styles.yearGrid}>
                  {YEARS.map((yr) => {
                    const active = yr === viewYear;
                    return (
                      <TouchableOpacity
                        key={yr}
                        style={[styles.yearGridItem, active && styles.gridItemActive]}
                        onPress={() => handleSelectYear(yr)}
                      >
                        <Text
                          style={[
                            styles.gridItemText,
                            active && styles.gridItemTextActive,
                          ]}
                        >
                          {yr}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}

          {/* ================= 4. SAAT VE DAKİKA SEÇİCİ ================= */}
          {pickerMode === 'time' && (
            <View>
              <View style={styles.subHeader}>
                <Text style={styles.subHeaderTitle}>Saat Seç ({formattedTime})</Text>
                <TouchableOpacity
                  style={styles.doneTimeBtn}
                  onPress={() => setIsOpen(false)}
                >
                  <Text style={styles.doneTimeText}>Onayla</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.timeColumns}>
                <View style={styles.timeCol}>
                  <Text style={styles.timeColHeader}>Saat</Text>
                  <ScrollView style={styles.timeScroll} nestedScrollEnabled>
                    {HOURS.map((hr) => {
                      const active = hr === selectedHour;
                      return (
                        <TouchableOpacity
                          key={`hr-${hr}`}
                          style={[styles.timeOption, active && styles.timeOptionActive]}
                          onPress={() => handleHourSelect(hr)}
                        >
                          <Text
                            style={[
                              styles.timeOptionText,
                              active && styles.timeOptionTextActive,
                            ]}
                          >
                            {String(hr).padStart(2, '0')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                <Text style={styles.timeColon}>:</Text>

                <View style={styles.timeCol}>
                  <Text style={styles.timeColHeader}>Dakika</Text>
                  <ScrollView style={styles.timeScroll} nestedScrollEnabled>
                    {MINUTES.map((min) => {
                      const active = min === selectedMinute;
                      return (
                        <TouchableOpacity
                          key={`min-${min}`}
                          style={[styles.timeOption, active && styles.timeOptionActive]}
                          onPress={() => handleMinuteSelect(min)}
                        >
                          <Text
                            style={[
                              styles.timeOptionText,
                              active && styles.timeOptionTextActive,
                            ]}
                          >
                            {String(min).padStart(2, '0')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFDF9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 10,
    marginTop: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.parchment,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  summaryPillDate: {
    flex: 1,
  },
  summaryPillActive: {
    backgroundColor: '#F6E6E7',
    borderColor: colors.burgundy,
  },
  summaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  expandedBody: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFE7DA',
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  navBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: colors.parchment,
  },
  monthYearButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  selectorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.parchment,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  selectorChipText: {
    fontSize: 12,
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
  confirmBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.burgundy,
    paddingVertical: 9,
    borderRadius: 10,
  },
  confirmBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  subHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.burgundyDark,
  },
  closeSubText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  monthGridItem: {
    width: '31.5%',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.parchment,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  yearScroll: {
    maxHeight: 200,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  yearGridItem: {
    width: '23%',
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.parchment,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  gridItemActive: {
    backgroundColor: colors.burgundy,
    borderColor: colors.burgundyDark,
  },
  gridItemText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  gridItemTextActive: {
    color: '#FFFFFF',
  },
  doneTimeBtn: {
    backgroundColor: colors.burgundy,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  doneTimeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  timeColumns: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  timeCol: {
    flex: 1,
    alignItems: 'center',
  },
  timeColHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  timeScroll: {
    width: '100%',
    maxHeight: 170,
    backgroundColor: colors.parchment,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  timeOption: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  timeOptionActive: {
    backgroundColor: colors.burgundy,
  },
  timeOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  timeOptionTextActive: {
    color: '#FFFFFF',
  },
  timeColon: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.burgundyDark,
    marginTop: 18,
  },
});
