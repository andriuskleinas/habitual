import { router } from 'expo-router';

import { Button, Screen, T } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <Screen>
      <T variant="title">Nothing here</T>
      <Button title="Go home" onPress={() => router.replace('/')} />
    </Screen>
  );
}
