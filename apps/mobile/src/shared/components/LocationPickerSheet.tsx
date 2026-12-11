import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Alert } from './AlertDialog';
import { Text } from './Text';
import { Gps, Location, TickCircle } from './Icons';
import { useAppStore } from '../store/useAppStore';
import { HAIRLINE, radii } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import {
  getCurrentDevicePosition,
  openDeviceLocationSettings,
  reverseGeocodePosition,
} from '../utils/gps';
import { VIETNAM_LOCATION_DIRECTORY } from '../utils/maps';
import { AnimatedPressable } from './AnimatedPrimitives';
import { BottomSheetModal, Button } from './ui';

interface LocationPickerSheetProps {
  visible: boolean;
  selectedCity: string | null;
  selectedDistrict: string | null;
  onSelect: (city: string | null, district: string | null) => void;
  onClose: () => void;
}

export function LocationPickerSheet({
  visible,
  selectedCity,
  selectedDistrict,
  onSelect,
  onClose,
}: LocationPickerSheetProps): React.JSX.Element {
  const { colors } = useTheme();
  const language = useAppStore((s) => s.language);
  const gpsLocation = useAppStore((s) => s.gpsLocation);
  const setGpsLocation = useAppStore((s) => s.setGpsLocation);
  const [draftCity, setDraftCity] = useState<string | null>(selectedCity);
  const [draftDistrict, setDraftDistrict] = useState<string | null>(
    selectedDistrict,
  );
  const [locatingGps, setLocatingGps] = useState(false);

  const handleUseCurrentGps = async () => {
    setLocatingGps(true);
    const result = await getCurrentDevicePosition();

    if (!result.ok) {
      setLocatingGps(false);
      Alert.alert(
        'Không thể lấy vị trí GPS',
        result.message,
        result.reason === 'denied'
          ? [
              { text: 'Để sau', style: 'cancel' },
              {
                text: 'Mở Cài đặt',
                onPress: () => {
                  void openDeviceLocationSettings();
                },
              },
            ]
          : [{ text: 'Đóng' }],
      );
      return;
    }

    const place = await reverseGeocodePosition(
      result.position.lat,
      result.position.lng,
      language,
    );
    setLocatingGps(false);

    setGpsLocation({
      lat: result.position.lat,
      lng: result.position.lng,
      label: place.label,
      fullAddress: place.fullAddress,
    });
    onClose();
  };

  useEffect(() => {
    if (visible) {
      setDraftCity(selectedCity);
      setDraftDistrict(selectedDistrict);
    }
  }, [selectedCity, selectedDistrict, visible]);

  const activeCityEntry = VIETNAM_LOCATION_DIRECTORY.find(
    (entry) => entry.city === draftCity,
  );

  const handleChooseCity = (city: string | null) => {
    setDraftCity(city);
    setDraftDistrict(null);
  };

  const handleApply = () => {
    onSelect(draftCity, draftDistrict);
    onClose();
  };

  return (
    <BottomSheetModal visible={visible} title="Chọn khu vực" onClose={onClose}>
      {/* Live Device GPS Action */}
      <AnimatedPressable
        onPress={() => {
          void handleUseCurrentGps();
        }}
        disabled={locatingGps}
        style={[
          styles.gpsBanner,
          {
            backgroundColor: gpsLocation
              ? colors.brandSurface
              : colors.surfaceMuted,
            borderColor: gpsLocation ? colors.brand : 'transparent',
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Dùng vị trí GPS hiện tại"
      >
        <View
          style={[styles.gpsIconCircle, { backgroundColor: colors.surface }]}
        >
          {locatingGps ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : (
            <Gps size={18} color={colors.brand} variant="Bold" />
          )}
        </View>
        <View style={styles.gpsTextCol}>
          <Text style={[styles.gpsTitle, { color: colors.textPrimary }]}>
            {locatingGps ? 'Đang định vị GPS...' : 'Dùng vị trí GPS hiện tại'}
          </Text>
          <Text
            style={[styles.gpsSubtitle, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {gpsLocation
              ? gpsLocation.fullAddress || gpsLocation.label
              : 'Tính khoảng cách chính xác tới các tiệm quanh bạn'}
          </Text>
        </View>
        {gpsLocation ? (
          <TickCircle size={19} color={colors.brand} variant="Bold" />
        ) : null}
      </AnimatedPressable>

      {/* City Selection Pills */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          Thành phố
        </Text>
        <View style={styles.cityRow}>
          <AnimatedPressable
            style={[
              styles.cityPill,
              {
                backgroundColor:
                  draftCity === null ? colors.primary : colors.surfaceMuted,
              },
            ]}
            onPress={() => handleChooseCity(null)}
            accessibilityRole="button"
            accessibilityState={{ selected: draftCity === null }}
          >
            <Text
              style={[
                styles.cityPillText,
                {
                  color:
                    draftCity === null
                      ? colors.primaryForeground
                      : colors.textSecondary,
                },
              ]}
            >
              Tất cả
            </Text>
          </AnimatedPressable>

          {VIETNAM_LOCATION_DIRECTORY.map((entry) => {
            const active = draftCity === entry.city;
            return (
              <AnimatedPressable
                key={entry.city}
                style={[
                  styles.cityPill,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.surfaceMuted,
                  },
                ]}
                onPress={() => handleChooseCity(entry.city)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.cityPillText,
                    {
                      color: active
                        ? colors.primaryForeground
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {entry.city}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>
      </View>

      {/* District List when a City is selected */}
      {activeCityEntry ? (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            Quận / Huyện tại {activeCityEntry.city}
          </Text>
          <ScrollView
            style={[
              styles.districtList,
              { backgroundColor: colors.background },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <AnimatedPressable
              style={[
                styles.districtRow,
                { borderBottomColor: colors.separator },
              ]}
              onPress={() => setDraftDistrict(null)}
              accessibilityRole="button"
              accessibilityState={{ selected: draftDistrict === null }}
            >
              <View style={styles.districtLeft}>
                <Location
                  size={16}
                  color={
                    draftDistrict === null ? colors.brand : colors.textMuted
                  }
                  variant={draftDistrict === null ? 'Bold' : 'Linear'}
                />
                <Text
                  style={[
                    styles.districtText,
                    {
                      color:
                        draftDistrict === null
                          ? colors.brand
                          : colors.textPrimary,
                    },
                    draftDistrict === null && styles.districtTextActive,
                  ]}
                >
                  Toàn bộ {activeCityEntry.city}
                </Text>
              </View>
              {draftDistrict === null ? (
                <TickCircle size={19} color={colors.brand} variant="Bold" />
              ) : null}
            </AnimatedPressable>

            {activeCityEntry.districts.map((dist, idx) => {
              const active = draftDistrict === dist;
              const isLast = idx === activeCityEntry.districts.length - 1;
              return (
                <AnimatedPressable
                  key={dist}
                  style={[
                    styles.districtRow,
                    { borderBottomColor: colors.separator },
                    isLast && styles.districtRowLast,
                  ]}
                  onPress={() => setDraftDistrict(dist)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <View style={styles.districtLeft}>
                    <Location
                      size={16}
                      color={active ? colors.brand : colors.textMuted}
                      variant={active ? 'Bold' : 'Linear'}
                    />
                    <Text
                      style={[
                        styles.districtText,
                        { color: active ? colors.brand : colors.textPrimary },
                        active && styles.districtTextActive,
                      ]}
                    >
                      {dist}
                    </Text>
                  </View>
                  {active ? (
                    <TickCircle size={19} color={colors.brand} variant="Bold" />
                  ) : null}
                </AnimatedPressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          variant="brand"
          label="Áp dụng khu vực"
          onPress={handleApply}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  gpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1.5,
  },
  gpsIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTextCol: {
    flex: 1,
    gap: 2,
  },
  gpsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  gpsSubtitle: {
    fontSize: 12,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cityPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.full,
  },
  cityPillText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  districtList: {
    maxHeight: 240,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  districtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: HAIRLINE,
  },
  districtRowLast: {
    borderBottomWidth: 0,
  },
  districtLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  districtText: {
    fontSize: 14.5,
    fontWeight: '500',
  },
  districtTextActive: {
    fontWeight: '700',
  },
  actions: {
    marginTop: 4,
  },
});
