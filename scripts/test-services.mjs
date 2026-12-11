import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadService } from './load-service.mjs';
import { planInvitations } from './migrate-group-invitations.mjs';

test('L’invitation aux notifications est présentée une fois sur l’appareil et la demande système attend le choix', async () => {
  const cache = new Map();
  const operations = [];
  const auth = { currentUser: { uid: 'user' } };
  let canAskAgain = false;
  let permissionGranted = false;
  const deviceApi = (platform = 'android') =>
    loadService('pushDevices.js', {
      '@react-native-async-storage/async-storage': {
        default: {
          getItem: async (key) => cache.get(key) ?? null,
          setItem: async (key, value) => cache.set(key, value),
          removeItem: async (key) => cache.delete(key),
        },
      },
      'expo-constants': { default: { easConfig: { projectId: 'project' } } },
      'expo-notifications': {
        AndroidImportance: { DEFAULT: 3 },
        IosAuthorizationStatus: { PROVISIONAL: 3 },
        getPermissionsAsync: async () => ({ granted: permissionGranted, canAskAgain }),
        setNotificationChannelAsync: async () => operations.push('canal'),
        requestPermissionsAsync: async () => {
          operations.push('demande système');
          permissionGranted = true;
          return { granted: true, canAskAgain: true };
        },
        getExpoPushTokenAsync: async () => ({ data: 'expo-token' }),
      },
      'react-native': { Platform: { OS: platform } },
      'firebase/firestore': {
        deleteDoc: async () => {},
        doc: (db, ...path) => path.join('/'),
        serverTimestamp: () => 'timestamp',
        setDoc: async (reference, value) => operations.push({ reference, uid: value.uid }),
      },
      './firebase': { auth, db: {} },
    });
  let offers = 0;
  const show = () => offers++;
  const api = await deviceApi();
  await api.offerPushPermissionOnce('user', () => true, show);
  assert.equal(offers, 0);
  permissionGranted = true;
  canAskAgain = true;
  await api.offerPushPermissionOnce('user', () => true, show);
  assert.equal(offers, 0);
  permissionGranted = false;
  await api.offerPushPermissionOnce('user', () => false, show);
  const web = await deviceApi('web');
  await web.offerPushPermissionOnce('user', () => true, show);
  assert.equal(offers, 0);
  await Promise.all([
    api.offerPushPermissionOnce('user', () => true, show),
    api.offerPushPermissionOnce('user', () => true, show),
  ]);
  assert.equal(offers, 1);
  assert.deepEqual(operations, []);
  const nextLaunch = await deviceApi();
  await nextLaunch.offerPushPermissionOnce('user', () => true, show);
  assert.equal(offers, 1);

  assert.equal((await api.requestPushPermission('user')).granted, true);
  assert.deepEqual(operations, [
    'canal',
    'demande système',
    'canal',
    { reference: 'pushDevices/expo-token', uid: 'user' },
  ]);
});

test('Une mention conserve l’UID de l’homonyme choisi et disparaît si son texte est modifié', async () => {
  const { activeMention, insertMention, reviseMentions, mentionedMembers } = await loadService(
    '../utils/mentions.js',
    {}
  );
  const members = [
    { id: 'alice1', name: 'Alice' },
    { id: 'alice2', name: 'Alice' },
  ];
  const draft = 'Salut @Al';
  const selected = insertMention(draft, [], activeMention(draft, draft.length), members[1]);
  assert.equal(selected.text, 'Salut @Alice ');
  assert.deepEqual(mentionedMembers(selected.mentions, members, 'sender'), ['alice2']);
  const shifted = reviseMentions(selected.text, 'Bonjour ! ' + selected.text, selected.mentions);
  assert.equal(shifted[0].start, selected.mentions[0].start + 10);
  assert.deepEqual(reviseMentions(selected.text, 'Salut @Aline ', selected.mentions), []);
  assert.deepEqual(mentionedMembers(selected.mentions, [members[0]], 'sender'), []);
});
test('L’aperçu retrouve trois séances plus anciennes derrière plusieurs pages de pas', async () => {
  const { matchingPreview } = await loadService('pagedFeed.js', {
    'firebase/firestore': Object.fromEntries(
      ['getDocsFromServer', 'limit', 'onSnapshot', 'orderBy', 'query', 'startAfter'].map((name) => [name, () => {}])
    ),
  });
  const { isStepActivity } = await loadService('../utils/activityTrends.js', {});
  const older = [
    {
      items: [
        { id: 'pas-manuels', unit: 'pas' },
        { id: 'course', unit: 'km' },
      ],
      hasMore: true,
      cursor: 'older',
    },
    { items: [{ id: 'natation' }, { id: 'vélo' }, { id: 'lecture' }], hasMore: false },
  ];
  const preview = matchingPreview(
    {
      subscribe(callback) {
        callback({
          items: [{ id: 'hc_steps_2026-12-08' }, { id: 'autres-pas', presetId: 'steps' }],
          hasMore: true,
          cursor: 'recent',
        });
        return () => {};
      },
      loadOlder(cursor) {
        return Promise.resolve(older[cursor === 'recent' ? 0 : 1]);
      },
    },
    (item) => !isStepActivity(item),
    3
  );

  const page = await new Promise((resolve, reject) => {
    const unsubscribe = preview.subscribe((data) => {
      unsubscribe();
      resolve(data);
    }, reject);
  });
  assert.deepEqual(
    page.items.map(({ id }) => id),
    ['course', 'natation', 'vélo']
  );
  assert.equal(page.hasMore, false);
});

test('Les graphiques gardent les dates du calendrier et évitent de compter deux fois les pas', async () => {
  const { activityChartWindow, activityPeriods, chartActivities, dailyActivitySeries } = await loadService(
    '../utils/activityTrends.js',
    {}
  );
  const now = new Date(2026, 9, 28, 12);
  const [steps, running, cycling] = chartActivities;
  for (const { days } of activityPeriods) {
    const series = dailyActivitySeries([], steps, activityChartWindow(now, days));
    assert.equal(series.length, days);
    assert.equal(series.at(-1).key, '2026-10-28');
  }
  const window = activityChartWindow(now, 7);
  const createdAt = new Date(2026, 9, 25, 16);
  const series = (type) =>
    dailyActivitySeries(
      [
        { id: 'hc_steps_2026-10-24', createdAt, value: 8000, presetId: 'steps' },
        { createdAt: new Date(2026, 9, 24), value: 7100, unit: 'pas' },
        { createdAt, value: 1250, unit: 'pas' },
        { createdAt, value: 230, presetId: 'steps' },
        { createdAt, value: 2, presetId: 'running', unit: 'km' },
        { createdAt, value: 3.5, presetId: 'running', unit: 'km' },
        { createdAt, value: 9, presetId: 'cycling', unit: 'km' },
        { createdAt, value: 50, presetId: 'cycling', unit: 'min' },
        { createdAt: new Date(2026, 9, 21), value: 9000, presetId: 'steps' },
      ],
      type,
      window
    );
  assert.deepEqual(
    series(steps).map(({ value }) => value),
    [null, null, 8000, 1480, null, null, null]
  );
  assert.equal(series(running).find(({ key }) => key === '2026-10-25').value, 5.5);
  assert.equal(series(cycling).find(({ key }) => key === '2026-10-25').value, 9);
});

