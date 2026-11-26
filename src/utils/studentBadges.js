export const RETIRED_BADGE_ALIASES = Object.freeze({
  badge_beggar: 'badge_beggar',
  badge_do_mendigo: 'badge_beggar',
  mendigo_de_badge: 'badge_beggar',
  laugh_only: 'laugh_only',
  so_risada: 'laugh_only',
  professional_laughter: 'laugh_only',
  risada_profissional: 'laugh_only',
  premium_laziness: 'premium_laziness',
  preguica_premium: 'premium_laziness',
  little_work_fc: 'little_work_fc',
  pouco_trabalho_fc: 'little_work_fc',
  chair_referee: 'chair_referee',
  fiscal_de_cadeira: 'chair_referee',
  disappeared_at_crunch_time: 'disappeared_at_crunch_time',
  sumiu_na_hora_h: 'disappeared_at_crunch_time',
  audience_coach: 'audience_coach',
  coach_da_arquibancada: 'audience_coach',
  maybe_master: 'maybe_master',
  mestre_do_talvez: 'maybe_master',
  battery_two_percent: 'battery_two_percent',
  bateria_dois_por_cento: 'battery_two_percent',
  bateria_2: 'battery_two_percent',
  decorative_presence: 'decorative_presence',
  presenca_decorativa: 'decorative_presence',
  secretary: 'secretary',
  secretario: 'secretary',
  secretaria: 'secretary',
  ghost: 'ghost',
  fantasma: 'ghost',
  fantamas: 'ghost',
});

export const normalizeBadgeKey = (value) => {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

export const isRetiredBadge = (value) => Object.hasOwn(RETIRED_BADGE_ALIASES, normalizeBadgeKey(value));
