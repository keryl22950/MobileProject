const IS_DEV = process.env.APP_VARIANT === 'development';
const version = '1.5.0';
const releaseNotes = require('./src/data/releaseNotes.json').find((release) => release.version === version);

module.exports = {
    expo: {
        name: IS_DEV ? 'CoPeak (Dev)' : 'CoPeak',
        slug: 'challenge-app',
        scheme: 'challengeapp',
        version,
        icon: './assets/icon.png',
        orientation: 'portrait',
        splash: { backgroundColor: '#101827' },
        assetBundlePatterns: ['**/*'],
        runtimeVersion: {
            policy: 'appVersion',
        },
        updates: {
            url: 'https://u.expo.dev/1a478fc3-3c75-472c-81ab-c26e8c00265e',
        },
        ios: {
            supportsTablet: true,
            userInterfaceStyle: 'dark',
            bundleIdentifier: IS_DEV ? 'com.tonpseudo.challengeapp.dev' : 'com.tonpseudo.challengeapp',
            infoPlist: {
                NSLocationWhenInUseUsageDescription: "L'app utilise ta position pour mesurer la distance parcourue pendant tes activités.",
            },
        },
        android: {
            package: IS_DEV ? 'com.tonpseudo.challengeapp.dev' : 'com.tonpseudo.challengeapp',
            versionCode: 7,
            ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
            permissions: [
                'ACCESS_FINE_LOCATION',
                'ACCESS_COARSE_LOCATION',
                'android.permission.health.READ_EXERCISE',
                'android.permission.health.READ_DISTANCE',
                'android.permission.health.READ_STEPS',
            ],
        },
        plugins: [
            ['expo-notifications', { defaultChannel: 'copeak' }],
            ['expo-image-picker', {
                photosPermission: 'Choisis une photo pour ton profil CoPeak.',
                cameraPermission: false,
                microphonePermission: false,
            }],
            ['expo-location', {
                locationAlwaysAndWhenInUsePermission: "L'app mesure ton parcours quand tu démarres un suivi avec l'écran verrouillé.",
                isIosBackgroundLocationEnabled: true,
                isAndroidBackgroundLocationEnabled: true,
                isAndroidForegroundServiceEnabled: true,
            }],
            ...(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
                ? [['react-native-maps', { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY }]]
                : []),
            'react-native-health-connect',
            ['expo-build-properties', {
                android: {
                    enableProguardInReleaseBuilds: true,
                    enableShrinkResourcesInReleaseBuilds: true,
                    minSdkVersion: 26,
                },
            }],
        ],
        extra: {
            appVariant: IS_DEV ? 'development' : 'production',
            releaseNotes,
            eas: {
                projectId: '1a478fc3-3c75-472c-81ab-c26e8c00265e',
            },
        },
    },
};
