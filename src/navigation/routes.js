export const tabs = [
  { name: 'Home', title: 'Accueil', icon: 'home-outline' },
  { name: 'Groups', title: 'Groupes', icon: 'people-outline' },
  { name: 'Friends', title: 'Amis', icon: 'person-add-outline' },
  { name: 'Profile', title: 'Profil', icon: 'person-circle-outline' },
];

export const linking = {
  prefixes: ['challengeapp://'],
  config: {
    initialRouteName: 'Main',
    screens: {
      Main: { initialRouteName: 'Home', screens: { Home: 'home' } },
      JoinGroup: 'join/:code',
    },
  },
};
