import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import GoogleCast, {type Device} from 'react-native-google-cast';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Animated, {FadeIn, FadeOut, SlideInDown} from 'react-native-reanimated';
import {radii, spacing} from '../../theme';
import {dlnaService, type DlnaDevice} from '../../lib/remote/dlnaService';

interface CastDeviceSheetProps {
  visible: boolean;
  onClose: () => void;
  isCasting: boolean;
  connectedDeviceName: string | null;
  connectedDlnaDeviceId?: string | null;
  onConnect: (deviceId: string) => Promise<boolean>;
  onSelectDlna?: (device: DlnaDevice) => Promise<void>;
  onStopCasting: () => void;
}

export function CastDeviceSheet({
  visible,
  onClose,
  isCasting,
  connectedDeviceName,
  connectedDlnaDeviceId = null,
  onConnect,
  onSelectDlna,
  onStopCasting,
}: CastDeviceSheetProps) {
  const [castDevices, setCastDevices] = useState<Device[]>([]);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [discovering, setDiscovering] = useState(false);
  const [dlnaDevices, setDlnaDevices] = useState<DlnaDevice[]>([]);
  const [dlnaSearching, setDlnaSearching] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discoveryRef = useRef<import("react-native").EmitterSubscription | null>(null);
  const dlnaTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const castTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSearching = discovering || dlnaSearching;

  useEffect(() => {
    if (!visible) return;
    setDiscovering(true);
    setDlnaSearching(true);
    setError(undefined);

    const dm = GoogleCast.getDiscoveryManager();

    discoveryRef.current = dm.onDevicesUpdated?.((devices: Device[]) => {
      setCastDevices(devices);
      if (devices.length > 0) setDiscovering(false);
    });

    void (async () => {
      try {
        await dm.startDiscovery();
      } catch {
        try {
          const d = await dm.getDevices();
          setCastDevices(d);
          if (d.length > 0) setDiscovering(false);
        } catch {}
      }
    })();

    void (async () => {
      try {
        const d = await dm.getDevices();
        setCastDevices(d);
        if (d.length > 0) setDiscovering(false);
      } catch {}
    })();

    dlnaService.setOnDeviceFound((device) => {
      setDlnaDevices((prev) => (prev.find((d) => d.id === device.id) ? prev : [...prev, device]));
      setDlnaSearching(false);
    });
    dlnaService.startDiscovery();
    dlnaTimeoutRef.current = setTimeout(() => setDlnaSearching(false), 8000);
    castTimeoutRef.current = setTimeout(() => setDiscovering(false), 8000);

    intervalRef.current = setInterval(async () => {
      try {
        const d = await dm.getDevices();
        setCastDevices(d);
        if (d.length > 0) setDiscovering(false);
      } catch {}
    }, 3000);

    return () => {
      discoveryRef.current?.remove?.();
      discoveryRef.current = null;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (dlnaTimeoutRef.current) {
        clearTimeout(dlnaTimeoutRef.current);
        dlnaTimeoutRef.current = null;
      }
      if (castTimeoutRef.current) {
        clearTimeout(castTimeoutRef.current);
        castTimeoutRef.current = null;
      }
      try {
        dm.stopDiscovery?.();
      } catch {}
      setDiscovering(false);
      setDlnaSearching(false);
      dlnaService.stopDiscovery();
    };
  }, [visible]);

  const handleSelectCast = useCallback(
    async (deviceId: string) => {
      setConnectingId(deviceId);
      setError(undefined);
      try {
        const started = await onConnect(deviceId);
        if (!started) {
          setConnectingId(null);
          setError('That Cast device is no longer available');
        }
      } catch (error: any) {
        setConnectingId(null);
        setError(error?.message || 'Could not connect to device');
      }
    },
    [onConnect],
  );

  const handleSelectDlna = useCallback(
    async (device: DlnaDevice) => {
      onClose();
      setError(undefined);
      try {
        await onSelectDlna?.(device);
      } catch (error: any) {
        setConnectingId(null);
        setError(error?.message || 'Could not connect to DLNA device');
      }
    },
    [onSelectDlna],
  );

  const handleStopCasting = useCallback(() => {
    onStopCasting();
    onClose();
  }, [onStopCasting, onClose]);

  const isCastConnected = (deviceId: string) =>
    isCasting && deviceId === connectingId;

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(180)}
      style={styles.overlay}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <Animated.View
        entering={SlideInDown.duration(260)}
        style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <Text style={styles.title}>Play on</Text>
          {isSearching ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <TouchableOpacity onPress={() => {
              setDiscovering(true);
              setDlnaSearching(true);
              setError(undefined);
              const dm = GoogleCast.getDiscoveryManager();
              void dm.startDiscovery?.().catch(() => {});
              void dlnaService.startDiscovery();
              setTimeout(() => { setDiscovering(false); setDlnaSearching(false); }, 8000);
            }} hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <MaterialCommunityIcons name="refresh" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>

        {!!isCasting && connectedDeviceName && (
          <TouchableOpacity
            style={styles.stopRow}
            onPress={handleStopCasting}
            hitSlop={{top: 8, bottom: 8, left: 16, right: 16}}>
            <MaterialCommunityIcons name="stop" size={20} color="#EF5350" />
            <Text style={styles.stopText}>Stop casting</Text>
            <Text style={styles.stopSubtext}>
              {connectedDeviceName}
            </Text>
          </TouchableOpacity>
        )}

        {!!error && (
          <Text style={styles.errorText}>{error}</Text>
        )}

        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionLabel}>Google Cast</Text>
        </View>

        {castDevices.length === 0 ? (
          <View style={styles.emptyRow}>
            <Text style={styles.emptyText}>
              {discovering ? 'Searching for Cast devices on this Wi-Fi…' : 'No Cast devices found'}
            </Text>
          </View>
        ) : (
          castDevices.map((device) => {
            const connecting = connectingId === device.deviceId;
            const connected = isCastConnected(device.deviceId);
            return (
              <TouchableOpacity
                key={device.deviceId}
                style={[
                  styles.deviceRow,
                  connected && styles.deviceRowSelected,
                  connecting && !connected && styles.deviceRowConnecting,
                ]}
                onPress={() => handleSelectCast(device.deviceId)}
                disabled={connecting}
                hitSlop={{top: 8, bottom: 8, left: 16, right: 16}}>
                <MaterialCommunityIcons
                  name={connected ? 'cast-connected' : 'cast'}
                  size={22}
                  color={connected ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}
                  style={styles.deviceIcon}
                />
                <View style={styles.deviceInfo}>
                  <Text
                    style={[
                      styles.deviceTitle,
                      connected && {color: '#FFFFFF', fontWeight: '700'},
                    ]}
                  >
                    {device.friendlyName}
                  </Text>
                  <Text
                    style={[
                      styles.deviceSubtitle,
                      connecting && {color: '#FFFFFF'},
                    ]}
                  >
                    {connecting ? 'Connecting…' : [device.modelName, device.ipAddress].filter(Boolean).join(' · ') || 'Available'}
                  </Text>
                </View>
                {connected && (
                  <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            );
          })
        )}

        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionLabel}>DLNA</Text>
        </View>
        {dlnaDevices.length === 0 ? (
          <View style={styles.emptyRow}>
            <Text style={styles.emptyText}>
              {dlnaSearching ? 'Searching this Wi-Fi network…' : 'No DLNA devices found on this Wi-Fi network'}
            </Text>
          </View>
        ) : (
          dlnaDevices.map((device) => {
            const selected = connectedDlnaDeviceId === device.id;
            return (
              <TouchableOpacity
                key={device.id}
                style={[styles.deviceRow, selected && styles.deviceRowSelected]}
                hitSlop={{top: 8, bottom: 8, left: 16, right: 16}}
                onPress={() => handleSelectDlna(device)}
                disabled={connectingId === device.id && !selected}>
                <MaterialCommunityIcons
                  name={selected ? 'cast-connected' : 'television'}
                  size={22}
                  color={selected ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}
                  style={styles.deviceIcon}
                />
                <View style={styles.deviceInfo}>
                  <Text style={styles.deviceTitle}>{device.name}</Text>
                  <Text style={styles.deviceSubtitle}>
                    {[device.modelName, device.host].filter(Boolean).join(' · ') || 'Available'}
                  </Text>
                </View>
                {selected && (
                  <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            );
          })
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: 560,
    maxWidth: '92%',
    maxHeight: '95%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: 'rgba(13,13,13,0.96)',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: 0,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.045)',
    marginBottom: spacing.md,
  },
  stopText: {
    color: '#EF5350',
    fontSize: 15,
    fontWeight: '600',
  },
  stopSubtext: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
  },
  errorText: {
    fontSize: 13,
    color: '#EF5350',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  sectionLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  emptyRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    textAlign: 'center',
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    marginHorizontal: 4,
    marginVertical: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  deviceRowSelected: {
    backgroundColor: 'rgba(255,255,255,0.11)',
    borderColor: '#FFFFFF',
  },
  deviceRowConnecting: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  deviceIcon: {
    marginRight: 12,
  },
  deviceInfo: {
    flex: 1,
    minWidth: 0,
  },
  deviceTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  deviceSubtitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    marginTop: 2,
  },
});
