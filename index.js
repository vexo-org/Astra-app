/**
 * @format
 */
import { AppRegistry } from 'react-native';
import App from './src/App';

// Vega parity: strip verbose console in production. Each console call formats
// its arguments and crosses into native logcat on the JS thread, which adds up
// in hot paths (provider fetches, playback, downloads, navigation).
if (!__DEV__) {
  console.trace = () => {};
  console.debug = () => {};
}

AppRegistry.registerComponent('main', () => App);