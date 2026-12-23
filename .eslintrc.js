module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // Theme-driven styles are composed inline from design tokens at runtime.
    'react-native/no-inline-styles': 'off',
    // `void promise()` is the explicit marker for intentional fire-and-forget.
    'no-void': 'off',
  },
};
