import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import HomeScreen from '../screens/HomeScreen';
import GroupsScreen from '../screens/GroupsScreen';
import FriendsScreen from '../screens/FriendsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors, spacing } from '../theme';
import { tabs } from './routes';
import { useAuth } from '../context/AuthContext';
import RecentActivitySummary from '../components/RecentActivitySummary';
import Button from '../components/Button';

const Tab = createBottomTabNavigator();
const screens = { Home: HomeScreen, Groups: GroupsScreen, Friends: FriendsScreen, Profile: ProfileScreen };

function AddActivity({ navigation }) {
  return (
    <Button
      label="Activité"
      accessibilityLabel="Enregistrer une activité"
      icon="add-outline"
      compact
      variant="quiet"
      onPress={() => navigation.navigate('QuickLog')}
      style={styles.add}
    />
  );
}

export default function MainTabs() {
  const { uid, displayName } = useAuth();
  return (
    <>
      <Tab.Navigator
        initialRouteName="Home"
        backBehavior="history"
        screenOptions={({ navigation, route }) => ({
          headerStyle: styles.header,
          headerTintColor: colors.text,
          headerTitleStyle: styles.title,
          headerRight: route.name === 'Home' ? undefined : () => <AddActivity navigation={navigation} />,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarActiveBackgroundColor: colors.card,
          tabBarItemStyle: styles.item,
          tabBarLabelStyle: styles.label,
          tabBarStyle: styles.bar,
          tabBarHideOnKeyboard: true,
        })}
      >
        {tabs.map(({ name, title, icon }) => (
          <Tab.Screen
            key={name}
            name={name}
            component={screens[name]}
            options={{
              title,
              tabBarAccessibilityLabel: title,
              tabBarIcon: ({ color, size }) => <Ionicons name={icon} color={color} size={size} />,
            }}
          />
        ))}
      </Tab.Navigator>
      <RecentActivitySummary uid={uid} userName={displayName} />
    </>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.background },
  title: { fontWeight: '700' },
  bar: { backgroundColor: colors.background, borderTopColor: colors.border },
  item: { borderRadius: 12, marginHorizontal: 2 },
  label: { fontSize: 12, fontWeight: '600' },
  add: { marginRight: spacing.sm },
});
