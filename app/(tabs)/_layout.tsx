import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.tabInactive,
        tabBarStyle: {
          marginHorizontal: 12,
          marginBottom: 8,
          height: 66,
          paddingTop: 7,
          paddingBottom: 7,
          borderRadius: 22,
          backgroundColor: theme.colors.surface,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: theme.colors.border,
          elevation: 12,
          shadowColor: theme.colors.shadow,
          shadowOpacity: theme.mode === 'dark' ? 0.28 : 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 7 },
        },
        tabBarLabelStyle: {
          fontFamily: theme.font.semibold,
          fontSize: 10,
          marginTop: 1,
        },
        tabBarItemStyle: { borderRadius: 16, marginHorizontal: 2 },
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: theme.colors.bg },
      }}
    >
      <Tabs.Screen
        name="inicio"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="aprender"
        options={{
          title: 'Aprender',
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'school' : 'school-outline'} size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="herramientas"
        options={{
          title: 'Herramientas',
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'calculator' : 'calculator-outline'} size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="biblioteca"
        options={{
          title: 'Biblioteca',
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'library' : 'library-outline'} size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="espacio"
        options={{
          title: 'Mi espacio',
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
