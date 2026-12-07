import type { CapacitorConfig } from '@capacitor/cli';
import '@capgo/capacitor-updater';

const config: CapacitorConfig = {
  appId: 'com.messmate.app',
  appName: 'MessMate',
  webDir: 'dist',
  plugins: {
    CapacitorUpdater: {
      // Checks and downloads updates on app launch and resume, applies on background/restart
      autoUpdate: 'atBackground',
      appReadyTimeout: 10000,
      responseTimeout: 20,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      resetWhenUpdate: true,
    },
  },
};

export default config;
