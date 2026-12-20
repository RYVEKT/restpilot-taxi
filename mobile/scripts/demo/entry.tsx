// Standalone entry for docs/demo/index.html: renders the taxi demo without Expo Router.
import { AppRegistry, type RootTag } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Taxi from '@/app/index';

function App() {
  return (
    <SafeAreaProvider>
      <Taxi />
    </SafeAreaProvider>
  );
}
AppRegistry.registerComponent('app', () => App);
AppRegistry.runApplication('app', {
  initialProps: {},
  rootTag: document.getElementById('root') as unknown as RootTag,
});
