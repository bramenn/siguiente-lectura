import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.siguientelectura.app',
  appName: 'Siguiente Lectura',
  webDir: 'dist',
  backgroundColor: '#f4eee3',
  android: {
    backgroundColor: '#f4eee3',
    adjustMarginsForEdgeToEdge: 'auto',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#1f5c4a',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
  },
};

export default config;