test('La progression globale moyenne les objectifs dans leurs unités respectives et réserve 100 % à leur réussite', async () => {
  const { getEventProgress } = await loadService('../utils/eventProgress.js', {});
  const challenges = [{ id: 'distance' }, { id: 'steps' }];
  const fills = {
    distance: { sum: 125, target: 100, reached: true },
    steps: { sum: 5000, target: 10000, reached: false },
  };

  assert.deepEqual(getEventProgress(challenges, {}), { overallPct: 0, reachedCount: 0, allGoalsReached: false });
  assert.deepEqual(getEventProgress(challenges, fills), { overallPct: 75, reachedCount: 1, allGoalsReached: false });
  fills.steps.sum = 9999;
  assert.deepEqual(getEventProgress(challenges, fills), { overallPct: 99, reachedCount: 1, allGoalsReached: false });
  fills.steps = { sum: 10000, target: 10000, reached: true };
  assert.deepEqual(getEventProgress(challenges, fills), { overallPct: 100, reachedCount: 2, allGoalsReached: true });
});

test('Une mise à jour de progression ancienne ou invalide garde un total affichable', async () => {
  const { getChallengeFill, getEventProgress } = await loadService('../utils/eventProgress.js', {});
  const rows = [{ value: 4 }, { value: '12.5' }, { value: 'invalide' }, { value: true }, { value: -7 }, null];
  const fill = getChallengeFill(rows, '20');
  assert.deepEqual(fill, { sum: 16.5, target: 20, pct: 83, reached: false });
  assert.equal(fill.sum.toFixed(1), '16.5');
  assert.equal(getEventProgress([{ id: 'walk' }], { walk: fill }).overallPct, 83);
  assert.equal(getChallengeFill(rows, null).target, 0);
  assert.equal(getChallengeFill([{ value: Infinity }], 10).sum, 0);
});

test('Le marqueur gravit tout le sentier et se place au sommet à 100 %', async () => {
  const { getMountainTrail } = await loadService('../utils/mountainTrail.js', {});
  const waypoints = [
    [0.19, 0.87],
    [0.39, 0.75],
    [0.32, 0.66],
    [520 / 800, 101 / 600],
  ];
  const start = getMountainTrail(300, 180, 0, waypoints);
  const near = getMountainTrail(300, 180, 97, waypoints);
  const end = getMountainTrail(300, 180, 100, waypoints);

  assert.ok(start.sections.every(({ traveled }) => traveled === 0));
  assert.deepEqual(start.marker, start.sections[0].start);
  assert.ok(near.marker.y > near.summit.y && near.marker.y < start.marker.y);
  const distance = near.sections.reduce((sum, section) => sum + section.length, 0);
  const traveled = near.sections.reduce((sum, section) => sum + section.traveled, 0);
  assert.ok(Math.abs(traveled / distance - 0.97) < 1e-10);
  assert.ok(end.sections.every(({ traveled, length }) => traveled === length));
  assert.deepEqual(end.marker, end.summit);
});

test('Le sentier arrondit les lacets sans déplacer le départ ni le sommet', async () => {
  const { getMountainTrail } = await loadService('../utils/mountainTrail.js', {});
  const waypoints = [
    [0.1, 0.9],
    [0.8, 0.6],
    [0.5, 0.3],
  ];
  const start = getMountainTrail(100, 100, -1, waypoints);
  const end = getMountainTrail(100, 100, 104, waypoints);

  assert.deepEqual(start.marker, { x: 10, y: 90 });
  assert.ok(start.sections.length > waypoints.length);
  assert.ok(start.sections.every(({ start: point }) => point.x !== 80 || point.y !== 60));
  assert.deepEqual(end.marker, { x: 50, y: 30 });
});

test('Les sentiers varient selon la période et tous leurs virages restent sous le sommet', async () => {
  const { createMountainWaypoints, getMountainTrail } = await loadService('../utils/mountainTrail.js', {});
  const first = createMountainWaypoints('event/P0');
  assert.deepEqual(first, createMountainWaypoints('event/P0'));
  assert.notDeepEqual(first, createMountainWaypoints('event/P1'));

  for (let index = 0; index < 30; index += 1) {
    const waypoints = createMountainWaypoints(`event/P${index}`);
    const { sections, summit } = getMountainTrail(800, 600, 0, waypoints);
    assert.deepEqual(summit, { x: 520, y: 101 });
    for (const {
      start: { x, y },
    } of sections) {
      const depth = (y - 101) / (548 - 101);
      assert.ok(depth >= 0 && depth <= 1);
      assert.ok(x >= 520 + (95 - 520) * depth - 1e-10);
      assert.ok(x <= 520 + (700 - 520) * depth + 1e-10);
    }
  }
});

test('Les checkpoints divisent la longueur du sentier et le sommet marque le dernier objectif', async () => {
  const { createMountainWaypoints, getMountainTrail } = await loadService('../utils/mountainTrail.js', {});
  const waypoints = createMountainWaypoints('checkpoint');
  const halfway = getMountainTrail(300, 240, 50, waypoints, 2);
  assert.equal(halfway.checkpoints.length, 1);
  assert.equal(halfway.checkpoints[0].percent, 50);
  assert.ok(
    Math.hypot(halfway.marker.x - halfway.checkpoints[0].x, halfway.marker.y - halfway.checkpoints[0].y) < 1e-8
  );
  const thirds = getMountainTrail(300, 240, 0, waypoints, 3);
  assert.deepEqual(
    thirds.checkpoints.map(({ percent }) => percent),
    [100 / 3, 200 / 3]
  );
  assert.deepEqual(getMountainTrail(300, 240, 0, waypoints, 1).checkpoints, []);
});

test('Les pointillés commencent au marqueur et continuent dans les virages', async () => {
  const { getUntraveledDashes } = await loadService('../utils/mountainTrail.js', {});
  const sections = [
    { length: 10, traveled: 6 },
    { length: 20, traveled: 0 },
  ];

  assert.deepEqual(getUntraveledDashes(sections), [
    { section: sections[0], offset: 6, length: 4 },
    { section: sections[1], offset: 0, length: 3 },
    { section: sections[1], offset: 14, length: 6 },
  ]);
  assert.deepEqual(getUntraveledDashes([{ length: 10, traveled: 10 }]), []);
});

