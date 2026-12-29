import type { VercelRequest, VercelResponse } from '@vercel/node';
import { list, put } from '@vercel/blob';

interface AiLeaderboardEntry {
  id: string;
  nickname: string;
  maxStreak: number;
  battlePower: number;
  rhythmMode: boolean;
  date: string;
  updatedAt: number;
}

interface PvpLeaderboardEntry {
  id: string;
  nickname: string;
  wins: number;
  losses: number;
  date: string;
  updatedAt: number;
}

interface PvpEventPayload {
  id: string;
  nickname: string;
  result: 'win' | 'loss';
  roundId: string;
  date: string;
  updatedAt: number;
}

interface BlobMeta {
  url: string;
  pathname: string;
  uploadedAt: Date | string;
}

const EVENTS_ROOT = 'db-events/';
const AI_EVENTS_PREFIX = `${EVENTS_ROOT}ai/`;
const PVP_EVENTS_PREFIX = `${EVENTS_ROOT}pvp/`;

// In-memory fallback (only used if BLOB_READ_WRITE_TOKEN is absent)
const memoryAiEvents: AiLeaderboardEntry[] = [];
const memoryPvpEvents = new Map<string, PvpEventPayload>(); // key: `${userId}::${roundId}`

function sanitizeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleaned || cleaned.startsWith('seed_')) return null;
  return cleaned;
}

function sanitizeRoundId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/__+/g, '_')
    .slice(0, 80);
}

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '무명전사';
  return raw.trim().slice(0, 12) || '무명전사';
}

