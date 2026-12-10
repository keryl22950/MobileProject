import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MainTabs from './MainTabs';
import CreateGroupScreen from '../screens/CreateGroupScreen';
import JoinGroupScreen from '../screens/JoinGroupScreen';
import GroupScreen from '../screens/GroupScreen';
import CreateEventScreen from '../screens/CreateEventScreen';
import EventScreen from '../screens/EventScreen';
import StatsScreen from '../screens/StatsScreen';
import HistoriqueScreen from '../screens/HistoriqueScreen';
import EventHistoryScreen from '../screens/EventHistoryScreen';
import CreateChallengeScreen from '../screens/CreateChallengeScreen';
import ChallengeScreen from '../screens/ChallengeScreen';
import LogActivityScreen from '../screens/LogActivityScreen';
import QuickLogScreen from '../screens/QuickLogScreen';
import AccountScreen from '../screens/AccountScreen';
import SettingsScreen from '../screens/SettingsScreen';
import DeleteAccountScreen from '../screens/DeleteAccountScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ReleaseNotesScreen from '../screens/ReleaseNotesScreen';
import InviteGroupFriendsScreen from '../screens/InviteGroupFriendsScreen';
import FriendProfileScreen from '../screens/FriendProfileScreen';
import ProfileDetailsScreen from '../screens/ProfileDetailsScreen';
import ProfileHistoryScreen from '../screens/ProfileHistoryScreen';
import InviteFriendScreen from '../screens/InviteFriendScreen';
import ImportHealthConnectScreen from '../screens/ImportHealthConnectScreen';
import { colors } from '../theme';
import { useMotionPreference } from '../context/MotionContext';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '600' },
  contentStyle: { backgroundColor: colors.background },
};

export default function AppNavigator() {
  const reduced = useMotionPreference();
  return (
    <Stack.Navigator
      initialRouteName="Main"
      screenOptions={{ ...screenOptions, animation: reduced ? 'none' : 'fade_from_bottom', animationDuration: 220 }}
    >
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="CreateGroup" component={CreateGroupScreen} options={{ title: 'Créer un groupe' }} />
      <Stack.Screen name="JoinGroup" component={JoinGroupScreen} options={{ title: 'Rejoindre un groupe' }} />
      <Stack.Screen name="Group" component={GroupScreen} options={{ title: 'Groupe' }} />
      <Stack.Screen name="CreateEvent" component={CreateEventScreen} options={{ title: 'Événement' }} />
      <Stack.Screen name="Event" component={EventScreen} options={{ title: 'Événement' }} />
      <Stack.Screen name="Stats" component={StatsScreen} options={{ title: 'Cumuls du groupe' }} />
      <Stack.Screen name="Historique" component={HistoriqueScreen} options={{ title: 'Historique' }} />
      <Stack.Screen name="EventHistory" component={EventHistoryScreen} options={{ title: 'Résultats' }} />
      <Stack.Screen name="CreateChallenge" component={CreateChallengeScreen} options={{ title: 'Nouveau challenge' }} />
      <Stack.Screen name="Challenge" component={ChallengeScreen} options={{ title: 'Challenge' }} />
      <Stack.Screen
        name="LogActivity"
        component={LogActivityScreen}
        options={{ title: 'Enregistrer une activité', headerBackButtonMenuEnabled: false }}
      />
      <Stack.Screen
        name="QuickLog"
        component={QuickLogScreen}
        options={{ title: 'Enregistrement rapide', headerBackButtonMenuEnabled: false }}
      />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Mon compte' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Paramètres' }} />
      <Stack.Screen name="ReleaseNotes" component={ReleaseNotesScreen} options={{ title: 'Notes de version' }} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ title: 'Supprimer mon compte' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
      <Stack.Screen
        name="InviteGroupFriends"
        component={InviteGroupFriendsScreen}
        options={{ title: 'Inviter des amis' }}
      />
      <Stack.Screen name="FriendProfile" component={FriendProfileScreen} options={{ title: 'Profil' }} />
      <Stack.Screen
        name="ProfileDetails"
        component={ProfileDetailsScreen}
        options={({ route }) => ({
          title: route.params.section === 'medals' ? 'Collection de médailles' : 'Statistiques personnelles',
        })}
      />
      <Stack.Screen
        name="ProfileHistory"
        component={ProfileHistoryScreen}
        options={{ title: 'Historique d’activité' }}
      />
      <Stack.Screen name="InviteFriend" component={InviteFriendScreen} options={{ title: 'Inviter un ami' }} />
      <Stack.Screen
        name="ImportHealthConnect"
        component={ImportHealthConnectScreen}
        options={{ title: 'Depuis ma montre' }}
      />
    </Stack.Navigator>
  );
}
