import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import HomeScreen from '../screens/HomeScreen';
import GroupsScreen from '../screens/GroupsScreen';
import FriendsScreen from '../screens/FriendsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors, spacing } from '../theme';
import { tabs } from './routes';
import { useAuth } from '../context/AuthContext';
import { useNotificationInbox } from '../context/NotificationInboxContext';
import RecentActivitySummary from '../components/RecentActivitySummary';
import Button from '../components/Button';
import MotionEntrance from '../components/MotionEntrance';
import SurfaceGradient from '../components/SurfaceGradient';

const Tab = createBottomTabNavigator();
const screens = { Home: HomeScreen, Groups: GroupsScreen, Friends: FriendsScreen, Profile: ProfileScreen };

function MainTabScene({ component: Scene, ...props }) {
  const focused = useIsFocused();
  return (
    <View style={styles.scene}>
      <SurfaceGradient />
      <MotionEntrance active={focused} distance={4} duration={170}>
        <Scene {...props} />
      </MotionEntrance>
    </View>
  );
}

function AddActivity({ navigation, iconOnly }) {
  return (
    <Button
      label="Activité"
      accessibilityLabel="Enregistrer une activité"
      icon="add-outline"
      iconOnly={iconOnly}
      compact
      variant="quiet"
      onPress={() => navigation.navigate('QuickLog')}
      style={styles.add}
    />
  );
}

export default function MainTabs() {
  const { uid, displayName } = useAuth();
  const { unreadCount } = useNotificationInbox();
  const { fontScale, width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  return (
    <>
      <Tab.Navigator
        initialRouteName="Home"
        backBehavior="history"
        screenOptions={({ navigation, route }) => ({
          headerStyle: styles.header,
          headerTintColor: colors.text,
          headerTitleStyle: styles.title,
          headerRight: () => (
            <View style={styles.actions}>
              {route.name !== 'Home' && <AddActivity navigation={navigation} iconOnly={width < 360 || fontScale > 1.3} />}
              <View>
                <Button
                  label="Notifications"
                  accessibilityLabel={
                    unreadCount
                      ? `Notifications, ${unreadCount} ${unreadCount === 1 ? 'nouvelle notification' : 'nouvelles notifications'}`
                      : 'Notifications'
                  }
                  icon="notifications-outline"
                  iconOnly
                  compact
                  variant="quiet"
                  onPress={() => navigation.navigate('Notifications')}
                />
                {unreadCount > 0 && (
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={styles.badge}
                  >
                    <Text allowFontScaling={false} style={styles.badgeText}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Text>
                  </View>
                )}
              </View>
              <Button
                label="Paramètres"
                icon="settings-outline"
                iconOnly
                compact
                variant="quiet"
                onPress={() => navigation.navigate('Settings')}
              />
            </View>
          ),
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarActiveBackgroundColor: colors.card,
          tabBarItemStyle: styles.item,
          tabBarLabelPosition: 'below-icon',
          tabBarStyle: [styles.bar, { height: bottom + Math.max(56, 28 + Math.ceil(28 * fontScale)) }],
          tabBarHideOnKeyboard: true,
        })}
      >
        {tabs.map(({ name, title, icon }) => (
          <Tab.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarAccessibilityLabel: title,
              tabBarLabel: ({ color }) => <Text style={[styles.label, { color }]}>{title}</Text>,
              tabBarIcon: ({ color, size }) => <Ionicons name={icon} color={color} size={size} />,
            }}
          >
            {(props) => <MainTabScene component={screens[name]} {...props} />}
          </Tab.Screen>
        ))}
      </Tab.Navigator>
      <RecentActivitySummary uid={uid} userName={displayName} />
    </>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.background },
  title: { fontWeight: '700' },
  bar: { backgroundColor: colors.background, borderTopColor: colors.border },
  item: { borderRadius: 12, marginHorizontal: 2 },
  label: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  add: { marginRight: spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    position: 'absolute',
    top: 3,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: spacing.xs,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.background, fontWeight: '800', fontSize: 10, fontVariant: ['tabular-nums'] },
});
