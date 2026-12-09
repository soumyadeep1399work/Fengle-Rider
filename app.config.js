// Wraps app.json (passed in as `config`). Normal builds come out exactly as app.json says, plus the Google Maps key when there is one.
//
// The Maps key is read from the git-ignored .env.local (EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) so it never lands in the repo; Expo writes it into
// the Android manifest for the native map (Maps SDK for Android). The key must allow this app (package + signing SHA-1) or the map stays blank.
//
// APP_ENV=staging builds the test app: its own app id and name, so it installs next to the live app
// instead of replacing it. Pair it with EXPO_PUBLIC_API_URL pointing at the staging server, e.g.
//   APP_ENV=staging EXPO_PUBLIC_API_URL=https://staging-api.fengle.in/api/v1 <build>
// The Firebase file (google-services.json) must list the staging app id, or the build fails: add the
// app in the Firebase console and re-download the file. The Maps key must also allow the staging package.
module.exports = ({ config }) => {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  const staging = process.env.APP_ENV === 'staging';
  return {
    ...config,
    ...(staging ? { name: 'Fengle Rider Staging' } : {}),
    android: {
      ...config.android,
      ...(staging ? { package: `${config.android.package}.staging` } : {}),
      config: {
        ...(config.android && config.android.config),
        ...(apiKey ? { googleMaps: { apiKey } } : {}),
      },
    },
  };
};
