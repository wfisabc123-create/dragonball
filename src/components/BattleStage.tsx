import React from 'react';
import {
  MAX_KI,
  MOVES,
  type FighterProfile,
  type MoveId,
  type TurnOutcome,
  type TurnPhase,
} from '../game/types';
import { FighterSVG, type FighterPose } from './FighterSVG';
import { Flame, ShieldAlert, Sparkles, Zap } from 'lucide-react';

interface BattleStageProps {
  p1Profile: FighterProfile;
  p2Profile: FighterProfile;
  p1Name: string;
  p2Name: string;
  p1Ki: number;
  p2Ki: number;
  phase: TurnPhase;
  beatProgress: number; // 0..100 for rhythm countdown
  rhythmMode: boolean;
  selectedMove: MoveId | null;
  peerLocked: boolean;
  lastOutcome: TurnOutcome | null;
  turnNumber: number;
  isOnline: boolean;
  p1Score?: number;
  p2Score?: number;
  streak?: number;
  battlePower?: number;
  opponentEmote?: string | null;
}

const KiMeter: React.FC<{ ki: number; align: 'left' | 'right' }> = ({ ki, align }) => {
  const isSpiritReady = ki >= 3;
  return (
    <div className={`flex flex-col gap-1 ${align === 'right' ? 'items-end' : 'items-start'}`}>
      <div className={`flex items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
        {Array.from({ length: MAX_KI }).map((_, idx) => {
          const filled = idx < ki;
          const isUltimateSlot = idx === 2;
          return (
            <div
              key={idx}
              className={`relative w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 border-black transition-all duration-200 flex items-center justify-center ${
                filled
                  ? isSpiritReady
                    ? 'bg-gradient-to-br from-sky-200 via-cyan-400 to-blue-600 shadow-[0_0_12px_rgba(56,189,248,0.9)] scale-110'
                    : 'bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_10px_rgba(251,191,36,0.8)] scale-105'
                  : 'bg-slate-900/90 border-slate-700'
              }`}
            >
              {filled ? (
                <span className="text-[9px] font-black text-red-700 drop-shadow-none leading-none">★</span>
              ) : isUltimateSlot ? (
                <span className="text-[8px] font-bold text-slate-600 leading-none">3</span>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5 text-[11px] font-bold">
        <span className={isSpiritReady ? 'text-sky-300 animate-pulse' : 'text-amber-300'}>
          기 {ki}/{MAX_KI}
        </span>
        {isSpiritReady && (
          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400 text-sky-200 text-[10px] font-black">
            원기옥 ON!
          </span>
        )}
      </div>
    </div>
  );
};

export const BattleStage: React.FC<BattleStageProps> = ({
  p1Profile,
  p2Profile,
  p1Name,
  p2Name,
  p1Ki,
  p2Ki,
  phase,
  beatProgress,
  rhythmMode,
  selectedMove,
  peerLocked,
  lastOutcome,
  turnNumber,
  isOnline,
  p1Score = 0,
  p2Score = 0,
  streak = 0,
  battlePower = 0,
  opponentEmote,
}) => {
  const isResolving = phase === 'resolving' || phase === 'round_over';
  const showOutcome = isResolving && lastOutcome !== null;

  // Determine poses
  let p1Pose: FighterPose = 'idle';
  let p2Pose: FighterPose = 'idle';

  if (showOutcome && lastOutcome) {
    if (phase === 'round_over' && lastOutcome.winner) {
      p1Pose = lastOutcome.winner === 'p1' ? 'victory' : 'ko';
      p2Pose = lastOutcome.winner === 'p2' ? 'victory' : 'ko';
    } else {
      p1Pose = lastOutcome.winner === 'p2' ? 'ko' : lastOutcome.p1Move;
      p2Pose = lastOutcome.winner === 'p1' ? 'ko' : lastOutcome.p2Move;
    }
  }

  const shakeClass =
    showOutcome && lastOutcome?.shakeLevel === 'lg'
      ? 'animate-shake-lg'
      : showOutcome && lastOutcome?.shakeLevel === 'sm'
      ? 'animate-shake-sm'
      : '';

  const isBeatActive = phase === 'beat1' || phase === 'beat2' || phase === 'beat3';
  const beatText =
    phase === 'beat1'
      ? '으—! (짝!)'
      : phase === 'beat2'
      ? '쌰!! (짝!)'
      : phase === 'beat3'
      ? '결정!!'
      : phase === 'waiting_peer'
      ? '상대 대기 중…'
      : '';

  const isIntenseAction =
    showOutcome &&
    lastOutcome &&
    (lastOutcome.effect.startsWith('ko') ||
      lastOutcome.effect === 'clash_wave' ||
      lastOutcome.effect === 'clash_spirit' ||
      lastOutcome.effect === 'dodged_ultimate');

  // Beam & clash overlay calculation
  const p1Attacking =
    showOutcome &&
    lastOutcome &&
    (lastOutcome.p1Move === 'pa' || lastOutcome.p1Move === 'wave' || lastOutcome.p1Move === 'spirit');
  const p2Attacking =
    showOutcome &&
    lastOutcome &&
    (lastOutcome.p2Move === 'pa' || lastOutcome.p2Move === 'wave' || lastOutcome.p2Move === 'spirit');

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border-4 border-black bg-gradient-to-b from-[#0d1430] via-[#131b3d] to-[#0a0f22] shadow-comic-lg ${shakeClass}`}
    >
      {/* Background comic halftone & horizon */}
      <div className="pointer-events-none absolute inset-0 bg-halftone opacity-70" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-amber-950/50 via-slate-900/40 to-transparent border-t-2 border-amber-500/20" />

      {/* Manga Radial Speedlines on intense clash/KO */}
      {isIntenseAction && (
        <div
          className={`pointer-events-none absolute inset-0 ${
            lastOutcome?.winner === 'p2'
              ? 'manga-speedlines-crimson'
              : lastOutcome?.effect.includes('spirit')
              ? 'manga-speedlines'
              : 'manga-speedlines-gold'
          } animate-pulse`}
        />
      )}

      {/* Top HUD Bar */}
      <div className="relative z-20 grid grid-cols-3 items-start gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        {/* Player 1 HUD */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-black border-2 border-black font-black text-xs sm:text-sm shadow-comic-sm">
              {p1Name}
            </span>
            {selectedMove && !showOutcome && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-black border border-black text-[10px] font-black animate-bounce">
                선택 완료!
              </span>
            )}
          </div>
          <KiMeter ki={p1Ki} align="left" />
        </div>

        {/* Center Match Info */}
        <div className="flex flex-col items-center justify-center text-center">
          <div className="px-3 py-0.5 rounded-full bg-black/80 border-2 border-amber-400/70 text-[11px] sm:text-xs font-black tracking-wider text-amber-300">
            TURN {turnNumber}
          </div>
          {isOnline ? (
            <div className="mt-1 flex items-center gap-2 font-manga text-xl sm:text-2xl tracking-wider text-stroke-sm">
              <span className="text-amber-400">{p1Score}</span>
              <span className="text-slate-400 text-sm">VS</span>
              <span className="text-fuchsia-400">{p2Score}</span>
            </div>
          ) : (
            <div className="mt-1 flex flex-col items-center">
              <div className="flex items-center gap-1 text-amber-400 font-black text-xs sm:text-sm">
                <Flame className="w-4 h-4 fill-amber-400" />
                <span>{streak}연승 도전</span>
              </div>
              <span className="text-[10px] text-slate-300 font-bold">
                전투력 {battlePower.toLocaleString()}
              </span>
            </div>
          )}
        </div>

        {/* Player 2 HUD */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {peerLocked && !showOutcome && (
              <span className="px-1.5 py-0.5 rounded bg-fuchsia-400 text-black border border-black text-[10px] font-black animate-pulse">
                준비 완료!
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-fuchsia-500 text-white border-2 border-black font-black text-xs sm:text-sm shadow-comic-sm">
              {p2Name}
            </span>
          </div>
          <KiMeter ki={p2Ki} align="right" />
        </div>
      </div>

      {/* Center Arena Stage */}
      <div className="relative z-10 flex items-end justify-between px-3 sm:px-10 pt-8 pb-4 min-h-[215px] sm:min-h-[255px]">
        {/* Left Fighter (Player 1) */}
        <div className="relative flex flex-col items-center">
          {/* Selected Move Preview Pill while choosing */}
          {selectedMove && !showOutcome && (
            <div className="mb-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-black border-2 border-black text-xs font-black shadow-comic-sm animate-beat-pop">
              {MOVES[selectedMove].name} LOCK!
            </div>
          )}
          {/* Revealed Move Pill on clash */}
          {showOutcome && lastOutcome && (
            <div className="mb-1 px-2.5 py-0.5 rounded-full bg-white text-black border-2 border-black text-xs font-black shadow-comic-sm animate-impact-pop">
              {lastOutcome.p1Move === 'timeout' ? '방심!' : MOVES[lastOutcome.p1Move].name}
            </div>
          )}
          <FighterSVG
            profile={p1Profile}
            pose={p1Pose}
            ki={p1Ki}
            facing="right"
            beatPulse={isBeatActive}
          />
        </div>

        {/* Center Beam / VFX / Beat Prompt */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4">
          {/* Rhythm Beat Callout */}
          {isBeatActive && (
            <div key={phase} className="flex flex-col items-center animate-beat-pop">
              <div
                className={`font-manga text-3xl sm:text-5xl tracking-wider text-stroke ${
                  phase === 'beat3'
                    ? 'text-rose-400 scale-110'
                    : phase === 'beat2'
                    ? 'text-amber-300'
                    : 'text-white'
                }`}
              >
                {beatText}
              </div>
              {rhythmMode && (
                <div className="mt-2 w-36 sm:w-48 h-2.5 rounded-full bg-black/80 border-2 border-white/30 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      beatProgress > 70
                        ? 'bg-gradient-to-r from-rose-500 to-red-400'
                        : 'bg-gradient-to-r from-amber-400 to-yellow-300'
                    }`}
                    style={{ width: `${Math.max(0, 100 - beatProgress)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Free Turn Prompt (Rhythm OFF) */}
          {phase === 'ready' && !rhythmMode && (
            <div className="px-4 py-1.5 rounded-xl bg-black/70 border-2 border-amber-400/80 text-amber-200 font-black text-sm sm:text-base shadow-comic-sm">
              아래에서 기술을 선택하세요!
            </div>
          )}

          {/* Waiting for Online Peer */}
          {phase === 'waiting_peer' && (
            <div className="px-4 py-2 rounded-xl bg-fuchsia-950/90 border-2 border-fuchsia-400 text-fuchsia-200 font-black text-sm sm:text-base shadow-comic-sm animate-pulse">
              상대방의 선택을 기다리는 중…
            </div>
          )}

          {/* Beam / Attack Visual Effects on Clash */}
          {showOutcome && lastOutcome && (
            <>
              {/* P1 Beam Shooting Right */}
              {p1Attacking && (
                <div
                  className={`absolute left-[24%] top-[52%] -translate-y-1/2 animate-beam-right ${
                    p2Attacking && lastOutcome.winner === null
                      ? 'w-[26%]'
                      : 'w-[52%]'
                  }`}
                >
                  {lastOutcome.p1Move === 'wave' && (
                    <div className="h-8 sm:h-11 rounded-r-full bg-gradient-to-r from-white via-cyan-300 to-blue-500 shadow-[0_0_28px_rgba(34,211,238,0.95)] border-y-2 border-white" />
                  )}
                  {lastOutcome.p1Move === 'pa' && (
                    <div className="h-4 sm:h-5 rounded-full bg-gradient-to-r from-yellow-200 via-rose-400 to-red-500 shadow-[0_0_18px_rgba(251,113,133,0.9)]" />
                  )}
                  {lastOutcome.p1Move === 'spirit' && (
                    <div className="h-14 sm:h-20 rounded-full bg-gradient-to-r from-white via-sky-300 to-blue-600 shadow-[0_0_45px_rgba(56,189,248,1)] border-2 border-white" />
                  )}
                </div>
              )}

              {/* P2 Beam Shooting Left */}
              {p2Attacking && (
                <div
                  className={`absolute right-[24%] top-[52%] -translate-y-1/2 animate-beam-left ${
                    p1Attacking && lastOutcome.winner === null
                      ? 'w-[26%]'
                      : 'w-[52%]'
                  }`}
                >
                  {lastOutcome.p2Move === 'wave' && (
                    <div className="h-8 sm:h-11 rounded-l-full bg-gradient-to-l from-white via-fuchsia-300 to-purple-600 shadow-[0_0_28px_rgba(232,121,249,0.95)] border-y-2 border-white" />
                  )}
                  {lastOutcome.p2Move === 'pa' && (
                    <div className="h-4 sm:h-5 rounded-full bg-gradient-to-l from-yellow-200 via-fuchsia-400 to-purple-600 shadow-[0_0_18px_rgba(217,70,239,0.9)]" />
                  )}
                  {lastOutcome.p2Move === 'spirit' && (
                    <div className="h-14 sm:h-20 rounded-full bg-gradient-to-l from-white via-sky-300 to-indigo-600 shadow-[0_0_45px_rgba(56,189,248,1)] border-2 border-white" />
                  )}
                </div>
              )}

              {/* Center Clash Explosion */}
              {(lastOutcome.effect === 'clash_pa' ||
                lastOutcome.effect === 'clash_wave' ||
                lastOutcome.effect === 'clash_spirit') && (
                <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-white shadow-[0_0_50px_#fff,0_0_80px_#38bdf8] animate-ping opacity-80" />
              )}

              {/* Manga Onomatopoeia Callout */}
              <div
                key={`ono-${lastOutcome.turn}`}
                className="relative z-30 -mt-12 flex flex-col items-center animate-impact-pop"
              >
                <div
                  className={`font-manga text-3xl sm:text-5xl tracking-wider text-stroke-lg -rotate-3 ${
                    lastOutcome.effect === 'ko_guard_break' || lastOutcome.effect === 'ko_spirit'
                      ? 'text-sky-300'
                      : lastOutcome.effect === 'dodged_ultimate'
                      ? 'text-fuchsia-300'
                      : lastOutcome.winner === 'p1'
                      ? 'text-amber-300'
                      : lastOutcome.winner === 'p2'
                      ? 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {lastOutcome.onomatopoeia}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Fighter (Player 2 / AI) */}
        <div className="relative flex flex-col items-center">
          {/* Opponent Emote Speech Bubble */}
          {opponentEmote && (
            <div className="absolute -top-9 right-0 z-30 whitespace-nowrap px-3 py-1 rounded-xl rounded-br-none bg-white text-black border-2 border-black text-xs font-black shadow-comic-sm animate-beat-pop">
              {opponentEmote}
            </div>
          )}
          {showOutcome && lastOutcome && (
            <div className="mb-1 px-2.5 py-0.5 rounded-full bg-white text-black border-2 border-black text-xs font-black shadow-comic-sm animate-impact-pop">
              {lastOutcome.p2Move === 'timeout' ? '방심!' : MOVES[lastOutcome.p2Move].name}
            </div>
          )}
          <FighterSVG
            profile={p2Profile}
            pose={p2Pose}
            ki={p2Ki}
            facing="left"
            beatPulse={isBeatActive}
          />
        </div>
      </div>

      {/* Bottom Outcome Ticker Banner */}
      <div className="relative z-20 border-t-4 border-black bg-black/85 px-4 py-2.5 min-h-[60px] flex items-center justify-center text-center">
        {showOutcome && lastOutcome ? (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5 font-black text-sm sm:text-base text-amber-300">
              {lastOutcome.effect === 'ko_guard_break' && <ShieldAlert className="w-4 h-4 text-sky-400" />}
              {lastOutcome.effect === 'dodged_ultimate' && <Sparkles className="w-4 h-4 text-fuchsia-400" />}
              {lastOutcome.effect.startsWith('clash') && <Zap className="w-4 h-4 text-cyan-300" />}
              <span>{lastOutcome.headline}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 font-medium">{lastOutcome.subline}</p>
          </div>
        ) : (
          <div className="text-xs sm:text-sm text-slate-300 font-semibold">
            {p2Ki >= 3 ? (
              <span className="text-rose-400 font-black animate-pulse">
                ⚠ 경고! {p2Name}의 기가 3개 이상입니다! 막기는 뚫립니다 — 순간이동(1기)으로 회피하세요!
              </span>
            ) : p1Ki >= 3 ? (
              <span className="text-sky-300 font-black">
                ⚡ 원기옥(3기) 발동 가능! 상대의 막기마저 산산조각 냅니다!
              </span>
            ) : (
              <span>
                {rhythmMode
                  ? '박자("으—! 쌰! 결정!")가 끝나기 전에 기술을 선택하세요! 단축키 1~6 지원'
                  : '여유 턴제 모드 — 심리전을 읽고 원하는 기술을 클릭하거나 키보드 1~6을 누르세요!'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
