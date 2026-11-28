import { Platform, Dimensions } from 'react-native';

export const isTV = Platform.isTV;
export const isAndroidTV = Platform.OS === 'android' && Platform.isTV;
export const isTVOS = Platform.OS === 'ios' && Platform.isTV;

export const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const TV_FOCUS_SCALE = 1.08;
export const TV_FOCUS_BORDER_WIDTH = 3;
export const TV_FOCUS_ANIMATION_DURATION = 150;