test('La vague couvre uniquement la distance parcourue, y compris au milieu d’un segment', async () => {
  const { getTrailHighlight } = await loadService('../utils/mountainTrail.js', {});
  const sections = [
    { length: 18, traveled: 18 },
    { length: 20, traveled: 3 },
    { length: 12, traveled: 0 },
  ];
  const { strokes, length } = getTrailHighlight(sections);
  assert.equal(length, 21);
  assert.deepEqual(
    strokes.map(({ midpoint }) => midpoint),
    [3, 9, 15, 19.5]
  );
  assert.ok(strokes.every(({ section, offset, length }) => offset + length <= section.traveled));
  assert.deepEqual(getTrailHighlight([{ length: 20, traveled: 0 }]), { strokes: [], length: 0 });
});

test('La montagne passe au jour à 7 h et à la nuit à 21 h, en heure locale', async () => {
  const { getMountainLighting, getNextMountainLightingChange } = await loadService('../utils/mountainLighting.js', {});
  const local = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);
  assert.equal(getMountainLighting(local(6, 6, 59)), 'night');
  assert.equal(getMountainLighting(local(6, 7)), 'day');
  assert.equal(getMountainLighting(local(6, 20, 59)), 'day');
  assert.equal(getMountainLighting(local(6, 21)), 'night');
  assert.deepEqual(getNextMountainLightingChange(local(6, 6, 59)), local(6, 7));
  assert.deepEqual(getNextMountainLightingChange(local(6, 7)), local(6, 7, 30));
  assert.deepEqual(getNextMountainLightingChange(local(6, 20, 30)), local(6, 21));
  assert.deepEqual(getNextMountainLightingChange(local(6, 21)), local(7, 7));
});

test('Les fonds météo suivent le code WMO et l’heure locale, avec des scènes horaires en repli', async () => {
  const { getMountainScene } = await loadService('../utils/mountainLighting.js', {});
  const local = (hour, minute = 0) => new Date(2026, 11, 6, hour, minute);
  const cases = [
    [45, 'brouillard'],
    [3, 'couvert'],
    [85, 'neige'],
    [66, 'pluie'],
    [99, 'tonnerre'],
  ];
  for (const [code, scene] of cases) {
    assert.equal(getMountainScene(local(7), code), `${scene}-jour`);
    assert.equal(getMountainScene(local(21), code), `${scene}-nuit`);
  }
  assert.equal(getMountainScene(local(6, 59), null), 'nuit');
  assert.equal(getMountainScene(local(7), 0), 'lever-soleil');
  assert.equal(getMountainScene(local(7, 30), 1), 'matin');
  assert.equal(getMountainScene(local(10), 0), 'jour');
  assert.equal(getMountainScene(local(19), null), 'soiree');
  assert.equal(getMountainScene(local(20, 30), 0), 'coucher-soleil');
});

test('La météo exige la permission et ne transmet que des coordonnées arrondies', async (t) => {
  let granted = false;
  const { getMountainWeather } = await loadService('mountainWeather.js', {
    'expo-location': {
      getForegroundPermissionsAsync: async () => ({ granted }),
      getLastKnownPositionAsync: async () => ({ coords: { latitude: 48.8566, longitude: 2.3522 } }),
    },
  });
  const request = t.mock.method(globalThis, 'fetch', async (endpoint) => {
    const url = new URL(endpoint);
    assert.equal(url.searchParams.get('latitude'), '48.9');
    assert.equal(url.searchParams.get('longitude'), '2.4');
    return { ok: true, json: async () => ({ current: { weather_code: 63 } }) };
  });
  const { signal } = new AbortController();
  assert.equal(await getMountainWeather(signal), null);
  assert.equal(request.mock.callCount(), 0);
  granted = true;
  assert.equal(await getMountainWeather(signal), 63);
  assert.equal(await getMountainWeather(signal), 63);
  assert.equal(request.mock.callCount(), 1);
});

test('Le GPS en arrière-plan ne mesure qu’une fois chaque point et arrête la collecte', async () => {
  let task;
  let persisted = null;
  let started = false;
  let stopped;
  const didStop = new Promise((resolve) => {
    stopped = resolve;
  });
  const deps = {
    '@react-native-async-storage/async-storage': {
      default: {
        getItem: async () => persisted,
        setItem: async (_, value) => {
          persisted = value;
        },
        removeItem: async () => {
          persisted = null;
          stopped();
        },
      },
    },
    'react-native': { AppState: { addEventListener: () => ({ remove: () => {} }) } },
    'expo-location': {
      Accuracy: { BestForNavigation: 6 },
      requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
      requestBackgroundPermissionsAsync: async () => ({ status: 'granted' }),
      hasStartedLocationUpdatesAsync: async () => started,
      startLocationUpdatesAsync: async () => {
        started = true;
      },
      stopLocationUpdatesAsync: async () => {
        started = false;
      },
    },
    'expo-task-manager': {
      isAvailableAsync: async () => true,
      defineTask: (_, handler) => {
        task = handler;
      },
    },
    '../utils/geo': { distanceKm: () => 1 },
  };
  const api = await loadService('backgroundGps.js', deps);
  let track;
  const session = api.startBackgroundGps(
    (value) => {
      track = value;
    },
    (error) => assert.fail(error)
  );
  await session.ready;
  const point = (timestamp, accuracy = 5) => ({ timestamp, coords: { latitude: 48, longitude: 2, accuracy } });
  await task({ data: { locations: [point(2), point(1), point(3, 50)] } });
  await task({ data: { locations: [point(2), point(4)] } });
  assert.deepEqual(
    track.points.map((item) => item.timestamp),
    [1, 2, 4]
  );
  assert.equal(track.distance, 2);
  session.stop();
  await didStop;
  assert.equal(started, false);
  await task({ data: { locations: [point(5)] } });
  assert.equal(persisted, null);
});

test('Les objectifs dynamiques montent, baissent et respectent le minimum', async () => {
  const fail = () => assert.fail('Aucune lecture attendue');
  const api = await loadService('dynamicTargets.js', {
    'firebase/firestore': {
      collection: fail,
      doc: fail,
      getDoc: fail,
      getDocs: fail,
      setDoc: fail,
      serverTimestamp: fail,
      onSnapshot: fail,
      orderBy: fail,
      query: fail,
    },
    './firebase': { db: {} },
  });
  assert.equal(api.computeNextTarget(20, 20, 10), 22);
  assert.equal(api.computeNextTarget(20, 19, 10), 18);
  assert.equal(api.computeNextTarget(1.1, 0, 30), 1);
  assert.equal(
    await api.getEffectiveTarget({ event: { dynamicTarget: true }, challenge: { target: 15 }, periodKey: 'PNaN' }),
    15
  );
});

