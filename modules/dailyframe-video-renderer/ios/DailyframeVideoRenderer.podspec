Pod::Spec.new do |s|
  s.name           = 'DailyframeVideoRenderer'
  s.version        = '1.0.0'
  s.summary        = 'Local AVFoundation video renderer for DailyFrame'
  s.homepage       = 'https://dailyframe.app'
  s.license        = 'MIT'
  s.author         = 'DailyFrame'
  s.platform       = :ios, '15.0'
  s.source         = { git: '' }
  s.source_files   = '*.swift'
  s.dependency 'ExpoModulesCore'
end
