import {
  AI_ROSTER,
  MAX_KI,
  MOVES,
  type FighterProfile,
  type MoveId,
  type ResolvedMoveId,
  type TurnOutcome,
} from './types';

export function canAffordMove(ki: number, move: MoveId): boolean {
  return ki >= MOVES[move].cost;
}

export function getMoveLabel(move: ResolvedMoveId): string {
  if (move === 'timeout') return '방심 (시간초과)';
  return MOVES[move].name;
}

export function getAttackPower(move: ResolvedMoveId): number {
  if (move === 'timeout') return 0;
  return MOVES[move].power;
}

export function applyKiDelta(ki: number, move: ResolvedMoveId): number {
  if (move === 'timeout') return ki;
  const def = MOVES[move];
  return Math.max(0, Math.min(MAX_KI, ki - def.cost + def.gain));
}

/**
 * Pure deterministic 6-move Dragon Ball clash resolver.
 * Works identically for AI mode and Online 1v1 mode.
 */
export function resolveTurn(
  turn: number,
  p1Ki: number,
  p2Ki: number,
  rawP1Move: ResolvedMoveId,
  rawP2Move: ResolvedMoveId,
  p1Name = '나',
  p2Name = '상대'
): TurnOutcome {
  // Sanitize affordability just in case
  const p1Move: ResolvedMoveId =
    rawP1Move !== 'timeout' && !canAffordMove(p1Ki, rawP1Move) ? 'charge' : rawP1Move;
  const p2Move: ResolvedMoveId =
    rawP2Move !== 'timeout' && !canAffordMove(p2Ki, rawP2Move) ? 'charge' : rawP2Move;

  const p1KiAfter = applyKiDelta(p1Ki, p1Move);
  const p2KiAfter = applyKiDelta(p2Ki, p2Move);

  const p1Power = getAttackPower(p1Move);
  const p2Power = getAttackPower(p2Move);

  // Case 1: Both attack!
  if (p1Power > 0 && p2Power > 0) {
    if (p1Power === p2Power) {
      if (p1Power === 3) {
        return {
          turn,
          p1Move,
          p2Move,
          winner: null,
          p1KiAfter,
          p2KiAfter,
          effect: 'clash_spirit',
          headline: '초대형 원기옥 대격돌!!',
          subline: '두 개의 원기옥이 충돌해 에너지를 모두 상쇄했다!',
          onomatopoeia: '초격돌!!',
          shakeLevel: 'lg',
          styleBonus: 350,
        };
      }
      if (p1Power === 2) {
        return {
          turn,
          p1Move,
          p2Move,
          winner: null,
          p1KiAfter,
          p2KiAfter,
          effect: 'clash_wave',
          headline: '에네르기파 빔 격돌!',
          subline: '강렬한 광선이 정면 충돌해 상쇄되었다!',
          onomatopoeia: '파지직!!',
          shakeLevel: 'lg',
          styleBonus: 200,
        };
      }
      return {
        turn,
        p1Move,
        p2Move,
        winner: null,
        p1KiAfter,
        p2KiAfter,
        effect: 'clash_pa',
        headline: '파! 기공탄 상쇄!',
        subline: '서로의 기공탄이 허공에서 부딪혀 사라졌다.',
        onomatopoeia: '팡!!',
        shakeLevel: 'sm',
        styleBonus: 80,
      };
    }

    // Stronger attack overwhelms weaker attack!
    const winner: 'p1' | 'p2' = p1Power > p2Power ? 'p1' : 'p2';
    const winMove = winner === 'p1' ? p1Move : p2Move;
    const loseMove = winner === 'p1' ? p2Move : p1Move;
    const winName = winner === 'p1' ? p1Name : p2Name;

    if (winMove === 'spirit') {
      return {
        turn,
        p1Move,
        p2Move,
        winner,
        p1KiAfter,
        p2KiAfter,
        effect: 'ko_spirit',
        headline: `${winName}의 원기옥 압살!!`,
        subline: `${getMoveLabel(loseMove)}을(를) 집어삼키며 완벽한 KO!`,
        onomatopoeia: '콰아아앙!!',
        shakeLevel: 'lg',
        styleBonus: winner === 'p1' ? 600 : 0,
      };
    }
    return {
      turn,
      p1Move,
      p2Move,
      winner,
      p1KiAfter,
      p2KiAfter,
      effect: 'ko_wave',
      headline: `${winName}의 에네르기파 관통!`,
      subline: `상대의 파!를 압도적인 화력으로 밀어냈다!`,
      onomatopoeia: '쿠와아앙!!',
      shakeLevel: 'lg',
      styleBonus: winner === 'p1' ? 400 : 0,
    };
  }

  // Case 2: Only one player attacks!
  if (p1Power > 0 || p2Power > 0) {
    const attacker: 'p1' | 'p2' = p1Power > 0 ? 'p1' : 'p2';
    const atkMove = attacker === 'p1' ? p1Move : p2Move;
    const defMove = attacker === 'p1' ? p2Move : p1Move;
    const atkName = attacker === 'p1' ? p1Name : p2Name;
    const defName = attacker === 'p1' ? p2Name : p1Name;

    // Teleport dodges EVERYTHING including Spirit Bomb!
    if (defMove === 'teleport') {
      const isUlt = atkMove === 'spirit';
      return {
        turn,
        p1Move,
        p2Move,
        winner: null,
        p1KiAfter,
        p2KiAfter,
        effect: isUlt ? 'dodged_ultimate' : 'dodged',
        headline: isUlt
          ? `${defName}, 원기옥을 순간이동 회피!!`
          : `${defName}, 순간이동으로 완벽 회피!`,
        subline: isUlt
          ? `기 3개짜리 필살기가 허공으로! 대역전의 기회!`
          : `${atkName}의 ${getMoveLabel(atkMove)}이(가) 잔상만 꿰뚫었다!`,
        onomatopoeia: '슈욱—!!',
        shakeLevel: isUlt ? 'sm' : 'none',
        styleBonus: attacker === 'p2' ? (isUlt ? 550 : 180) : 0,
      };
    }

    // Guard blocks Pa and Wave, but Spirit Bomb BREAKS Guard!
    if (defMove === 'guard') {
      if (atkMove === 'spirit') {
        return {
          turn,
          p1Move,
          p2Move,
          winner: attacker,
          p1KiAfter,
          p2KiAfter,
          effect: 'ko_guard_break',
          headline: `방어 관통!! ${atkName} 원기옥 KO!`,
          subline: `${defName}의 막기 배리어를 산산조각 내버렸다!`,
          onomatopoeia: '와장창!!',
          shakeLevel: 'lg',
          styleBonus: attacker === 'p1' ? 700 : 0,
        };
      }
      return {
        turn,
        p1Move,
        p2Move,
        winner: null,
        p1KiAfter,
        p2KiAfter,
        effect: 'blocked',
        headline: `${defName}, ${getMoveLabel(atkMove)} 완벽 방어!`,
        subline: `기 소모 0으로 상대의 기를 소진시켰다!`,
        onomatopoeia: '팅!!',
        shakeLevel: 'sm',
        styleBonus: attacker === 'p2' ? (atkMove === 'wave' ? 250 : 120) : 0,
      };
    }

    // Defender was charging or timed out -> DIRECT HIT KO!
    const effect =
      atkMove === 'spirit' ? 'ko_spirit' : atkMove === 'wave' ? 'ko_wave' : 'ko_pa';
    const onomatopoeia =
      atkMove === 'spirit' ? '콰아아앙!!' : atkMove === 'wave' ? '쿠와앙!!' : '파아앗!!';
    const reason =
      defMove === 'timeout'
        ? `${defName}이(가) 박자를 놓쳐 무방비로 직격당했다!`
        : `${defName}이(가) 기를 모으던 빈틈을 정확히 찔렀다!`;

    return {
      turn,
      p1Move,
      p2Move,
      winner: attacker,
      p1KiAfter,
      p2KiAfter,
      effect,
      headline: `${atkName}의 ${getMoveLabel(atkMove)} 직격 KO!`,
      subline: reason,
      onomatopoeia,
      shakeLevel: atkMove === 'pa' ? 'sm' : 'lg',
      styleBonus:
        attacker === 'p1'
          ? atkMove === 'spirit'
            ? 500
            : atkMove === 'wave'
            ? 320
            : 200
          : 0,
    };
  }

  // Case 3: Neither player attacked (peaceful / mind-game turn)
  if (p1Move === 'charge' && p2Move === 'charge') {
    return {
      turn,
      p1Move,
      p2Move,
      winner: null,
      p1KiAfter,
      p2KiAfter,
      effect: 'peaceful',
      headline: '동시 기 모으기! 긴장감 상승!',
      subline: '양쪽 모두 기가 1개씩 충전되었다. 다음 턴이 승부처!',
      onomatopoeia: '우오오—!',
      shakeLevel: 'none',
      styleBonus: 20,
    };
  }

  if (p1Move === 'timeout' && p2Move === 'timeout') {
    return {
      turn,
      p1Move,
      p2Move,
      winner: null,
      p1KiAfter,
      p2KiAfter,
      effect: 'peaceful',
      headline: '둘 다 박자를 놓쳤다!',
      subline: '아무 일도 일어나지 않았다. 집중!',
      onomatopoeia: '…?!',
      shakeLevel: 'none',
      styleBonus: 0,
    };
  }

  if (p1Move === 'teleport' || p2Move === 'teleport') {
    return {
      turn,
      p1Move,
      p2Move,
      winner: null,
      p1KiAfter,
      p2KiAfter,
      effect: 'peaceful',
      headline: '허공으로 순간이동!',
      subline: '공격이 날아오지 않아 기만 아깝게 빠져나갔다!',
      onomatopoeia: '슈욱…',
      shakeLevel: 'none',
      styleBonus: 0,
    };
  }

  return {
    turn,
    p1Move,
    p2Move,
    winner: null,
    p1KiAfter,
    p2KiAfter,
    effect: 'peaceful',
    headline: '숨 막히는 눈치 싸움!',
    subline: `${p1Name}: ${getMoveLabel(p1Move)} vs ${p2Name}: ${getMoveLabel(p2Move)}`,
    onomatopoeia: '스윽—',
    shakeLevel: 'none',
    styleBonus: 15,
  };
}

