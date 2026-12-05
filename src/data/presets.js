// Liste des challenges "presets" proposés par l'app.
// unit = unité affichée dans le suivi de progression (km, reps, %, etc.)
// usesGPS = true si le challenge peut être suivi automatiquement via le GPS

const timed = (id, label, category, icon, healthTypes = []) => ({
  id,
  label,
  category,
  icon,
  unit: 'min',
  defaultTarget: 120,
  healthTypes,
});

export const CHALLENGE_PRESETS = [
  {
    id: 'running',
    label: 'Course à pied',
    category: 'Sport',
    unit: 'km',
    usesGPS: true,
    icon: '🏃',
    defaultTarget: 50,
    healthTypes: ['RUNNING', 'RUNNING_TREADMILL'],
  },
  {
    id: 'pushups',
    label: 'Pompes',
    category: 'Sport',
    unit: 'reps',
    usesGPS: false,
    icon: '💪',
    defaultTarget: 500,
  },
  {
    id: 'cycling',
    label: 'Vélo',
    category: 'Sport',
    unit: 'km',
    usesGPS: true,
    icon: '🚴',
    defaultTarget: 100,
    healthTypes: ['BIKING', 'BIKING_STATIONARY'],
  },
  {
    id: 'swimming',
    label: 'Natation',
    category: 'Sport',
    unit: 'km',
    usesGPS: false,
    icon: '🏊',
    defaultTarget: 5,
    healthTypes: ['SWIMMING_POOL', 'SWIMMING_OPEN_WATER'],
  },
  {
    id: 'skiing',
    label: 'Ski',
    category: 'Sport',
    unit: 'km',
    usesGPS: false,
    icon: '⛷️',
    defaultTarget: 20,
    healthTypes: ['SKIING'],
  },
  {
    id: 'walking',
    label: 'Marche',
    category: 'Endurance',
    unit: 'km',
    usesGPS: true,
    icon: '🚶',
    defaultTarget: 30,
    healthTypes: ['WALKING'],
  },
  {
    id: 'hiking',
    label: 'Randonnée',
    category: 'Endurance',
    unit: 'km',
    usesGPS: true,
    icon: '🥾',
    defaultTarget: 20,
    healthTypes: ['HIKING'],
  },
  { id: 'steps', label: 'Pas', category: 'Endurance', unit: 'pas', icon: '👣', defaultTarget: 60000 },
  timed('rowing', 'Aviron', 'Endurance', '🚣', ['ROWING', 'ROWING_MACHINE']),
  timed('elliptical', 'Vélo elliptique', 'Endurance', '🏃', ['ELLIPTICAL']),
  timed('jump_rope', 'Corde à sauter', 'Endurance', '➰', ['JUMP_ROPE']),
  timed('strength', 'Musculation', 'Entraînement', '🏋️', ['STRENGTH_TRAINING', 'WEIGHTLIFTING', 'CALISTHENICS']),
  timed('hiit', 'HIIT', 'Entraînement', '⚡', ['HIGH_INTENSITY_INTERVAL_TRAINING', 'BOOT_CAMP']),
  timed('climbing', 'Escalade', 'Entraînement', '🧗', ['ROCK_CLIMBING']),
  timed('boxing', 'Boxe', 'Entraînement', '🥊', ['BOXING']),
  timed('martial_arts', 'Arts martiaux', 'Entraînement', '🥋', ['MARTIAL_ARTS']),
  timed('football', 'Football', 'Jeux et sports collectifs', '⚽', ['SOCCER']),
  timed('basketball', 'Basketball', 'Jeux et sports collectifs', '🏀', ['BASKETBALL']),
  timed('volleyball', 'Volleyball', 'Jeux et sports collectifs', '🏐', ['VOLLEYBALL']),
  timed('rugby', 'Rugby', 'Jeux et sports collectifs', '🏉', ['RUGBY']),
  timed('tennis', 'Tennis', 'Jeux et sports collectifs', '🎾', ['TENNIS']),
  timed('badminton', 'Badminton', 'Jeux et sports collectifs', '🏸', ['BADMINTON']),
  timed('table_tennis', 'Tennis de table', 'Jeux et sports collectifs', '🏓', ['TABLE_TENNIS']),
  timed('yoga', 'Yoga', 'Bien-être', '🧘', ['YOGA']),
  timed('pilates', 'Pilates', 'Bien-être', '🤸', ['PILATES']),
  timed('stretching', 'Étirements', 'Bien-être', '🧘', ['STRETCHING']),
  timed('dancing', 'Danse', 'Loisir', '💃', ['DANCING']),
  timed('reading', 'Lecture', 'Loisir', '📖'),
  {
    id: 'game_completion',
    label: 'Finir un jeu vidéo',
    category: 'Loisir',
    unit: '% terminé',
    usesGPS: false,
    icon: '🎮',
    defaultTarget: 100,
  },
  {
    id: 'custom',
    label: 'Challenge personnalisé',
    category: 'Autre',
    unit: 'unités',
    usesGPS: false,
    icon: '✨',
    defaultTarget: 100,
  },
];

export function getPreset(id) {
  return CHALLENGE_PRESETS.find((preset) => preset.id === id);
}

export function parseActivityValue(text, unit) {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) && value > 0 && (unit !== 'pas' || Number.isSafeInteger(value)) ? value : 0;
}

export function suggestedHealthValue(session, preset) {
  const value = preset?.unit === 'km' ? session.distanceKm : preset?.unit === 'min' ? session.durationMin : null;
  return Number.isFinite(value) && value > 0 ? Number(value.toFixed(2)) : 0;
}

// Durées prédéfinies pour un challenge (en heures)
export const DURATION_PRESETS = [
  { label: '12h', hours: 12 },
  { label: '24h', hours: 24 },
  { label: '48h', hours: 48 },
  { label: '1 semaine', hours: 24 * 7 },
  { label: 'Personnalisé', hours: null },
];

export const RECURRENCE_PRESETS = [
  { label: 'Chaque jour', hours: 24 },
  { label: 'Chaque semaine', hours: 168 },
  { label: 'Chaque mois', hours: 720 },
  { label: 'Personnalisé', hours: null },
];
