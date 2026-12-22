// Enamel miniatures. The locked medals use the same engraving as the coloured ones.
const motifs = {
  highFive: <>
    <path fill="#ed9849" d="M25 67Q27 59 38 51Q50 36 62 51Q76 61 76 70Q74 82 59 77Q50 74 40 77Q22 82 25 67Z"/>
    <g fill="#ffc16a">
      <ellipse cx="22" cy="43" rx="8" ry="12" transform="rotate(-26 22 43)"/>
      <ellipse cx="40" cy="29" rx="8" ry="12" transform="rotate(-12 40 29)"/>
      <ellipse cx="61" cy="29" rx="8" ry="12" transform="rotate(12 61 29)"/>
      <ellipse cx="79" cy="43" rx="8" ry="12" transform="rotate(26 79 43)"/>
    </g>
    <path fill="#b72c20" d="M50 71C21 53 47 50 50 58C56 47 77 56 50 71Z"/>
  </>,
  bullfinch: <>
    <path d="M9 75L85 62M66 65L74 77" stroke="#d7a259" strokeWidth="4"/>
    <path fill="#e64226" d="M28 52Q26 25 56 26Q79 28 79 46Q83 68 55 68Q30 69 28 52Z"/>
    <path fill="#1e3046" d="M50 33Q55 13 73 20Q85 26 79 46L69 48L62 38ZM38 54L14 76L19 80L55 58Z"/>
    <path fill="#68859d" d="M20 59Q34 16 60 39Q58 60 20 59Z"/>
    <path fill="#fff3cd" d="M30 43L56 46L51 51L25 49ZM72 32a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0"/>
    <path fill="#ecaf4a" d="M79 32L90 39L78 41Z"/>
    <g fill="#ff6341"><circle cx="69" cy="73" r="5"/><circle cx="80" cy="74" r="5"/></g>
  </>,
  aurora: <>
    <path fill="#59ddb4" d="M12 43Q29 19 47 32T88 24L82 39Q62 55 45 42T12 51Z"/>
    <path fill="#b4a1ef" d="M21 25Q36 15 50 24Q65 33 79 15Q71 39 48 30Q34 21 21 33Z"/>
    <path fill="#4a8aaa" d="M10 69L32 44L45 56L59 40L91 71Z"/>
    <path fill="#fff8d5" d="M15 64L32 44L44 56L33 52L29 57L26 55ZM38 64L59 40L84 64L65 54L62 59L54 52Z"/>
    <path fill="#8de0dd" d="M13 72Q41 67 86 73Q62 77 45 75L56 79L37 84L45 79Z"/>
  </>,
  train: <>
    <path fill="#d93a20" d="M18 37H55V69H18Z M56 47H78Q88 47 86 68H56Z"/>
    <path fill="#ffca59" d="M14 30H58V37H14Z M61 23H80V30L76 33V47H66V33L61 30Z M12 64H87V71H12Z"/>
    <path fill="#20495a" d="M25 42H46V57H25Z"/>
    <g fill="#f3c269" stroke="#712f20" strokeWidth="4">
      <circle cx="32" cy="70" r="12"/><circle cx="56" cy="72" r="9"/><circle cx="76" cy="72" r="9"/>
    </g>
    <path stroke="#905333" strokeWidth="4" d="M32 70H76"/>
    <path fill="#fff6da" d="M70 20Q73 8 61 13Q57 3 48 10Q38 7 39 17Q44 23 51 18Q55 23 62 18Z"/>
  </>,
  song: <>
    <path fill="#ffcd5a" d="M32 30L80 17V65A13 10-18 1 1 73 56V36L39 45V75A13 10-18 1 1 32 66Z"/>
    <path fill="#fffbce" d="M36 33L77 22L77 27L36 38ZM18 27L21 36L29 39L21 42L18 51L15 42L7 39L15 36Z"/>
  </>,
  echo: <>
    <path d="M10 22Q43 62 90 23" stroke="#ffcd66" fill="none" strokeWidth="4"/>
    <g fill="#cf9246"><rect x="14" y="29" width="12" height="10" rx="2"/><rect x="43" y="42" width="14" height="11" rx="2"/><rect x="73" y="29" width="12" height="10" rx="2"/></g>
    <path fill="#ff6040" d="M14 39H26C41 57 20 68 20 68S0 57 14 39Z"/>
    <path fill="#ffdd4e" d="M43 53H57C72 73 50 85 50 85S27 73 43 53Z"/>
    <path fill="#5ed7ad" d="M73 39H85C100 57 79 68 79 68S59 57 73 39Z"/>
    <path stroke="#fffee6" strokeWidth="4" fill="none" d="M17 44L15 50M47 58L45 65M76 44L74 50"/>
  </>,
  feed: <g transform="rotate(-20 50 50)">
    <path fill="#80c7c7" d="M8 50Q28 12 70 44L90 31L86 50L90 69L70 56Q31 87 8 50Z"/>
    <path fill="#fff2c7" d="M8 50Q20 29 38 31Q31 48 38 68Q16 65 8 50Z"/>
    <path fill="#337f8d" d="M34 30L51 19L59 35ZM38 67L51 79L58 65Z"/>
    <circle fill="#17303b" cx="23" cy="46" r="4"/>
    <path d="M43 41q9 5 0 10m12-5q9 5 0 10m-13-3q9 5 0 10" fill="none" stroke="#38838c" strokeWidth="3"/>
  </g>,
  midnight: <>
    <circle cx="50" cy="50" r="37" fill="#df9431"/><circle cx="50" cy="50" r="31" fill="#fff0b7"/>
    <g stroke="#984a22" strokeWidth="3">{Array.from({ length: 12 }, (_, i) =>
      <path key={i} d="M50 24V28" transform={`rotate(${i * 30} 50 50)`}/>)}</g>
    <path d="M50 29V50L39 36" stroke="#692720" strokeWidth="5" fill="none"/>
    <circle cx="50" cy="50" r="4.5" fill="#ba331c"/>
  </>,
  fox: <>
    <path fill="#dc6520" d="M14 15L38 30Q50 25 62 30L86 15L83 52L90 60L50 84L10 60L17 52Z"/>
    <path fill="#732615" d="M20 24L32 32L22 42ZM80 24L68 32L78 42Z"/>
    <path fill="#fff1bc" d="M10 60Q32 46 50 69Q68 46 90 60L50 85Z"/>
    <path fill="none" stroke="#391e15" strokeWidth="4" d="M29 48L37 52M71 48L63 52"/>
    <path fill="#2c1f1a" d="M41 69Q50 66 59 69Q50 86 41 69Z"/>
  </>,
  key: <g transform="rotate(-40 50 50)" stroke="#ffcc5a" fill="none">
    <circle cx="27" cy="50" r="15" strokeWidth="9"/>
    <path d="M43 50H90M70 50V64M84 50V60" strokeWidth="10"/>
  </g>,
  gold: <>
    <path fill="#ffc344" d="M15 70L14 48Q13 24 44 26Q66 17 75 40Q85 46 84 26L94 26Q97 65 71 55L69 78H54L52 64H32L30 78H15Z"/>
    <path fill="#d97725" d="M56 36C25 18 27 68 48 57Q59 51 56 36Z"/>
    <circle cx="65" cy="39" r="3" fill="#662f1b"/>
    <path fill="#fffcbd" d="M65 47L78 55L65 53ZM29 8L32 16L40 19L32 22L29 30L26 22L18 19L26 16Z"/>
  </>,
}

