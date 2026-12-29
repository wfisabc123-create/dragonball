import React, { useId } from 'react';
import type { FighterProfile, ResolvedMoveId } from '../game/types';

export type FighterPose = ResolvedMoveId | 'idle' | 'ko' | 'victory';

interface FighterSVGProps {
  profile: FighterProfile;
  pose: FighterPose;
  ki: number;
  facing: 'right' | 'left';
  beatPulse?: boolean;
  sizeClassName?: string;
}

export const FighterSVG: React.FC<FighterSVGProps> = ({
  profile,
  pose,
  ki,
  facing,
  beatPulse = false,
  sizeClassName = 'w-32 h-36 sm:w-44 sm:h-48 md:w-48 md:h-52',
}) => {
  const uid = useId().replace(/:/g, '');
  const appearance = profile.appearance ?? 'saiyan';
  const isSuper = ki >= 3 || pose === 'spirit' || pose === 'victory';
  const hairFill =
    (appearance === 'saiyan' || appearance === 'vegeta') && isSuper
      ? '#fde047'
      : profile.hairColor;
  const auraColor = isSuper ? '#facc15' : profile.auraColor;
  const isFlipped = facing === 'left';

  const isTeleport = pose === 'teleport';
  const isKO = pose === 'ko';
  const isCharge = pose === 'charge';
  const isGuard = pose === 'guard';
  const isPa = pose === 'pa';
  const isWave = pose === 'wave';
  const isSpirit = pose === 'spirit';
  const isVictory = pose === 'victory';
  const isTimeout = pose === 'timeout';

  const armSkin =
    appearance === 'cell'
      ? '#22c55e'
      : appearance === 'vegeta'
      ? '#1d4ed8'
      : profile.skinColor;

  const pantsFill =
    appearance === 'roshi'
      ? '#1e3a8a'
      : appearance === 'buu'
      ? '#f8fafc'
      : profile.giPrimary;

  const torsoFill =
    appearance === 'beerus'
      ? '#a855f7'
      : appearance === 'buu'
      ? '#f472b6'
      : profile.giPrimary;

  return (
    <div
      className={`relative select-none transition-transform duration-200 ${
        beatPulse && pose === 'idle' ? 'scale-105 -translate-y-1.5' : ''
      } ${isKO ? (isFlipped ? 'translate-x-5 rotate-12 opacity-80' : '-translate-x-5 -rotate-12 opacity-80') : ''}`}
      style={{
        transform: `${isFlipped ? 'scaleX(-1)' : ''}`,
      }}
    >
      {/* Super / Charging Aura Glow */}
      {(isCharge || isSuper || isWave || isSpirit || isVictory) && !isKO && (
        <div
          className="pointer-events-none absolute inset-0 -m-3 rounded-full blur-xl animate-aura-pulse"
          style={{
            background:
              isSpirit
                ? 'radial-gradient(circle, rgba(56,189,248,0.65) 0%, rgba(56,189,248,0) 70%)'
                : isWave
                ? 'radial-gradient(circle, rgba(34,211,238,0.6) 0%, rgba(34,211,238,0) 70%)'
                : `radial-gradient(circle, ${auraColor}88 0%, transparent 70%)`,
          }}
        />
      )}

      <svg
        viewBox="0 0 180 200"
        className={`${sizeClassName} overflow-visible drop-shadow-[0_6px_0_rgba(0,0,0,0.85)]`}
      >
        <defs>
          <radialGradient id={`spiritOrb-${uid}`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#7dd3fc" />
            <stop offset="80%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.2" />
          </radialGradient>
          <radialGradient id={`guardShield-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.1" />
            <stop offset="75%" stopColor="#10b981" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.9" />
          </radialGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="90" cy="184" rx="46" ry="10" fill="rgba(0,0,0,0.45)" />

        {/* Flame Aura Silhouette behind fighter */}
        {(isCharge || isSuper || isSpirit || isVictory) && !isKO && (
          <path
            d="M42,180 Q32,130 52,102 Q36,75 62,48 Q75,18 92,35 Q112,12 122,46 Q148,68 134,104 Q152,135 138,180 Z"
            fill={isSpirit ? '#38bdf8' : auraColor}
            opacity={isCharge ? '0.42' : '0.28'}
            className="animate-pulse"
          />
        )}

        {/* Teleport Ghost Afterimage */}
        {isTeleport && (
          <g opacity="0.35" transform="translate(-22, -6)">
            <ellipse cx="90" cy="105" rx="34" ry="58" fill="#c084fc" />
            <circle cx="90" cy="52" r="22" fill="#e879f9" />
          </g>
        )}

        {/* Main Fighter Body */}
        <g
          opacity={isTeleport ? 0.55 : 1}
          transform={
            isCharge
              ? 'translate(0, 6)'
              : isPa || isWave
              ? 'translate(8, 2)'
              : isKO
              ? 'translate(-10, 14) rotate(-18 90 120)'
              : ''
          }
        >
          {/* Piccolo Flowing White Cape */}
          {appearance === 'piccolo' && (
            <path
              d="M58,82 Q34,126 32,172 L72,164 L80,86 Z"
              fill="#f8fafc"
              stroke="#000"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          )}

          {/* Majin Buu Flowing Purple Cape */}
          {appearance === 'buu' && (
            <path
              d="M56,82 Q32,124 30,170 L72,164 L80,86 Z"
              fill="#7e22ce"
              stroke="#000"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          )}

          {/* Perfect Cell Twin Dark Insect Wings */}
          {appearance === 'cell' && (
            <g>
              <path
                d="M66,88 L22,140 L48,154 L76,112 Z"
                fill="#0f172a"
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M114,88 L146,134 L126,148 L106,112 Z"
                fill="#0f172a"
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path d="M58,104 L36,138" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M118,104 L136,134" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          {/* Frieza Reptilian Tail */}
          {appearance === 'frieza' && (
            <g>
              <path
                d="M68,136 Q32,150 28,124 Q24,104 42,108"
                fill="none"
                stroke="#000"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M68,136 Q32,150 28,124 Q24,104 42,108"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="6.5"
                strokeLinecap="round"
              />
              <circle cx="42" cy="108" r="4" fill="#7e22ce" stroke="#000" strokeWidth="2" />
            </g>
          )}

          {/* Beerus Slender Feline Tail */}
          {appearance === 'beerus' && (
            <g>
              <path
                d="M68,136 Q36,144 33,116 Q32,96 46,102"
                fill="none"
                stroke="#000"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M68,136 Q36,144 33,116 Q32,96 46,102"
                fill="none"
                stroke="#a855f7"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Master Roshi Turtle Shell on Back */}
          {appearance === 'roshi' && (
            <g>
              <ellipse
                cx="54"
                cy="108"
                rx="18"
                ry="29"
                fill="#7c3aed"
                stroke="#000"
                strokeWidth="4"
              />
              <ellipse
                cx="59"
                cy="108"
                rx="14"
                ry="24"
                fill="none"
                stroke="#fde047"
                strokeWidth="3.5"
              />
              <path
                d="M42,96 L64,96 M40,110 L65,110 M44,124 L62,124"
                stroke="#000"
                strokeWidth="2.4"
              />
            </g>
          )}

          {/* Legs / Pants */}
          <path
            d="M66,132 L54,174 L74,174 L86,142 L98,142 L108,174 L128,174 L114,132 Z"
            fill={pantsFill}
            stroke="#000"
            strokeWidth="4"
            strokeLinejoin="round"
          />

          {/* Cell Bio-Spots on Legs */}
          {appearance === 'cell' && (
            <g fill="#0f172a" opacity="0.85">
              <circle cx="67" cy="152" r="2.6" />
              <circle cx="75" cy="144" r="2" />
              <circle cx="114" cy="152" r="2.6" />
              <circle cx="107" cy="143" r="2" />
            </g>
          )}

          {/* Frieza Purple Shin Accents */}
          {appearance === 'frieza' && (
            <g fill="#7e22ce" stroke="#000" strokeWidth="2">
              <ellipse cx="66" cy="156" rx="5" ry="9" />
              <ellipse cx="116" cy="156" rx="5" ry="9" />
            </g>
          )}

          {/* Boots */}
          <path
            d="M52,168 L74,168 L74,180 L46,180 Z"
            fill={profile.giSecondary}
            stroke="#000"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M108,168 L130,168 L136,180 L108,180 Z"
            fill={profile.giSecondary}
            stroke="#000"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {appearance === 'vegeta' && (
            <g fill="#facc15" stroke="#000" strokeWidth="2">
              <rect x="46" y="172" width="12" height="8" rx="1.5" />
              <rect x="122" y="172" width="14" height="8" rx="1.5" />
            </g>
          )}

          {/* Torso / Gi / Armor */}
          <path
            d="M62,78 L118,78 L112,136 L68,136 Z"
            fill={torsoFill}
            stroke="#000"
            strokeWidth="4"
            strokeLinejoin="round"
          />

          {/* Character-specific Torso Details */}
          {appearance === 'tien' ? (
            <>
              <path
                d="M94,78 L118,78 L115,108 L86,78 Z"
                fill={profile.skinColor}
                stroke="#000"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M62,78 L88,78 L113,124 L68,124 Z"
                fill={profile.giPrimary}
                stroke="#000"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </>
          ) : appearance === 'roshi' ? (
            <>
              <path
                d="M78,78 L90,98 L102,78 Z"
                fill="#fef08a"
                stroke="#000"
                strokeWidth="3"
              />
              <path
                d="M72,78 L75,124 M106,78 L103,124"
                stroke="#f8fafc"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <circle cx="88" cy="112" r="4" fill="#fde047" />
              <circle cx="96" cy="96" r="3.5" fill="#38bdf8" />
            </>
          ) : appearance === 'vegeta' ? (
            <>
              {/* Saiyan Battle Armor Chestplate */}
              <path
                d="M64,78 L116,78 L112,126 L68,126 Z"
                fill="#f8fafc"
                stroke="#000"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              {/* Gold Ribbed Armor Plates */}
              <rect x="74" y="84" width="32" height="14" rx="2" fill="#facc15" stroke="#000" strokeWidth="2.5" />
              <line x1="72" y1="106" x2="108" y2="106" stroke="#94a3b8" strokeWidth="2.5" />
              <line x1="72" y1="115" x2="108" y2="115" stroke="#94a3b8" strokeWidth="2.5" />
              {/* Flared White Saiyan Shoulder Guards */}
              <path
                d="M50,76 L72,76 L67,92 L46,88 Z"
                fill="#f8fafc"
                stroke="#000"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path
                d="M108,76 L130,76 L134,88 L113,92 Z"
                fill="#f8fafc"
                stroke="#000"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </>
          ) : appearance === 'frieza' ? (
            <>
              {/* Frieza Glossy Purple Bio-Chest Crystal */}
              <ellipse
                cx="90"
                cy="96"
                rx="15"
                ry="11"
                fill="#7e22ce"
                stroke="#000"
                strokeWidth="3"
              />
              <ellipse cx="86" cy="92" rx="5" ry="3" fill="#e879f9" opacity="0.65" />
              <circle cx="64" cy="84" r="6" fill="#7e22ce" stroke="#000" strokeWidth="2.5" />
              <circle cx="116" cy="84" r="6" fill="#7e22ce" stroke="#000" strokeWidth="2.5" />
            </>
          ) : appearance === 'cell' ? (
            <>
              {/* Cell Glossy Dark Chestplate + Green Bio-Spots */}
              <path
                d="M66,78 L114,78 L108,112 L72,112 Z"
                fill="#0f172a"
                stroke="#000"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path d="M76,78 L90,94 L104,78" fill="none" stroke="#22c55e" strokeWidth="3" />
              <circle cx="76" cy="120" r="2.5" fill="#0f172a" />
              <circle cx="90" cy="119" r="2.2" fill="#0f172a" />
              <circle cx="104" cy="121" r="2.5" fill="#0f172a" />
            </>
          ) : appearance === 'buu' ? (
            <>
              {/* Majin Buu Black Vest with Gold Trim */}
              <path
                d="M62,78 L80,78 L78,124 L68,124 Z"
                fill="#111827"
                stroke="#facc15"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path
                d="M100,78 L118,78 L112,124 L102,124 Z"
                fill="#111827"
                stroke="#facc15"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
            </>
          ) : appearance === 'beerus' ? (
            <>
              {/* Beerus Egyptian God of Destruction Collar */}
              <path
                d="M58,76 L122,76 L112,102 L68,102 Z"
                fill="#0e7490"
                stroke="#000"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M64,82 L116,82 M67,90 L113,90 M71,97 L109,97"
                stroke="#facc15"
                strokeWidth="3"
              />
              <circle cx="90" cy="90" r="5" fill="#facc15" stroke="#000" strokeWidth="2" />
            </>
          ) : (
            /* Classic Inner undershirt V-neck */
            <path
              d="M78,78 L90,104 L102,78 Z"
              fill={profile.giSecondary}
              stroke="#000"
              strokeWidth="3"
            />
          )}

          {/* Piccolo White Weighted Shoulder Pads */}
          {appearance === 'piccolo' && (
            <path
              d="M48,76 L132,76 L118,95 L90,91 L62,95 Z"
              fill="#f8fafc"
              stroke="#000"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          )}

          {/* Turtle School Emblem on Krillin & Goku */}
          {(appearance === 'krillin' || appearance === 'saiyan') && (
            <circle
              cx="103"
              cy="97"
              r="5.5"
              fill="#fef9c3"
              stroke="#000"
              strokeWidth="2"
            />
          )}

          {/* Belt / Sash (skipped for sleek Frieza) */}
          {appearance !== 'frieza' && (
            <>
              <rect
                x="66"
                y="124"
                width="48"
                height="12"
                rx="3"
                fill={
                  appearance === 'piccolo'
                    ? '#dc2626'
                    : appearance === 'buu'
                    ? '#111827'
                    : appearance === 'vegeta'
                    ? '#1d4ed8'
                    : profile.giSecondary
                }
                stroke="#000"
                strokeWidth="3.5"
              />
              {appearance === 'buu' ? (
                /* Iconic Golden Majin "M" Belt Buckle */
                <g>
                  <ellipse
                    cx="90"
                    cy="130"
                    rx="11"
                    ry="7.5"
                    fill="#facc15"
                    stroke="#000"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M84,134 L86,126 L90,131 L94,126 L96,134"
                    fill="none"
                    stroke="#000"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ) : appearance === 'beerus' ? (
                /* Beerus Front Hanging Egyptian Sash */
                <path
                  d="M83,134 L97,134 L94,162 L86,162 Z"
                  fill="#06b6d4"
                  stroke="#facc15"
                  strokeWidth="2.6"
                />
              ) : appearance !== 'vegeta' && appearance !== 'cell' ? (
                <path
                  d="M72,134 L58,154 L66,158 L78,136 Z"
                  fill={appearance === 'piccolo' ? '#dc2626' : profile.giSecondary}
                  stroke="#000"
                  strokeWidth="3"
                />
              ) : null}
            </>
          )}

          {/* Arms by Pose */}
          {isCharge && (
            <>
              <path
                d="M64,84 L42,108 L54,126 L68,112"
                fill={armSkin}
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M116,84 L138,108 L126,126 L112,112"
                fill={armSkin}
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <circle
                cx="54"
                cy="126"
                r="9"
                fill={appearance === 'vegeta' ? '#f8fafc' : armSkin}
                stroke="#000"
                strokeWidth="3.5"
              />
              <circle
                cx="126"
                cy="126"
                r="9"
                fill={appearance === 'vegeta' ? '#f8fafc' : armSkin}
                stroke="#000"
                strokeWidth="3.5"
              />
            </>
          )}

          {isGuard && (
            <>
              <path
                d="M62,88 L108,68 L114,82 L70,104 Z"
                fill={armSkin}
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M118,90 L72,68 L66,82 L110,106 Z"
                fill={armSkin}
                stroke="#000"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </>
          )}

          {isTeleport && (
            <>
              <path
                d="M114,86 L124,62 L104,50"
                fill="none"
                stroke="#000"
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M114,86 L124,62 L104,50"
                fill="none"
                stroke={armSkin}
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M64,86 L48,112"
                fill="none"
                stroke="#000"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M64,86 L48,112"
                fill="none"
                stroke={armSkin}
                strokeWidth="6"
                strokeLinecap="round"
              />
            </>
          )}

          {isPa && (
            <>
              <path d="M64,88 L46,104" stroke="#000" strokeWidth="13" strokeLinecap="round" />
              <path d="M64,88 L46,104" stroke={armSkin} strokeWidth="7" strokeLinecap="round" />
              <path d="M114,88 L154,88" stroke="#000" strokeWidth="14" strokeLinecap="round" />
              <path d="M114,88 L154,88" stroke={armSkin} strokeWidth="8" strokeLinecap="round" />
              <circle cx="164" cy="88" r="14" fill="#fb7185" opacity="0.55" />
              <circle cx="164" cy="88" r="8" fill="#fff" />
            </>
          )}

          {isWave && (
            <>
              <path d="M110,84 L156,88" stroke="#000" strokeWidth="14" strokeLinecap="round" />
              <path d="M110,84 L156,88" stroke={armSkin} strokeWidth="8" strokeLinecap="round" />
              <path d="M90,96 L156,96" stroke="#000" strokeWidth="14" strokeLinecap="round" />
              <path d="M90,96 L156,96" stroke={armSkin} strokeWidth="8" strokeLinecap="round" />
              <circle cx="164" cy="92" r="22" fill="#22d3ee" opacity="0.65" />
              <circle cx="164" cy="92" r="12" fill="#ffffff" />
            </>
          )}

          {(isSpirit || isVictory) && (
            <>
              <path d="M66,84 L48,38" stroke="#000" strokeWidth="13" strokeLinecap="round" />
              <path d="M66,84 L48,38" stroke={armSkin} strokeWidth="7" strokeLinecap="round" />
              <path d="M114,84 L132,38" stroke="#000" strokeWidth="13" strokeLinecap="round" />
              <path d="M114,84 L132,38" stroke={armSkin} strokeWidth="7" strokeLinecap="round" />
            </>
          )}

          {(pose === 'idle' || isTimeout || isKO) && (
            <>
              <path
                d="M64,86 L46,104 L62,114"
                fill="none"
                stroke="#000"
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M64,86 L46,104 L62,114"
                fill="none"
                stroke={armSkin}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M116,86 L136,96 L128,80"
                fill="none"
                stroke="#000"
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M116,86 L136,96 L128,80"
                fill="none"
                stroke={armSkin}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {/* Piccolo Pointed Namekian Ears */}
          {appearance === 'piccolo' && (
            <g fill={profile.skinColor} stroke="#000" strokeWidth="3.2" strokeLinejoin="round">
              <path d="M70,54 L53,45 L68,64 Z" />
              <path d="M110,54 L126,46 L112,64 Z" />
            </g>
          )}

          {/* Beerus Tall Pointed Sphynx Cat Ears */}
          {appearance === 'beerus' && (
            <g>
              <path d="M70,48 L56,4 L84,37 Z" fill="#a855f7" stroke="#000" strokeWidth="3.8" strokeLinejoin="round" />
              <path d="M71,42 L62,14 L80,36 Z" fill="#f472b6" />
              <path d="M110,48 L124,4 L96,37 Z" fill="#a855f7" stroke="#000" strokeWidth="3.8" strokeLinejoin="round" />
              <path d="M109,42 L118,14 L100,36 Z" fill="#f472b6" />
              {/* Gold Hoop Earring */}
              <circle cx="66" cy="59" r="4" fill="none" stroke="#facc15" strokeWidth="2.5" />
            </g>
          )}

          {/* Majin Buu Iconic Long Head Tentacle */}
          {appearance === 'buu' && (
            <path
              d="M84,37 Q68,12 44,22 Q32,28 38,38 Q48,42 54,32 Q66,24 80,36 L94,37 Z"
              fill="#f472b6"
              stroke="#000"
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
          )}

          {/* Head */}
          <circle
            cx="90"
            cy="56"
            r="22"
            fill={profile.skinColor}
            stroke="#000"
            strokeWidth="4"
          />

          {/* Hair / Headgear by Character */}
          {appearance === 'saiyan' && (
            <path
              d="M64,54 L52,38 L68,42 L60,20 L80,34 L90,8 L102,32 L122,18 L114,42 L132,38 L116,54 Q90,42 64,54 Z"
              fill={hairFill}
              stroke="#000"
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
          )}

          {/* Vegeta Tall Flame Widow's-Peak Hair */}
          {appearance === 'vegeta' && (
            <path
              d="M66,53 L60,34 L68,26 L72,10 L90,2 L108,10 L112,26 L120,34 L114,53 Q102,40 92,49 Q82,40 66,53 Z"
              fill={hairFill}
              stroke="#000"
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
          )}

          {/* Frieza Glossy Purple Crown Dome & Ear Discs */}
          {appearance === 'frieza' && (
            <g>
              <path
                d="M71,48 Q90,24 109,48 Q90,41 71,48 Z"
                fill="#7e22ce"
                stroke="#000"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <ellipse cx="86" cy="39" rx="6" ry="3" fill="#e879f9" opacity="0.6" />
              <circle cx="67" cy="56" r="5" fill="#7e22ce" stroke="#000" strokeWidth="2.5" />
              <circle cx="113" cy="56" r="5" fill="#7e22ce" stroke="#000" strokeWidth="2.5" />
            </g>
          )}

          {/* Perfect Cell Iconic Twin-Crested Bio-Crown Helmet */}
          {appearance === 'cell' && (
            <g>
              <path
                d="M66,54 L58,10 L78,34 L90,27 L102,34 L122,10 L114,54 Q102,43 90,43 Q78,43 66,54 Z"
                fill="#16a34a"
                stroke="#000"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              {/* Forehead Black Gem + Crown Spots */}
              <polygon points="90,34 85,43 95,43" fill="#0f172a" stroke="#000" strokeWidth="1.5" />
              <circle cx="66" cy="28" r="2.5" fill="#0f172a" />
              <circle cx="114" cy="28" r="2.5" fill="#0f172a" />
              {/* Green Jaw Frame */}
              <path
                d="M68,58 Q70,78 90,78 Q110,78 112,58"
                fill="none"
                stroke="#16a34a"
                strokeWidth="4.5"
              />
              {/* Iconic Purple Face Tear-Stripes */}
              <path d="M77,58 L77,72 M107,58 L107,72" stroke="#7e22ce" strokeWidth="3.2" strokeLinecap="round" />
            </g>
          )}

          {appearance === 'piccolo' && (
            <g>
              <path
                d="M64,49 Q60,23 90,20 Q120,23 116,49 Q90,43 64,49 Z"
                fill="#f8fafc"
                stroke="#000"
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
              <path
                d="M68,36 Q90,28 112,36 M66,43 Q90,37 114,43"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="2.5"
              />
              <ellipse
                cx="93"
                cy="38"
                rx="7"
                ry="5"
                fill="#7e22ce"
                stroke="#000"
                strokeWidth="2.2"
              />
            </g>
          )}

          {/* Bald Shine for Tien / Krillin / Roshi / Buu */}
          {(appearance === 'tien' ||
            appearance === 'krillin' ||
            appearance === 'roshi' ||
            appearance === 'buu') && (
            <path
              d="M75,43 Q82,36 90,37"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.65"
            />
          )}

          {/* Tien's Iconic Third Eye on Forehead */}
          {appearance === 'tien' && (
            <g>
              <path
                d="M86,46 Q93,41 100,46 Q93,51 86,46 Z"
                fill="#ffffff"
                stroke="#000"
                strokeWidth="2"
              />
              <circle cx="93" cy="46" r="2.2" fill={isSuper ? '#0284c7' : '#000'} />
            </g>
          )}

          {/* Krillin's Iconic 6 Monk Dots (계점) */}
          {appearance === 'krillin' && (
            <g fill="#7c2d12">
              <circle cx="86" cy="43" r="1.8" />
              <circle cx="93" cy="43" r="1.8" />
              <circle cx="100" cy="43" r="1.8" />
              <circle cx="86" cy="48.5" r="1.8" />
              <circle cx="93" cy="48.5" r="1.8" />
              <circle cx="100" cy="48.5" r="1.8" />
            </g>
          )}

          {/* Face Expressions */}
          {isKO ? (
            <g stroke="#000" strokeWidth="3" strokeLinecap="round">
              <line x1="78" y1="52" x2="86" y2="60" />
              <line x1="86" y1="52" x2="78" y2="60" />
              <line x1="96" y1="52" x2="104" y2="60" />
              <line x1="104" y1="52" x2="96" y2="60" />
              <ellipse cx="92" cy="70" rx="5" ry="4" fill="#991b1b" />
            </g>
          ) : isTimeout ? (
            <g>
              <circle cx="84" cy="56" r="3" fill="#000" />
              <circle cx="101" cy="56" r="3" fill="#000" />
              <circle cx="93" cy="68" r="4" fill="none" stroke="#000" strokeWidth="2.5" />
              <path d="M114,46 Q119,54 114,58 Q109,54 114,46 Z" fill="#38bdf8" stroke="#000" strokeWidth="1.5" />
            </g>
          ) : appearance === 'roshi' ? (
            <g>
              <rect
                x="74"
                y="50"
                width="16"
                height="11"
                rx="2.5"
                fill="#111827"
                stroke="#dc2626"
                strokeWidth="3"
              />
              <rect
                x="95"
                y="50"
                width="16"
                height="11"
                rx="2.5"
                fill="#111827"
                stroke="#dc2626"
                strokeWidth="3"
              />
              <line x1="90" y1="55" x2="95" y2="55" stroke="#dc2626" strokeWidth="3" />
              <line x1="78" y1="52" x2="82" y2="58" stroke="#fff" strokeWidth="1.6" opacity="0.7" />
              <line x1="99" y1="52" x2="103" y2="58" stroke="#fff" strokeWidth="1.6" opacity="0.7" />
            </g>
          ) : (
            <g>
              {/* Fierce eyebrows */}
              <path d="M77,51 L88,54" stroke="#000" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M107,51 L96,54" stroke="#000" strokeWidth="3.2" strokeLinecap="round" />

              {appearance === 'buu' ? (
                /* Buu Dark Eye Sockets + Crimson Pupils */
                <>
                  <ellipse cx="84" cy="57" rx="5.5" ry="4" fill="#111827" />
                  <ellipse cx="101" cy="57" rx="5.5" ry="4" fill="#111827" />
                  <circle cx="85" cy="57" r="2" fill="#ef4444" />
                  <circle cx="102" cy="57" r="2" fill="#ef4444" />
                </>
              ) : appearance === 'beerus' ? (
                /* Beerus Sharp Golden Cat Eyes */
                <>
                  <ellipse cx="84" cy="57" rx="5.5" ry="3.5" fill="#facc15" stroke="#000" strokeWidth="1.8" />
                  <ellipse cx="101" cy="57" rx="5.5" ry="3.5" fill="#facc15" stroke="#000" strokeWidth="1.8" />
                  <circle cx="85" cy="57" r="1.8" fill="#000" />
                  <circle cx="102" cy="57" r="1.8" fill="#000" />
                </>
              ) : (
                <>
                  <circle
                    cx="84"
                    cy="58"
                    r="2.6"
                    fill={
                      appearance === 'frieza' || appearance === 'cell'
                        ? '#dc2626'
                        : isSuper
                        ? '#0284c7'
                        : '#000'
                    }
                  />
                  <circle
                    cx="101"
                    cy="58"
                    r="2.6"
                    fill={
                      appearance === 'frieza' || appearance === 'cell'
                        ? '#dc2626'
                        : isSuper
                        ? '#0284c7'
                        : '#000'
                    }
                  />
                </>
              )}

              {/* Vegeta Red Scouter Overlay */}
              {appearance === 'vegeta' && (
                <g>
                  <rect
                    x="94"
                    y="51"
                    width="17"
                    height="10.5"
                    rx="2"
                    fill="rgba(239,68,68,0.5)"
                    stroke="#ef4444"
                    strokeWidth="2.4"
                  />
                  <rect x="109" y="52" width="5" height="9" rx="1.5" fill="#e2e8f0" stroke="#000" strokeWidth="1.8" />
                </g>
              )}

              {/* Mouth */}
              {isCharge || isPa || isWave || isSpirit ? (
                <path
                  d="M84,67 Q93,64 102,67 Q93,76 84,67 Z"
                  fill="#991b1b"
                  stroke="#000"
                  strokeWidth="2.2"
                />
              ) : appearance === 'buu' ? (
                <path
                  d="M81,66 Q93,75 105,66"
                  fill="none"
                  stroke="#000"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M85,68 Q93,72 101,67"
                  fill="none"
                  stroke={appearance === 'frieza' ? '#7e22ce' : '#000'}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              )}
            </g>
          )}

          {/* Master Roshi Fluffy White Mustache & Beard */}
          {appearance === 'roshi' && (
            <g>
              <path
                d="M78,68 Q92,96 107,68 Q92,75 78,68 Z"
                fill="#f8fafc"
                stroke="#000"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M76,66 Q84,60 92,65 Q100,60 109,66 Q101,71 92,69 Q84,71 76,66 Z"
                fill="#ffffff"
                stroke="#000"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              {(isCharge || isPa || isWave || isSpirit) && !isKO && (
                <ellipse cx="92" cy="72" rx="4.5" ry="3.5" fill="#991b1b" stroke="#000" strokeWidth="1.5" />
              )}
            </g>
          )}
        </g>

        {/* Energy Guard Barrier Shield Overlay */}
        {isGuard && (
          <g className="animate-pulse">
            <path
              d="M130,36 Q160,104 130,172 Q146,104 130,36 Z"
              fill={`url(#guardShield-${uid})`}
              stroke="#6ee7b7"
              strokeWidth="4"
            />
            <ellipse
              cx="132"
              cy="104"
              rx="18"
              ry="64"
              fill="none"
              stroke="#a7f3d0"
              strokeWidth="3"
              strokeDasharray="10 6"
            />
          </g>
        )}

        {/* Overhead Spirit Bomb! */}
        {isSpirit && (
          <g className="animate-pulse">
            <circle cx="90" cy="-4" r="46" fill={`url(#spiritOrb-${uid})`} />
            <circle cx="90" cy="-4" r="30" fill="#e0f2fe" opacity="0.85" />
            <circle cx="90" cy="-4" r="48" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="12 8" />
          </g>
        )}

        {/* Teleport Warp Rings */}
        {isTeleport && (
          <g stroke="#e879f9" strokeWidth="3" fill="none" className="animate-ping">
            <ellipse cx="90" cy="95" rx="44" ry="14" />
          </g>
        )}
      </svg>
    </div>
  );
};
