import nextVitals from 'eslint-config-next/core-web-vitals';

export default [
  ...nextVitals,
  {
    rules: {
      // Local, pre-compressed images are served from the static export.
      '@next/next/no-img-element': 'off',
      // Effects synchronize browser storage, preferences, and measurements.
      'react-hooks/set-state-in-effect': 'off',
      'react/no-unescaped-entities': 'off',
    },
  },
];
