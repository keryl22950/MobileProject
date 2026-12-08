import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommonActions, TabActions, TabRouter, getStateFromPath } from '@react-navigation/core';
import { loadService } from './load-service.mjs';

const { linking, tabs } = await loadService('../navigation/routes.js', {});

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
