export type MoveId =
  | 'charge'
  | 'guard'
  | 'teleport'
  | 'pa'
  | 'wave'
  | 'spirit';

export type ResolvedMoveId = MoveId | 'timeout';

export interface MoveDefinition {
  id: MoveId;
  name: string;
  shortName: string;
  english: string;
  cost: number; // Ki consumed (0 for charge/guard)
  gain: number; // Ki gained (1 for charge)
  power: number; // Attack power (0 for non-attack, 1=pa, 2=wave, 3=spirit)
  hotkey: string;
  altHotkey: string;
  tagline: string;
  description: string;
  accentColor: string;
  bgGradient: string;
  badgeText: string;
}

export const MAX_KI = 5;

export const MOVES: Record<MoveId, MoveDefinition> = {
  charge: {
    id: 'charge',
    name: '기 모으기',
    shortName: '기 모으기',
    english: 'CHARGE',
    cost: 0,
    gain: 1,
    power: 0,
    hotkey: '1',
    altHotkey: 'Q',
    tagline: '기 +1 충전 (무방비)',
    description: '기를 1개 모읍니다. 모든 공격에 무방비로 당합니다.',
    accentColor: '#fbbf24',
    bgGradient: 'from-amber-400 to-orange-500',
    badgeText: '+1 기',
  },
  guard: {
    id: 'guard',
    name: '막기',
    shortName: '막기',
    english: 'GUARD',
    cost: 0,
    gain: 0,
    power: 0,
    hotkey: '2',
    altHotkey: 'W',
    tagline: '파 · 에네르기파 방어',
    description: '기 소모 없이 파(1기)와 에네르기파(2기)를 막습니다. 원기옥은 못 막습니다!',
    accentColor: '#34d399',
    bgGradient: 'from-emerald-400 to-teal-600',
    badgeText: '0 기',
  },
  teleport: {
    id: 'teleport',
    name: '순간이동',
    shortName: '순간이동',
    english: 'TELEPORT',
    cost: 1,
    gain: 0,
    power: 0,
    hotkey: '3',
    altHotkey: 'E',
    tagline: '원기옥까지 완벽 회피!',
    description: '기 1개를 소모해 원기옥(3기)을 포함한 모든 공격을 완벽하게 피합니다.',
    accentColor: '#c084fc',
    bgGradient: 'from-fuchsia-500 to-purple-700',
    badgeText: '1 기',
  },
  pa: {
    id: 'pa',
    name: '파!',
    shortName: '파',
    english: 'KI BLAST',
    cost: 1,
    gain: 0,
    power: 1,
    hotkey: '4',
    altHotkey: 'A',
    tagline: '기본 공격 (기 모으기 격파)',
    description: '기 1개를 써서 기본 기공탄을 날립니다. 기 모으는 상대를 단숨에 격파!',
    accentColor: '#fb7185',
    bgGradient: 'from-rose-500 to-red-600',
    badgeText: '1 기',
  },
  wave: {
    id: 'wave',
    name: '에네르기파',
    shortName: '에네르기파',
    english: 'ENERGY WAVE',
    cost: 2,
    gain: 0,
    power: 2,
    hotkey: '5',
    altHotkey: 'S',
    tagline: '강력 광선 (파 · 기 모으기 격파)',
    description: '기 2개를 써서 초강력 광선을 발사! 상대의 파(1기)까지 뚫고 승리합니다.',
    accentColor: '#22d3ee',
    bgGradient: 'from-cyan-400 to-blue-600',
    badgeText: '2 기',
  },
  spirit: {
    id: 'spirit',
    name: '원기옥',
    shortName: '원기옥',
    english: 'SPIRIT BOMB',
    cost: 3,
    gain: 0,
    power: 3,
    hotkey: '6',
    altHotkey: 'D',
    tagline: '궁극 필살기 (방어 관통!)',
    description: '기 3개를 모은 궁극기! 막기마저 부수고 승리합니다. 오직 순간이동만 회피 가능!',
    accentColor: '#38bdf8',
    bgGradient: 'from-sky-300 via-blue-500 to-indigo-700',
    badgeText: '3 기',
  },
};

export const MOVE_ORDER: MoveId[] = [
  'charge',
  'guard',
  'teleport',
  'pa',
  'wave',
  'spirit',
];

export type ClashEffectType =
  | 'peaceful'        // Both charge / guard / teleport
  | 'blocked'         // Guard blocks pa or wave
  | 'dodged'          // Teleport dodges an attack
  | 'dodged_ultimate' // Teleport dodges spirit bomb!
  | 'clash_pa'        // Pa vs Pa
  | 'clash_wave'      // Wave vs Wave
  | 'clash_spirit'    // Spirit vs Spirit
  | 'ko_pa'           // Pa hits charge/timeout
  | 'ko_wave'         // Wave hits charge/timeout/pa
  | 'ko_spirit'       // Spirit hits charge/timeout/pa/wave
  | 'ko_guard_break'; // Spirit breaks guard!

