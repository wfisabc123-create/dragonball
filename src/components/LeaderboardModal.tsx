import React from 'react';
import type { LeaderboardEntry, PvpLeaderboardEntry } from '../game/types';
import { formatWinRate, getOrCreateUserId } from '../game/rankingClient';
import { Trophy, X, RefreshCw, Flame, Music, Swords } from 'lucide-react';

export type LeaderboardTab = 'ai' | 'pvp';

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  aiEntries: LeaderboardEntry[];
  pvpEntries: PvpLeaderboardEntry[];
  activeTab: LeaderboardTab;
  onTabChange: (tab: LeaderboardTab) => void;
  loading: boolean;
  onRefresh: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  onClose,
  aiEntries,
  pvpEntries,
  activeTab,
  onTabChange,
  loading,
  onRefresh,
}) => {
  if (!open) return null;
  const myId = getOrCreateUserId();

  const getMedalStyle = (rank: number) =>
    rank === 1
      ? 'bg-yellow-400 text-black border-black'
      : rank === 2
      ? 'bg-slate-200 text-black border-black'
      : rank === 3
      ? 'bg-amber-600 text-white border-black'
      : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[86vh] flex flex-col overflow-hidden rounded-2xl border-4 border-black bg-[#10172d] text-white shadow-comic-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-4 border-black bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-500 px-4 py-3 text-black">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 fill-black" />
            <h2 className="font-manga text-2xl tracking-wide">천하제일 무술대회 랭킹</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-black"
              title="새로고침"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-black text-white hover:bg-slate-800"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2-Category Tabs */}
        <div className="grid grid-cols-2 gap-2 p-3 pb-0 bg-[#0c1226]">
          <button
            type="button"
            onClick={() => onTabChange('ai')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border-2 font-black text-xs sm:text-sm transition-all ${
              activeTab === 'ai'
                ? 'border-amber-400 bg-amber-400/20 text-amber-300 shadow-comic-sm'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>AI 최다연승</span>
            <span className="px-1.5 py-0.5 rounded-md bg-black/50 text-[10px]">
              {aiEntries.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('pvp')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border-2 font-black text-xs sm:text-sm transition-all ${
              activeTab === 'pvp'
                ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-300 shadow-comic-sm'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>개인대전 승률</span>
            <span className="px-1.5 py-0.5 rounded-md bg-black/50 text-[10px]">
              {pvpEntries.length}
            </span>
          </button>
        </div>

        {/* Criteria Sub-banner */}
        <div className="px-4 pt-2.5 pb-1 text-[11px] font-semibold text-slate-400 text-center bg-[#0c1226] border-b border-slate-800/80">
          {activeTab === 'ai'
            ? 'AI 연승 챌린지 최다 연승 순위 (동점 시 전투력 우선)'
            : '1:1 온라인 개인대전 승률 순위 (동일 승률 시 다승 우선 · 완료 라운드 자동 집계)'}
        </div>

        {/* Ranking List */}
        <div className="overflow-y-auto p-4 space-y-2">
          {activeTab === 'ai' ? (
            aiEntries.length === 0 ? (
              <div className="py-12 text-center text-slate-400 font-bold text-sm">
                아직 등록된 AI 연승 기록이 없습니다.
                <br />
                첫 번째 챔피언이 되어보세요!
              </div>
            ) : (
              aiEntries.map((item, index) => {
                const rank = index + 1;
                const isMe = item.id === myId;
                return (
                  <div
                    key={`${item.id}-${index}`}
                    className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 transition-colors ${
                      isMe
                        ? 'border-amber-400 bg-amber-500/15 shadow-comic-sm'
                        : 'border-black bg-slate-900/90'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`shrink-0 w-8 h-8 rounded-lg border-2 font-manga text-base flex items-center justify-center ${getMedalStyle(rank)}`}
                      >
                        {rank}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm sm:text-base truncate">
                            {item.nickname}
                          </span>
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black">
                              ME
                            </span>
                          )}
                          {item.rhythmMode && (
                            <span
                              title="박자 모드 1.25x 보너스"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-300 text-[10px] font-bold"
                            >
                              <Music className="w-2.5 h-2.5" />
                              박자
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-semibold">
                          전투력 {item.battlePower.toLocaleString()} · {item.date || '최근'}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 border border-amber-500/50 text-amber-300 font-manga text-lg">
                      <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span>{item.maxStreak}연승</span>
                    </div>
                  </div>
                );
              })
            )
          ) : pvpEntries.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm">
              아직 등록된 개인대전 전적이 없습니다.
              <br />
              친구와 1:1 온라인 대전을 펼쳐 첫 승률을 기록해보세요!
            </div>
          ) : (
            pvpEntries.map((item, index) => {
              const rank = index + 1;
              const isMe = item.id === myId;
              const total = item.wins + item.losses;
              const winRateStr = formatWinRate(item.wins, item.losses);
              return (
                <div
                  key={`${item.id}-${index}`}
                  className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 transition-colors ${
                    isMe
                      ? 'border-fuchsia-400 bg-fuchsia-500/15 shadow-comic-sm'
                      : 'border-black bg-slate-900/90'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`shrink-0 w-8 h-8 rounded-lg border-2 font-manga text-base flex items-center justify-center ${getMedalStyle(rank)}`}
                    >
                      {rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm sm:text-base truncate">
                          {item.nickname}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded bg-fuchsia-400 text-black text-[10px] font-black">
                            ME
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold flex items-center gap-1.5 flex-wrap">
                        <span className="text-emerald-300">{item.wins}승</span>
                        <span className="text-rose-300">{item.losses}패</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-400 font-semibold">
                          총 {total}전 ({item.date || '최근'})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end">
                    <div className="px-2.5 py-1 rounded-lg bg-black/70 border border-fuchsia-400/60 text-fuchsia-300 font-manga text-lg leading-none">
                      {winRateStr}
                    </div>
                    <span className="mt-0.5 text-[10px] font-black text-slate-300">
                      {item.wins}승 {item.losses}패
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
