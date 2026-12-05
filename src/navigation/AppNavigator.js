import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import CreateGroupScreen from '../screens/CreateGroupScreen';
import JoinGroupScreen from '../screens/JoinGroupScreen';
import GroupScreen from '../screens/GroupScreen';
import MembersScreen from '../screens/MembersScreen';
import CreateEventScreen from '../screens/CreateEventScreen';
import EventScreen from '../screens/EventScreen';
import StatsScreen from '../screens/StatsScreen';
import HistoriqueScreen from '../screens/HistoriqueScreen';
import EventHistoryScreen from '../screens/EventHistoryScreen';
import CreateChallengeScreen from '../screens/CreateChallengeScreen';
import ChallengeScreen from '../screens/ChallengeScreen';
import LogActivityScreen from '../screens/LogActivityScreen';
import ChatScreen from '../screens/ChatScreen';
import QuickLogScreen from '../screens/QuickLogScreen';
import ProfileScreen from '../screens/ProfileScreen';
import AccountScreen from '../screens/AccountScreen';
import FriendsScreen from '../screens/FriendsScreen';
import FriendProfileScreen from '../screens/FriendProfileScreen';
import InviteFriendScreen from '../screens/InviteFriendScreen';
import ImportHealthConnectScreen from '../screens/ImportHealthConnectScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.header },
  headerTintColor: colors.primaryText,
  headerTitleStyle: { fontWeight: '600' },
  contentStyle: { backgroundColor: colors.background },
};

export default function AppNavigator() {
  return (
    <Stack.Navigator initialRouteName="Home" screenOptions={screenOptions}>
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Mes groupes' }} />
      <Stack.Screen name="CreateGroup" component={CreateGroupScreen} options={{ title: 'Créer un groupe' }} />
      <Stack.Screen name="JoinGroup" component={JoinGroupScreen} options={{ title: 'Rejoindre un groupe' }} />
      <Stack.Screen name="Group" component={GroupScreen} options={{ title: 'Groupe' }} />
      <Stack.Screen name="Members" component={MembersScreen} options={{ title: 'Membres' }} />
      <Stack.Screen name="CreateEvent" component={CreateEventScreen} options={{ title: 'Événement' }} />
      <Stack.Screen name="Event" component={EventScreen} options={{ title: 'Événement' }} />
      <Stack.Screen name="Stats" component={StatsScreen} options={{ title: 'Statistiques' }} />
      <Stack.Screen name="Historique" component={HistoriqueScreen} options={{ title: 'Historique' }} />
      <Stack.Screen name="EventHistory" component={EventHistoryScreen} options={{ title: 'Historique' }} />
      <Stack.Screen name="CreateChallenge" component={CreateChallengeScreen} options={{ title: 'Nouveau challenge' }} />
      <Stack.Screen name="Challenge" component={ChallengeScreen} options={{ title: 'Challenge' }} />
      <Stack.Screen name="LogActivity" component={LogActivityScreen} options={{ title: 'Enregistrer une activité' }} />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ title: 'Discussion' }} />
      <Stack.Screen name="QuickLog" component={QuickLogScreen} options={{ title: 'Enregistrement rapide' }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Mon compte' }} />
      <Stack.Screen name="Friends" component={FriendsScreen} options={{ title: 'Amis' }} />
      <Stack.Screen name="FriendProfile" component={FriendProfileScreen} options={{ title: 'Profil' }} />
      <Stack.Screen name="InviteFriend" component={InviteFriendScreen} options={{ title: 'Inviter un ami' }} />
      <Stack.Screen
        name="ImportHealthConnect"
        component={ImportHealthConnectScreen}
        options={{ title: 'Depuis ma montre' }}
      />
    </Stack.Navigator>
  );
}