export interface TurnOutcome {
  turn: number;
  p1Move: ResolvedMoveId;
  p2Move: ResolvedMoveId;
  winner: 'p1' | 'p2' | null; // null means battle continues
  p1KiAfter: number;
  p2KiAfter: number;
  effect: ClashEffectType;
  headline: string;
  subline: string;
  onomatopoeia: string;
  shakeLevel: 'none' | 'sm' | 'lg';
  styleBonus: number; // Extra battle power bonus for P1
}

export type FighterAppearance =
  | 'saiyan'
  | 'piccolo'
  | 'tien'
  | 'krillin'
  | 'roshi'
  | 'vegeta'
  | 'frieza'
  | 'cell'
  | 'buu'
  | 'beerus';

export interface FighterProfile {
  id: string;
  name: string;
  title: string;
  quote: string;
  minStreak: number;
  giPrimary: string;
  giSecondary: string;
  auraColor: string;
  hairColor: string;
  skinColor: string;
  difficulty: number; // 1 ~ 5
  appearance?: FighterAppearance;
  faction?: 'hero' | 'villain';
}

export const AI_ROSTER: FighterProfile[] = [
  {
    id: 'krillin',
    name: '크리링',
    title: '수련생',
    quote: '기 모으는 타이밍만 잘 노려봐!',
    minStreak: 0,
    giPrimary: '#f97316',
    giSecondary: '#1d4ed8',
    auraColor: '#fbbf24',
    hairColor: '#1e293b',
    skinColor: '#fdba74',
    difficulty: 1,
    appearance: 'krillin',
  },
  {
    id: 'tien',
    name: '천진반',
    title: '천하제일 무도가',
    quote: '방어와 기공탄의 호흡을 보여주지.',
    minStreak: 2,
    giPrimary: '#16a34a',
    giSecondary: '#dc2626',
    auraColor: '#34d399',
    hairColor: '#0f172a',
    skinColor: '#fdba74',
    difficulty: 2,
    appearance: 'tien',
  },
  {
    id: 'vegeta',
    name: '베지터',
    title: '사이어 왕자',
    quote: '하! 파이널 플래시 한 방에 날려주마!',
    minStreak: 4,
    giPrimary: '#1d4ed8',
    giSecondary: '#f8fafc',
    auraColor: '#38bdf8',
    hairColor: '#0f172a',
    skinColor: '#fed7aa',
    difficulty: 3,
    appearance: 'vegeta',
  },
  {
    id: 'frieza',
    name: '프리저',
    title: '은하 제왕',
    quote: '호호호… 계속 막기만 해보시죠? 데스 볼이 기다립니다.',
    minStreak: 7,
    giPrimary: '#f8fafc',
    giSecondary: '#7e22ce',
    auraColor: '#e879f9',
    hairColor: '#7e22ce',
    skinColor: '#f8fafc',
    difficulty: 4,
    appearance: 'frieza',
  },
  {
    id: 'beerus',
    name: '비루스',
    title: '우주 파괴신',
    quote: '순간이동까지 읽어내지 못하면 파괴뿐이다.',
    minStreak: 10,
    giPrimary: '#0e7490',
    giSecondary: '#facc15',
    auraColor: '#c084fc',
    hairColor: '#a855f7',
    skinColor: '#a855f7',
    difficulty: 5,
    appearance: 'beerus',
  },
];

