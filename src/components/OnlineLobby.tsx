import React, { useState } from 'react';
import {
  Copy,
  Check,
  Users,
  ArrowLeft,
  Loader2,
  Link2,
  Swords,
  LogIn,
  Share2,
  RotateCcw,
} from 'lucide-react';
import { extractRoomCode, type OnlineStatus } from '../game/online';
import type { FighterProfile } from '../game/types';
import { CharacterSelector } from './CharacterSelector';

interface OnlineLobbyProps {
  status: OnlineStatus;
  statusMessage: string;
  roomCode: string;
  brokerIndex?: number;
  initialJoinCode?: string;
  rhythmMode: boolean;
  selectedFighterId: string;
  onSelectFighter: (fighter: FighterProfile) => void;
  onToggleRhythm: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  status,
  statusMessage,
  roomCode,
  brokerIndex = 0,
  initialJoinCode = '',
  rhythmMode,
  selectedFighterId,
  onSelectFighter,
  onToggleRhythm,
  onCreateRoom,
  onJoinRoom,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined' && roomCode
      ? `${window.location.origin}${window.location.pathname}?room=${roomCode}${
          brokerIndex > 0 ? `&b=${brokerIndex}` : ''
        }`
      : '';

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyText = async (text: string, which: 'link' | 'code') => {
    if (!text) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      // Fallback for iOS Safari / mobile WebViews / HTTP contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }

    if (which === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const shareInviteLink = async () => {
    if (!inviteUrl) return;
    if (canNativeShare) {
      try {
        await navigator.share({
          title: '드래곤볼: 기(氣) 배틀 1:1 초대',
          text: `방 코드 ${roomCode}로 1:1 드래곤볼 기 배틀 한 판 붙자!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or share failed -> fallback to copy
      }
    }
    await copyText(inviteUrl, 'link');
  };

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="rounded-2xl border-4 border-black bg-[#10172d] shadow-comic-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b-4 border-black bg-gradient-to-r from-fuchsia-600 to-purple-700 px-4 py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 text-white text-xs font-black border border-white/20"
          >
            <ArrowLeft className="w-4 h-4" />
            로비로
          </button>
          <div className="flex items-center gap-2 font-manga text-xl sm:text-2xl text-white text-stroke-sm">
            <Users className="w-5 h-5" />
            <span>친구 1:1 온라인 대전</span>
          </div>
          <div className="w-16" />
        </div>

        <div className="p-4 sm:p-5 space-y-4 sm:space-y-5">
          {/* Invite Link Auto-Join Notice */}
          {initialJoinCode && status === 'connecting' && (
            <div className="rounded-xl border-2 border-fuchsia-400 bg-fuchsia-500/15 p-3.5 text-center space-y-1">
              <div className="inline-flex items-center gap-2 text-fuchsia-200 font-black text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>초대 링크 방 #{initialJoinCode} 자동 연결 중…</span>
              </div>
              <p className="text-xs text-slate-300">
                호스트와 연결하고 있습니다. 잠시만 기다려주세요!
              </p>
            </div>
          )}

          {/* Compact Character Selector (also handy for invite-link guests!) */}
          <CharacterSelector
            selectedId={selectedFighterId}
            onSelect={onSelectFighter}
            compact
          />

          {/* Rhythm Mode Setting (Host controls room tempo) */}
          <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-black bg-slate-900/90 px-3.5 py-3">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white">방 룰 설정: 쎄쎄쎄 박자 모드</div>
              <div className="text-[11px] sm:text-xs text-slate-400">
                {rhythmMode
                  ? 'ON — "으—! 쌰! 결정!" 박자 안에 동시 선택!'
                  : 'OFF — 시간 제한 없이 양쪽 선택 완료 시 격돌!'}
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleRhythm}
              className={`shrink-0 px-3 py-1.5 rounded-lg border-2 border-black font-black text-xs shadow-comic-sm transition-colors ${
                rhythmMode ? 'bg-amber-400 text-black' : 'bg-slate-700 text-slate-200'
              }`}
            >
              {rhythmMode ? '박자 ON' : '여유 턴제'}
            </button>
          </div>

          {/* Connected Transition */}
          {status === 'connected' ? (
            <div className="rounded-2xl border-[3px] border-emerald-400 bg-emerald-500/15 p-6 text-center space-y-2">
              <div className="inline-flex items-center gap-2 text-emerald-300 font-manga text-2xl">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>대전 상대 연결 완료!</span>
              </div>
              <p className="text-xs text-slate-200 font-bold">곧 대결 화면으로 이동합니다…</p>
            </div>
          ) : status === 'waiting' && roomCode ? (
            /* Waiting as Host */
            <div className="rounded-2xl border-[3px] border-amber-400 bg-amber-500/10 p-5 text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400 text-amber-300 text-xs font-black">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>친구의 입장을 기다리는 중… (링크 전달 후 이 화면으로 돌아오세요!)</span>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-1">4자리 방 코드</div>
                <div className="font-manga text-6xl tracking-[0.22em] text-amber-300 text-stroke">
                  {roomCode}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => copyText(roomCode, 'code')}
                  className="flex items-center justify-center gap-1.5 py-3 rounded-xl border-2 border-black bg-slate-800 hover:bg-slate-700 text-white font-black text-xs sm:text-sm shadow-comic-sm"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? '코드 복사됨!' : '방 코드 복사'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(inviteUrl, 'link')}
                  className="flex items-center justify-center gap-1.5 py-3 rounded-xl border-2 border-black bg-amber-400 hover:bg-amber-300 text-black font-black text-xs sm:text-sm shadow-comic-sm"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-800" /> : <Link2 className="w-4 h-4" />}
                  <span>{copiedLink ? '링크 복사됨!' : '초대 링크 복사'}</span>
                </button>
              </div>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={shareInviteLink}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-black bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-black text-xs sm:text-sm shadow-comic-sm"
                >
                  <Share2 className="w-4 h-4" />
                  <span>카톡·메신저로 바로 초대 링크 공유</span>
                </button>
              )}

              {inviteUrl && (
                <div className="rounded-lg bg-black/50 border border-slate-700 px-3 py-2 text-[11px] text-slate-300 break-all select-all">
                  {inviteUrl}
                </div>
              )}

              <p className="text-[11px] text-slate-300 leading-relaxed">
                초대 링크를 카톡이나 메시지로 보내면 친구가 링크를 여는 순간 <strong>자동으로 입장</strong>됩니다!
              </p>
            </div>
          ) : (
            <>
              {/* Create Room Card */}
              <button
                type="button"
                disabled={status === 'creating' || status === 'connecting'}
                onClick={onCreateRoom}
                className="w-full flex items-center justify-between rounded-2xl border-[3px] border-black bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 p-4 text-black shadow-comic transition-transform active:translate-y-0.5 disabled:opacity-60"
              >
                <div className="text-left">
                  <div className="font-manga text-2xl tracking-wide">새 대전 방 만들기</div>
                  <div className="text-xs font-bold text-black/80">
                    4자리 방 코드와 자동 입장 초대 링크를 생성합니다
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-black text-amber-400 shrink-0">
                  {status === 'creating' ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Swords className="w-6 h-6" />
                  )}
                </div>
              </button>

              <div className="flex items-center gap-3 text-xs font-black text-slate-500">
                <div className="h-px flex-1 bg-slate-800" />
                <span>또는 친구 방 코드로 입장</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              {/* Join Room Form — Full-width stacked so button is ALWAYS huge & visible on mobile! */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinRoom(joinCode);
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="go"
                  value={joinCode}
                  onChange={(e) => setJoinCode(extractRoomCode(e.target.value))}
                  placeholder="4자리 숫자 코드 또는 초대 링크 붙여넣기"
                  className="w-full min-w-0 rounded-xl border-[3px] border-black bg-slate-900 px-4 py-3.5 font-manga text-2xl tracking-[0.25em] text-center text-white placeholder:text-slate-500 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:outline-none focus:border-fuchsia-400"
                />
                <button
                  type="submit"
                  disabled={joinCode.length !== 4 || status === 'connecting' || status === 'creating'}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl border-[3px] border-black bg-gradient-to-r from-fuchsia-500 to-purple-600 hover:brightness-110 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-manga text-2xl shadow-comic transition-transform active:translate-y-0.5"
                >
                  {status === 'connecting' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>방 연결 중…</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-5 h-5" />
                      <span>방 입장하기!</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {/* Status / Error Banner */}
          {statusMessage && status !== 'waiting' && status !== 'connected' && (
            <div
              className={`rounded-xl border-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-center space-y-2 ${
                status === 'error' || status === 'disconnected'
                  ? 'border-rose-500 bg-rose-500/15 text-rose-300'
                  : 'border-cyan-400/50 bg-cyan-500/10 text-cyan-200'
              }`}
            >
              <div>{statusMessage}</div>
              {status === 'error' && joinCode.length === 4 && (
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinCode)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg border-2 border-black bg-amber-400 hover:bg-amber-300 text-black text-xs font-black shadow-comic-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>방 #{joinCode} 다시 연결하기</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
