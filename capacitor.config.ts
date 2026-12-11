import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.wcm.outreach',
  appName: 'WCM Mission & Outreach',
  webDir: 'public',
  server: {
    url: 'https://wcm-app-six.vercel.app',
    cleartext: false,
    allowNavigation: ['wcm-app-six.vercel.app'],
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
  ios: {
    allowsLinkPreview: false,
    scrollEnabled: true,
  },
};

export default config;