export function MedalArt({ id }) {
  return (
    <svg className="secret-emblem" viewBox="0 0 100 100" aria-hidden="true"
      strokeLinejoin="round" strokeLinecap="round">
      {motifs[id]}
    </svg>
  )
}

// A pair of holly sprigs frame the title like the greenery on the room counter.
export function Sprig({ right = false }) {
  return (
    <svg className={'secret-sprig' + (right ? ' right' : '')} viewBox="0 0 158 90" aria-hidden="true">
      <defs>
        <linearGradient id={right ? 'leaf-r' : 'leaf-l'} x1="0" x2=".45" y1="0" y2="1">
          <stop stopColor="#9bba40"/><stop offset=".48" stopColor="#437220"/><stop offset=".5" stopColor="#2c591d"/><stop offset="1" stopColor="#102d19"/>
        </linearGradient>
      </defs>
      {[0, 27, -29, 71, 109].map((angle, i) => <g key={angle} transform={`translate(39 33) rotate(${angle}) scale(${[1,.74,.72,.68,.59][i]})`}>
        <path fill={right ? 'url(#leaf-r)' : 'url(#leaf-l)'} stroke="#1b3510" strokeWidth="1.4"
          d="M0 0Q15-4 23-22Q40-11 60-19Q74-7 99 0Q78 3 66 17Q50 11 31 22Q25 10 0 0"/>
        <path fill="none" stroke="#d7bb52" opacity=".7" d="M0 0L91 0M25 0L43-11M35 0L55 10M57 0L71-6"/>
      </g>)}
      {[[26,33],[46,26],[43,45]].map(([x,y])=><g key={x}>
        <circle cx={x} cy={y} r="11" fill="#770f08"/><circle cx={x-1} cy={y-2} r="9" fill="#cd3114"/>
        <circle cx={x-4} cy={y-5} r="3" fill="#ffbd72"/>
      </g>)}
    </svg>
  )
}
