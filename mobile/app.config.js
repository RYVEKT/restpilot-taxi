module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.RESTPILOT_SUBPATH === '1' ? { baseUrl: '/restpilot' } : {}),
  },
});
