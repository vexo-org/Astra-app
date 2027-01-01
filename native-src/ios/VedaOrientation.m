#import "VedaOrientation.h"
#import "Orientation.h"
@implementation VedaOrientation
+ (UIInterfaceOrientationMask)mask { return [Orientation getOrientation]; }
@end