test('Une période invalide ne produit pas de classement et le dernier instant d’une période reste cohérent', async () => {
  const fail = () => assert.fail('Aucune lecture attendue');
  const api = await loadService('events.js', {
    'firebase/firestore': {
      collection: fail,
      doc: fail,
      addDoc: fail,
      getDocs: fail,
      updateDoc: fail,
      deleteDoc: fail,
      onSnapshot: fail,
      orderBy: fail,
      query: fail,
      serverTimestamp: fail,
    },
    './firebase': { db: {} },
  });
  const startedAt = new Date('2026-11-24T08:00:00Z');
  const recurrent = { startedAt, recurring: true, recurrenceHours: 1 };
  assert.equal(api.getCurrentPeriod(recurrent, new Date(startedAt.getTime() - 1)).notStarted, true);
  assert.equal(api.getCurrentPeriod(recurrent, new Date(startedAt.getTime() + 3599999)).periodKey, 'P0');
  assert.equal(api.getCurrentPeriod(recurrent, new Date(startedAt.getTime() + 3600000)).periodKey, 'P1');
  assert.equal(api.getCurrentPeriod({ ...recurrent, recurrenceHours: 0 }), null);
  assert.equal(api.getCurrentPeriod({ ...recurrent, startedAt: 'invalide' }), null);
  const { historySections } = await loadService('../utils/groupResults.js', { '../services/events': api });
  const closedAt = new Date(+startedAt + 3_600_000);
  const history = [
    { ...recurrent, id: 'legacy:loop', name: 'Série' },
    { id: 'single', name: 'Unique', startedAt, durationHours: 1 },
  ];
  assert.equal(historySections(history, true, new Date(+closedAt - 1), 15).length, 0);
  assert.equal(historySections(history, true, closedAt, 15)[0].data[0].periodKey, 'P0');
  assert.equal(historySections(history, false, closedAt, 15)[0].data[0].eventId, 'single');
  assert.equal(historySections(history, true, new Date(+closedAt + 3_600_000), 1)[0].hasOlder, true);
  const { selectActiveEvents } = await loadService('../utils/dashboardEvents.js', { '../services/events': api });
  const groups = [{ id: 'a' }, { id: 'b' }];
  const now = new Date(startedAt.getTime() + 3600000);
  const snapshots = {
    a: {
      events: [
        { id: 'terminé', startedAt, durationHours: 1 },
        { id: 'à venir', ...recurrent, startedAt: new Date(now.getTime() + 1) },
        { id: 'en attente' },
        { id: 'récurrent', ...recurrent },
      ],
    },
    b: { events: [{ id: 'bientôt', startedAt, durationHours: 1.5 }] },
    removed: { events: [{ id: 'autre groupe', startedAt, durationHours: 1.2 }] },
  };
  assert.deepEqual(
    selectActiveEvents(groups, snapshots, now).map(({ event }) => event.id),
    ['bientôt', 'récurrent']
  );
  assert.equal(selectActiveEvents(groups, snapshots, now, 1)[0].group.id, 'b');
});

test('Le calcul GPS garde zéro, la distance entre deux longitudes et les antipodes', async () => {
  const { distanceKm } = await loadService('../utils/geo.js', {});
  const origin = { latitude: 0, longitude: 0 };
  assert.equal(distanceKm(origin, origin), 0);
  assert.ok(Math.abs(distanceKm(origin, { ...origin, longitude: 1 }) - 111.195) < 0.001);
  assert.ok(
    Math.abs(distanceKm({ latitude: 45, longitude: 20 }, { latitude: -45, longitude: -160 }) - 20015.087) < 0.01
  );
});

test('Le classement attribue le même rang aux scores affichés ex æquo et écarte les données invalides', async () => {
  const { rankProgress } = await loadService('../utils/challengeRanking.js', {});
  const rows = [
    { id: 'a', value: 0.1 + 0.2 },
    { id: 'b', value: 0.3 },
    { id: 'c', value: 0.29 },
    { id: 'bad', value: '800' },
  ];
  assert.deepEqual(
    rankProgress(rows).map(({ id, rank, score }) => [id, rank, score]),
    [
      ['a', 1, 0.3],
      ['b', 1, 0.3],
      ['c', 3, 0.29],
    ]
  );
  assert.deepEqual(rankProgress([]), []);
});

test('Les séries comptent les jours locaux consécutifs et signalent une limite de pagination', async () => {
  const { getActivityStreak } = await loadService('../utils/profileAchievements.js', {});
  const today = new Date(2026, 11, 5, 12);
  const date = (d, hour = 22) => ({ createdAt: new Date(2026, 11, d, hour) });
  assert.deepEqual(getActivityStreak([date(4), date(4, 1), date(3), date(1)], true, today), {
    count: 2,
    incomplete: false,
  });
  assert.deepEqual(getActivityStreak([date(4), date(3)], true, today), { count: 2, incomplete: true });
  assert.deepEqual(getActivityStreak([date(5, 11), date(3)], false, today), { count: 1, incomplete: false });
  assert.deepEqual(getActivityStreak([date(2)], false, today), { count: 0, incomplete: false });
});

test('Les médailles utilisent les vrais cumuls, les bonnes unités et le total de l’historique', async () => {
  const { getProfileBadges, getProfileMedals, getProfileMedalHighlights } = await loadService(
    '../utils/profileAchievements.js',
    {}
  );
  const stats = [
    { id: 'running', unit: 'km', total: 25 },
    { id: 'cycling', unit: 'm', total: 50 },
    { id: 'steps', unit: 'pas', total: 2000000 },
    { id: 'swimming', unit: 'km', total: 0.9 },
    { id: 'pushups', unit: 'reps', total: 100 },
  ];
  const [activities, running, steps, cycling] = getProfileMedals(stats, 75);
  assert.equal(activities.earned.id, 'quartz-rose');
  assert.equal(activities.next.target, 150);
  assert.equal(running.earned.id, 'argent');
  assert.equal(running.next.target, 50);
  assert.equal(cycling.earned, undefined);
  assert.equal(cycling.next.id, 'bronze');
  assert.equal(steps.earned.id, 'obsidienne');
  assert.equal(steps.next, undefined);
  assert.ok(steps.levels.every((level) => level.unlocked));
  assert.deepEqual(
    getProfileBadges(stats).map(({ id }) => id),
    ['pushups']
  );
  assert.ok(getProfileMedals([], 0).every((medal) => medal.earned === undefined && medal.next.id === 'bronze'));
  assert.equal(getProfileMedals([], 1)[0].earned.id, 'bronze');
  const collection = getProfileMedals(stats, 75);
  const highlights = getProfileMedalHighlights(collection);
  assert.equal(highlights.length, 2);
  assert.ok(highlights.every((medal) => medal.earned));
  assert.deepEqual(
    highlights.map(({ id }) => id),
    ['pas', 'activites']
  );
  assert.deepEqual(
    collection.map(({ id }) => id),
    ['activites', 'course', 'pas', 'velo']
  );
  assert.deepEqual(getProfileMedalHighlights(getProfileMedals([], 0)), []);
});

