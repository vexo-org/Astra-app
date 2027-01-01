import React, {forwardRef, useImperativeHandle, useRef} from 'react';
import {DeviceEventEmitter, NativeModules, requireNativeComponent, findNodeHandle} from 'react-native';
import type {ReactVideoProps, ReactVideoSource, VideoRef} from 'react-native-video';

// AetherEngine-backed surface for containers AVPlayer cannot open directly.
// The native view emits a small, stable event envelope; this adapter translates
// it to the event shapes the rest of the player already expects.
const NativeSurface = requireNativeComponent<any>('VedaNativeVideo');

type CompatibilityVideoProps = Omit<
  ReactVideoProps,
  | 'onLoad'
  | 'onProgress'
  | 'onBuffer'
  | 'onPlaybackRateChange'
  | 'onSeek'
  | 'onError'
  | 'onAudioTracks'
  | 'onTextTracks'
  | 'onVideoTracks'
  | 'onPictureInPictureStatusChanged'
> & {
  onLoad?: (event: any) => void;
  onProgress?: (event: any) => void;
  onBuffer?: (event: any) => void;
  onPlaybackRateChange?: (event: any) => void;
  onSeek?: (event: any) => void;
  onError?: (event: any) => void;
  onAudioTracks?: (event: any) => void;
  onTextTracks?: (event: any) => void;
  onVideoTracks?: (event: any) => void;
  onPictureInPictureStatusChanged?: (event: any) => void;
  animatedProps?: any;
  subtitleDelayMs?: number;
  audioDelayMs?: number;
};

function sendCommand(tag: number | null, action: string, value = 0) {
  const mod = NativeModules.VedaNativeVideoManager;
  if (tag == null || !mod?.command) return;
  mod.command(tag, action, value);
}

const CompatibilityVideo = forwardRef<VideoRef, CompatibilityVideoProps>((props, ref) => {
  const surfaceRef = useRef<any>(null);
  const positionRef = useRef(0);

  const run = (action: string, value = 0) => {
    const tag = surfaceRef.current ? findNodeHandle(surfaceRef.current) ?? null : null;
    sendCommand(tag, action, value);
  };

  const handleNativeEvent = ({nativeEvent: {event, payload}}: any) => {
    switch (event) {
      case 'load':
        positionRef.current = payload?.currentTime ?? 0;
        props.onLoad?.({
          duration: payload?.duration ?? 0,
          currentTime: payload?.currentTime ?? 0,
          videoTracks: payload?.videoTracks ?? [],
          audioTracks: payload?.audioTracks ?? [],
          textTracks: payload?.textTracks ?? [],
        });
        break;
      case 'progress':
        positionRef.current = payload?.currentTime ?? positionRef.current;
        props.onProgress?.({
          currentTime: payload?.currentTime ?? 0,
          playableDuration: payload?.playableDuration ?? 0,
          seekableDuration: payload?.seekableDuration ?? 0,
          isLive: payload?.isLive ?? false,
          duration: payload?.duration ?? 0,
        });
        break;
      case 'buffer':
        props.onBuffer?.({isBuffering: Boolean(payload?.isBuffering)});
        break;
      case 'playbackRateChange':
        props.onPlaybackRateChange?.({playbackRate: payload?.playbackRate ?? 1});
        break;
      case 'seek':
        positionRef.current = payload?.currentTime ?? payload?.seekTime ?? positionRef.current;
        props.onSeek?.({currentTime: payload?.currentTime, seekTime: payload?.seekTime});
        break;
      case 'error':
        props.onError?.({
          error: {
            code: String(payload?.error?.code ?? ''),
            message: payload?.error?.localizedDescription ?? 'Playback failed',
            localizableMessage: payload?.error?.localizedDescription,
            domain: payload?.error?.domain,
          },
        });
        break;
      case 'audioTracks':
        props.onAudioTracks?.({audioTracks: payload?.audioTracks ?? []});
        break;
      case 'textTracks':
        props.onTextTracks?.({textTracks: payload?.textTracks ?? []});
        break;
      case 'videoTracks':
        props.onVideoTracks?.({videoTracks: payload?.videoTracks ?? []});
        break;
      case 'pip':
        props.onPictureInPictureStatusChanged?.({isActive: Boolean(payload?.isActive)});
        break;
      case 'notice':
        NativeModules.VedaIOS?.showToast?.(payload?.message, 2500);
        break;
      case 'info':
        DeviceEventEmitter.emit('VedaIOSPlaybackInfo', {uri: props.source?.uri, ...payload});
        break;
      default:
        break;
    }
  };

  useImperativeHandle(ref, () => ({
    seek: (time: number) => run('seek', time),
    resume: () => run('resume'),
    pause: () => run('pause'),
    presentFullscreenPlayer: () => {},
    dismissFullscreenPlayer: () => {},
    restoreUserInterfaceForPictureInPictureStopCompleted: () => {},
    save: () => undefined,
    setVolume: (volume: number) => {
      run('volume', volume);
    },
    getCurrentPosition: async () => positionRef.current,
    setFullScreen: () => {},
    setSource: (_source?: ReactVideoSource) => {},
    enterPictureInPicture: () => run('pip'),
    exitPictureInPicture: () => run('exitPip'),
  }), []);

  const source = props.source ?? {};
  const selectedAudioTrack = props.selectedAudioTrack ?? {type: 'system'};
  const selectedTextTrack = props.selectedTextTrack ?? {type: 'disabled'};

  return (
    <NativeSurface
      ref={surfaceRef}
      style={props.style}
      source={source}
      paused={props.paused ?? false}
      muted={props.muted ?? false}
      volume={props.volume ?? 1}
      rate={props.rate ?? 1}
      resizeMode={props.resizeMode ?? 'contain'}
      selectedAudioTrack={selectedAudioTrack}
      selectedTextTrack={selectedTextTrack}
      subtitleDelayMs={props.subtitleDelayMs ?? 0}
      audioDelayMs={props.audioDelayMs ?? 0}
      onVedaEvent={handleNativeEvent}
    />
  );
});

CompatibilityVideo.displayName = 'VedaCompatibilityVideo';
export default CompatibilityVideo;