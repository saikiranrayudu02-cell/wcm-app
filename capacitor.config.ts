import type { CapacitorConfig } from '@capacitor/cli';

const server = new URL(process.env.CAPACITOR_SERVER_URL ?? 'https://wcm-app-six.vercel.app');
if (server.protocol !== 'https:' || server.username || server.password ||
    server.pathname !== '/' || server.search || server.hash) {
  throw new Error('CAPACITOR_SERVER_URL must be an HTTPS origin without credentials, path, query or fragment');
}

const config: CapacitorConfig = {
  appId: 'org.wcm.outreach',
  appName: 'WCM Mission & Outreach',
  webDir: 'public',
  server: {
    url: server.origin,
    cleartext: false,
    allowNavigation: [server.hostname],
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