function sanitizeDate(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().slice(0, 16);
  }
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}. ${String(now.getDate()).padStart(2, '0')}.`;
}

function sortAiRankings(entries: AiLeaderboardEntry[]): AiLeaderboardEntry[] {
  return [...entries]
    .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed_') && e.maxStreak > 0)
    .sort((a, b) => {
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      if (b.battlePower !== a.battlePower) return b.battlePower - a.battlePower;
      return b.updatedAt - a.updatedAt;
    })
    .slice(0, 100);
}

function sortPvpRankings(entries: PvpLeaderboardEntry[]): PvpLeaderboardEntry[] {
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
    })
    .slice(0, 100);
}

async function listAllBlobs(prefix: string, token: string): Promise<BlobMeta[]> {
  const all: BlobMeta[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 10; page++) {
    const res = await list({ prefix, limit: 1000, cursor, token });
    for (const b of res.blobs) {
      all.push({ url: b.url, pathname: b.pathname, uploadedAt: b.uploadedAt });
    }
    if (!res.hasMore || !res.cursor) break;
    cursor = res.cursor;
  }

  return all;
}

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface PendingOverlay {
  aiEvent?: AiLeaderboardEntry;
  pvpEvent?: PvpEventPayload;
}

async function readAllRankings(
  overlay?: PendingOverlay
): Promise<{ aiRankings: AiLeaderboardEntry[]; pvpRankings: PvpLeaderboardEntry[] }> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  // --- In-memory fallback (local dev without token) ---
  if (!token) {
    const aiMap = new Map<string, AiLeaderboardEntry>();
    for (const ev of [...memoryAiEvents, ...(overlay?.aiEvent ? [overlay.aiEvent] : [])]) {
      const prev = aiMap.get(ev.id);
      if (
        !prev ||
        ev.maxStreak > prev.maxStreak ||
        (ev.maxStreak === prev.maxStreak && ev.battlePower > prev.battlePower)
      ) {
        aiMap.set(ev.id, ev);
      } else if (ev.updatedAt > prev.updatedAt) {
        aiMap.set(ev.id, { ...prev, nickname: ev.nickname });
      }
    }

    const pvpMap = new Map<string, PvpLeaderboardEntry>();
    const combinedPvp = new Map(memoryPvpEvents);
    if (overlay?.pvpEvent) {
      const k = `${overlay.pvpEvent.id}::${overlay.pvpEvent.roundId}`;
      if (!combinedPvp.has(k)) combinedPvp.set(k, overlay.pvpEvent);
    }
    for (const ev of combinedPvp.values()) {
      const prev = pvpMap.get(ev.id);
      if (!prev) {
        pvpMap.set(ev.id, {
          id: ev.id,
          nickname: ev.nickname,
          wins: ev.result === 'win' ? 1 : 0,
          losses: ev.result === 'loss' ? 1 : 0,
          date: ev.date,
          updatedAt: ev.updatedAt,
        });
      } else {
        prev.wins += ev.result === 'win' ? 1 : 0;
        prev.losses += ev.result === 'loss' ? 1 : 0;
        if (ev.updatedAt >= prev.updatedAt) {
          prev.nickname = ev.nickname;
          prev.date = ev.date;
          prev.updatedAt = ev.updatedAt;
        }
      }
    }

    return {
      aiRankings: sortAiRankings(Array.from(aiMap.values())),
      pvpRankings: sortPvpRankings(Array.from(pvpMap.values())),
    };
  }

  // --- Immutable Event-Log Aggregation from Vercel Blob ---
  const blobs = await listAllBlobs(EVENTS_ROOT, token);

  // 1) Parse PvP events directly from immutable pathnames:
  //    db-events/pvp/{userId}/{roundId}__{W|L}.json
  interface PvpAgg {
    rounds: Map<string, { result: 'win' | 'loss'; ts: number }>;
    latestBlobUrl: string | null;
    latestTs: number;
    overrideMeta?: { nickname: string; date: string; updatedAt: number };
  }
  const pvpByUser = new Map<string, PvpAgg>();

  // 2) Parse AI events directly from immutable pathnames:
  //    db-events/ai/{userId}/{streak}_{bp}_{rhythm}_{ts}.json
  interface AiAgg {
    maxStreak: number;
    battlePower: number;
    rhythmMode: boolean;
    bestBlobUrl: string | null;
    latestBlobUrl: string | null;
    latestTs: number;
    overrideMeta?: { nickname: string; date: string; updatedAt: number };
  }
  const aiByUser = new Map<string, AiAgg>();

  for (const b of blobs) {
    const ts = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;

    if (b.pathname.startsWith(PVP_EVENTS_PREFIX) && b.pathname.endsWith('.json')) {
      const rel = b.pathname.slice(PVP_EVENTS_PREFIX.length, -'.json'.length);
      const slashIdx = rel.indexOf('/');
      if (slashIdx <= 0) continue;
      const userId = rel.slice(0, slashIdx);
      if (userId.startsWith('seed_')) continue;
      const filePart = rel.slice(slashIdx + 1);
      const sepIdx = filePart.lastIndexOf('__');
      if (sepIdx <= 0) continue;
      const roundId = filePart.slice(0, sepIdx);
      const flag = filePart.slice(sepIdx + 2);
      if (flag !== 'W' && flag !== 'L') continue;

      let agg = pvpByUser.get(userId);
      if (!agg) {
        agg = { rounds: new Map(), latestBlobUrl: null, latestTs: -1 };
        pvpByUser.set(userId, agg);
      }
      const existingRound = agg.rounds.get(roundId);
      if (!existingRound || ts < existingRound.ts) {
        agg.rounds.set(roundId, { result: flag === 'W' ? 'win' : 'loss', ts });
      }
      if (ts >= agg.latestTs) {
        agg.latestTs = ts;
        agg.latestBlobUrl = b.url;
      }
    } else if (b.pathname.startsWith(AI_EVENTS_PREFIX) && b.pathname.endsWith('.json')) {
      const rel = b.pathname.slice(AI_EVENTS_PREFIX.length, -'.json'.length);
      const slashIdx = rel.indexOf('/');
      if (slashIdx <= 0) continue;
      const userId = rel.slice(0, slashIdx);
      if (userId.startsWith('seed_')) continue;
      const parts = rel.slice(slashIdx + 1).split('_');
      if (parts.length < 3) continue;
      const maxStreak = Number(parts[0]);
      const battlePower = Number(parts[1]);
      const rhythmMode = parts[2] === '1';
      if (!Number.isFinite(maxStreak) || maxStreak <= 0) continue;

      let agg = aiByUser.get(userId);
      if (!agg) {
        agg = {
          maxStreak,
          battlePower: Number.isFinite(battlePower) ? battlePower : 0,
          rhythmMode,
          bestBlobUrl: b.url,
          latestBlobUrl: b.url,
          latestTs: ts,
        };
        aiByUser.set(userId, agg);
      } else {
        if (
          maxStreak > agg.maxStreak ||
          (maxStreak === agg.maxStreak && battlePower > agg.battlePower)
        ) {
          agg.maxStreak = maxStreak;
          agg.battlePower = Number.isFinite(battlePower) ? battlePower : 0;
          agg.rhythmMode = rhythmMode;
          agg.bestBlobUrl = b.url;
        }
        if (ts >= agg.latestTs) {
          agg.latestTs = ts;
          agg.latestBlobUrl = b.url;
        }
      }
    }
  }

  // Apply freshly written event overlay so caller sees instant consistency
  if (overlay?.pvpEvent) {
    const ev = overlay.pvpEvent;
    let agg = pvpByUser.get(ev.id);
    if (!agg) {
      agg = { rounds: new Map(), latestBlobUrl: null, latestTs: -1 };
      pvpByUser.set(ev.id, agg);
    }
    if (!agg.rounds.has(ev.roundId)) {
      agg.rounds.set(ev.roundId, { result: ev.result, ts: ev.updatedAt });
    }
    agg.overrideMeta = { nickname: ev.nickname, date: ev.date, updatedAt: ev.updatedAt };
  }

  if (overlay?.aiEvent) {
    const ev = overlay.aiEvent;
    let agg = aiByUser.get(ev.id);
    if (!agg) {
      agg = {
        maxStreak: ev.maxStreak,
        battlePower: ev.battlePower,
        rhythmMode: ev.rhythmMode,
        bestBlobUrl: null,
        latestBlobUrl: null,
        latestTs: ev.updatedAt,
      };
      aiByUser.set(ev.id, agg);
    } else if (
      ev.maxStreak > agg.maxStreak ||
      (ev.maxStreak === agg.maxStreak && ev.battlePower > agg.battlePower)
    ) {
      agg.maxStreak = ev.maxStreak;
      agg.battlePower = ev.battlePower;
      agg.rhythmMode = ev.rhythmMode;
    }
    agg.overrideMeta = { nickname: ev.nickname, date: ev.date, updatedAt: ev.updatedAt };
  }

  // Fetch ONLY 1 immutable metadata blob per unique user in parallel for nickname & date!
  const pvpEntries = await Promise.all(
    Array.from(pvpByUser.entries()).map(async ([userId, agg]): Promise<PvpLeaderboardEntry> => {
      let wins = 0;
      let losses = 0;
      for (const r of agg.rounds.values()) {
        if (r.result === 'win') wins += 1;
        else losses += 1;
      }

      let nickname = agg.overrideMeta?.nickname || '무명전사';
      let date = agg.overrideMeta?.date || '';
      let updatedAt = agg.overrideMeta?.updatedAt || agg.latestTs;

      if (!agg.overrideMeta && agg.latestBlobUrl) {
        const meta = await fetchJsonSafe<Partial<PvpEventPayload>>(agg.latestBlobUrl);
        if (meta?.nickname) nickname = meta.nickname;
        if (meta?.date) date = meta.date;
        if (typeof meta?.updatedAt === 'number') updatedAt = meta.updatedAt;
      }

      return { id: userId, nickname, wins, losses, date, updatedAt };
    })
  );

  const aiEntries = await Promise.all(
    Array.from(aiByUser.entries()).map(async ([userId, agg]): Promise<AiLeaderboardEntry> => {
      let nickname = agg.overrideMeta?.nickname || '무명전사';
      let date = agg.overrideMeta?.date || '';
      let updatedAt = agg.overrideMeta?.updatedAt || agg.latestTs;

      if (!agg.overrideMeta && (agg.latestBlobUrl || agg.bestBlobUrl)) {
        const meta = await fetchJsonSafe<Partial<AiLeaderboardEntry>>(
          agg.latestBlobUrl || agg.bestBlobUrl!
        );
        if (meta?.nickname) nickname = meta.nickname;
        if (meta?.date) date = meta.date;
        if (typeof meta?.updatedAt === 'number') updatedAt = meta.updatedAt;
      }

      return {
        id: userId,
        nickname,
        maxStreak: agg.maxStreak,
        battlePower: agg.battlePower,
        rhythmMode: agg.rhythmMode,
        date,
        updatedAt,
      };
    })
  );

  return {
    aiRankings: sortAiRankings(aiEntries),
    pvpRankings: sortPvpRankings(pvpEntries),
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const persisted = Boolean(token);

  if (req.method === 'GET') {
    const { aiRankings, pvpRankings } = await readAllRankings();
    return res.status(200).json({
      success: true,
      rankings: aiRankings,
      aiRankings,
      pvpRankings,
      persisted,
    });
  }

  if (req.method === 'POST') {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const mode = body.mode === 'pvp' ? 'pvp' : 'ai';
      const id = sanitizeId(body.id);

      if (!id) {
        return res.status(400).json({ success: false, error: 'Invalid user id' });
      }

      const nickname = sanitizeNickname(body.nickname);
      const date = sanitizeDate(body.date);

      if (mode === 'pvp') {
        const result = body.result;
        const roundId = sanitizeRoundId(body.roundId);

        if ((result !== 'win' && result !== 'loss') || !roundId) {
          return res.status(400).json({ success: false, error: 'Invalid PvP payload' });
        }

        const event: PvpEventPayload = {
          id,
          nickname,
          result,
          roundId,
          date,
          updatedAt: Date.now(),
        };

        let isDuplicate = false;

        if (!token) {
          const key = `${id}::${roundId}`;
          if (memoryPvpEvents.has(key)) {
            isDuplicate = true;
          } else {
            memoryPvpEvents.set(key, event);
          }
        } else {
          // Check if this (userId, roundId) was already recorded (idempotent!)
          const roundPrefix = `${PVP_EVENTS_PREFIX}${id}/${roundId}__`;
          const existing = await list({ prefix: roundPrefix, limit: 5, token });
          if (existing.blobs.length > 0) {
            isDuplicate = true;
          } else {
            const flag = result === 'win' ? 'W' : 'L';
            const pathname = `${roundPrefix}${flag}.json`;
            try {
              await put(pathname, JSON.stringify(event), {
                access: 'public',
                addRandomSuffix: false,
                allowOverwrite: false,
                contentType: 'application/json',
                token,
              });
            } catch {
              // Concurrent identical write -> treat as already recorded!
              isDuplicate = true;
            }
          }
        }

        const { aiRankings, pvpRankings } = await readAllRankings(
          isDuplicate ? undefined : { pvpEvent: event }
        );
        const myPvpRecord = pvpRankings.find((e) => e.id === id);

        return res.status(200).json({
          success: true,
          duplicate: isDuplicate,
          myPvpRecord,
          rankings: aiRankings,
          aiRankings,
          pvpRankings,
          persisted,
        });
      }

      // AI Streak Mode POST -> immutable event blob (zero stale overwrites!)
      if (typeof body.maxStreak !== 'number' || !Number.isFinite(body.maxStreak) || body.maxStreak < 1) {
        return res.status(400).json({ success: false, error: 'Invalid AI streak payload' });
      }

      const maxStreak = Math.min(999, Math.max(1, Math.floor(body.maxStreak)));
      const battlePower = Math.min(
        9999999,
        Math.max(0, Math.floor(typeof body.battlePower === 'number' ? body.battlePower : 0))
      );
      const rhythmMode = Boolean(body.rhythmMode);
      const now = Date.now();

      const aiEvent: AiLeaderboardEntry = {
        id,
        nickname,
        maxStreak,
        battlePower,
        rhythmMode,
        date,
        updatedAt: now,
      };

      if (!token) {
        memoryAiEvents.push(aiEvent);
      } else {
        const pathname = `${AI_EVENTS_PREFIX}${id}/${String(maxStreak).padStart(4, '0')}_${String(
          battlePower
        ).padStart(7, '0')}_${rhythmMode ? 1 : 0}_${now}.json`;
        await put(pathname, JSON.stringify(aiEvent), {
          access: 'public',
          addRandomSuffix: false,
          allowOverwrite: false,
          contentType: 'application/json',
          token,
        });
      }

      const { aiRankings, pvpRankings } = await readAllRankings({ aiEvent });
      return res.status(200).json({
        success: true,
        rankings: aiRankings,
        aiRankings,
        pvpRankings,
        persisted,
      });
    } catch (err) {
      console.error('Ranking POST error:', err);
      return res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
  }

  return res.status(405).json({ success: false, error: 'Method not allowed' });
}
