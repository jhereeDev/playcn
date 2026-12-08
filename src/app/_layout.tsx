import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SiteScheme, useSite } from '../docs/ui';

/** Pages share the site's ground colour and swap without a transition, so nothing lighter shows between them. */
function Pages() {
  const { ground, dark } = useSite();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: ground } }} />
    </>
  );
}

export default function Layout() {
  return (
    <SiteScheme>
      <Pages />
    </SiteScheme>
  );
}
