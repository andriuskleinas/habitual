import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import { fonts, useColors } from '@/lib/theme';

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.foreground,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarStyle: { backgroundColor: c.background, borderTopColor: c.border },
        tabBarLabelStyle: { fontFamily: fonts.medium },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ size, focused }) => <Ionicons name="checkmark-circle-outline" color={focused ? c.foreground : c.mutedForeground} size={size} />,
        }}
      />
      <Tabs.Screen
        name="watching"
        options={{
          title: 'Buddies',
          tabBarIcon: ({ size, focused }) => <Ionicons name="people-outline" color={focused ? c.foreground : c.mutedForeground} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ size, focused }) => <Ionicons name="person-circle-outline" color={focused ? c.foreground : c.mutedForeground} size={size} />,
        }}
      />
    </Tabs>
  );
}
