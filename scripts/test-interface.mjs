import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommonActions, StackActions, StackRouter, TabActions, TabRouter, getStateFromPath } from '@react-navigation/core';
import { transformSync } from '@babel/core';
import { loadService } from './load-service.mjs';

const { linking, tabs } = await loadService('../navigation/routes.js', {});

test('Le catalogue élargit les portraits SVG en conservant les avatars déjà choisis', async () => {
  const { avatarPresets, getAvatarPreset } = await loadService('../data/avatarPresets.js', {});
  const ids = avatarPresets.map(({ id }) => id);
  assert.deepEqual(ids.slice(0, 2), ['man', 'woman']);
  assert.equal(ids.length, 8);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(avatarPresets.map(({ svg }) => svg)).size, ids.length);
  for (const preset of avatarPresets) {
    assert.match(preset.svg, /^<svg viewBox="0 0 64 64"/);
    assert.equal(getAvatarPreset(preset.id), preset);
    assert.equal(preset.label, undefined);
    assert.ok(preset.description);
  }
  assert.equal(getAvatarPreset('avatar01234567'), undefined);
  assert.equal(getAvatarPreset(null), undefined);
});

test('Le raccourci de discussion ouvre le bon groupe et le retour retrouve l’événement', async () => {
  const { default: GroupChatButton } = await loadService(
    '../components/GroupChatButton.js',
    {
      react: { default: { createElement: (type, props) => ({ type, props }) } },
      './Button': { default: 'Button' },
    },
    (source) =>
      transformSync(source, { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx'] }).code
  );
  const router = StackRouter({ initialRouteName: 'Group' });
  const options = { routeNames: ['Group', 'Event', 'EventHistory'], routeParamList: {}, routeGetIdList: {} };
  for (const screen of ['Event', 'EventHistory']) {
    let stack = router.getInitialState(options);
    stack = router.getStateForAction(stack, StackActions.push(screen, { groupId: 'friends', eventId: 'race' }), options);
    const event = stack.routes[stack.index];
    const navigation = {
      push(name, params) {
        stack = router.getStateForAction(stack, StackActions.push(name, params), options);
      },
    };
    const button = GroupChatButton({ navigation, groupId: event.params.groupId });
    assert.equal(button.props.label, 'Discussion du groupe');
    button.props.onPress();
    assert.equal(stack.routes[stack.index].name, 'Group');
    assert.deepEqual(stack.routes[stack.index].params, { groupId: 'friends', section: 'chat' });
    stack = router.getStateForAction(stack, CommonActions.goBack(), options);
    assert.equal(stack.routes[stack.index], event);
  }
});

test('Le groupe peut adapter toute la discussion au clavier et chaque bulle identifie son auteur', async () => {
  const createElement = (type, props, ...children) => ({ type, props, children });
  const transform = (source) =>
    transformSync(source, { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx'] }).code;
  const react = {
    default: { createElement },
    useMemo: (create) => create(),
    useRef: (current) => ({ current }),
    useState: (initial) => [initial, () => {}],
  };
  const { default: Screen } = await loadService('../components/Screen.js', {
    react,
    'react-native': { View: 'View', KeyboardAvoidingView: 'KeyboardAvoidingView' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 20 }) },
    './SurfaceGradient': { default: 'Gradient' },
  }, transform);
  const screen = Screen({ keyboardAvoidance: { enabled: true, offset: 75 } });
  assert.equal(screen.type, 'KeyboardAvoidingView');
  assert.equal(screen.props.behavior, 'padding');
  assert.equal(screen.props.keyboardVerticalOffset, 75);
  assert.equal(screen.children[0].props.style[1].paddingBottom, 20);
  assert.equal(Screen({}).type, 'View');
  assert.equal(Screen({ keyboardAvoidance: { enabled: false, offset: 75 } }).props.enabled, false);

  const { default: ChatScreen } = await loadService('../screens/ChatScreen.js', {
    react,
    'react-native': {
      Alert: { alert() {} },
      View: 'View',
      Text: 'Text',
      FlatList: 'FlatList',
      TextInput: 'TextInput',
      StyleSheet: { create: (styles) => styles },
    },
    '../components/Button': { default: 'Button' },
    '../components/FeedMore': { default: 'FeedMore' },
    '../components/ProfileAvatar': { default: 'Avatar' },
    '../context/AuthContext': { useAuth: () => ({ uid: 'me', displayName: 'Lou' }) },
    '../hooks/usePagedFeed': { usePagedFeed: () => ({ items: [] }) },
    '../services/groups': { getMessageFeed: () => ({}), sendMessage: async () => {} },
  }, transform);
  const chat = ChatScreen({ groupId: 'group', members: [{ id: 'alice', name: 'Alice' }] });
  const render = chat.children[0].props.renderItem;
  for (const [userId, userName, expected] of [
    ['alice', 'Ancien nom', 'Alice'],
    ['former', 'Ancienne membre', 'Ancienne membre'],
    ['me', 'Ancien nom', 'Lou'],
  ]) {
    const [avatar, bubble] = render({ item: { userId, userName, text: 'Salut' } }).children;
    assert.equal(avatar.props.uid, userId);
    assert.equal(bubble.children[0].children[0], expected);
  }
  const composer = chat.children.at(-1).children[0];
  assert.equal(composer.type, 'TextInput');
  assert.equal(composer.props.multiline, true);
});

test('Toucher un membre ouvre son profil et seul le bouton dédié propose de changer son rôle', async () => {
  const createElement = (type, props, ...children) => ({ type, props, children });
  let uid = 'owner';
  const confirm = [];
  const roles = [];
  const destinations = [];
  const { default: MembersScreen } = await loadService(
    '../screens/MembersScreen.js',
    {
      react: { default: { createElement }, useState: (initial) => [initial, () => {}] },
      'react-native': {
        Alert: { alert: (title, message, actions) => confirm.push({ title, actions }) },
        FlatList: 'FlatList',
        Pressable: 'Pressable',
        StyleSheet: { create: (styles) => styles },
        Text: 'Text',
        View: 'View',
      },
      '@expo/vector-icons/Ionicons': { default: 'Ionicons' },
      '../context/AuthContext': { useAuth: () => ({ uid }) },
      '../components/Button': { default: 'Button' },
      '../components/ProfileAvatar': { default: 'Avatar' },
      '../services/groups': { roleLabel: (role) => role, updateMemberRole: async (change) => roles.push(change) },
    },
    (source) =>
      transformSync(source, { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx'] }).code
  );
  const owner = { id: 'owner', name: 'Lou', role: 'creator' };
  const member = { id: 'member', name: 'Camille', role: 'participant' };
  const navigation = { navigate: (...args) => destinations.push(args) };
  const props = { groupId: 'group', members: [owner, member], navigation };
  const row = (item) => MembersScreen(props).children[0].props.renderItem({ item }).children;

  const [profile, promote] = row(member);
  profile.props.onPress();
  assert.deepEqual(destinations, [['FriendProfile', { friendUid: member.id, friendName: member.name }]]);
  assert.equal(confirm.length, 0);
  promote.props.onPress();
  assert.match(confirm[0].title, /Promouvoir/);
  await confirm[0].actions.find(({ text }) => text === 'Confirmer').onPress();
  assert.deepEqual(roles, [{ groupId: 'group', memberId: member.id, role: 'admin' }]);
  assert.equal(row(owner)[1], false);
  uid = member.id;
  assert.equal(row(owner)[1], false);
  row(member)[0].props.onPress();
  assert.deepEqual(destinations.at(-1), ['Main', { screen: 'Profile' }]);
});

test('La cloche compte les nouvelles entrées une fois et garde la dernière consultation par compte', async () => {
  const { inboxBadge, notificationBadgeKey, parseInboxSeen, updateInbox } = await loadService('../utils/notificationBadge.js', {});
  const entry = (time, extra = {}) => ({ createdAt: { toMillis: () => time }, ...extra });
  const inbox = {
    alerts: [
      entry(40, { category: 'results' }),
      entry(37, { category: 'friends' }),
      entry(32, { category: 'invitations' }),
      entry(30, { category: 'mentions', readAt: true }),
      {},
    ],
    requests: [entry(35)],
    invitations: [entry(31)],
  };
  const empty = parseInboxSeen('copie illisible');
  const first = { ...inbox, open: false, active: true, seen: empty };
  assert.equal(inboxBadge(first, first.seen).count, 3);
  const opened = updateInbox(first, { open: true });
  assert.deepEqual(opened.seen, { alerts: 40, requests: 35, invitations: 31 });
  assert.equal(inboxBadge(opened, opened.seen).count, 0);
  assert.deepEqual(empty, { alerts: 0, requests: 0, invitations: 0 });

  const restored = parseInboxSeen(JSON.stringify(opened.seen));
  assert.equal(inboxBadge(inbox, restored).count, 0);
  const invitations = [...opened.invitations, entry(31.5)];
  const next = updateInbox(opened, { invitations });
  assert.equal(inboxBadge(next, next.seen).count, 0);
  const background = updateInbox(next, { active: false, invitations: [...invitations, entry(32)] });
  const closed = updateInbox(background, { open: false, active: true });
  assert.equal(inboxBadge(closed, closed.seen).count, 1);
  assert.notEqual(notificationBadgeKey('alice'), notificationBadgeKey('bob'));
});

test('Le bandeau ouvre les notes de la version proposée et tolère les annonces sans notes', async () => {
  const { pendingReleaseNotes } = await loadService('../utils/releaseNotes.js', {});
  const update = {
    manifest: {
      runtimeVersion: '1.5.0',
      extra: { expoClient: { extra: { releaseNotes: { version: '1.5.0', items: [' Le compteur ', null, ''] } } } },
    },
  };
  assert.deepEqual(pendingReleaseNotes(null, update, '1.5.0'), {
    version: '1.5.0',
    items: ['Le compteur'],
  });
  assert.deepEqual(pendingReleaseNotes({ version: '1.6.0', notes: ['Nouvel accueil'] }, update, '1.5.0'), {
    version: '1.6.0',
    items: ['Nouvel accueil'],
  });
  assert.deepEqual(pendingReleaseNotes({ version: '1.6.0' }, update, '1.5.0'), { version: '1.6.0', items: [] });
  update.manifest.runtimeVersion = '1.7.0';
  assert.deepEqual(pendingReleaseNotes(null, update, '1.5.0'), { version: '1.7.0', items: [] });
});

test('Un lien de notification ouvre la bonne période ou la discussion du groupe', async () => {
  const { notificationDestination } = await loadService('../navigation/notificationDestination.js', {});
  assert.deepEqual(notificationDestination({ kind: 'mention', groupId: 'friends' }), {
    name: 'Group',
    params: { groupId: 'friends', section: 'chat' },
  });
  assert.deepEqual(
    notificationDestination({ kind: 'result', groupId: 'friends', eventId: 'legacy:race', periodKey: 'P12' }),
    {
      name: 'EventHistory',
      params: { groupId: 'friends', eventId: 'legacy:race', periodKey: 'P12' },
    }
  );
  assert.equal(
    notificationDestination({ kind: 'result', groupId: 'friends', eventId: 'race', periodKey: 'P/12' }),
    null
  );
});

test('Un lien d’invitation ouvre le formulaire prérempli et garde un écran de retour', () => {
  const state = getStateFromPath('join/AB2CD3EF4G', linking.config);
  assert.equal(state.index, 1);
  assert.equal(state.routes[0].name, 'Main');
  assert.equal(state.routes[1].name, 'JoinGroup');
  assert.equal(state.routes[1].params.code, 'AB2CD3EF4G');
  assert.equal(getStateFromPath('home', linking.config).routes[0].state.routes[0].name, 'Home');
});

test('Revenir après un changement d’onglet retrouve la même route et ses paramètres', () => {
  const options = { routeNames: Array.from(tabs, (tab) => tab.name), routeParamList: {}, routeGetIdList: {} };
  const router = TabRouter({ initialRouteName: 'Home', backBehavior: 'history' });
  let state = router.getInitialState(options);
  state = router.getStateForAction(state, TabActions.jumpTo('Groups', { filter: 'mine' }), options);
  const groups = state.routes[state.index];
  state = router.getStateForAction(state, TabActions.jumpTo('Profile'), options);
  state = router.getStateForAction(state, CommonActions.goBack(), options);
  assert.equal(state.routes[state.index], groups);
});

test('Un bouton garde son libellé accessible et attend la fin de la validation avant un nouvel appui', async () => {
  const createElement = (type, props, ...children) => ({ type, props, children });
  const { default: Button } = await loadService(
    '../components/Button.js',
    {
      react: { default: { createElement }, useRef: (current) => ({ current }) },
      'react-native': {
        ActivityIndicator: 'Spinner',
        Pressable: 'Pressable',
        StyleSheet: { create: (s) => s, flatten: (s) => s },
        Text: 'Text',
      },
      '@expo/vector-icons/Ionicons': { default: 'Icon' },
      './SurfaceGradient': { default: 'Gradient' },
    },
    (source) =>
      transformSync(source, { babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-react-jsx'] }).code
  );
  let calls = 0;
  let finish;
  const button = Button({
    label: 'Envoyer le message',
    icon: 'send-outline',
    iconOnly: true,
    onPress: () => {
      calls += 1;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  assert.equal(button.props.accessibilityLabel, 'Envoyer le message');
  assert.equal(button.children[0].props.tone, 'primary');
  assert.equal(Button({ label: 'Options', variant: 'quiet' }).children[0], false);
  assert.equal(Button({ label: 'Options', style: { backgroundColor: '#222' } }).children[0], false);
  const first = button.props.onPress();
  await button.props.onPress();
  assert.equal(calls, 1);
  finish();
  await first;
  const next = button.props.onPress();
  assert.equal(calls, 2);
  finish();
  await next;

  const loading = Button({ label: 'Enregistrer', loading: true, onPress: () => assert.fail('Le bouton est occupé') });
  assert.equal(loading.props.disabled, true);
  assert.equal(loading.props.accessibilityState.busy, true);
  await loading.props.onPress();
});

test('La préférence de réduction des animations suit le réglage le plus récent du système', async () => {
  let cleanup;
  let changePreference;
  let resolveInitial;
  let unsubscribed = false;
  const updates = [];
  const { useReducedMotion } = await loadService('../hooks/useReducedMotion.js', {
    react: {
      useState: (initial) => [initial, (value) => updates.push(value)],
      useEffect: (effect) => {
        cleanup = effect();
      },
    },
    'react-native': {
      AccessibilityInfo: {
        addEventListener: (event, listener) => {
          assert.equal(event, 'reduceMotionChanged');
          changePreference = listener;
          return {
            remove: () => {
              unsubscribed = true;
            },
          };
        },
        isReduceMotionEnabled: () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          }),
      },
    },
  });
  assert.equal(useReducedMotion(), true);
  changePreference(false);
  resolveInitial(true);
  await Promise.resolve();
  assert.deepEqual(updates, [false]);
  changePreference(true);
  cleanup();
  changePreference(false);
  assert.equal(unsubscribed, true);
  assert.deepEqual(updates, [false, true]);
});

test('Un panneau attend sa fermeture avant de lancer une action et respecte la réduction des animations', async () => {
  const createElement = (type, props, ...children) => ({ type, props, children });
  const animations = [];
  const frames = [];
  const events = [];
  let reduced = false;
  const { default: BottomSheet } = await loadService(
    '../components/BottomSheet.js',
    {
      react: {
        default: { createElement },
        useEffect: () => {},
        useRef: (current) => ({ current }),
        useState: (value) => [typeof value === 'function' ? value() : value, (visible) => events.push(visible ? 'visible' : 'masqué')],
      },
      'react-native': {
        Animated: {
          View: 'AnimatedView',
          Value: class {
            setValue() {}
            interpolate() {}
          },
          timing: (progress, options) => ({
            stop: () => {},
            start: (done) => animations.push({ options, done }),
          }),
        },
        Easing: { out: (value) => value, cubic: 'cubic' },
        Modal: 'Modal',
        Platform: { OS: 'android' },
        Pressable: 'Pressable',
        ScrollView: 'ScrollView',
        StyleSheet: { create: (styles) => styles, absoluteFill: 'fill' },
        Text: 'Text',
        View: 'View',
      },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
      '../context/MotionContext': { useMotionPreference: () => reduced },
      './SurfaceGradient': { default: 'Gradient' },
      './test-frames': { requestAnimationFrame: (fn) => frames.push(fn), cancelAnimationFrame: () => {} },
    },
    (source) =>
      transformSync("import { requestAnimationFrame, cancelAnimationFrame } from './test-frames';\n" + source, {
        babelrc: false,
        configFile: false,
        plugins: ['@babel/plugin-transform-react-jsx'],
      }).code
  );
  const props = { title: 'Options', onClose: () => events.push('fermé'), content: 'Actions' };
  const sheet = BottomSheet(props);
  const dismiss = sheet.children[0].children[2].children[1].children[1].props.dismiss;
  sheet.props.onShow();
  assert.equal(animations[0].options.toValue, 1);
  dismiss(() => events.push('action'));
  sheet.props.onRequestClose();
  assert.equal(animations[1].options.toValue, 0);
  assert.equal(animations.length, 2);
  assert.deepEqual(events, []);
  animations[1].done({ finished: true });
  frames.shift()();
  sheet.props.onDismiss();
  assert.deepEqual(events, ['masqué', 'fermé', 'action']);

  reduced = true;
  const still = BottomSheet(props);
  still.props.onShow();
  still.props.onRequestClose();
  frames.shift()();
  assert.equal(animations.length, 2);
  assert.deepEqual(events.slice(3), ['masqué', 'fermé']);
});