/**
 * Get the current AI fighter based on player's win streak.
 */
export function getAiFighterForStreak(streak: number): FighterProfile {
  let chosen = AI_ROSTER[0];
  for (const fighter of AI_ROSTER) {
    if (streak >= fighter.minStreak) {
      chosen = fighter;
    }
  }
  return chosen;
}

/**
 * 100% Fair, Adaptive AI decision engine (never reads player's current turn choice!).
 * Uses current Ki state, turn number, player's historical tendencies, and AI difficulty tier.
 */
export function chooseAiMove(params: {
  aiKi: number;
  playerKi: number;
  difficulty: number; // 1 ~ 5
  playerHistory: ResolvedMoveId[];
}): MoveId {
  const { aiKi, playerKi, difficulty, playerHistory } = params;

  // Turn 1 or both have 0 Ki: Charging is almost always optimal (low-diff might guard randomly)
  if (aiKi === 0 && playerKi === 0) {
    if (difficulty <= 1 && Math.random() < 0.15) return 'guard';
    return 'charge';
  }

  // Analyze recent player tendencies (last 4 turns)
  const recent = playerHistory.slice(-4);
  const playerGuardRate =
    recent.length > 0 ? recent.filter((m) => m === 'guard').length / recent.length : 0.25;
  const playerChargeRate =
    recent.length > 0 ? recent.filter((m) => m === 'charge').length / recent.length : 0.4;
  const playerAggroRate =
    recent.length > 0
      ? recent.filter((m) => m === 'pa' || m === 'wave' || m === 'spirit').length / recent.length
      : 0.3;

  const weights: Record<MoveId, number> = {
    charge: 0,
    guard: 0,
    teleport: 0,
    pa: 0,
    wave: 0,
    spirit: 0,
  };

  // 1. Charge weight
  if (aiKi < MAX_KI) {
    if (playerKi === 0) {
      // Player CANNOT attack this turn! Smart AI ALWAYS charges (or attacks if it wants a free kill)
      weights.charge = difficulty >= 3 ? 45 : 60;
    } else {
      // Risky to charge when player has Ki
      weights.charge = playerKi >= 3 ? 12 : playerKi === 2 ? 22 : 28;
      if (playerGuardRate > 0.5 && difficulty >= 3) {
        weights.charge += 25; // Punish passive guarder by farming Ki!
      }
      if (aiKi === 0) weights.charge += 22; // Must get Ki eventually
    }
  }

  // 2. Guard weight
  if (playerKi === 0) {
    // Player literally has 0 Ki -> guarding is useless! High-difficulty AI never wastes turn guarding
    weights.guard = difficulty <= 1 ? 15 : difficulty === 2 ? 5 : 0;
  } else if (playerKi >= 3) {
    // Danger: Spirit Bomb breaks guard! Smart AI guards less against 3+ Ki
    weights.guard = difficulty >= 4 ? 12 : 24;
  } else {
    weights.guard = 25 + (playerAggroRate > 0.45 ? 18 : 0);
  }

  // 3. Teleport weight (costs 1 Ki, counters Spirit Bomb!)
  if (aiKi >= 1) {
    if (playerKi >= 3) {
      // Prime time to read Spirit Bomb!
      weights.teleport = 15 + difficulty * 9;
    } else if (playerKi === 2) {
      weights.teleport = difficulty >= 3 ? 10 : 5;
    } else if (playerKi === 1) {
      weights.teleport = difficulty >= 4 ? 4 : 2;
    }
  }

  // 4. Pa (1 Ki)
  if (aiKi >= 1) {
    if (playerKi === 0) {
      // Player MUST charge or guard! High chance player charges -> Pa kills!
      weights.pa = 30 + difficulty * 6;
    } else if (playerKi === 1) {
      weights.pa = 28 + (playerChargeRate > 0.45 ? 15 : 0);
    } else {
      // Risky vs Wave/Spirit
      weights.pa = difficulty >= 4 ? 10 : 18;
    }
  }

  // 5. Energy Wave (2 Ki)
  if (aiKi >= 2) {
    if (playerKi === 0) {
      // No need to waste 2 Ki when Pa (1 Ki) does the same job against 0 Ki, unless low diff
      weights.wave = difficulty >= 3 ? 8 : 22;
    } else if (playerKi === 1) {
      // Wave CRUSHES player's Pa AND Charge! Huge threat!
      weights.wave = 32 + difficulty * 7;
    } else if (playerKi === 2) {
      weights.wave = 26 + difficulty * 4;
    } else {
      weights.wave = 16;
    }
  }

  // 6. Spirit Bomb (3 Ki — Guard Breaker!)
  if (aiKi >= 3) {
    weights.spirit = 42 + difficulty * 6;
    if (playerGuardRate > 0.4) {
      weights.spirit += 25; // Punish blockers!
    }
    if (playerKi === 0) {
      // Player has 0 Ki -> CANNOT teleport! Spirit Bomb is a GUARANTEED 100% UNBLOCKABLE WIN!!
      if (difficulty >= 2) {
        return 'spirit';
      }
    }
  }

  // Weighted random pick
  const entries = (Object.entries(weights) as [MoveId, number][]).filter(
    ([id, w]) => w > 0 && canAffordMove(aiKi, id)
  );

  if (entries.length === 0) return 'charge';

  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [move, w] of entries) {
    r -= w;
    if (r <= 0) return move;
  }
  return entries[entries.length - 1][0];
}

/**
 * Compute impressive Dragon Ball Battle Power (전투력) from streak & style bonuses!
 */
export function calculateBattlePower(
  streak: number,
  styleBonusSum: number,
  rhythmMode: boolean
): number {
  const base = streak * 1000 + Math.round(Math.pow(streak, 1.35) * 350);
  const rhythmMult = rhythmMode ? 1.25 : 1.0;
  return Math.round((base + styleBonusSum) * rhythmMult);
}
