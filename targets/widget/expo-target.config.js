/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'DeepFocusWidget',
  displayName: 'voice',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: {
    'com.apple.security.application-groups': ['group.com.deepfocus.voice'],
  },
  colors: {
    $primary: { color: '#5E9CFF', darkColor: '#5E9CFF' },
    $background: { color: '#000000', darkColor: '#000000' },
    $surface: { color: '#0E0E0E', darkColor: '#0E0E0E' },
    $text: { color: '#E3E3E3', darkColor: '#E3E3E3' },
    $muted: { color: '#666666', darkColor: '#666666' },
  },
};
