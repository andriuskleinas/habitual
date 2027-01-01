import type { ExpoConfig } from 'expo/config';

// Keep these in step with src/lib/app-ids.ts at the repo root, which the
// website's app-link files use. They can't change once published.
const APP_ID = 'com.andriuskleinas.habitual';

const siteUrl = process.env.EXPO_PUBLIC_SITE_URL ?? 'https://habitual-app-kappa.vercel.app';
const siteHost = new URL(siteUrl).host;
// Paste the id that `npx eas-cli@latest init` prints. Cloud builds and push
// notifications need it. It isn't a secret.
const EAS_PROJECT_ID = '';

const INK = '#0A0D16';

const config: ExpoConfig = {
  name: 'Habitual',
  slug: 'habitual',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'habitual',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  platforms: ['ios', 'android', 'web'],
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: false,
    associatedDomains: [`applinks:${siteHost}`, `webcredentials:${siteHost}`],
    infoPlist: {
      // HTTPS only, which is exempt: skips the export question on each upload.
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        'EmailAddress',
        'Name',
        'UserID',
        'OtherUserContent',
        'DeviceID',
      ].map((type) => ({
        NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: [
          'NSPrivacyCollectedDataTypePurposeAppFunctionality',
        ],
      })),
      // What React Native, Expo and AsyncStorage touch.
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1', '3B52.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
          NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
          NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
        },
      ],
    },
  },
  android: {
    package: APP_ID,
    // Keeps cached challenges and sign-in tokens out of cloud backups.
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: INK,
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    permissions: [],
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: siteHost, pathPrefix: '/i/' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    // Firebase config for push. Optional: without it, everything else works.
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
  },
  // Only used to look at screens in a browser while developing. The product's
  // website is the Next.js app at the repo root.
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-font',
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: false }],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 120,
        backgroundColor: '#FDFDFF',
        dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#0B0F19' },
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: INK,
        defaultChannel: 'reminders',
        mode: process.env.EAS_BUILD_PROFILE === 'production' ? 'production' : 'development',
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {},
};

export default config;
