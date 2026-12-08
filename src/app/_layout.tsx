import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SiteScheme } from '../docs/ui';

export default function Layout() {
  return (
    <SiteScheme>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </SiteScheme>
  );
}
