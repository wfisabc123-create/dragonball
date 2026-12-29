import type { LeaderboardEntry, PvpLeaderboardEntry, RankingData } from './types';

const LOCAL_AI_KEY = 'db_kiclash_leaderboard_v1';
const LOCAL_PVP_KEY = 'db_kiclash_pvp_leaderboard_v1';
const LOCAL_PVP_ROUNDS_KEY = 'db_kiclash_pvp_rounds_v1';
const USER_ID_KEY = 'db_kiclash_user_id_v1';
const NICKNAME_KEY = 'db_kiclash_nickname_v1';
const FIGHTER_ID_KEY = 'db_kiclash_fighter_id_v1';

export function getOrCreateUserId(): string {
  try {
    const existing = localStorage.getItem(USER_ID_KEY);
    if (existing) return existing;
    const created = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(USER_ID_KEY, created);
    return created;
  } catch {
    return `usr_${Date.now()}`;
  }
}

export function getSavedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string) {
  try {
    localStorage.setItem(NICKNAME_KEY, name.trim().slice(0, 12));
  } catch {
    // ignore
  }
}

export function getSavedFighterId(): string {
  try {
    return localStorage.getItem(FIGHTER_ID_KEY) || 'goku';
  } catch {
    return 'goku';
  }
}

export function saveFighterId(id: string) {
  try {
    localStorage.setItem(FIGHTER_ID_KEY, id);
  } catch {
    // ignore
  }
}

function getTodayDateString(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}. ${String(now.getDate()).padStart(2, '0')}.`;
}

function sortAiEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed_') && e.maxStreak > 0)
    .sort((a, b) => {
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      if (b.battlePower !== a.battlePower) return b.battlePower - a.battlePower;
      return b.updatedAt - a.updatedAt;
    });
}

function sortPvpEntries(entries: PvpLeaderboardEntry[]): PvpLeaderboardEntry[] {
  return [...entries]
    .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed_') && e.wins + e.losses > 0)
    .sort((a, b) => {
      const aTotal = a.wins + a.losses;
      const bTotal = b.wins + b.losses;
      const aRate = a.wins / aTotal;
      const bRate = b.wins / bTotal;
      if (Math.abs(bRate - aRate) > 1e-9) return bRate - aRate;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (bTotal !== aTotal) return bTotal - aTotal;
      return b.updatedAt - a.updatedAt;
    });
}

function loadLocalAi(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_AI_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = sortAiEntries(parsed);
        if (cleaned.length !== parsed.length) saveLocalAi(cleaned);
        return cleaned;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalAi(entries: LeaderboardEntry[]) {
  try {
    localStorage.setItem(LOCAL_AI_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // ignore
  }
}

function loadLocalPvp(): PvpLeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_PVP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = sortPvpEntries(parsed);
        if (cleaned.length !== parsed.length) saveLocalPvp(cleaned);
        return cleaned;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalPvp(entries: PvpLeaderboardEntry[]) {
  try {
    localStorage.setItem(LOCAL_PVP_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // ignore
  }
}

function loadLocalReportedRounds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_PVP_ROUNDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalReportedRounds(rounds: string[]) {
  try {
    localStorage.setItem(LOCAL_PVP_ROUNDS_KEY, JSON.stringify(rounds.slice(-120)));
  } catch {
    // ignore
  }
}

export function formatWinRate(wins: number, losses: number): string {
  const total = wins + losses;
  if (total <= 0) return '0%';
  const pct = (wins / total) * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export async function fetchRankings(): Promise<RankingData> {
  try {
    const res = await fetch(`/api/ranking?_t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const aiRankings = sortAiEntries(
          Array.isArray(json.aiRankings)
            ? json.aiRankings
            : Array.isArray(json.rankings)
            ? json.rankings
            : []
        );
        const pvpRankings = sortPvpEntries(
          Array.isArray(json.pvpRankings) ? json.pvpRankings : []
        );
        saveLocalAi(aiRankings);
        saveLocalPvp(pvpRankings);
        return { aiRankings, pvpRankings };
      }
    }
  } catch {
    // Local dev or offline -> use local fallback seamlessly
  }
  return {
    aiRankings: loadLocalAi(),
    pvpRankings: loadLocalPvp(),
  };
}