test('Le routage serveur sélectionne le bon type, la bonne unité et les challenges déjà créés', async () => {
  const now = new Date();
  const fixtures = {
    groups: [{ id: 'group', name: 'Amis', memberIds: ['user'] }],
    'groups/group/events': [{ id: 'event', name: 'Événement' }],
    'groups/group/events/event/challenges': [
      { id: 'run', presetId: 'running', label: 'Course', unit: 'km' },
      { id: 'run-min', presetId: 'running', unit: 'min' },
      { id: 'new-run', presetId: 'running', unit: 'km', createdAt: new Date(now.getTime() + 1000) },
      { id: 'bike', presetId: 'cycling' },
      { id: 'swim', presetId: 'swimming' },
      { id: 'pushups', presetId: 'pushups' },
    ],
  };
  let challengeReads = 0;
  const ref = (parent, ...parts) => ({ path: [parent.path, ...parts].filter(Boolean).join('/') });
  const service = await loadService('quickLog.js', {
    'firebase/firestore': {
      collection: ref,
      doc: ref,
      onSnapshot: () => {},
      orderBy: () => {},
      where: (field, operator, value) => ({ field, operator, value }),
      query: (collection, filter) => ({ ...collection, filter }),
      getDocs: async () => assert.fail('L’attribution ne doit pas utiliser le cache'),
      getDocFromServer: async () => ({ data: () => ({}) }),
      getDocsFromServer: async ({ path, filter }) => {
        const rows = (fixtures[path] ?? []).filter(
          (row) =>
            !filter ||
            (filter.operator === 'array-contains'
              ? row[filter.field].includes(filter.value)
              : row[filter.field] === filter.value)
        );
        if (path.endsWith('/challenges')) challengeReads += rows.length;
        return { docs: rows.map((row) => ({ id: row.id, data: () => row })) };
      },
    },
    './firebase': { db: {} },
    './events': { getActivityPeriod: () => ({ periodKey: 'P0' }) },
  });
  const matches = await service.findAutomaticChallenges({ uid: 'user', presetId: 'running', unit: 'km', date: now });
  assert.deepEqual(
    matches.map((match) => match.challengeId),
    ['run']
  );
  assert.equal(challengeReads, 3);
});

test('Quitter le suivi GPS avant la fin du démarrage libère le maintien d’écran et le GPS', async () => {
  const calls = [];
  let finishWatch;
  let watchStarted;
  const starting = new Promise((resolve) => {
    watchStarted = resolve;
  });
  const watch = new Promise((resolve) => {
    finishWatch = resolve;
  });
  const api = await loadService('foregroundGps.js', {
    'expo-location': {
      requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
      Accuracy: { BestForNavigation: 6 },
      watchPositionAsync: (...args) => {
        watchStarted(args);
        return watch;
      },
    },
    'expo-keep-awake': {
      activateKeepAwakeAsync: async (tag) => calls.push(['activate', tag]),
      deactivateKeepAwake: async (tag) => calls.push(['deactivate', tag]),
    },
    '../utils/geo': { distanceKm: () => 1 },
  });
  const session = api.startForegroundGps(
    () => assert.fail('Session arrêtée'),
    () => assert.fail('Session arrêtée')
  );
  const [, onPosition] = await starting;
  session.stop();
  onPosition({ coords: { latitude: 48, longitude: 2, accuracy: 5 } });
  finishWatch({ remove: () => calls.push(['remove']) });
  await session.ready;
  assert.deepEqual(
    calls.map(([action]) => action),
    ['activate', 'deactivate', 'remove']
  );
  assert.equal(calls[0][1], calls[1][1]);
});

test('Un échec de démarrage GPS désactive le maintien d’écran et laisse remonter l’erreur', async () => {
  let released = false;
  const api = await loadService('foregroundGps.js', {
    'expo-location': {
      requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
      Accuracy: { BestForNavigation: 6 },
      watchPositionAsync: async () => {
        throw new Error('GPS indisponible');
      },
    },
    'expo-keep-awake': {
      activateKeepAwakeAsync: async () => {},
      deactivateKeepAwake: async () => {
        released = true;
      },
    },
    '../utils/geo': { distanceKm: () => 0 },
  });
  const session = api.startForegroundGps(
    () => {},
    () => {}
  );
  await assert.rejects(session.ready, /GPS indisponible/);
  assert.equal(released, true);
});

test('Firebase sépare les émulateurs, le projet de développement et la production', async () => {
  const previous = globalThis.__DEV__;
  const keys = ['PROJECT_ID', 'API_KEY', 'APP_ID'].map((key) => 'EXPO_PUBLIC_FIREBASE_DEV_' + key);
  const saved = keys.map((key) => process.env[key]);
  async function initialize(channel, projectId) {
    const calls = [];
    globalThis.__DEV__ = false;
    for (const [i, value] of [projectId, 'test-key', 'test-app'].entries()) process.env[keys[i]] = value;
    await loadService('firebase.js', {
      'firebase/app': {
        initializeApp: (config) => {
          calls.push(config.projectId);
          return {};
        },
      },
      'firebase/firestore': { getFirestore: () => ({}), connectFirestoreEmulator: () => calls.push('firestore') },
      'firebase/functions': { getFunctions: () => ({}), connectFunctionsEmulator: () => calls.push('functions') },
      'firebase/auth': {
        initializeAuth: () => ({}),
        getReactNativePersistence: () => ({}),
        signInAnonymously: async () => {},
        onAuthStateChanged: () => {},
        connectAuthEmulator: () => calls.push('auth'),
      },
      '@react-native-async-storage/async-storage': { default: {} },
      'react-native': { Platform: { OS: 'android' } },
      'expo-updates': { channel },
    });
    return calls;
  }
  try {
    assert.deepEqual(await initialize('preview', 'custom-dev'), ['mobileproject-c534a']);
    assert.deepEqual(await initialize('development', 'custom-dev'), ['custom-dev']);
    assert.deepEqual(await initialize('development', 'mobileproject-c534a'), [
      'demo-challengeapp',
      'firestore',
      'functions',
      'auth',
    ]);
  } finally {
    if (previous === undefined) delete globalThis.__DEV__;
    else globalThis.__DEV__ = previous;
    keys.forEach((key, i) => {
      if (saved[i] === undefined) delete process.env[key];
      else process.env[key] = saved[i];
    });
  }
});

test('La migration conserve les codes uniques et bloque les collisions et les index incohérents', () => {
  const { conflicts, missing } = planInvitations(
    [
      { groupId: 'a', code: 'ABCDEF' },
      { groupId: 'b', code: 'BCDEFG' },
      { groupId: 'c', code: 'BCDEFG' },
      { groupId: 'd', code: 'CDEFGH' },
      { groupId: 'e', code: 'DEFGHJ' },
      { groupId: 'f', code: 'invalid' },
    ],
    new Map([
      ['CDEFGH', 'different'],
      ['DEFGHJ', 'e'],
    ])
  );
  assert.deepEqual(missing, [{ code: 'ABCDEF', groupId: 'a' }]);
  assert.equal(conflicts.length, 3);
  assert.deepEqual(conflicts.find((entry) => entry.groupIds?.includes('b')).groupIds, ['b', 'c']);
});

