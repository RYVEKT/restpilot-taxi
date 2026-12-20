// react-native-web plus the stubs that native-only modules import at load time.
export * from 'react-native-web';
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => null };
