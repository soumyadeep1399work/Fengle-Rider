// Wraps app.json (passed in as `config`). Normal builds come out exactly as app.json says.
//
// APP_ENV=staging builds the test app: its own app id and name, so it installs next to the live app
// instead of replacing it. Pair it with EXPO_PUBLIC_API_URL pointing at the staging server, e.g.
//   APP_ENV=staging EXPO_PUBLIC_API_URL=https://staging-api.fengle.in/api/v1 <build>
// The Firebase file (google-services.json) must list the staging app id, or the build fails: add the
// app in the Firebase console and re-download the file.
module.exports = ({ config }) => {
  const staging = process.env.APP_ENV === 'staging';
  if (!staging) return config;
  return {
    ...config,
    name: 'Fengle Rider Staging',
    android: { ...config.android, package: `${config.android.package}.staging` },
  };
};
