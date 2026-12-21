import type { AnimePalette } from '../data/anime';

interface AnimeSceneProps {
  palette: AnimePalette;
  className?: string;
}

/**
 * Original, purely decorative scene art for each Anime Lab series.
 * Built from simple shapes and CSS-styled SVG — no third-party artwork or characters.
 */
export function AnimeScene({ palette, className }: AnimeSceneProps) {
  const id = (name: string) => `anime-scene-${palette}-${name}`;
  return (
    <svg
      className={`anime-scene ${className ?? ''}`}
      viewBox="0 0 640 260"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {palette === 'sakura' && (
        <>
          <defs>
            <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd9e2" />
              <stop offset="0.6" stopColor="#ffeede" />
              <stop offset="1" stopColor="#fff7ea" />
            </linearGradient>
          </defs>
          <rect width="640" height="260" fill={`url(#${id('sky')})`} />
          <circle cx="520" cy="62" r="34" fill="#fff3c4" opacity="0.9" />
          <path d="M0 200 Q160 170 320 190 T640 180 V260 H0 Z" fill="#f6c9cf" />
          <path d="M0 222 Q200 198 360 214 T640 206 V260 H0 Z" fill="#eeb2bb" />
          {/* school building */}
          <g fill="#fffaf2" stroke="#e7c3c0" strokeWidth="2">
            <rect x="214" y="120" width="212" height="92" rx="4" />
            <rect x="286" y="88" width="68" height="34" rx="3" />
            <rect x="316" y="66" width="8" height="24" />
          </g>
          <g fill="#d9e6f2">
            <rect x="232" y="136" width="28" height="20" rx="2" />
            <rect x="272" y="136" width="28" height="20" rx="2" />
            <rect x="340" y="136" width="28" height="20" rx="2" />
            <rect x="380" y="136" width="28" height="20" rx="2" />
            <rect x="232" y="168" width="28" height="20" rx="2" />
            <rect x="272" y="168" width="28" height="20" rx="2" />
            <rect x="340" y="168" width="28" height="20" rx="2" />
            <rect x="380" y="168" width="28" height="20" rx="2" />
          </g>
          <rect x="308" y="166" width="24" height="46" rx="2" fill="#c99a7a" />
          <path d="M0 232 H640" stroke="#d9a2a8" strokeWidth="2" strokeDasharray="10 8" />
          {/* cherry tree */}
          <path d="M96 232 C100 190 92 168 70 142 M98 190 C118 172 132 160 150 148" stroke="#7d5a50" strokeWidth="7" fill="none" strokeLinecap="round" />
          <g fill="#f7a8bb">
            <circle cx="62" cy="128" r="26" />
            <circle cx="98" cy="108" r="30" />
            <circle cx="138" cy="126" r="26" />
            <circle cx="112" cy="146" r="22" />
            <circle cx="84" cy="150" r="18" />
          </g>
          <g fill="#ffc9d6">
            <circle cx="78" cy="118" r="10" />
            <circle cx="118" cy="108" r="9" />
            <circle cx="140" cy="134" r="8" />
          </g>
          <g fill="#ffb3c6">
            <ellipse cx="200" cy="96" rx="5" ry="3" transform="rotate(-24 200 96)" />
            <ellipse cx="452" cy="112" rx="5" ry="3" transform="rotate(18 452 112)" />
            <ellipse cx="490" cy="172" rx="4" ry="2.5" transform="rotate(-30 490 172)" />
            <ellipse cx="388" cy="92" rx="4" ry="2.5" transform="rotate(40 388 92)" />
            <ellipse cx="560" cy="132" rx="5" ry="3" transform="rotate(-12 560 132)" />
          </g>
        </>
      )}

      {palette === 'matsuri' && (
        <>
          <defs>
            <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c2a55" />
              <stop offset="0.62" stopColor="#7c4a6b" />
              <stop offset="1" stopColor="#f0a868" />
            </linearGradient>
          </defs>
          <rect width="640" height="260" fill={`url(#${id('sky')})`} />
          <circle cx="120" cy="52" r="20" fill="#ffe8b0" opacity="0.9" />
          <g fill="#ffe9b8" opacity="0.7">
            <circle cx="220" cy="36" r="1.6" />
            <circle cx="290" cy="58" r="1.3" />
            <circle cx="360" cy="30" r="1.5" />
            <circle cx="480" cy="48" r="1.4" />
            <circle cx="560" cy="28" r="1.6" />
          </g>
          <path d="M0 196 Q140 168 300 188 T640 176 V260 H0 Z" fill="#3b2a4a" />
          {/* torii gate */}
          <g fill="#b63a3a">
            <rect x="258" y="128" width="14" height="98" />
            <rect x="368" y="128" width="14" height="98" />
            <path d="M230 120 Q320 102 410 120 L410 134 Q320 116 230 134 Z" />
            <rect x="248" y="146" width="144" height="10" />
          </g>
          {/* lantern strings */}
          <path d="M40 78 Q180 118 320 86 T600 86" stroke="#2a1f33" strokeWidth="2" fill="none" />
          {[92, 164, 236, 320, 404, 476, 548].map((x, index) => {
            const y = index === 0 || index === 6 ? 84 : index === 3 ? 86 : index === 1 || index === 5 ? 98 : 93;
            return (
              <g key={x}>
                <line x1={x} y1={y - 14} x2={x} y2={y - 4} stroke="#2a1f33" strokeWidth="2" />
                <ellipse cx={x} cy={y + 6} rx="11" ry="14" fill="#ffb347" />
                <ellipse cx={x} cy={y + 6} rx="5" ry="13" fill="#ffdf8a" opacity="0.8" />
                <rect x={x - 5} y={y - 8} width="10" height="4" rx="1" fill="#2a1f33" />
                <rect x={x - 5} y={y + 19} width="10" height="4" rx="1" fill="#2a1f33" />
              </g>
            );
          })}
          {/* stalls */}
          <g>
            <rect x="60" y="200" width="86" height="34" rx="3" fill="#4a3558" />
            <path d="M52 202 L104 186 L156 202 Z" fill="#e7c26a" />
            <rect x="486" y="200" width="86" height="34" rx="3" fill="#4a3558" />
            <path d="M478 202 L530 186 L582 202 Z" fill="#e7c26a" />
          </g>
          {/* water reflection */}
          <g opacity="0.35" fill="#ffb347">
            <rect x="292" y="228" width="4" height="14" rx="2" />
            <rect x="314" y="232" width="4" height="12" rx="2" />
            <rect x="336" y="228" width="4" height="14" rx="2" />
          </g>
        </>
      )}

      {palette === 'loop' && (
        <>
          <defs>
            <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d9f2ea" />
              <stop offset="1" stopColor="#fdf4e3" />
            </linearGradient>
          </defs>
          <rect width="640" height="260" fill={`url(#${id('sky')})`} />
          {/* window with afternoon light */}
          <rect x="404" y="30" width="190" height="150" rx="4" fill="#bfe3ef" stroke="#e9dcc6" strokeWidth="8" />
          <line x1="499" y1="30" x2="499" y2="180" stroke="#e9dcc6" strokeWidth="6" />
          <line x1="404" y1="105" x2="594" y2="105" stroke="#e9dcc6" strokeWidth="6" />
          <path d="M412 178 L470 30 H512 L470 178 Z" fill="#fff3c9" opacity="0.55" />
          {/* blackboard */}
          <rect x="44" y="54" width="290" height="112" rx="4" fill="#2f5a4e" stroke="#a7815a" strokeWidth="7" />
          <g stroke="#e9f3ec" strokeWidth="3" strokeLinecap="round" opacity="0.85">
            <path d="M72 88 H150 M72 112 H196 M72 136 H120" />
            <path d="M232 140 V96 M232 118 H262 M262 118 V140" />
          </g>
          {/* wall clock at 3:15 */}
          <g>
            <circle cx="250" cy="42" r="26" fill="#fffaf0" stroke="#b98a63" strokeWidth="4" />
            <line x1="250" y1="42" x2="250" y2="56" stroke="#463730" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="250" y1="42" x2="266" y2="42" stroke="#463730" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="250" cy="42" r="2.4" fill="#463730" />
          </g>
          {/* desks */}
          <g fill="#e7c79f" stroke="#c29d76" strokeWidth="2">
            <rect x="70" y="196" width="120" height="12" rx="3" />
            <rect x="84" y="208" width="8" height="40" />
            <rect x="168" y="208" width="8" height="40" />
            <rect x="250" y="196" width="120" height="12" rx="3" />
            <rect x="264" y="208" width="8" height="40" />
            <rect x="348" y="208" width="8" height="40" />
          </g>
          <rect y="246" width="640" height="14" fill="#e3d2b9" />
          {/* loop swirl motif */}
          <g fill="none" stroke="#6fb3a4" strokeWidth="2.4" opacity="0.5">
            <path d="M540 222 a14 14 0 1 1 14 14" />
            <path d="M566 222 a14 14 0 1 1 -14 14" />
          </g>
        </>
      )}

      {palette === 'fog' && (
        <>
          <defs>
            <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3c4a5c" />
              <stop offset="0.55" stopColor="#7d8c9b" />
              <stop offset="1" stopColor="#c9d1d6" />
            </linearGradient>
          </defs>
          <rect width="640" height="260" fill={`url(#${id('sky')})`} />
          {/* platform canopy */}
          <path d="M0 74 H420 L452 96 H0 Z" fill="#2e3a48" />
          <rect x="392" y="96" width="12" height="132" fill="#2e3a48" />
          <rect x="60" y="96" width="8" height="132" fill="#33404f" />
          {/* station sign */}
          <rect x="150" y="112" width="150" height="44" rx="4" fill="#f5f2e8" opacity="0.92" />
          <g stroke="#3a4654" strokeWidth="3" strokeLinecap="round">
            <path d="M170 126 H230 M170 140 H262 M248 126 H280" />
          </g>
          <rect x="200" y="156" width="6" height="70" fill="#2e3a48" />
          {/* lamp */}
          <line x1="524" y1="108" x2="524" y2="180" stroke="#2e3a48" strokeWidth="5" />
          <circle cx="524" cy="104" r="16" fill="#ffe8a8" />
          <circle cx="524" cy="104" r="34" fill="#ffe8a8" opacity="0.22" />
          {/* tracks */}
          <g stroke="#2a3440" strokeWidth="3">
            <path d="M0 236 H640" />
            <path d="M0 250 H640" />
          </g>
          <g stroke="#2a3440" strokeWidth="3" opacity="0.7">
            {[40, 110, 180, 250, 320, 390, 460, 530, 600].map((x) => (
              <line key={x} x1={x} y1="232" x2={x - 8} y2="254" />
            ))}
          </g>
          {/* fog banks */}
          <g fill="#e7ecef">
            <ellipse cx="120" cy="196" rx="170" ry="22" opacity="0.55" />
            <ellipse cx="470" cy="182" rx="190" ry="20" opacity="0.45" />
            <ellipse cx="300" cy="224" rx="240" ry="18" opacity="0.5" />
          </g>
          {/* distant train lights in the fog */}
          <circle cx="588" cy="178" r="5" fill="#ffd27a" opacity="0.85" />
          <circle cx="588" cy="178" r="16" fill="#ffd27a" opacity="0.2" />
        </>
      )}

      {palette === 'ink' && (
        <>
          <defs>
            <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#141b33" />
              <stop offset="0.6" stopColor="#2c3a5c" />
              <stop offset="1" stopColor="#6b7a96" />
            </linearGradient>
            <radialGradient id={id('moon')} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fffdf5" />
              <stop offset="0.82" stopColor="#f1ead8" />
              <stop offset="1" stopColor="#d8cfb8" />
            </radialGradient>
          </defs>
          <rect width="640" height="260" fill={`url(#${id('sky')})`} />
          <g fill="#f6f1e2" opacity="0.75">
            <circle cx="84" cy="40" r="1.4" />
            <circle cx="170" cy="66" r="1.2" />
            <circle cx="238" cy="30" r="1.5" />
            <circle cx="520" cy="38" r="1.3" />
            <circle cx="578" cy="70" r="1.4" />
            <circle cx="456" cy="58" r="1.1" />
          </g>
          {/* paper moon */}
          <circle cx="444" cy="88" r="54" fill={`url(#${id('moon')})`} />
          <g stroke="#c9bfa6" strokeWidth="1.5" opacity="0.7" fill="none">
            <path d="M404 92 Q444 102 486 90" />
            <path d="M414 70 Q444 62 474 72" />
            <path d="M440 44 V132" />
          </g>
          {/* sea */}
          <rect y="186" width="640" height="74" fill="#1c2742" />
          <g stroke="#9fb0cc" strokeWidth="1.6" opacity="0.4" strokeLinecap="round">
            <path d="M400 204 H488 M420 214 H470 M410 224 H478 M430 234 H462" />
            <path d="M60 208 H150 M96 220 H128" />
          </g>
          {/* sanatorium window frame */}
          <g stroke="#0e1426" fill="none">
            <rect x="20" y="16" width="600" height="228" strokeWidth="10" />
            <line x1="320" y1="16" x2="320" y2="244" strokeWidth="5" opacity="0.6" />
          </g>
          {/* desk with manuscript */}
          <g>
            <rect x="44" y="214" width="176" height="12" rx="2" fill="#0e1426" />
            <rect x="78" y="196" width="84" height="18" rx="2" fill="#e9e2cf" transform="rotate(-4 120 205)" />
            <g stroke="#8b8470" strokeWidth="1.4" opacity="0.8">
              <path d="M88 202 H150 M90 208 H140" />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}
