Pod::Spec.new do |s|
  s.name           = 'AudioProcessor'
  s.version        = '1.0.0'
  s.summary        = 'A sample project summary'
  s.description    = 'A sample project description'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '15.1',
    :tvos => '15.1'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    # Link the Rust static library built by `make build-ios`
    'OTHER_LDFLAGS' => '$(inherited) -lprocessor',
    'LIBRARY_SEARCH_PATHS' => '$(PODS_TARGET_SRCROOT)/libs/ios',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
  # Pre-built Rust static library (aarch64-apple-ios)
  s.vendored_libraries = "libs/ios/libprocessor.a"
end
