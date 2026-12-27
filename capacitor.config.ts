export interface CapacitorConfigLike {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime: boolean;
  server: {
    androidScheme: string;
  };
}

const config: CapacitorConfigLike = {
  appId: 'com.lancelotech.nightmarketchef',
  appName: 'Night Market Chef',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
};

export default config;