test('Les annonces natives respectent versions numériques, plateformes et liens HTTPS', async () => {
  let path;
  const api = await loadService('appReleases.js', {
    'firebase/firestore': {
      doc: (_, ...segments) => {
        path = segments.join('/');
        return path;
      },
      onSnapshot: (_, callback) => {
        callback({ exists: () => false });
        return () => {};
      },
    },
    './firebase': { db: {} },
  });
  const release = { version: '1.10.0', installUrl: 'https://expo.dev/builds/example' };
  assert.deepEqual(api.newerNativeRelease(release, '1.9.0'), release);
  for (const installed of ['1.10.0', '2.0.0', null, 'fingerprint']) {
    assert.equal(api.newerNativeRelease(release, installed), null);
  }
  for (const installUrl of ['http://example.com', 'javascript:alert(1)', 'https://user:pass@example.com', 'invalid']) {
    assert.equal(api.newerNativeRelease({ ...release, installUrl }, '1.0.0'), null);
  }
  assert.equal(api.newerNativeRelease({ ...release, version: 'bad' }, '1.0.0'), null);
  let result = 'unset';
  api.subscribeToAppRelease('preview', 'ios', (value) => {
    result = value;
  });
  assert.equal(path, 'appReleases/preview_ios');
  assert.equal(result, null);
  path = null;
  api.subscribeToAppRelease('development', 'android', () => assert.fail());
  assert.equal(path, null);
});

async function healthService(hasDistance, readPage, aggregate = () => ({ DISTANCE: null })) {
  const calls = [];
  const api = await loadService('healthConnect.js', {
    'react-native': { Platform: { OS: 'android' } },
    'react-native-health-connect': {
      initialize: async () => true,
      getSdkStatus: async () => 3,
      SdkAvailabilityStatus: { SDK_AVAILABLE: 3 },
      ExerciseType: { RUNNING: 1, YOGA: 2 },
      requestPermission: async () => [
        { recordType: 'ExerciseSession' },
        ...(hasDistance ? [{ recordType: 'Distance' }] : []),
      ],
      getGrantedPermissions: async () => [
        { recordType: 'ExerciseSession', accessType: 'read' },
        ...(hasDistance ? [{ recordType: 'Distance', accessType: 'read' }] : []),
      ],
      aggregateRecord: async (request) => {
        calls.push(`aggregate:${request.recordType}`);
        if (request.recordType === 'Distance') assert.ok(hasDistance, 'Agrégat interdit sans permission');
        return aggregate(request);
      },
      readRecords: async (type, filter) => {
        calls.push(type);
        if (readPage) return readPage(type, filter);
        if (type === 'Distance') {
          assert.ok(hasDistance, 'Lecture interdite sans permission');
          return {
            records: [
              { startTime: '2026-11-24T08:00:00Z', endTime: '2026-11-24T08:30:00Z', distance: { inMeters: 5000 } },
            ],
          };
        }
        return {
          records: [
            {
              exerciseType: 1,
              startTime: '2026-11-24T08:00:00Z',
              endTime: '2026-11-24T08:30:00Z',
              metadata: { id: 'session-1' },
            },
          ],
        };
      },
    },
  });
  return { api, calls };
}

test('Sans permission Distance, les séances restent disponibles pour saisie manuelle', async () => {
  const { api, calls } = await healthService(false);
  const ready = await api.ensureHealthConnectReady();
  const { sessions } = await api.readRecentSessions(ready);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].distanceKm, null);
  assert.deepEqual(calls, ['ExerciseSession']);
});

test('Avec permission Distance, la distance est chargée en kilomètres', async () => {
  const { api, calls } = await healthService(true);
  const { sessions } = await api.readRecentSessions(await api.ensureHealthConnectReady());
  assert.equal(sessions[0].distanceKm, 5);
  assert.deepEqual(calls, ['ExerciseSession', 'Distance']);
});

test('Un cours de yoga utilise sa durée et ne lit aucun relevé de distance', async () => {
  const { api, calls } = await healthService(true, () => ({
    records: [
      {
        exerciseType: 2,
        startTime: '2026-11-24T08:00:00Z',
        endTime: '2026-11-24T08:32:30Z',
        metadata: { id: 'yoga' },
      },
    ],
  }));
  const { sessions } = await api.readRecentSessions({ hasDistance: true });
  const { getPreset, suggestedHealthValue, parseActivityValue } = await loadService('../data/presets.js', {});
  assert.equal(sessions[0].presetId, 'yoga');
  assert.equal(suggestedHealthValue(sessions[0], getPreset('yoga')), 32.5);
  assert.equal(parseActivityValue('4500', 'pas'), 4500);
  assert.equal(parseActivityValue('4,5', 'pas'), 0);
  assert.deepEqual(calls, ['ExerciseSession']);
});

test('Une séance utilise une seule source de distance et ignore ses relevés qui se recouvrent', async () => {
  const startTime = '2026-11-24T08:00:00Z';
  const endTime = '2026-11-24T08:30:00Z';
  const session = { exerciseType: 1, startTime, endTime, metadata: { id: 'run', dataOrigin: 'watch' } };
  const distance = (dataOrigin, meters, end = endTime) => ({
    startTime,
    endTime: end,
    metadata: { dataOrigin },
    distance: { inMeters: meters },
  });
  const { api } = await healthService(true, (type) => ({
    records:
      type === 'ExerciseSession'
        ? [session]
        : [distance('watch', 5000), distance('watch', 2500, '2026-11-24T08:15:00Z'), distance('phone', 7000)],
  }));
  assert.equal((await api.readRecentSessions({ hasDistance: true })).sessions[0].distanceKm, 5);
  session.metadata.dataOrigin = 'unknown';
  const fallback = await healthService(true, (type) => ({
    records:
      type === 'ExerciseSession'
        ? [session]
        : [distance('watch', 2500, '2026-11-24T08:15:00Z'), distance('phone', 7000)],
  }));
  assert.equal((await fallback.api.readRecentSessions({ hasDistance: true })).sessions[0].distanceKm, 7);
});

test('Deux sources quasi identiques partagent les alias, deux séances rapprochées restent distinctes', async () => {
  const session = (id, dataOrigin, start, end) => ({
    exerciseType: 1,
    startTime: '2026-11-24T08:' + start + 'Z',
    endTime: '2026-11-24T08:' + end + 'Z',
    metadata: { id, dataOrigin },
  });
  const records = [
    session('watch-first', 'watch', '00:00', '07:00'),
    session('phone-copy', 'phone', '00:10', '07:10'),
    session('watch-second', 'watch', '08:00', '16:00'),
  ];
  const { api } = await healthService(false, () => ({ records: [...records].reverse() }));
  const { sessions: result } = await api.readRecentSessions();
  assert.deepEqual(
    result.map(({ id, recordIds }) => ({ id, recordIds })),
    [
      { id: 'watch-second', recordIds: ['watch-second'] },
      { id: 'watch-first', recordIds: ['watch-first', 'phone-copy'] },
    ]
  );
});

