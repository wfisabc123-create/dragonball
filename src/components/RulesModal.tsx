import React from 'react';
import { MOVE_ORDER, MOVES } from '../game/types';
import { X, Flame, ShieldAlert, Sparkles } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl border-4 border-black bg-[#10172d] text-white shadow-comic-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-4 border-black bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-3 text-black">
          <div className="flex items-center gap-2">
            <Flame className="w-6 h-6 fill-black" />
            <h2 className="font-manga text-2xl tracking-wide">드래곤볼 6종 기술 가이드</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black text-white hover:bg-slate-800"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Core Flow */}
          <div className="rounded-xl border-2 border-amber-400/50 bg-amber-500/10 p-3.5 text-xs sm:text-sm leading-relaxed">
            <p className="font-black text-amber-300 mb-1">⚡ 핵심 규칙 (단판 원샷 KO 심리전!)</p>
            <p className="text-slate-200">
              매 턴 <strong>"으—! 쌰! 결정!"</strong> 박자에 맞춰 동시에 1가지 기술을 냅니다.
              상대의 공격을 막거나 피하지 못하면 <strong>그 즉시 KO 패배!</strong> 기를 모으고 상대의 수를 읽어 승부하세요.
            </p>
          </div>

          {/* 6 Moves Table */}
          <div className="space-y-2">
            {MOVE_ORDER.map((id) => {
              const m = MOVES[id];
              return (
                <div
                  key={id}
                  className="flex items-start gap-3 rounded-xl border-2 border-black bg-slate-900/90 p-3 shadow-comic-sm"
                >
                  <div
                    className={`shrink-0 w-16 text-center rounded-lg border-2 border-black bg-gradient-to-br ${m.bgGradient} py-1.5 px-1`}
                  >
                    <div className="font-manga text-sm text-white text-stroke-sm">{m.shortName}</div>
                    <div className="text-[10px] font-black text-black bg-white/90 rounded px-1 mt-0.5 inline-block">
                      {m.badgeText}
                    </div>
                  </div>
                  <div className="text-xs sm:text-sm">
                    <div className="font-black text-white flex items-center gap-1.5">
                      <span>{m.name}</span>
                      <span className="text-[11px] font-bold text-slate-400">
                        (단축키 {m.hotkey} / {m.altHotkey})
                      </span>
                    </div>
                    <p className="text-slate-300 mt-0.5 leading-snug">{m.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Key Matchup Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border-2 border-sky-400/50 bg-sky-500/10 p-3">
              <div className="flex items-center gap-1.5 font-black text-sky-300 mb-1">
                <ShieldAlert className="w-4 h-4" />
                <span>원기옥(3기) = 방어 관통!</span>
              </div>
              <p className="text-slate-300">
                막기만 계속하면 상대가 기 3개를 모아 <strong>원기옥</strong>으로 방어를 부숴버립니다!
              </p>
            </div>
            <div className="rounded-xl border-2 border-fuchsia-400/50 bg-fuchsia-500/10 p-3">
              <div className="flex items-center gap-1.5 font-black text-fuchsia-300 mb-1">
                <Sparkles className="w-4 h-4" />
                <span>순간이동(1기) = 최강 카운터!</span>
              </div>
              <p className="text-slate-300">
                상대가 원기옥을 쓸 때 <strong>순간이동</strong>으로 피하면 상대는 기 3개 소진, 나는 기 1개만 소모!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl border-[3px] border-black bg-amber-400 hover:bg-amber-300 text-black font-manga text-xl shadow-comic transition-transform active:translate-y-0.5"
          >
            이해했어! 배틀하러 가기
          </button>
        </div>
      </div>
    </div>
  );
};
