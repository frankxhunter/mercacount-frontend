import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.mercacount',
  appName: 'MercaCount',
  webDir: 'dist/mercacount/browser',
  android: { backgroundColor: '#101935' },
  plugins: {
    SplashScreen: { launchAutoHide: true, backgroundColor: '#101935' },
    StatusBar: { style: 'DARK', backgroundColor: '#101935' },
  },
  // Capacitor 6+ sirve la app desde https://localhost: añade ese origen a
  // CORS_ALLOWED_ORIGINS del backend, o descomenta la línea siguiente:
  // server: { androidScheme: 'http' },
};

export default config;
