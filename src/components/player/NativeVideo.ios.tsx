import React, {forwardRef, useEffect, useImperativeHandle, useRef, useState} from 'react';
import Video, {type ReactVideoSource, type ReactVideoProps, type VideoRef} from 'react-native-video';
import CompatibilityVideo from './CompatibilityVideo.ios';
import {
  canTryContainerCompatibility,
  iosPlaybackSessionKey,
  needsContainerCompatibility,
} from '../../lib/player/iosPlaybackRoute';

type NativeVideoProps = ReactVideoProps & {
  animatedProps?: any;
  subtitleDelayMs?: number;
  audioDelayMs?: number;
};

/**
 * iOS playback surface.
 *
 * Default: react-native-video/AVPlayer. When the container needs AetherEngine
 * (MKV/WebM/AVI/FLV/DASH, external subtitle tracks) or AVPlayer reports an
 * AVFoundation codec error, the native VedaNativeVideo view takes over and
 * resumes at the current position. The facade and all player controls stay
 * unchanged because this component forwards the same ref API and events.
 */
const NativeVideo = forwardRef<VideoRef, NativeVideoProps>((props, ref) => {
  const {
    source,
    drm,
    subtitleDelayMs,
    audioDelayMs,
    ...rest
  } = props;

  const [mode, setMode] = useState<'rnv' | 'native'>(() =>
    needsContainerCompatibility(source, drm) ? 'native' : 'rnv',
  );
  const [loaded, setLoaded] = useState(false);
  const [startPositionMs, setStartPositionMs] = useState<number | undefined>(undefined);

  const rnvRef = useRef<VideoRef>(null);
  const nativeRef = useRef<VideoRef>(null);
  const positionRef = useRef(0);
  const sessionKey = iosPlaybackSessionKey(source, drm);

  useEffect(() => {
    positionRef.current = 0;
    setLoaded(false);
    setStartPositionMs(undefined);
    setMode(needsContainerCompatibility(source, drm) ? 'native' : 'rnv');
    // source/drm are memoized by the player facade; sessionKey is the stable
    // identity used to reset fallback state.
  }, [sessionKey, source, drm]);

  const handleRnvLoad = (event: any) => {
    setLoaded(true);
    positionRef.current = event?.currentTime ?? 0;
    props.onLoad?.(event);
  };

  const handleRnvProgress = (event: any) => {
    positionRef.current = event?.currentTime ?? positionRef.current;
    props.onProgress?.(event);
  };

  const handleRnvError = (event: any) => {
    if (mode === 'rnv' && !loaded && canTryContainerCompatibility(source, drm, event)) {
      setStartPositionMs(Math.round(positionRef.current * 1000));
      setMode('native');
      return;
    }
    props.onError?.(event);
  };

  const active = () => (mode === 'native' ? nativeRef.current : rnvRef.current);

  useImperativeHandle(
    ref,
    () => ({
      seek: (time: number, tolerance?: number) => active()?.seek(time, tolerance),
      resume: () => active()?.resume(),
      pause: () => active()?.pause(),
      presentFullscreenPlayer: () => active()?.presentFullscreenPlayer(),
      dismissFullscreenPlayer: () => active()?.dismissFullscreenPlayer(),
      restoreUserInterfaceForPictureInPictureStopCompleted: (restore: boolean) =>
        active()?.restoreUserInterfaceForPictureInPictureStopCompleted(restore),
      save: (options: object) => active()?.save(options),
      setVolume: (volume: number) => active()?.setVolume(volume),
      getCurrentPosition: () => active()?.getCurrentPosition(),
      setFullScreen: (fullScreen: boolean) => active()?.setFullScreen(fullScreen),
      setSource: (next?: ReactVideoSource) => active()?.setSource(next),
      enterPictureInPicture: () => active()?.enterPictureInPicture(),
      exitPictureInPicture: () => active()?.exitPictureInPicture(),
    }) as unknown as VideoRef,
    [mode],
  );

  const nativeSource: ReactVideoSource | undefined = startPositionMs == null || !source
    ? source
    : {...source, startPosition: startPositionMs};

  if (mode === 'native') {
    return (
      <CompatibilityVideo
        ref={nativeRef}
        {...rest}
        source={nativeSource}
        subtitleDelayMs={subtitleDelayMs}
        audioDelayMs={audioDelayMs}
      />
    );
  }

  return (
    <Video
      ref={rnvRef}
      {...rest}
      source={source}
      onLoad={handleRnvLoad}
      onProgress={handleRnvProgress}
      onError={handleRnvError}
      subtitleDelayMs={subtitleDelayMs}
      audioDelayMs={audioDelayMs}
      // RNV iOS treats zero subtitle background opacity as "no captions";
      // keep native captions while still honoring the player's subtitle style.
      subtitleStyle={{opacity: 1, ...(rest.subtitleStyle as any)}}
    />
  );
});

NativeVideo.displayName = 'VedaNativeVideo';
export default NativeVideo;