export async function submitAiRecord(params: {
  nickname: string;
  maxStreak: number;
  battlePower: number;
  rhythmMode: boolean;
}): Promise<RankingData> {
  if (params.maxStreak <= 0) {
    return fetchRankings();
  }

  const entry: LeaderboardEntry = {
    id: getOrCreateUserId(),
    nickname: params.nickname.trim().slice(0, 12) || '무명전사',
    maxStreak: params.maxStreak,
    battlePower: params.battlePower,
    rhythmMode: params.rhythmMode,
    date: getTodayDateString(),
    updatedAt: Date.now(),
  };

  // Optimistically merge locally
  const localAi = loadLocalAi();
  const map = new Map<string, LeaderboardEntry>();
  localAi.forEach((e) => map.set(e.id, e));
  const existing = map.get(entry.id);
  if (
    !existing ||
    entry.maxStreak > existing.maxStreak ||
    (entry.maxStreak === existing.maxStreak && entry.battlePower > existing.battlePower)
  ) {
    map.set(entry.id, entry);
  }
  const mergedAi = sortAiEntries(Array.from(map.values()));
  saveLocalAi(mergedAi);

  try {
    const res = await fetch('/api/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ai', ...entry }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const aiRankings = sortAiEntries(
          Array.isArray(json.aiRankings)
            ? json.aiRankings
            : Array.isArray(json.rankings)
            ? json.rankings
            : mergedAi
        );
        const pvpRankings = sortPvpEntries(
          Array.isArray(json.pvpRankings) ? json.pvpRankings : loadLocalPvp()
        );
        saveLocalAi(aiRankings);
        saveLocalPvp(pvpRankings);
        return { aiRankings, pvpRankings };
      }
    }
  } catch {
    // Fallback already saved locally
  }

  return { aiRankings: mergedAi, pvpRankings: loadLocalPvp() };
}

export async function submitPvpRecord(params: {
  nickname: string;
  result: 'win' | 'loss';
  roundId: string;
}): Promise<RankingData & { myPvpRecord?: PvpLeaderboardEntry }> {
  const userId = getOrCreateUserId();
  const nickname = params.nickname.trim().slice(0, 12) || '무명전사';
  const date = getTodayDateString();
  const roundId = params.roundId.trim();

  // Optimistic local deduplicated update
  const reportedRounds = loadLocalReportedRounds();
  const localPvp = loadLocalPvp();
  const pvpMap = new Map<string, PvpLeaderboardEntry>();
  localPvp.forEach((e) => pvpMap.set(e.id, e));

  let localMyRecord = pvpMap.get(userId);
  if (roundId && !reportedRounds.includes(roundId)) {
    reportedRounds.push(roundId);
    saveLocalReportedRounds(reportedRounds);
    localMyRecord = {
      id: userId,
      nickname,
      wins: (localMyRecord?.wins ?? 0) + (params.result === 'win' ? 1 : 0),
      losses: (localMyRecord?.losses ?? 0) + (params.result === 'loss' ? 1 : 0),
      date,
      updatedAt: Date.now(),
    };
    pvpMap.set(userId, localMyRecord);
  }
  const mergedPvp = sortPvpEntries(Array.from(pvpMap.values()));
  saveLocalPvp(mergedPvp);

  try {
    const res = await fetch('/api/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'pvp',
        id: userId,
        nickname,
        result: params.result,
        roundId,
        date,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const aiRankings = sortAiEntries(
          Array.isArray(json.aiRankings) ? json.aiRankings : loadLocalAi()
        );
        const pvpRankings = sortPvpEntries(
          Array.isArray(json.pvpRankings) ? json.pvpRankings : mergedPvp
        );
        saveLocalAi(aiRankings);
        saveLocalPvp(pvpRankings);
        return {
          aiRankings,
          pvpRankings,
          myPvpRecord: (json.myPvpRecord as PvpLeaderboardEntry | undefined) || localMyRecord,
        };
      }
    }
  } catch {
    // Fallback already saved locally
  }

  return {
    aiRankings: loadLocalAi(),
    pvpRankings: mergedPvp,
    myPvpRecord: localMyRecord,
  };
}
