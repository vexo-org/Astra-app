Pod::Spec.new do |s|
  s.name = 'VedaIOS'
  s.version = '0.1.0'
  s.summary = 'iOS services for Veda'
  s.homepage = 'https://github.com/vexo-org/Astra-app'
  s.license = { :type => 'Veda Noncommercial 1.0', :file => '../../LICENSE' }
  s.author = 'Veda contributors'
  s.source = { :git => 'https://github.com/vexo-org/Astra-app.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.0'
  s.source_files = '*.{swift,h,m}'
  s.public_header_files = 'VedaOrientation.h'
  s.frameworks = 'UIKit', 'WebKit', 'AVKit', 'AVFoundation'
  s.dependency 'React-Core'
  s.dependency 'react-native-orientation-locker'
end