test('Les pages Health Connect de séances et de distances sont suivies séparément', async () => {
  const startTime = '2026-11-24T08:00:00Z';
  const endTime = '2026-11-24T08:30:00Z';
  const calls = [];
  const { api } = await healthService(true, (type, options) => {
    calls.push([type, options.pageToken]);
    if (!options.pageToken) return { records: [], pageToken: type + '2' };
    assert.equal(options.pageToken, type + '2');
    return {
      records: [
        type === 'ExerciseSession'
          ? { exerciseType: 1, startTime, endTime, metadata: { id: 'second-page' } }
          : { startTime, endTime, distance: { inMeters: 4000 } },
      ],
    };
  });
  const { sessions } = await api.readRecentSessions({ days: 30, hasDistance: true });
  assert.deepEqual(
    sessions.map(({ id, distanceKm }) => ({ id, distanceKm })),
    [{ id: 'second-page', distanceKm: 4 }]
  );
  assert.equal(calls.length, 4);
  const looping = await healthService(false, () => ({ pageToken: 'same' }));
  await assert.rejects(looping.api.readRecentSessions(), /même page/);
});

test('Un historique vide est valide et ne déclenche aucune lecture de distance', async () => {
  const { api, calls } = await healthService(true, () => ({ records: [] }));
  assert.deepEqual(await api.readRecentSessions({ hasDistance: true }), {
    sessions: [],
    incomplete: false,
    distancesUnavailable: false,
  });
  assert.deepEqual(calls, ['ExerciseSession']);
});

test('Un relevé aux horaires invalides ne masque pas les séances valides', async () => {
  const day = 86_400_000;
  const now = Date.now();
  const corrupt = now - day;
  const exercise = {
    exerciseType: 1,
    startTime: new Date(now - 5 * day).toISOString(),
    endTime: new Date(now - 5 * day + 1000).toISOString(),
    metadata: { id: 'run' },
  };
  const { api, calls } = await healthService(false, (_, { timeRangeFilter }) => {
    const start = Date.parse(timeRangeFilter.startTime);
    const end = Date.parse(timeRangeFilter.endTime);
    assert.ok(start < end);
    if (start <= corrupt && corrupt < end)
      throw new Error('java.lang.IllegalArgumentException: startTime must be before endTime.');
    return {
      records: start <= Date.parse(exercise.startTime) && Date.parse(exercise.startTime) < end ? [exercise] : [],
    };
  });
  const result = await api.readRecentSessions();
  assert.deepEqual(
    result.sessions.map(({ id }) => id),
    ['run']
  );
  assert.equal(result.incomplete, true);
  assert.ok(calls.length < 50);
});

test('Une erreur de distance laisse la saisie manuelle disponible sans masquer une erreur de séances', async () => {
  const exercise = {
    exerciseType: 1,
    startTime: '2026-11-24T08:00:00Z',
    endTime: '2026-11-24T08:30:00Z',
    metadata: { id: 'run' },
  };
  const { api } = await healthService(true, (type) => {
    if (type === 'Distance') throw new Error('startTime must be before endTime.');
    return { records: [exercise] };
  });
  const result = await api.readRecentSessions({ hasDistance: true });
  assert.equal(result.distancesUnavailable, true);
  assert.equal(result.sessions[0].distanceKm, null);
  const failed = await healthService(false, () => {
    throw new Error('Permission refusée');
  });
  await assert.rejects(failed.api.readRecentSessions(), /Permission refusée/);
});

test('Un échec de la lecture globale laisse Health Connect récupérer la distance par séance et par source', async () => {
  const startTime = '2026-11-24T08:00:00.000Z';
  const endTime = '2026-11-24T08:30:00.000Z';
  const runs = [
    { exerciseType: 1, startTime, endTime, metadata: { id: 'run', dataOrigin: 'watch.app' } },
    {
      exerciseType: 1,
      startTime: '2026-11-24T08:40:00.000Z',
      endTime: '2026-11-24T09:00:00.000Z',
      metadata: { id: 'unavailable', dataOrigin: 'other.app' },
    },
  ];
  const { api, calls } = await healthService(
    true,
    (type) => {
      if (type === 'Distance') throw new Error('startTime must be before endTime');
      return { records: runs };
    },
    ({ recordType, timeRangeFilter, dataOriginFilter }) => {
      assert.equal(recordType, 'Distance');
      const workout = runs.find((run) => run.metadata.dataOrigin === dataOriginFilter[0]);
      assert.equal(dataOriginFilter.length, 1);
      assert.deepEqual(timeRangeFilter, {
        operator: 'between',
        startTime: workout.startTime,
        endTime: workout.endTime,
      });
      return { DISTANCE: workout.metadata.id === 'run' ? { inKilometers: 5.2 } : null };
    }
  );
  const result = await api.readRecentSessions({ hasDistance: true });
  assert.equal(result.distancesUnavailable, true);
  assert.deepEqual(
    result.sessions.map(({ id, distanceKm, distanceMethod }) => [id, distanceKm, distanceMethod]),
    [
      ['unavailable', null, null],
      ['run', 5.2, 'aggregate'],
    ]
  );
  assert.deepEqual(calls, ['ExerciseSession', 'Distance', 'aggregate:Distance', 'aggregate:Distance']);
});

test('Les longueurs des tours couvrant la séance suffisent sans permission Distance', async () => {
  const startTime = '2026-11-24T08:00:00.000Z';
  const midpoint = '2026-11-24T08:15:00.000Z';
  const endTime = '2026-11-24T08:30:00.000Z';
  const firstLap = { startTime, endTime: midpoint, length: { inMeters: 2400 } };
  const run = { exerciseType: 1, startTime, endTime, metadata: { id: 'lap-run', dataOrigin: 'watch.app' } };
  const full = { ...run, laps: [firstLap, { startTime: midpoint, endTime, length: { inMeters: 2600 } }] };
  const { api, calls } = await healthService(false, () => ({ records: [full] }));
  const { sessions } = await api.readRecentSessions(await api.ensureHealthConnectReady());
  assert.equal(sessions[0].distanceKm, 5);
  assert.equal(sessions[0].distanceMethod, 'laps');
  assert.deepEqual(calls, ['ExerciseSession']);

  const partial = await healthService(false, () => ({ records: [{ ...run, laps: [firstLap] }] }));
  assert.equal((await partial.api.readRecentSessions()).sessions[0].distanceKm, null);
});

