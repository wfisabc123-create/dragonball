import React from 'react';
import { MOVE_ORDER, MOVES, type MoveId } from '../game/types';
import { canAffordMove } from '../game/engine';
import { Flame, Shield, Sparkles, Zap, Orbit, Crosshair } from 'lucide-react';

interface ActionDeckProps {
  ki: number;
  selectedMove: MoveId | null;
  disabled: boolean;
  onSelect: (move: MoveId) => void;
}

const MOVE_ICONS: Record<MoveId, React.ReactNode> = {
  charge: <Flame className="w-5 h-5 sm:w-6 sm:h-6" />,
  guard: <Shield className="w-5 h-5 sm:w-6 sm:h-6" />,
  teleport: <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />,
  pa: <Crosshair className="w-5 h-5 sm:w-6 sm:h-6" />,
  wave: <Zap className="w-5 h-5 sm:w-6 sm:h-6" />,
  spirit: <Orbit className="w-5 h-5 sm:w-6 sm:h-6" />,
};

export const ActionDeck: React.FC<ActionDeckProps> = ({
  ki,
  selectedMove,
  disabled,
  onSelect,
}) => {
  return (
    <div className="w-full">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {MOVE_ORDER.map((id) => {
          const move = MOVES[id];
          const affordable = canAffordMove(ki, id);
          const isSelected = selectedMove === id;
          const isLockedOut = disabled || !affordable;
          const isUltimateReady = id === 'spirit' && affordable && !disabled;

          return (
            <button
              key={id}
              type="button"
              disabled={isLockedOut}
              onClick={() => onSelect(id)}
              className={`group relative flex flex-col justify-between rounded-xl border-[3px] border-black p-2.5 sm:p-3.5 text-left transition-all duration-150 select-none ${
                isSelected
                  ? `bg-gradient-to-br ${move.bgGradient} text-white -translate-y-1 shadow-[0_0_0_3px_#fff,5px_5px_0_#000] scale-[1.02]`
                  : affordable && !disabled
                  ? `bg-gradient-to-br ${move.bgGradient} text-white shadow-comic hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:shadow-comic-sm`
                  : 'bg-slate-800/80 text-slate-500 border-slate-900 opacity-50 cursor-not-allowed'
              } ${isUltimateReady && !isSelected ? 'ring-2 ring-sky-300 shadow-glow-spirit' : ''}`}
            >
              {/* Top row: Icon + Ki Cost Badge */}
              <div className="flex items-center justify-between gap-1">
                <div
                  className={`p-1.5 rounded-lg border-2 border-black ${
                    affordable ? 'bg-black/30 text-white' : 'bg-black/40 text-slate-500'
                  }`}
                >
                  {MOVE_ICONS[id]}
                </div>
                <div className="flex items-center gap-1">
                  <span
                    className={`px-1.5 py-0.5 rounded-md border-2 border-black text-[10px] sm:text-xs font-black ${
                      id === 'charge'
                        ? 'bg-yellow-300 text-black'
                        : move.cost === 0
                        ? 'bg-emerald-200 text-black'
                        : affordable
                        ? 'bg-black/75 text-amber-300'
                        : 'bg-black/60 text-slate-500'
                    }`}
                  >
                    {move.badgeText}
                  </span>
                </div>
              </div>

              {/* Middle: Move Name */}
              <div className="mt-2">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="font-manga text-base sm:text-xl tracking-wide text-stroke-sm leading-tight">
                    {move.name}
                  </span>
                  <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-black/50 text-[10px] font-bold text-white/80">
                    {move.hotkey}
                  </span>
                </div>
                <p
                  className={`mt-0.5 text-[10px] sm:text-xs font-bold leading-snug line-clamp-2 ${
                    affordable ? 'text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]' : 'text-slate-500'
                  }`}
                >
                  {move.tagline}
                </p>
              </div>

              {/* Selected Ribbon */}
              {isSelected && (
                <div className="absolute -top-2.5 right-2 px-2 py-0.5 rounded-full bg-yellow-300 text-black border-2 border-black text-[10px] font-black shadow-comic-sm">
                  선택됨!
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
