import { useEffect, useRef } from 'react';
import { DeviceEventEmitter } from 'react-native';
import * as RN from 'react-native';
import { isTV } from './constants';

export interface TVRemoteEvent {
  eventType:
    | 'select'
    | 'playPause'
    | 'play'
    | 'pause'
    | 'menu'
    | 'left'
    | 'right'
    | 'up'
    | 'down'
    | 'back'
    | 'fastForward'
    | 'rewind'
    | 'longRight'
    | 'longLeft'
    | 'longFastForward'
    | 'longRewind'
    | string;
  /** 0 = ACTION_DOWN, 1 = ACTION_UP (Android KeyEvent). */
  eventKeyAction?: number;
  tag?: number;
  target?: number;
  /** High-resolution monotonic timestamp (ms) attached at dispatch time. */
  timestamp?: number;
}

export interface TVRemoteOptions {
  /** Ignore ACTION_UP (eventKeyAction === 1) events so discrete actions don't double-fire. */
  ignoreKeyUp?: boolean;
  /** Minimum interval (ms) between consecutive events of the same eventType to tame OS repeat bursts. */
  repeatThrottleMs?: number;
}

export type TVRemoteHandler = (event: TVRemoteEvent) => void;

const getMonotonicNow = (): number =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

export const useTVRemote = (
  handler: TVRemoteHandler,
  enabled: boolean = true,
  options?: TVRemoteOptions,
) => {
  const handlerRef = useRef<TVRemoteHandler>(handler);
  handlerRef.current = handler;
  const optionsRef = useRef<TVRemoteOptions | undefined>(options);
  optionsRef.current = options;
  const lastEventTimeRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (!isTV || !enabled) {
      return;
    }

    const lastTimes = lastEventTimeRef.current;

    const dispatchEvent = (evt: TVRemoteEvent) => {
      if (!evt || evt.eventType === 'focus' || evt.eventType === 'blur') {
        return;
      }
      const opts = optionsRef.current;
      if (opts?.ignoreKeyUp && evt.eventKeyAction === 1) {
        return;
      }
      const now = getMonotonicNow();
      const throttleMs = opts?.repeatThrottleMs ?? 0;
      if (throttleMs > 0) {
        const last = lastTimes.get(evt.eventType);
        if (last !== undefined && now - last < throttleMs) {
          return;
        }
        lastTimes.set(evt.eventType, now);
      }
      handlerRef.current(evt.timestamp !== undefined ? evt : { ...evt, timestamp: now });
    };

    const rnAny = RN as any;
    let tvSub: any = null;
    let deviceSub: { remove: () => void } | null = null;
    if (typeof rnAny.TVEventHandler?.addListener === 'function') {
      try {
        tvSub = rnAny.TVEventHandler.addListener(dispatchEvent);
      } catch {
        // TVEventHandler may not be supported on all environments
      }
    }
    // TVEventHandler listens to onHWKeyEvent internally. Subscribing to both
    // sources sends each D-pad press twice (including two 10-second skips).
    if (!tvSub) {
      deviceSub = DeviceEventEmitter.addListener('onHWKeyEvent', dispatchEvent);
    }

    return () => {
      deviceSub?.remove?.();
      tvSub?.remove?.();
      lastTimes.clear();
    };
  }, [enabled]);
};