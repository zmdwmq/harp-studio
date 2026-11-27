import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.harpstudio.app',
  appName: 'HarpStudio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