test('La synchro de la montre demande le réglage de ce compte et ignore les imports et les captures GPS déjà enregistrés', async () => {
  const now = Date.now();
  const enabledAt = now - 3600000;
  const disk = new Map([['health-auto-sync:enabled', String(enabledAt)]]);
  const makeSession = (id, offset) => ({
    id,
    recordIds: [id],
    presetId: 'running',
    startTime: new Date(now - offset),
    endTime: new Date(now - offset + 300000),
    distanceKm: 2,
    durationMin: 5,
    sourceLabel: 'Montre',
  });
  const gps = makeSession('watch-gps', 1800000);
  const sessions = [
    makeSession('watch-imported', 2100000),
    gps,
    makeSession('watch-new', 900000),
    makeSession('before-opt-in', 7200000),
    { ...makeSession('no-distance', 1500000), distanceKm: null },
  ];
  let healthReads = 0;
  const saved = [];
  const service = await loadService('healthAutoSync.js', {
    '@react-native-async-storage/async-storage': {
      default: {
        getItem: async (key) => disk.get(key) ?? null,
        setItem: async (key, value) => disk.set(key, value),
        removeItem: async (key) => disk.delete(key),
      },
    },
    './healthConnect': {
      getHealthConnectAccess: async () => ({ hasExercise: true, hasDistance: true }),
      readHealthSteps: async () => assert.fail('Pas de lecture des pas sans activation'),
      readRecentSessions: async ({ notBefore }) => {
        healthReads++;
        assert.equal(notBefore, enabledAt);
        return { sessions };
      },
    },
    './users': {
      getRecentProfileActivities: async () => [
        { imported: true, externalIds: ['hc_watch-imported'] },
        { source: 'GPS ChallengeApp', presetId: 'running', createdAt: gps.startTime, endedAt: gps.endTime },
      ],
    },
    './pendingActivities': {
      savePendingActivity: async (args) => {
        saved.push(args);
        return true;
      },
    },
  });

  assert.equal(await service.syncHealthActivities('disabled', 'Personne'), 0);
  assert.equal(healthReads, 0);
  const task = service.syncHealthActivities('enabled', 'Test');
  assert.equal(service.syncHealthActivities('enabled', 'Test'), task);
  assert.equal(await task, 1);
  assert.deepEqual(
    saved.map(({ activityId, value, autoAssign }) => [activityId, value, autoAssign]),
    [['hc_watch-new', 2, true]]
  );
  assert.equal(healthReads, 1);
});

test('Les pas utilisent un agrégat unique de Health Connect', async () => {
  const start = new Date('2026-03-28T23:00:00.000Z');
  const end = new Date('2026-03-29T22:00:00.000Z');
  const { api, calls } = await healthService(true, undefined, (request) => {
    assert.deepEqual(request, {
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
    });
    return { COUNT_TOTAL: 8123 };
  });
  assert.equal(await api.readHealthSteps({ start, end }), 8123);
  assert.equal(await api.readHealthSteps({ start, end: start }), 0);
  assert.deepEqual(calls, ['aggregate:Steps']);
});

test('La synchro des pas ne prépare que les jours terminés et sans total déjà importé', async () => {
  const since = new Date(2026, 2, 28, 12);
  const now = new Date(2026, 2, 30, 8);
  const { completedStepWindows } = await loadService('../utils/stepDays.js', {});
  const windows = completedStepWindows(since, now);
  assert.deepEqual(
    windows.map(({ id }) => id),
    ['hc_steps_2026-03-28', 'hc_steps_2026-03-29']
  );
  assert.equal(+windows[0].start, +since);
  assert.equal(+windows[0].end, +windows[1].start);
  assert.equal(+windows[1].end, +new Date(2026, 2, 30));

  const reads = [];
  const saved = [];
  const service = await loadService('stepSync.js', {
    '@react-native-async-storage/async-storage': { default: { getItem: async () => String(+since) } },
    './healthConnect': {
      readHealthSteps: async ({ id }) => {
        reads.push(id);
        return 6400;
      },
    },
    './users': { getRecentProfileActivities: async () => [{ id: windows[0].id }] },
    './pendingActivities': {
      savePendingActivity: async (activity) => {
        saved.push(activity);
        return true;
      },
    },
  });
  const candidates = await service.prepareStepActivities('user', 'Test', +since, now);
  assert.deepEqual(reads, [windows[1].id]);
  assert.equal(candidates.length, 1);
  assert.equal(await candidates[0].save(), true);
  assert.equal(saved[0].activityId, windows[1].id);
  assert.equal(saved[0].value, 6400);
  assert.equal(saved[0].unit, 'pas');
  assert.equal(+saved[0].date, +windows[1].end - 1);
});

test('Après les 200 derniers messages, le chat retrouve les précédents sans doublon', async () => {
  const docs = Array.from({ length: 205 }, (_, i) => ({ id: String(i), data: () => ({ createdAt: i }) }));
  const unused = () => {
    throw new Error('Appel inattendu');
  };
  const firestore = Object.fromEntries(
    [
      'arrayUnion',
      'arrayRemove',
      'doc',
      'addDoc',
      'getDoc',
      'getDocs',
      'where',
      'serverTimestamp',
      'updateDoc',
      'writeBatch',
      'runTransaction',
    ].map((key) => [key, unused])
  );
  const onError = () => {};
  const unsubscribe = () => {};
  Object.assign(firestore, {
    collection: () => docs,
    orderBy: (field, direction) => ({ field, direction }),
    limit: (count) => ({ count }),
    startAfter: (anchor) => ({ anchor }),
    query: (items, ...constraints) => {
      let result = [...items];
      for (const { field, direction, anchor, count } of constraints) {
        if (field) result.sort((a, b) => (a.data()[field] - b.data()[field]) * (direction === 'desc' ? -1 : 1));
        if (anchor) result = result.slice(result.indexOf(anchor) + 1);
        if (count) result = result.slice(0, count);
      }
      return result;
    },
    getDocsFromServer: async (selected) => ({ docs: selected }),
    onSnapshot: (selected, callback, errorCallback) => {
      assert.equal(errorCallback, onError);
      callback({ docs: selected });
      return unsubscribe;
    },
  });
  const api = await loadService('groups.js', { 'firebase/firestore': firestore, './firebase': { db: {} } });
  const feed = api.getMessageFeed('group');
  let page;
  assert.equal(
    feed.subscribe((latest) => {
      page = latest;
    }, onError),
    unsubscribe
  );
  assert.equal(page.items.length, 200);
  assert.equal(page.hasMore, true);
  const older = await feed.loadOlder(page.cursor);
  assert.equal(older.hasMore, false);
  const combined = [...page.items, ...older.items].map(({ id }) => Number(id));
  assert.deepEqual(
    combined,
    Array.from({ length: 205 }, (_, index) => 204 - index)
  );
  const paging = await loadService('pagedFeed.js', { 'firebase/firestore': firestore });
  assert.deepEqual(paging.mergeFeedItems([{ id: '6' }, { id: '5' }], [{ id: '5' }, { id: '4' }]), [
    { id: '6' },
    { id: '5' },
    { id: '4' },
  ]);
});
