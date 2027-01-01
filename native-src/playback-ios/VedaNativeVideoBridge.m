#import <React/RCTViewManager.h>
#import <React/RCTBridgeModule.h>
@interface RCT_EXTERN_MODULE(VedaNativeVideoManager, RCTViewManager)
RCT_EXPORT_VIEW_PROPERTY(source, NSDictionary)
RCT_EXPORT_VIEW_PROPERTY(paused, BOOL)
RCT_EXPORT_VIEW_PROPERTY(muted, BOOL)
RCT_EXPORT_VIEW_PROPERTY(volume, float)
RCT_EXPORT_VIEW_PROPERTY(rate, float)
RCT_EXPORT_VIEW_PROPERTY(resizeMode, NSString)
RCT_EXPORT_VIEW_PROPERTY(selectedAudioTrack, NSDictionary)
RCT_EXPORT_VIEW_PROPERTY(selectedTextTrack, NSDictionary)
RCT_EXPORT_VIEW_PROPERTY(subtitleDelayMs, double)
RCT_EXPORT_VIEW_PROPERTY(audioDelayMs, double)
RCT_EXPORT_VIEW_PROPERTY(onVedaEvent, RCTDirectEventBlock)
RCT_EXTERN_METHOD(command:(nonnull NSNumber *)tag action:(NSString *)action value:(double)value)
@end
