// Keep Expo Router server rendering in development. Hostinger serves the SPA and PHP separately.
module.exports = ({ config }) => process.env.EXPO_PUBLIC_SWAAN_PREVIEW === '1'
  ? { ...config, web: { ...config.web, output: 'single' } }
  : config;
