import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommonActions, TabActions, TabRouter, getStateFromPath } from '@react-navigation/core';
import { transformSync } from '@babel/core';
import { loadService } from './load-service.mjs';

const { linking, tabs } = await loadService('../navigation/routes.js', {});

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
        StyleSheet: { create: (s) => s },
        Text: 'Text',
      },
      '@expo/vector-icons/Ionicons': { default: 'Icon' },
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
