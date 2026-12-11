import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  ArrowRight2,
  Location,
  Routing2,
  Star1,
} from '../../shared/components/Icons';
import type { PublicBusinessItem } from '../../shared/api/types';
import { AnimatedPressable } from '../../shared/components/AnimatedPrimitives';
import { Text } from '../../shared/components/Text';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { radii, shadows, spacing, TAB_BAR_BOTTOM_INSET } from '../../shared/theme/tokens';
import {
  formatDistanceKm,
  resolveReferenceCoords,
} from '../../shared/utils/geo';
import { promptOpenMaps } from '../../shared/utils/maps';

interface MapPinItem {
  branchId: string;
  businessId: string;
  businessName: string;
  branchName: string;
  address: string;
  lat: number;
  lng: number;
  ratingAvg: number;
  reviewCount: number;
  distanceKm: number | null;
}

interface BranchMapViewProps {
  businesses: PublicBusinessItem[];
  userCoords: { lat: number; lng: number };
  onSelectBranch: (branchId: string, branchName: string) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function BranchMapView({
  businesses,
  userCoords,
  onSelectBranch,
}: BranchMapViewProps): React.JSX.Element {
  const { colors, isDark } = useTheme();

  const pins = useMemo<MapPinItem[]>(() => {
    const out: MapPinItem[] = [];
    for (const biz of businesses) {
      for (const b of biz.branches) {
        const fallback = resolveReferenceCoords(b.city, b.district);
        const parsedLat = b.latitude != null ? Number(b.latitude) : NaN;
        const parsedLng = b.longitude != null ? Number(b.longitude) : NaN;
        const lat = Number.isFinite(parsedLat) ? parsedLat : fallback.lat;
        const lng = Number.isFinite(parsedLng) ? parsedLng : fallback.lng;
        out.push({
          branchId: b.id,
          businessId: biz.id,
          businessName: biz.name,
          branchName: b.name,
          address: `${b.addressLine}, ${b.district}, ${b.city}`,
          lat,
          lng,
          ratingAvg: b.ratingAvg ?? biz.ratingAvg ?? 0,
          reviewCount: b.reviewCount ?? biz.reviewCount ?? 0,
          distanceKm: b.distanceKm ?? biz.nearestDistanceKm ?? null,
        });
      }
    }
    return out;
  }, [businesses]);

  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(
    pins[0]?.branchId ?? null,
  );

  const selectedPin =
    pins.find((p) => p.branchId === selectedBranchId) ?? pins[0] ?? null;

  const mapHtml = useMemo(() => {
    const tileUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    const pinsJson = JSON.stringify(
      pins.map((p) => ({
        branchId: p.branchId,
        label: escapeHtml(p.businessName),
        rating: p.reviewCount > 0 ? p.ratingAvg.toFixed(1) : '',
        lat: p.lat,
        lng: p.lng,
      })),
    );

    const centerLat = pins[0]?.lat ?? userCoords.lat;
    const centerLng = pins[0]?.lng ?? userCoords.lng;

    return `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: ${isDark ? '#0F0E0D' : '#F4F3F0'}; }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.65; }
    .bookly-pin {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: ${isDark ? '#1A1816' : '#FFFFFF'};
      color: ${isDark ? '#F5F3F0' : '#161514'};
      border: 2px solid #C4552D;
      border-radius: 999px;
      padding: 5px 10px;
      font: 700 12px -apple-system, BlinkMacSystemFont, sans-serif;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(0,0,0,0.22);
      transform: translate(-50%, -100%);
    }
    .bookly-pin.active {
      background: #C4552D;
      color: #FFFFFF;
      border-color: #FFFFFF;
      transform: translate(-50%, -108%) scale(1.06);
      z-index: 999 !important;
    }
    .user-dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #2563EB;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(37,99,235,0.22);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const pins = ${pinsJson};
    const userLat = ${userCoords.lat};
    const userLng = ${userCoords.lng};
    const map = L.map('map', { zoomControl: false }).setView([${centerLat}, ${centerLng}], 13);
    L.tileLayer('${tileUrl}', { maxZoom: 19, attribution: '&copy; OSM' }).addTo(map);

    L.marker([userLat, userLng], {
      icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
      interactive: false
    }).addTo(map);

    const markers = {};
    let activeId = pins[0] ? pins[0].branchId : null;
    const bounds = L.latLngBounds([[userLat, userLng]]);

    function renderMarkers() {
      pins.forEach((p) => {
        bounds.extend([p.lat, p.lng]);
        const isAct = p.branchId === activeId;
        const ratingHtml = p.rating ? ' · ★ ' + p.rating : '';
        const icon = L.divIcon({
          className: '',
          html: '<div class="bookly-pin ' + (isAct ? 'active' : '') + '">' + p.label + ratingHtml + '</div>',
        });
        if (markers[p.branchId]) {
          markers[p.branchId].setIcon(icon);
        } else {
          const m = L.marker([p.lat, p.lng], { icon }).addTo(map);
          m.on('click', () => {
            activeId = p.branchId;
            renderMarkers();
            map.panTo([p.lat, p.lng], { animate: true });
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SELECT_BRANCH', branchId: p.branchId }));
          });
          markers[p.branchId] = m;
        }
      });
    }

    renderMarkers();
    if (pins.length > 0) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
    }
  </script>
</body>
</html>`;
  }, [isDark, pins, userCoords.lat, userCoords.lng]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        branchId?: string;
      };
      if (payload.type === 'SELECT_BRANCH' && payload.branchId) {
        setSelectedBranchId(payload.branchId);
      }
    } catch {
      // Ignore non-JSON messages
    }
  };

  return (
    <View style={styles.root}>
      <WebView
        originWhitelist={['*']}
        source={{ html: mapHtml }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        style={styles.webview}
      />

      {selectedPin ? (
        <View
          style={[
            styles.floatingWrap,
            { bottom: TAB_BAR_BOTTOM_INSET + 6 },
          ]}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <AnimatedPressable
              style={styles.previewBody}
              onPress={() =>
                onSelectBranch(selectedPin.branchId, selectedPin.branchName)
              }
            >
              <View style={styles.previewTopRow}>
                <Text
                  style={[styles.previewTitle, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {selectedPin.businessName}
                </Text>
                {selectedPin.reviewCount > 0 ? (
                  <View
                    style={[
                      styles.ratingChip,
                      { backgroundColor: colors.warningSurface },
                    ]}
                  >
                    <Star1 size={12} color="#F59E0B" variant="Bold" />
                    <Text
                      style={[
                        styles.ratingChipText,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {selectedPin.ratingAvg.toFixed(1)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.previewAddrRow}>
                <Location size={13} color={colors.brand} variant="Bold" />
                <Text
                  style={[
                    styles.previewAddr,
                    { color: colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {selectedPin.branchName} · {selectedPin.address}
                </Text>
              </View>

              <View style={styles.previewMetaRow}>
                {formatDistanceKm(selectedPin.distanceKm) ? (
                  <Text style={[styles.distanceText, { color: colors.brand }]}>
                    Cách bạn {formatDistanceKm(selectedPin.distanceKm)}
                  </Text>
                ) : (
                  <Text style={[styles.distanceText, { color: colors.textMuted }]}>
                    Chạm để xem dịch vụ & giờ trống
                  </Text>
                )}
              </View>
            </AnimatedPressable>

            <View style={styles.previewActions}>
              <AnimatedPressable
                onPress={() => {
                  promptOpenMaps({
                    label: `${selectedPin.businessName} — ${selectedPin.branchName}`,
                    addressLine: selectedPin.address,
                    latitude: selectedPin.lat,
                    longitude: selectedPin.lng,
                  });
                }}
                style={[
                  styles.dirBtn,
                  { backgroundColor: colors.surfaceMuted },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Chỉ đường"
              >
                <Routing2 size={16} color={colors.textPrimary} variant="Bold" />
                <Text
                  style={[styles.dirBtnText, { color: colors.textPrimary }]}
                >
                  Chỉ đường
                </Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() =>
                  onSelectBranch(selectedPin.branchId, selectedPin.branchName)
                }
                style={[styles.detailBtn, { backgroundColor: colors.brand }]}
                accessibilityRole="button"
                accessibilityLabel="Xem chi tiết cửa hàng"
              >
                <Text style={[styles.detailBtnText, { color: colors.white }]}>
                  Đặt lịch
                </Text>
                <ArrowRight2 size={15} color={colors.white} variant="Linear" />
              </AnimatedPressable>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  floatingWrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
  },
  previewCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    ...shadows.floating,
  },
  previewBody: {
    gap: 4,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  ratingChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewAddrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previewAddr: {
    flex: 1,
    fontSize: 12.5,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 8,
  },
  dirBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dirBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailBtn: {
    flex: 1.2,
    minHeight: 40,
    borderRadius: radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  detailBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
