import ReanimatedAnimated from 'react-native-reanimated';
import Video from 'react-native-video';

// Android keeps the existing react-native-video surface (native videoZoom prop).
// iOS resolves NativeVideo.ios.tsx, which can fall back to the AetherEngine view.
const NativeVideo = ReanimatedAnimated.createAnimatedComponent(Video);
export default NativeVideo;