export const PLAYABLE_FIGHTERS: FighterProfile[] = [
  {
    id: 'goku',
    name: '손오공',
    title: '지구 최강 전사',
    quote: '간다! 에네르기파!!',
    minStreak: 0,
    giPrimary: '#ea580c',
    giSecondary: '#1e3a8a',
    auraColor: '#facc15',
    hairColor: '#0f172a',
    skinColor: '#fdba74',
    difficulty: 0,
    appearance: 'saiyan',
    faction: 'hero',
  },
  {
    id: 'piccolo',
    name: '피콜로',
    title: '나메크 전사',
    quote: '마관광살포로 꿰뚫어주마!',
    minStreak: 0,
    giPrimary: '#6d28d9',
    giSecondary: '#1d4ed8',
    auraColor: '#4ade80',
    hairColor: '#f8fafc',
    skinColor: '#4ade80',
    difficulty: 0,
    appearance: 'piccolo',
    faction: 'hero',
  },
  {
    id: 'tien',
    name: '천진반',
    title: '삼목의 무도가',
    quote: '신 기공포! 피할 수 없을 거다!',
    minStreak: 0,
    giPrimary: '#16a34a',
    giSecondary: '#dc2626',
    auraColor: '#34d399',
    hairColor: '#0f172a',
    skinColor: '#fdba74',
    difficulty: 0,
    appearance: 'tien',
    faction: 'hero',
  },
  {
    id: 'krillin',
    name: '크리링',
    title: '최강의 지구인',
    quote: '기원참으로 끝내주겠어!',
    minStreak: 0,
    giPrimary: '#f97316',
    giSecondary: '#1e3a8a',
    auraColor: '#fbbf24',
    hairColor: '#0f172a',
    skinColor: '#fed7aa',
    difficulty: 0,
    appearance: 'krillin',
    faction: 'hero',
  },
  {
    id: 'roshi',
    name: '무천도사',
    title: '전설의 거북선인',
    quote: '원조 에네르기파의 맛을 보거라!',
    minStreak: 0,
    giPrimary: '#ec4899',
    giSecondary: '#0ea5e9',
    auraColor: '#f59e0b',
    hairColor: '#f8fafc',
    skinColor: '#fdba74',
    difficulty: 0,
    appearance: 'roshi',
    faction: 'hero',
  },
  {
    id: 'vegeta',
    name: '베지터',
    title: '사이어인 왕자',
    quote: '이 몸의 파이널 플래시를 받아라!!',
    minStreak: 0,
    giPrimary: '#1d4ed8',
    giSecondary: '#f8fafc',
    auraColor: '#38bdf8',
    hairColor: '#0f172a',
    skinColor: '#fed7aa',
    difficulty: 0,
    appearance: 'vegeta',
    faction: 'villain',
  },
  {
    id: 'frieza',
    name: '프리저',
    title: '은하 제왕',
    quote: '호호호… 내 전투력은 53만입니다.',
    minStreak: 0,
    giPrimary: '#f8fafc',
    giSecondary: '#7e22ce',
    auraColor: '#e879f9',
    hairColor: '#7e22ce',
    skinColor: '#f8fafc',
    difficulty: 0,
    appearance: 'frieza',
    faction: 'villain',
  },
  {
    id: 'cell',
    name: '완전체 셀',
    title: '궁극의 인조인간',
    quote: '셀 게임의 시작이다! 완벽한 힘을 보여주지.',
    minStreak: 0,
    giPrimary: '#22c55e',
    giSecondary: '#0f172a',
    auraColor: '#84cc16',
    hairColor: '#16a34a',
    skinColor: '#e2e8f0',
    difficulty: 0,
    appearance: 'cell',
    faction: 'villain',
  },
  {
    id: 'buu',
    name: '마인부우',
    title: '태초의 마인',
    quote: '초콜릿으로 만들어 버린다~ 키히히!',
    minStreak: 0,
    giPrimary: '#f472b6',
    giSecondary: '#7e22ce',
    auraColor: '#f472b6',
    hairColor: '#f472b6',
    skinColor: '#f472b6',
    difficulty: 0,
    appearance: 'buu',
    faction: 'villain',
  },
  {
    id: 'beerus',
    name: '비루스',
    title: '우주 파괴신',
    quote: '파괴의 신을 화나게 한 대가를 치러라.',
    minStreak: 0,
    giPrimary: '#0e7490',
    giSecondary: '#facc15',
    auraColor: '#c084fc',
    hairColor: '#a855f7',
    skinColor: '#a855f7',
    difficulty: 0,
    appearance: 'beerus',
    faction: 'villain',
  },
];

export const PLAYER_PROFILE: FighterProfile = PLAYABLE_FIGHTERS[0];

export function getPlayableFighterById(id?: string): FighterProfile {
  return PLAYABLE_FIGHTERS.find((f) => f.id === id) || PLAYABLE_FIGHTERS[0];
}

export const ONLINE_RIVAL_PROFILE: FighterProfile = {
  id: 'rival',
  name: '라이벌',
  title: '온라인 도전자',
  quote: '한 판 붙자!',
  minStreak: 0,
  giPrimary: '#7c3aed',
  giSecondary: '#0f172a',
  auraColor: '#a855f7',
  hairColor: '#1e1b4b',
  skinColor: '#fed7aa',
  difficulty: 0,
};

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  maxStreak: number;
  battlePower: number;
  rhythmMode: boolean;
  date: string;
  updatedAt: number;
}

export interface PvpLeaderboardEntry {
  id: string;
  nickname: string;
  wins: number;
  losses: number;
  date: string;
  updatedAt: number;
}

export interface RankingData {
  aiRankings: LeaderboardEntry[];
  pvpRankings: PvpLeaderboardEntry[];
}

export type GameMode = 'ai' | 'online';
export type ScreenState = 'lobby' | 'online_setup' | 'battle';
export type TurnPhase = 'ready' | 'beat1' | 'beat2' | 'beat3' | 'waiting_peer' | 'resolving' | 'round_over';
