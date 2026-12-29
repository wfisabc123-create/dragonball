import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AI_ROSTER,
  ONLINE_RIVAL_PROFILE,
  PLAYABLE_FIGHTERS,
  getPlayableFighterById,
  type FighterProfile,
  type GameMode,
  type LeaderboardEntry,
  type MoveId,
  type PvpLeaderboardEntry,
  type ResolvedMoveId,
  type ScreenState,
  type TurnOutcome,
  type TurnPhase,
} from './game/types';
import {
  calculateBattlePower,
  canAffordMove,
  chooseAiMove,
  getAiFighterForStreak,
  getMoveLabel,
  resolveTurn,
} from './game/engine';
import { soundEngine } from './game/sound';
import {
  OnlineRoomManager,
  extractRoomCode,
  type OnlineMessage,
  type OnlineStatus,
} from './game/online';
import {
  fetchRankings,
  formatWinRate,
  getSavedFighterId,
  getSavedNickname,
  saveFighterId,
  saveNickname,
  submitAiRecord,
  submitPvpRecord,
} from './game/rankingClient';
import { BattleStage } from './components/BattleStage';
import { ActionDeck } from './components/ActionDeck';
import { RulesModal } from './components/RulesModal';
import { LeaderboardModal, type LeaderboardTab } from './components/LeaderboardModal';
import { OnlineLobby } from './components/OnlineLobby';
import { CharacterSelector } from './components/CharacterSelector';
import {
  BookOpen,
  Flame,
  Home,
  Music,
  RotateCcw,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';

const BEAT_1_MS = 850;
const BEAT_2_MS = 850;
const BEAT_3_MS = 950;
const TOTAL_BEAT_MS = BEAT_1_MS + BEAT_2_MS + BEAT_3_MS;

const QUICK_EMOTES = ['기 모아라!', '원기옥 간다⚡', '읽었다 ㅋㅋ', '순간이동 각!', '한 판 더!'];

function flipOutcomeForGuest(outcome: TurnOutcome): TurnOutcome {
  return {
    ...outcome,
    p1Move: outcome.p2Move,
    p2Move: outcome.p1Move,
    p1KiAfter: outcome.p2KiAfter,
    p2KiAfter: outcome.p1KiAfter,
    winner: outcome.winner === 'p1' ? 'p2' : outcome.winner === 'p2' ? 'p1' : null,
  };
}

function getInviteParamsFromUrl(): { room: string; brokerIndex?: number } {
  if (typeof window === 'undefined') return { room: '' };
  const searchParams = new URLSearchParams(window.location.search);
  let rawRoom = searchParams.get('room') || '';
  let rawBroker = searchParams.get('b');

  // Fallback for hash links (#room=1234 or #?room=1234&b=1) in apps that strip query strings
  if (!rawRoom && window.location.hash) {
    const hashCleaned = window.location.hash.replace(/^#\/?\??/, '');
    const hashParams = new URLSearchParams(hashCleaned);
    rawRoom = hashParams.get('room') || '';
    if (!rawBroker) rawBroker = hashParams.get('b');
    if (!rawRoom) {
      const m = window.location.hash.match(/room[=/](\d{4})/);
      if (m) rawRoom = m[1];
    }
  }

  const cleaned = rawRoom.trim();
  const room = /^\d{4}$/.test(cleaned) ? cleaned : '';
  const parsedBroker =
    rawBroker !== null && /^\d+$/.test(rawBroker.trim()) ? Number(rawBroker.trim()) : undefined;
  return { room, brokerIndex: parsedBroker };
}

export function App() {
  const initialInvite = getInviteParamsFromUrl();

  // Navigation & Global Settings
  const [screen, setScreen] = useState<ScreenState>(() =>
    initialInvite.room ? 'online_setup' : 'lobby'
  );
  const [gameMode, setGameMode] = useState<GameMode>('ai');
  const [selectedFighterId, setSelectedFighterId] = useState<string>(() => getSavedFighterId());
  const selectedFighter = getPlayableFighterById(selectedFighterId);
  const [nickname, setNickname] = useState<string>(
    () => getSavedNickname() || getPlayableFighterById(getSavedFighterId()).name
  );
  const [rhythmMode, setRhythmMode] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);

  // Modals
  const [rulesOpen, setRulesOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('ai');
  const [aiLeaderboard, setAiLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [pvpLeaderboard, setPvpLeaderboard] = useState<PvpLeaderboardEntry[]>([]);
  const [myPvpSummary, setMyPvpSummary] = useState<PvpLeaderboardEntry | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  // Battle State
  const [turnNumber, setTurnNumber] = useState(1);
  const [phase, setPhase] = useState<TurnPhase>('ready');
  const [beatProgress, setBeatProgress] = useState(0);
  const [p1Ki, setP1Ki] = useState(0);
  const [p2Ki, setP2Ki] = useState(0);
  const [selectedMove, setSelectedMove] = useState<MoveId | null>(null);
  const [peerLocked, setPeerLocked] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<TurnOutcome | null>(null);
  const [turnHistory, setTurnHistory] = useState<TurnOutcome[]>([]);

  // AI Streak Mode State
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [styleBonusSum, setStyleBonusSum] = useState(0);
  const [currentAiFighter, setCurrentAiFighter] = useState<FighterProfile>(AI_ROSTER[0]);
  const [recordSubmitted, setRecordSubmitted] = useState(false);

  // Online 1v1 State
  const [onlineStatus, setOnlineStatus] = useState<OnlineStatus>('idle');
  const [onlineStatusMsg, setOnlineStatusMsg] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [initialJoinCode, setInitialJoinCode] = useState(initialInvite.room);
  const [initialBrokerIndex, setInitialBrokerIndex] = useState<number | undefined>(
    initialInvite.brokerIndex
  );
  const [hostBrokerIndex, setHostBrokerIndex] = useState<number>(0);
  const [onlinePeerName, setOnlinePeerName] = useState('라이벌');
  const [onlinePeerFighter, setOnlinePeerFighter] = useState<FighterProfile>(ONLINE_RIVAL_PROFILE);
  const [onlineMyScore, setOnlineMyScore] = useState(0);
  const [onlinePeerScore, setOnlinePeerScore] = useState(0);
  const [rematchRequested, setRematchRequested] = useState(false);
  const [opponentEmote, setOpponentEmote] = useState<string | null>(null);

  // Refs to avoid stale closures in timers & online callbacks
  const managerRef = useRef<OnlineRoomManager | null>(null);
  const timersRef = useRef<number[]>([]);
  const beatIntervalRef = useRef<number | null>(null);
  const emoteTimerRef = useRef<number | null>(null);
  const startTurnLoopRef = useRef<(turn: number, useRhythm: boolean) => void>(() => {});

  const screenRef = useRef<ScreenState>(screen);
  const selectedMoveRef = useRef<MoveId | null>(null);
  const p1KiRef = useRef(0);
  const p2KiRef = useRef(0);
  const turnRef = useRef(1);
  const phaseRef = useRef<TurnPhase>('ready');
  const rhythmModeRef = useRef(rhythmMode);
  const gameModeRef = useRef<GameMode>(gameMode);
  const selectedFighterIdRef = useRef<string>(selectedFighterId);
  const nicknameRef = useRef(nickname);
  const onlinePeerNameRef = useRef(onlinePeerName);
  const streakRef = useRef(streak);
  const styleBonusRef = useRef(styleBonusSum);
  const aiFighterRef = useRef(currentAiFighter);
  const playerHistoryRef = useRef<ResolvedMoveId[]>([]);

  // Online turn commit staging (Host side)
  const hostMoveForTurnRef = useRef<{ turn: number; move: ResolvedMoveId } | null>(null);
  const guestMoveForTurnRef = useRef<{ turn: number; move: ResolvedMoveId } | null>(null);
  const onlineRoundRef = useRef(1);
  const matchSessionIdRef = useRef<string>('');
  const reportedRoundIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    rhythmModeRef.current = rhythmMode;
  }, [rhythmMode]);

  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);

  useEffect(() => {
    nicknameRef.current = nickname;
    saveNickname(nickname);
  }, [nickname]);

  useEffect(() => {
    selectedFighterIdRef.current = selectedFighterId;
    saveFighterId(selectedFighterId);
  }, [selectedFighterId]);

  const handleSelectFighter = useCallback((fighter: FighterProfile) => {
    soundEngine.unlock();
    soundEngine.playSelect();
    setSelectedFighterId(fighter.id);
    setNickname((prev) => {
      const trimmed = prev.trim();
      const isDefaultName =
        !trimmed ||
        trimmed === '오공' ||
        PLAYABLE_FIGHTERS.some((f) => f.name === trimmed);
      return isDefaultName ? fighter.name : prev;
    });
  }, []);

  useEffect(() => {
    onlinePeerNameRef.current = onlinePeerName;
  }, [onlinePeerName]);

  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

  useEffect(() => {
    styleBonusRef.current = styleBonusSum;
  }, [styleBonusSum]);

  useEffect(() => {
    aiFighterRef.current = currentAiFighter;
  }, [currentAiFighter]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (beatIntervalRef.current !== null) {
      window.clearInterval(beatIntervalRef.current);
      beatIntervalRef.current = null;
    }
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    const data = await fetchRankings();
    setAiLeaderboard(data.aiRankings);
    setPvpLeaderboard(data.pvpRankings);
    setLeaderboardLoading(false);
  }, []);

  const openLeaderboard = useCallback(
    (tab?: LeaderboardTab) => {
      const targetTab =
        tab ?? (screenRef.current === 'battle' && gameModeRef.current === 'online' ? 'pvp' : 'ai');
      setLeaderboardTab(targetTab);
      setLeaderboardOpen(true);
      refreshLeaderboard();
    },
    [refreshLeaderboard]
  );

  // Load leaderboard on startup & clean up timers/peer on unmount
  useEffect(() => {
    let active = true;
    fetchRankings().then((data) => {
      if (active) {
        setAiLeaderboard(data.aiRankings);
        setPvpLeaderboard(data.pvpRankings);
      }
    });
    return () => {
      active = false;
      clearAllTimers();
      managerRef.current?.destroy();
    };
  }, [clearAllTimers]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  // Show incoming emote bubble
  const showIncomingEmote = useCallback((text: string) => {
    setOpponentEmote(text);
    if (emoteTimerRef.current !== null) {
      window.clearTimeout(emoteTimerRef.current);
    }
    emoteTimerRef.current = window.setTimeout(() => {
      setOpponentEmote(null);
    }, 2600);
  }, []);

  // Apply resolved TurnOutcome to UI (used by both AI & Online modes)
  const applyTurnOutcome = useCallback(
    (outcome: TurnOutcome, onContinueNextTurn: () => void) => {
      clearAllTimers();
      phaseRef.current = 'resolving';
      setPhase('resolving');
      setLastOutcome(outcome);
      setTurnHistory((prev) => [...prev, outcome]);
      setP1Ki(outcome.p1KiAfter);
      setP2Ki(outcome.p2KiAfter);
      p1KiRef.current = outcome.p1KiAfter;
      p2KiRef.current = outcome.p2KiAfter;
      setPeerLocked(false);

      soundEngine.playOutcomeEffect(outcome.effect);

      if (outcome.styleBonus > 0 && gameModeRef.current === 'ai') {
        const nextStyle = styleBonusRef.current + outcome.styleBonus;
        styleBonusRef.current = nextStyle;
        setStyleBonusSum(nextStyle);
      }

      if (outcome.winner !== null) {
        const isWin = outcome.winner === 'p1';

        // Record 1:1 Online PvP Win/Loss IMMEDIATELY (outside visual delay timer so it can never be cancelled!)
        if (gameModeRef.current === 'online') {
          const sessionId =
            matchSessionIdRef.current ||
            `m_${managerRef.current?.getRoomCode() || 'pvp'}_${Date.now().toString(36)}`;
          const roundId = `${sessionId}_r${onlineRoundRef.current}`;
          if (!reportedRoundIdsRef.current.has(roundId)) {
            reportedRoundIdsRef.current.add(roundId);
            submitPvpRecord({
              nickname: nicknameRef.current || '전사',
              result: isWin ? 'win' : 'loss',
              roundId,
            }).then((updated) => {
              setAiLeaderboard(updated.aiRankings);
              setPvpLeaderboard(updated.pvpRankings);
              if (updated.myPvpRecord) {
                setMyPvpSummary(updated.myPvpRecord);
              }
              setRecordSubmitted(true);
            });
          }
        }

        scheduleTimeout(() => {
          phaseRef.current = 'round_over';
          setPhase('round_over');

          if (isWin) {
            soundEngine.playVictoryFanfare();
            confetti({
              particleCount: 75,
              spread: 70,
              origin: { y: 0.6 },
              colors: ['#facc15', '#38bdf8', '#fb7185', '#ffffff'],
            });

            if (gameModeRef.current === 'ai') {
              const nextStreak = streakRef.current + 1;
              streakRef.current = nextStreak;
              setStreak(nextStreak);
              setBestStreak((prev) => Math.max(prev, nextStreak));
              const bp = calculateBattlePower(
                nextStreak,
                styleBonusRef.current,
                rhythmModeRef.current
              );
              submitAiRecord({
                nickname: nicknameRef.current || '오공',
                maxStreak: nextStreak,
                battlePower: bp,
                rhythmMode: rhythmModeRef.current,
              }).then((updated) => {
                setAiLeaderboard(updated.aiRankings);
                setPvpLeaderboard(updated.pvpRankings);
                setRecordSubmitted(true);
              });
            } else {
              setOnlineMyScore((s) => s + 1);
            }
          } else {
            soundEngine.playDefeatSound();
            if (gameModeRef.current === 'online') {
              setOnlinePeerScore((s) => s + 1);
            }
          }
        }, 1250);
      } else {
        // Continue to next turn!
        scheduleTimeout(() => {
          onContinueNextTurn();
        }, 1550);
      }
    },
    [clearAllTimers, scheduleTimeout]
  );

  // Host checks if both online moves for current turn are ready
  const tryResolveOnlineHostTurn = useCallback(() => {
    const manager = managerRef.current;
    if (!manager || manager.getRole() !== 'host') return;
    const h = hostMoveForTurnRef.current;
    const g = guestMoveForTurnRef.current;
    if (!h || !g || h.turn !== turnRef.current || g.turn !== turnRef.current) return;

    // Clear staged moves immediately to prevent double resolution
    hostMoveForTurnRef.current = null;
    guestMoveForTurnRef.current = null;

    const outcome = resolveTurn(
      turnRef.current,
      p1KiRef.current,
      p2KiRef.current,
      h.move,
      g.move,
      nicknameRef.current || '호스트',
      onlinePeerNameRef.current || '도전자'
    );

    manager.send({ type: 'TURN_RESULT', outcome });

    applyTurnOutcome(outcome, () => {
      const nextTurn = turnRef.current + 1;
      turnRef.current = nextTurn;
      setTurnNumber(nextTurn);
      manager.send({
        type: 'START_TURN',
        turn: nextTurn,
        rhythmMode: rhythmModeRef.current,
      });
      startTurnLoopRef.current(nextTurn, rhythmModeRef.current);
    });
  }, [applyTurnOutcome]);

  // Core Beat / Turn Launcher (works for both AI and Online!)
  const startTurnLoop = useCallback(
    (turn: number, useRhythm: boolean) => {
      clearAllTimers();
      turnRef.current = turn;
      setTurnNumber(turn);
      selectedMoveRef.current = null;
      setSelectedMove(null);
      setPeerLocked(false);
      setBeatProgress(0);

      if (!useRhythm) {
        phaseRef.current = 'ready';
        setPhase('ready');
        return;
      }

      // Rhythm Mode: Beat 1 -> Beat 2 -> Beat 3 -> Commit!
      const startTime = Date.now();
      phaseRef.current = 'beat1';
      setPhase('beat1');
      soundEngine.playBeat(1);

      beatIntervalRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTime;
        setBeatProgress(Math.min(100, (elapsed / TOTAL_BEAT_MS) * 100));
      }, 40);

      scheduleTimeout(() => {
        phaseRef.current = 'beat2';
        setPhase('beat2');
        soundEngine.playBeat(2);
      }, BEAT_1_MS);

      scheduleTimeout(() => {
        phaseRef.current = 'beat3';
        setPhase('beat3');
        soundEngine.playBeat(3);
      }, BEAT_1_MS + BEAT_2_MS);

      scheduleTimeout(() => {
        if (beatIntervalRef.current !== null) {
          window.clearInterval(beatIntervalRef.current);
          beatIntervalRef.current = null;
        }
        setBeatProgress(100);

        const finalMove: ResolvedMoveId = selectedMoveRef.current ?? 'timeout';

        if (gameModeRef.current === 'ai') {
          const aiMove = chooseAiMove({
            aiKi: p2KiRef.current,
            playerKi: p1KiRef.current,
            difficulty: aiFighterRef.current.difficulty,
            playerHistory: playerHistoryRef.current,
          });
          playerHistoryRef.current = [...playerHistoryRef.current, finalMove];

          const outcome = resolveTurn(
            turn,
            p1KiRef.current,
            p2KiRef.current,
            finalMove,
            aiMove,
            nicknameRef.current || '나',
            aiFighterRef.current.name
          );

          applyTurnOutcome(outcome, () => {
            startTurnLoopRef.current(turn + 1, rhythmModeRef.current);
          });
        } else {
          // Online Rhythm Commit
          const manager = managerRef.current;
          if (!manager) return;
          if (manager.getRole() === 'host') {
            hostMoveForTurnRef.current = { turn, move: finalMove };
            if (guestMoveForTurnRef.current?.turn === turn) {
              tryResolveOnlineHostTurn();
            } else {
              phaseRef.current = 'waiting_peer';
              setPhase('waiting_peer');
            }
          } else {
            manager.sendMoveSubmit(turn, finalMove);
            phaseRef.current = 'waiting_peer';
            setPhase('waiting_peer');
          }
        }
      }, TOTAL_BEAT_MS);
    },
    [applyTurnOutcome, clearAllTimers, scheduleTimeout, tryResolveOnlineHostTurn]
  );

  useEffect(() => {
    startTurnLoopRef.current = startTurnLoop;
  }, [startTurnLoop]);

  // Start a fresh AI duel (either first fight or next challenger in streak!)
  const startAiMatch = useCallback(
    (resetStreak: boolean) => {
      soundEngine.unlock();
      clearAllTimers();
      setGameMode('ai');
      gameModeRef.current = 'ai';
      setScreen('battle');

      const activeStreak = resetStreak ? 0 : streakRef.current;
      if (resetStreak) {
        streakRef.current = 0;
        styleBonusRef.current = 0;
        setStreak(0);
        setStyleBonusSum(0);
        setRecordSubmitted(false);
      }

      const fighter = getAiFighterForStreak(activeStreak);
      setCurrentAiFighter(fighter);
      aiFighterRef.current = fighter;

      p1KiRef.current = 0;
      p2KiRef.current = 0;
      setP1Ki(0);
      setP2Ki(0);
      setLastOutcome(null);
      setTurnHistory([]);
      playerHistoryRef.current = [];

      scheduleTimeout(() => {
        startTurnLoop(1, rhythmModeRef.current);
      }, 350);
    },
    [clearAllTimers, scheduleTimeout, startTurnLoop]
  );

  // Start a fresh Online Round (called on both Host & Guest)
  const resetOnlineRoundState = useCallback(
    (round: number, useRhythm: boolean, matchId?: string) => {
      clearAllTimers();
      if (matchId) {
        matchSessionIdRef.current = matchId;
      }
      onlineRoundRef.current = round;
      setRecordSubmitted(false);
      setRematchRequested(false);
      setRhythmMode(useRhythm);
      rhythmModeRef.current = useRhythm;
      hostMoveForTurnRef.current = null;
      guestMoveForTurnRef.current = null;

      p1KiRef.current = 0;
      p2KiRef.current = 0;
      setP1Ki(0);
      setP2Ki(0);
      setLastOutcome(null);
      setTurnHistory([]);
      setScreen('battle');
      setGameMode('online');
      gameModeRef.current = 'online';

      scheduleTimeout(() => {
        startTurnLoop(1, useRhythm);
      }, 450);
    },
    [clearAllTimers, scheduleTimeout, startTurnLoop]
  );

  // Handle Player Action Selection (Click or Keyboard 1~6)
  const handleSelectMove = useCallback(
    (move: MoveId) => {
      const currentPhase = phaseRef.current;
      const canChoose =
        currentPhase === 'ready' ||
        currentPhase === 'beat1' ||
        currentPhase === 'beat2' ||
        currentPhase === 'beat3';

      if (!canChoose) return;
      if (!canAffordMove(p1KiRef.current, move)) return;

      soundEngine.unlock();
      soundEngine.playSelect();
      selectedMoveRef.current = move;
      setSelectedMove(move);

      // In Rhythm Mode, selection is staged until Beat 3 finishes (player can even switch before beat ends!)
      if (rhythmModeRef.current) {
        if (gameModeRef.current === 'online') {
          managerRef.current?.sendMoveLocked(turnRef.current);
        }
        return;
      }

      // In Free Turn Mode (rhythmMode === false), lock in immediately!
      if (gameModeRef.current === 'ai') {
        phaseRef.current = 'resolving';
        setPhase('resolving');
        soundEngine.playBeat(3);

        const aiMove = chooseAiMove({
          aiKi: p2KiRef.current,
          playerKi: p1KiRef.current,
          difficulty: aiFighterRef.current.difficulty,
          playerHistory: playerHistoryRef.current,
        });
        playerHistoryRef.current = [...playerHistoryRef.current, move];

        scheduleTimeout(() => {
          const outcome = resolveTurn(
            turnRef.current,
            p1KiRef.current,
            p2KiRef.current,
            move,
            aiMove,
            nicknameRef.current || '나',
            aiFighterRef.current.name
          );
          applyTurnOutcome(outcome, () => {
            startTurnLoop(turnRef.current + 1, false);
          });
        }, 260);
      } else {
        // Online Free Turn Mode
        const manager = managerRef.current;
        if (!manager) return;
        manager.sendMoveLocked(turnRef.current);

        if (manager.getRole() === 'host') {
          hostMoveForTurnRef.current = { turn: turnRef.current, move };
          if (guestMoveForTurnRef.current?.turn === turnRef.current) {
            tryResolveOnlineHostTurn();
          } else {
            phaseRef.current = 'waiting_peer';
            setPhase('waiting_peer');
          }
        } else {
          manager.sendMoveSubmit(turnRef.current, move);
          phaseRef.current = 'waiting_peer';
          setPhase('waiting_peer');
        }
      }
    },
    [applyTurnOutcome, scheduleTimeout, startTurnLoop, tryResolveOnlineHostTurn]
  );

  // Keyboard shortcuts (1~6 or Q W E A S D)
  useEffect(() => {
    if (screen !== 'battle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (rulesOpen || leaderboardOpen) return;
      const key = e.key.toLowerCase();
      const map: Record<string, MoveId> = {
        '1': 'charge',
        q: 'charge',
        '2': 'guard',
        w: 'guard',
        '3': 'teleport',
        e: 'teleport',
        '4': 'pa',
        a: 'pa',
        '5': 'wave',
        s: 'wave',
        '6': 'spirit',
        d: 'spirit',
      };
      if (map[key]) {
        e.preventDefault();
        handleSelectMove(map[key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, rulesOpen, leaderboardOpen, handleSelectMove]);

  // Setup Online Manager Helper
  const initOnlineManager = useCallback(() => {
    managerRef.current?.destroy();
    const manager = new OnlineRoomManager({
      onStatusChange: (status, message) => {
        setOnlineStatus(status);
        setOnlineStatusMsg(message || '');
        if (status === 'waiting' && manager.getRole() === 'host') {
          setHostBrokerIndex(manager.getBrokerIndex());
        }
        if (status === 'connected') {
          setOnlineMyScore(0);
          setOnlinePeerScore(0);
          manager.send({
            type: 'HELLO',
            nickname: nicknameRef.current || '전사',
            rhythmMode: rhythmModeRef.current,
            fighterId: selectedFighterIdRef.current,
          });
          if (manager.getRole() === 'host') {
            const newMatchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            matchSessionIdRef.current = newMatchId;
            scheduleTimeout(() => {
              if (!manager.isConnected()) return;
              manager.send({
                type: 'START_ROUND',
                round: 1,
                rhythmMode: rhythmModeRef.current,
                matchId: newMatchId,
              });
              resetOnlineRoundState(1, rhythmModeRef.current, newMatchId);
            }, 250);
          } else {
            // Safety sync in case START_ROUND was dropped on QoS 0
            scheduleTimeout(() => {
              if (manager.isConnected() && screenRef.current !== 'battle') {
                manager.send({ type: 'SYNC_REQUEST' });
              }
            }, 1500);
            scheduleTimeout(() => {
              if (manager.isConnected() && screenRef.current !== 'battle') {
                manager.send({ type: 'SYNC_REQUEST' });
              }
            }, 3200);
          }
        }
      },
      onMessage: (msg: OnlineMessage) => {
        if (msg.type === 'HELLO') {
          setOnlinePeerName(msg.nickname || '라이벌');
          onlinePeerNameRef.current = msg.nickname || '라이벌';
          if (msg.fighterId) {
            setOnlinePeerFighter(getPlayableFighterById(msg.fighterId));
          }
          if (manager.getRole() === 'guest') {
            setRhythmMode(msg.rhythmMode);
            rhythmModeRef.current = msg.rhythmMode;
          }
          return;
        }

        if (msg.type === 'SYNC_REQUEST' && manager.getRole() === 'host') {
          manager.send({
            type: 'HELLO',
            nickname: nicknameRef.current || '전사',
            rhythmMode: rhythmModeRef.current,
            fighterId: selectedFighterIdRef.current,
          });
          manager.send({
            type: 'START_ROUND',
            round: onlineRoundRef.current,
            rhythmMode: rhythmModeRef.current,
            matchId: matchSessionIdRef.current,
          });
          return;
        }

        if (msg.type === 'EMOTE') {
          showIncomingEmote(msg.text);
          soundEngine.playSelect();
          return;
        }

        if (msg.type === 'MOVE_LOCKED') {
          if (msg.turn === turnRef.current) {
            setPeerLocked(true);
          }
          return;
        }

        if (msg.type === 'START_ROUND') {
          resetOnlineRoundState(msg.round, msg.rhythmMode, msg.matchId);
          return;
        }

        if (msg.type === 'START_TURN') {
          startTurnLoop(msg.turn, msg.rhythmMode);
          return;
        }

        if (msg.type === 'MOVE_SUBMIT' && manager.getRole() === 'host') {
          guestMoveForTurnRef.current = { turn: msg.turn, move: msg.move };
          setPeerLocked(true);
          tryResolveOnlineHostTurn();
          return;
        }

        if (msg.type === 'TURN_RESULT' && manager.getRole() === 'guest') {
          const flipped = flipOutcomeForGuest(msg.outcome);
          applyTurnOutcome(flipped, () => {
            // Guest waits for Host's START_TURN message (which arrives right after)
          });
          return;
        }

        if (msg.type === 'REMATCH_REQUEST' && manager.getRole() === 'host') {
          if (phaseRef.current !== 'round_over') return;
          if (msg.fromRound !== undefined && msg.fromRound !== onlineRoundRef.current) return;
          const nextRound = onlineRoundRef.current + 1;
          phaseRef.current = 'ready';
          manager.send({
            type: 'START_ROUND',
            round: nextRound,
            rhythmMode: rhythmModeRef.current,
            matchId: matchSessionIdRef.current,
          });
          resetOnlineRoundState(nextRound, rhythmModeRef.current, matchSessionIdRef.current);
        }
      },
      onPeerDisconnect: () => {
        clearAllTimers();
      },
    });
    managerRef.current = manager;
    return manager;
  }, [
    applyTurnOutcome,
    clearAllTimers,
    resetOnlineRoundState,
    scheduleTimeout,
    showIncomingEmote,
    startTurnLoop,
    tryResolveOnlineHostTurn,
  ]);

  const handleCreateRoom = useCallback(() => {
    soundEngine.unlock();
    setHostBrokerIndex(0);
    const m = initOnlineManager();
    m.createRoom();
    setRoomCode(m.getRoomCode());
  }, [initOnlineManager]);

  const handleJoinRoom = useCallback(
    (code: string, preferredBroker?: number) => {
      soundEngine.unlock();
      const cleaned = extractRoomCode(code);
      const m = initOnlineManager();
      setRoomCode(cleaned);
      const brokerToUse =
        preferredBroker !== undefined
          ? preferredBroker
          : cleaned && cleaned === initialJoinCode
            ? initialBrokerIndex
            : undefined;
      m.joinRoom(cleaned, brokerToUse);
    },
    [initOnlineManager, initialJoinCode, initialBrokerIndex]
  );

  // StrictMode-safe auto-join when opened via ?room=XXXX (or #room=XXXX) invite link!
  useEffect(() => {
    if (!initialJoinCode || initialJoinCode.length !== 4 || screen !== 'online_setup') return;
    const current = managerRef.current;
    if (current && !current.isDestroyed() && current.getRoomCode() === initialJoinCode) {
      return;
    }
    handleJoinRoom(initialJoinCode, initialBrokerIndex);
  }, [initialJoinCode, initialBrokerIndex, screen, handleJoinRoom]);

  // Also respond if URL changes via hash/popstate to an invite link while app is already open
  useEffect(() => {
    const onUrlChange = () => {
      const invite = getInviteParamsFromUrl();
      if (invite.room) {
        setInitialJoinCode(invite.room);
        setInitialBrokerIndex(invite.brokerIndex);
        setScreen('online_setup');
      }
    };
    window.addEventListener('hashchange', onUrlChange);
    window.addEventListener('popstate', onUrlChange);
    return () => {
      window.removeEventListener('hashchange', onUrlChange);
      window.removeEventListener('popstate', onUrlChange);
    };
  }, []);

  const handleOnlineRematch = () => {
    const manager = managerRef.current;
    if (!manager || !manager.isConnected()) return;
    if (phaseRef.current !== 'round_over' || rematchRequested) return;
    soundEngine.unlock();
    setRematchRequested(true);
    if (manager.getRole() === 'host') {
      const nextRound = onlineRoundRef.current + 1;
      phaseRef.current = 'ready';
      manager.send({
        type: 'START_ROUND',
        round: nextRound,
        rhythmMode: rhythmModeRef.current,
        matchId: matchSessionIdRef.current,
      });
      resetOnlineRoundState(nextRound, rhythmModeRef.current, matchSessionIdRef.current);
    } else {
      manager.send({ type: 'REMATCH_REQUEST', fromRound: onlineRoundRef.current });
    }
  };

  const handleSendEmote = (text: string) => {
    managerRef.current?.send({ type: 'EMOTE', text });
    soundEngine.playSelect();
  };

  const handleReturnLobby = () => {
    clearAllTimers();
    managerRef.current?.destroy();
    managerRef.current = null;
    setOnlineStatus('idle');
    setOnlineStatusMsg('');
    setRoomCode('');
    setInitialJoinCode('');
    setInitialBrokerIndex(undefined);
    setHostBrokerIndex(0);
    setOnlinePeerFighter(ONLINE_RIVAL_PROFILE);
    setScreen('lobby');
    // Clean ?room= or #room= param from URL
    if (window.location.search.includes('room=') || window.location.hash.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const currentBattlePower = calculateBattlePower(streak, styleBonusSum, rhythmMode);
  const deckDisabled = !(
    phase === 'ready' ||
    phase === 'beat1' ||
    phase === 'beat2' ||
    phase === 'beat3'
  );

  return (
    <div className="min-h-screen bg-[#080b14] text-white flex flex-col">
      {/* Global Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b-4 border-black bg-[#0d1326]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReturnLobby}
            className="flex items-center gap-2 group"
          >
            <div className="w-8 h-8 rounded-full border-2 border-black bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-600 flex items-center justify-center shadow-comic-sm group-hover:scale-110 transition-transform">
              <span className="text-xs font-black text-red-700">★</span>
            </div>
            <div className="text-left leading-none">
              <div className="font-manga text-lg sm:text-xl tracking-wide text-amber-300 text-stroke-sm">
                드래곤볼 기(氣) 배틀
              </div>
              <div className="hidden sm:block text-[10px] font-bold text-slate-400">
                SSE-SSE-SSE KI CLASH ARCADE
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Rhythm Mode Quick Toggle (disabled during active online match for guest) */}
            {screen !== 'online_setup' &&
              !(screen === 'battle' && gameMode === 'online') && (
                <button
                  type="button"
                  onClick={() => setRhythmMode((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-black text-xs font-black shadow-comic-sm transition-colors ${
                    rhythmMode
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  title="쎄쎄쎄 박자 카운트다운 모드 켜기/끄기"
                >
                  <Music className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">{rhythmMode ? '박자 ON' : '여유 턴제'}</span>
                </button>
              )}

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-black bg-slate-800 hover:bg-slate-700 text-xs font-black shadow-comic-sm"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">기술표</span>
            </button>

            <button
              type="button"
              onClick={() => openLeaderboard()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-black bg-amber-400 hover:bg-amber-300 text-black text-xs font-black shadow-comic-sm"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">랭킹</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg border-2 border-black bg-slate-800 hover:bg-slate-700 text-slate-200 shadow-comic-sm"
              aria-label={muted ? '소리 켜기' : '소리 끄기'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-5 py-4 sm:py-6 flex flex-col justify-center">
        {/* ================= LOBBY SCREEN ================= */}
        {screen === 'lobby' && (
          <div className="space-y-6">
            {/* Hero Comic Banner */}
            <div className="relative overflow-hidden rounded-3xl border-4 border-black bg-gradient-to-br from-[#131d42] via-[#1b1445] to-[#0c1124] p-6 sm:p-8 shadow-comic-lg text-center">
              <div className="pointer-events-none absolute inset-0 bg-halftone opacity-70" />
              <div className="pointer-events-none absolute inset-0 manga-speedlines-gold opacity-40" />

              <div className="relative z-10 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 border-black bg-amber-400 text-black text-xs font-black shadow-comic-sm">
                  <Zap className="w-3.5 h-3.5 fill-black" />
                  <span>추억의 쎄쎄쎄 심리전 · 심화 6종 기술 아케이드</span>
                </div>

                <h1 className="font-manga text-4xl sm:text-6xl tracking-wider text-amber-300 text-stroke-lg leading-tight">
                  드래곤볼: 기(氣) 배틀
                </h1>

                <p className="max-w-xl mx-auto text-xs sm:text-base text-slate-200 font-semibold leading-relaxed">
                  <strong>"으—! 쌰! 결정!"</strong> 한 턴에 한 가지 기술!
                  기를 모아 <span className="text-cyan-300 font-black">에네르기파</span>와 방어 관통{' '}
                  <span className="text-sky-300 font-black">원기옥</span>을 날리고,{' '}
                  <span className="text-fuchsia-300 font-black">순간이동</span>으로 극한의 역전승을 노리세요!
                </p>

                {/* Nickname & Rhythm Settings Row */}
                <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3 max-w-lg mx-auto">
                  <div className="w-full sm:w-auto flex-1 flex items-center gap-2 rounded-xl border-[3px] border-black bg-black/70 px-3 py-2">
                    <span className="text-xs font-black text-amber-300 shrink-0">전사 닉네임</span>
                    <input
                      type="text"
                      maxLength={12}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="닉네임 입력"
                      className="w-full bg-transparent text-white font-black text-sm focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setRhythmMode((prev) => !prev)}
                    className={`w-full sm:w-auto shrink-0 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border-[3px] border-black font-black text-xs sm:text-sm shadow-comic-sm transition-transform active:translate-y-0.5 ${
                      rhythmMode
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                    <span>{rhythmMode ? '쎄쎄쎄 박자 모드 (점수 1.25x)' : '여유 턴제 모드 (시간제한 OFF)'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Playable Character Selector */}
            <CharacterSelector
              selectedId={selectedFighterId}
              onSelect={handleSelectFighter}
            />

            {/* 2 Primary Game Mode Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* AI Streak Challenge */}
              <button
                type="button"
                onClick={() => startAiMatch(true)}
                className="group relative overflow-hidden rounded-2xl border-4 border-black bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 p-5 sm:p-6 text-left text-black shadow-comic-lg transition-transform hover:-translate-y-1 active:translate-y-0"
              >
                <div className="flex items-start justify-between">
                  <div className="p-3 rounded-xl bg-black text-amber-400 shadow-comic-sm">
                    <Flame className="w-7 h-7 fill-amber-400" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-black text-amber-300 text-xs font-black">
                    글로벌 랭킹 도전!
                  </span>
                </div>
                <div className="mt-4">
                  <div className="font-manga text-3xl text-white text-stroke tracking-wide flex items-center gap-1">
                    <span>AI 연승 챌린지</span>
                    <ChevronRight className="w-7 h-7 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-black/85 leading-snug">
                    크리링 → 천진반 → 베지터 → 프리저 → 파괴신 비루스까지! 연승할수록 똑똑해지는 강적들을 꺾고 천하제일 랭킹에 이름을 올리세요.
                  </p>
                </div>
                {bestStreak > 0 && (
                  <div className="mt-3 inline-block px-2.5 py-1 rounded-lg bg-black/20 font-black text-xs text-black">
                    오늘 내 최고 기록: {bestStreak}연승
                  </div>
                )}
              </button>

              {/* Online 1v1 Friend Duel */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  setScreen('online_setup');
                }}
                className="group relative overflow-hidden rounded-2xl border-4 border-black bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 p-5 sm:p-6 text-left text-white shadow-comic-lg transition-transform hover:-translate-y-1 active:translate-y-0"
              >
                <div className="flex items-start justify-between">
                  <div className="p-3 rounded-xl bg-black text-fuchsia-400 shadow-comic-sm">
                    <Users className="w-7 h-7" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-black text-fuchsia-300 text-xs font-black">
                    실시간 P2P · 초대 링크
                  </span>
                </div>
                <div className="mt-4">
                  <div className="font-manga text-3xl text-white text-stroke tracking-wide flex items-center gap-1">
                    <span>친구 1:1 온라인 대전</span>
                    <ChevronRight className="w-7 h-7 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-white/90 leading-snug">
                    4자리 방 코드나 초대 링크를 친구에게 보내 실시간 심리전 한 판! 박자 대결과 도발 이모티콘까지 완벽 지원!
                  </p>
                </div>
              </button>
            </div>

            {/* Compact 6-Move Quick Cheat Sheet */}
            <div className="rounded-2xl border-[3px] border-black bg-[#10172d] p-4 shadow-comic">
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-manga text-lg text-amber-300">⚡ 한눈에 보는 6종 상성</span>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  className="text-xs font-black text-cyan-300 hover:underline"
                >
                  자세한 가이드 보기 →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-amber-300">1. 기 모으기 (+1기)</span>
                  <div className="text-slate-400">공격에 무방비 패배</div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-emerald-300">2. 막기 (0기)</span>
                  <div className="text-slate-400">파 · 에네르기파 방어</div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-fuchsia-300">3. 순간이동 (1기)</span>
                  <div className="text-slate-400">원기옥까지 완벽 회피!</div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-rose-300">4. 파! (1기)</span>
                  <div className="text-slate-400">기 모으는 상대 격파</div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-cyan-300">5. 에네르기파 (2기)</span>
                  <div className="text-slate-400">파(1기)까지 뚫고 승리</div>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2">
                  <span className="font-black text-sky-300">6. 원기옥 (3기)</span>
                  <div className="text-slate-400">막기마저 부수는 필살기!</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= ONLINE SETUP SCREEN ================= */}
        {screen === 'online_setup' && (
          <OnlineLobby
            key={initialJoinCode || 'manual'}
            status={onlineStatus}
            statusMessage={onlineStatusMsg}
            roomCode={roomCode}
            brokerIndex={hostBrokerIndex}
            initialJoinCode={initialJoinCode}
            rhythmMode={rhythmMode}
            selectedFighterId={selectedFighterId}
            onSelectFighter={handleSelectFighter}
            onToggleRhythm={() => setRhythmMode((prev) => !prev)}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onBack={handleReturnLobby}
          />
        )}

        {/* ================= BATTLE SCREEN ================= */}
        {screen === 'battle' && (
          <div className="space-y-3 sm:space-y-4">
            {/* Match Sub-header */}
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReturnLobby}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-black bg-slate-800 hover:bg-slate-700 font-bold text-slate-200 shadow-comic-sm"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>나가기</span>
                </button>
                {gameMode === 'ai' ? (
                  <div className="px-2.5 py-1 rounded-lg border-2 border-black bg-slate-900 text-amber-300 font-black">
                    STAGE {streak + 1} · {currentAiFighter.title} "{currentAiFighter.name}"
                  </div>
                ) : (
                  <div className="px-2.5 py-1 rounded-lg border-2 border-black bg-fuchsia-950 text-fuchsia-200 font-black">
                    온라인 방 #{roomCode} · {rhythmMode ? '박자 모드' : '여유 턴제'}
                  </div>
                )}
              </div>

              {gameMode === 'ai' && (
                <div className="hidden sm:block text-xs text-slate-400 font-semibold italic truncate max-w-xs">
                  "{currentAiFighter.quote}"
                </div>
              )}
            </div>

            {/* Main Battle Stage */}
            <BattleStage
              p1Profile={selectedFighter}
              p2Profile={gameMode === 'ai' ? currentAiFighter : onlinePeerFighter}
              p1Name={nickname || selectedFighter.name}
              p2Name={gameMode === 'ai' ? currentAiFighter.name : onlinePeerName}
              p1Ki={p1Ki}
              p2Ki={p2Ki}
              phase={phase}
              beatProgress={beatProgress}
              rhythmMode={rhythmMode}
              selectedMove={selectedMove}
              peerLocked={peerLocked}
              lastOutcome={lastOutcome}
              turnNumber={turnNumber}
              isOnline={gameMode === 'online'}
              p1Score={onlineMyScore}
              p2Score={onlinePeerScore}
              streak={streak}
              battlePower={currentBattlePower}
              opponentEmote={opponentEmote}
            />

            {/* Online Disconnected Alert */}
            {gameMode === 'online' && onlineStatus === 'disconnected' && (
              <div className="rounded-2xl border-4 border-black bg-rose-950/90 p-4 text-center space-y-3 shadow-comic">
                <div className="font-manga text-2xl text-rose-300">상대방이 방을 나갔습니다!</div>
                <button
                  type="button"
                  onClick={handleReturnLobby}
                  className="px-6 py-2.5 rounded-xl border-2 border-black bg-amber-400 text-black font-black shadow-comic-sm"
                >
                  로비로 돌아가기
                </button>
              </div>
            )}

            {/* Round Over Result Panel */}
            {phase === 'round_over' && lastOutcome && onlineStatus !== 'disconnected' ? (
              <div
                className={`rounded-2xl border-4 border-black p-4 sm:p-5 text-center shadow-comic-lg ${
                  lastOutcome.winner === 'p1'
                    ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-orange-500/20 border-amber-400'
                    : 'bg-gradient-to-r from-rose-900/40 via-red-900/40 to-slate-900/60 border-rose-500'
                }`}
              >
                <div
                  className={`font-manga text-4xl sm:text-5xl tracking-wider text-stroke ${
                    lastOutcome.winner === 'p1' ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {lastOutcome.winner === 'p1' ? 'VICTORY!! K.O!' : 'DEFEAT… K.O!'}
                </div>

                {gameMode === 'ai' ? (
                  <div className="mt-2 space-y-3">
                    {lastOutcome.winner === 'p1' ? (
                      <>
                        <p className="text-sm sm:text-base font-bold text-slate-200">
                          <span className="text-amber-300 font-black">{streak}연승 달성!</span>{' '}
                          현재 전투력 <span className="text-cyan-300 font-black">{currentBattlePower.toLocaleString()}</span>
                          {recordSubmitted && (
                            <span className="ml-2 text-xs text-emerald-300 font-black">✓ 랭킹 자동 등록됨</span>
                          )}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => startAiMatch(false)}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl border-[3px] border-black bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-black font-manga text-2xl shadow-comic transition-transform active:translate-y-0.5"
                          >
                            <Swords className="w-6 h-6" />
                            <span>다음 강적 도전! ({streak + 1}연승)</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-sm sm:text-base font-bold text-slate-200">
                          최종 기록:{' '}
                          <span className="text-amber-300 font-black">{streak}연승</span> · 전투력{' '}
                          <span className="text-cyan-300 font-black">{currentBattlePower.toLocaleString()}</span>
                        </p>
                        <div className="flex flex-wrap justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => startAiMatch(true)}
                            className="flex items-center gap-2 px-6 py-3 rounded-xl border-[3px] border-black bg-amber-400 hover:bg-amber-300 text-black font-manga text-xl shadow-comic transition-transform active:translate-y-0.5"
                          >
                            <RotateCcw className="w-5 h-5" />
                            <span>처음부터 다시 도전!</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openLeaderboard('ai')}
                            className="flex items-center gap-2 px-5 py-3 rounded-xl border-[3px] border-black bg-slate-800 hover:bg-slate-700 text-white font-manga text-xl shadow-comic"
                          >
                            <Trophy className="w-5 h-5 text-amber-400" />
                            <span>전체 랭킹 보기</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 space-y-3">
                    {recordSubmitted && myPvpSummary && (
                      <p className="text-xs sm:text-sm font-bold text-emerald-300">
                        ✓ 개인대전 전적 자동 기록됨 ·{' '}
                        <span className="text-white font-black">
                          {myPvpSummary.wins}승 {myPvpSummary.losses}패
                        </span>{' '}
                        (승률{' '}
                        <span className="text-fuchsia-300 font-black">
                          {formatWinRate(myPvpSummary.wins, myPvpSummary.losses)}
                        </span>
                        )
                      </p>
                    )}
                    <div className="flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        disabled={rematchRequested}
                        onClick={handleOnlineRematch}
                        className="flex items-center gap-2 px-7 py-3 rounded-xl border-[3px] border-black bg-gradient-to-r from-fuchsia-500 to-purple-600 hover:brightness-110 disabled:opacity-60 text-white font-manga text-2xl shadow-comic transition-transform active:translate-y-0.5"
                      >
                        <RotateCcw className={`w-5 h-5 ${rematchRequested ? 'animate-spin' : ''}`} />
                        <span>{rematchRequested ? '다음 라운드 준비 중…' : '바로 다시 한 판!'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openLeaderboard('pvp')}
                        className="flex items-center gap-2 px-5 py-3 rounded-xl border-[3px] border-black bg-slate-800 hover:bg-slate-700 text-white font-manga text-xl shadow-comic"
                      >
                        <Trophy className="w-5 h-5 text-fuchsia-400" />
                        <span>개인대전 랭킹</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* 6-Move Action Deck */
              <ActionDeck
                ki={p1Ki}
                selectedMove={selectedMove}
                disabled={deckDisabled}
                onSelect={handleSelectMove}
              />
            )}

            {/* Online Quick Emote Bar */}
            {gameMode === 'online' && onlineStatus === 'connected' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="shrink-0 flex items-center gap-1 text-[11px] font-black text-slate-400 mr-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  도발:
                </span>
                {QUICK_EMOTES.map((emote) => (
                  <button
                    key={emote}
                    type="button"
                    onClick={() => handleSendEmote(emote)}
                    className="shrink-0 px-2.5 py-1 rounded-full border-2 border-black bg-slate-800 hover:bg-fuchsia-600 text-xs font-bold text-white shadow-comic-sm transition-colors"
                  >
                    {emote}
                  </button>
                ))}
              </div>
            )}

            {/* Recent Turn History Strip */}
            {turnHistory.length > 0 && (
              <div className="rounded-xl border-2 border-black bg-slate-900/90 px-3 py-2">
                <div className="flex items-center gap-2 overflow-x-auto text-[11px] font-bold">
                  <span className="shrink-0 text-slate-400 font-black">최근 기록:</span>
                  {turnHistory.slice(-5).map((h) => (
                    <div
                      key={h.turn}
                      className="shrink-0 px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-200"
                    >
                      <span className="text-amber-400 mr-1">T{h.turn}</span>
                      <span>{getMoveLabel(h.p1Move)}</span>
                      <span className="mx-1 text-slate-500">vs</span>
                      <span className="text-fuchsia-300">{getMoveLabel(h.p2Move)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        aiEntries={aiLeaderboard}
        pvpEntries={pvpLeaderboard}
        activeTab={leaderboardTab}
        onTabChange={setLeaderboardTab}
        loading={leaderboardLoading}
        onRefresh={refreshLeaderboard}
      />
    </div>
  );
}

export default App;
