import React, { useState } from 'react';
import { PLAYABLE_FIGHTERS, type FighterProfile } from '../game/types';
import { FighterSVG } from './FighterSVG';
import { Check, Flame, Shield, Sparkles } from 'lucide-react';

interface CharacterSelectorProps {
  selectedId: string;
  onSelect: (fighter: FighterProfile) => void;
  compact?: boolean;
}

const HERO_FIGHTERS = PLAYABLE_FIGHTERS.filter((f) => f.faction !== 'villain');
const VILLAIN_FIGHTERS = PLAYABLE_FIGHTERS.filter((f) => f.faction === 'villain');

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  selectedId,
  onSelect,
  compact = false,
}) => {
  const activeFighter =
    PLAYABLE_FIGHTERS.find((f) => f.id === selectedId) || PLAYABLE_FIGHTERS[0];
  const [compactTab, setCompactTab] = useState<'hero' | 'villain'>(() =>
    activeFighter.faction === 'villain' ? 'villain' : 'hero'
  );

  if (compact) {
    const visibleList = compactTab === 'hero' ? HERO_FIGHTERS : VILLAIN_FIGHTERS;
    return (
      <div className="rounded-xl border-2 border-black bg-slate-900/90 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-black text-amber-300 flex items-center gap-1 shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
            <span>내 캐릭터:</span>
            <span className="text-white">{activeFighter.name}</span>
          </span>
          <div className="flex items-center gap-1 bg-black/60 p-0.5 rounded-lg border border-slate-700">
            <button
              type="button"
              onClick={() => setCompactTab('hero')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-black transition-colors ${
                compactTab === 'hero'
                  ? 'bg-amber-400 text-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Z전사 (5)
            </button>
            <button
              type="button"
              onClick={() => setCompactTab('villain')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-black transition-colors ${
                compactTab === 'villain'
                  ? 'bg-fuchsia-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              빌런 (5)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {visibleList.map((fighter) => {
            const isSelected = fighter.id === selectedId;
            const isVillain = fighter.faction === 'villain';
            return (
              <button
                key={fighter.id}
                type="button"
                onClick={() => onSelect(fighter)}
                className={`relative flex flex-col items-center rounded-xl border-2 px-1 py-1.5 transition-all ${
                  isSelected
                    ? isVillain
                      ? 'border-fuchsia-400 bg-fuchsia-500/20 shadow-comic-sm -translate-y-0.5'
                      : 'border-amber-400 bg-amber-400/20 shadow-comic-sm -translate-y-0.5'
                    : 'border-slate-700 bg-slate-950/70 hover:border-slate-500'
                }`}
              >
                <div className="h-12 flex items-center justify-center overflow-visible">
                  <FighterSVG
                    profile={fighter}
                    pose={isSelected ? 'charge' : 'idle'}
                    ki={isSelected ? 1 : 0}
                    facing="right"
                    sizeClassName="w-11 h-12"
                  />
                </div>
                <span
                  className={`mt-0.5 text-[10px] sm:text-[11px] font-black truncate max-w-full ${
                    isSelected
                      ? isVillain
                        ? 'text-fuchsia-300'
                        : 'text-amber-300'
                      : 'text-slate-300'
                  }`}
                >
                  {fighter.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const renderRosterGrid = (fighters: FighterProfile[], isVillainGroup: boolean) => (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
      {fighters.map((fighter) => {
        const isSelected = fighter.id === selectedId;
        return (
          <button
            key={fighter.id}
            type="button"
            onClick={() => onSelect(fighter)}
            className={`group relative flex flex-col items-center rounded-2xl border-[3px] p-2.5 transition-all active:translate-y-0.5 ${
              isSelected
                ? isVillainGroup
                  ? 'border-fuchsia-400 bg-gradient-to-b from-fuchsia-600/30 via-purple-950/90 to-slate-950 shadow-comic -translate-y-1'
                  : 'border-amber-400 bg-gradient-to-b from-amber-500/25 via-indigo-950/90 to-slate-950 shadow-comic -translate-y-1'
                : 'border-black bg-slate-900/90 hover:bg-slate-800/90 hover:border-slate-600 shadow-comic-sm'
            }`}
          >
            {isSelected && (
              <div
                className={`absolute -top-2 -right-2 w-6 h-6 rounded-full border-2 border-black flex items-center justify-center shadow-comic-sm ${
                  isVillainGroup ? 'bg-fuchsia-400 text-black' : 'bg-amber-400 text-black'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            )}

            <div className="h-20 sm:h-24 flex items-center justify-center overflow-visible">
              <FighterSVG
                profile={fighter}
                pose={isSelected ? 'charge' : 'idle'}
                ki={isSelected ? 1 : 0}
                facing="right"
                sizeClassName="w-[72px] h-[80px] sm:w-[82px] sm:h-[90px]"
              />
            </div>

            <div className="mt-1 text-center w-full">
              <div
                className={`font-manga text-base sm:text-lg leading-tight truncate ${
                  isSelected
                    ? isVillainGroup
                      ? 'text-fuchsia-300'
                      : 'text-amber-300'
                    : 'text-white'
                }`}
              >
                {fighter.name}
              </div>
              <div className="text-[10px] font-bold text-slate-400 truncate">
                {fighter.title}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="rounded-2xl border-[3px] border-black bg-[#10172d] p-4 sm:p-5 shadow-comic space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-manga text-xl sm:text-2xl text-amber-300 tracking-wide">
            ⚡ 출전 전사 선택
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/60 text-amber-200 text-[11px] font-black">
            총 {PLAYABLE_FIGHTERS.length}명
          </span>
        </div>
        <div className="text-xs font-bold text-slate-300 italic">
          "{activeFighter.quote}"
        </div>
      </div>

      {/* Z-Fighters Row */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
          <Shield className="w-3.5 h-3.5" />
          <span>Z전사 라인업</span>
        </div>
        {renderRosterGrid(HERO_FIGHTERS, false)}
      </div>

      {/* Villains Row */}
      <div className="space-y-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5 text-xs font-black text-fuchsia-300">
          <Flame className="w-3.5 h-3.5" />
          <span>강적 빌런 라인업</span>
        </div>
        {renderRosterGrid(VILLAIN_FIGHTERS, true)}
      </div>
    </div>
  );
};
