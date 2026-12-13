import { useEffect, useImperativeHandle, useRef, useState } from 'react'

const asleep = { mood: 'sleep' }
const purr = 'cat-purr.mp3'

// The windowsill cat tucked up by the hearth. The paws stay planted as the
// shoulders rise. Each ear turns about its base and the tail pivots at the hip.
export default function PairsCat({ ref, sceneSounds }) {
  const svg = useRef(null)
  const stroke = useRef(null)
  const timer = useRef()
  const [{ mood, pair }, setReaction] = useState(asleep)

  function settleAfter(ms) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      stroke.current = null
      setReaction(asleep)
    }, ms)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { sceneSounds.preload(purr) }, [sceneSounds])

  // Only the second card turning over can signal success. Restoring a saved
  // board (including one with eleven pairs) must never wake the cat.
  useImperativeHandle(ref, () => ({
    cheer(count, last, index) {
      if (document.hidden || !svg.current.getClientRects().length) return
      stroke.current = null
      svg.current.style.setProperty('--look-up', (-3 + Math.floor(index / 6)) + 'px')
      setReaction({ mood: last ? 'win' : 'pair', pair: count })
      settleAfter(last ? 2800 : 1350)
    },
  }))

  useEffect(() => {
    // Following the mitten extends the same pose and the same breath.
    if (mood === 'pet' && !document.hidden) {
      sceneSounds.play(purr, { loop: true, volume: .14 })
      function hush() {
        if (!document.hidden) return
        sceneSounds.stop(purr)
        clearTimeout(timer.current)
        stroke.current = null
        setReaction(asleep)
      }
      document.addEventListener('visibilitychange', hush)
      return () => {
        document.removeEventListener('visibilitychange', hush)
        sceneSounds.stop(purr, .24)
      }
    }
    if (mood !== 'win') return
    // Let the chime land first. Only the final pair gets a meow.
    const voice = setTimeout(() => {
      if (!document.hidden) sceneSounds.play('cat_meow.mp3', { volume: .32 })
    }, 350)
    return () => { clearTimeout(voice); sceneSounds.stop('cat_meow.mp3') }
  }, [mood, sceneSounds])

  function pet(x = 100) {
    const lean = Math.max(-1, Math.min(1, (x - 110) / 95))
    svg.current.style.setProperty('--pet-x', 9 * lean + 'px')
    svg.current.style.setProperty('--pet-roll', 5 + 9 * lean + 'deg')
    if (mood !== 'pet') setReaction({ mood: 'pet' })
    settleAfter(1150)
  }
  function move(e) {
    if (!e.isPrimary) return
    const box = svg.current.getBoundingClientRect()
    const x = (e.clientX - box.left) * 300 / box.width
    const y = (e.clientY - box.top) * 290 / box.height
    const prev = stroke.current
    if (!prev || prev.id !== e.pointerId || e.timeStamp - prev.time > 400) {
      stroke.current = { id: e.pointerId, x, y, time: e.timeStamp }
      return
    }
    // Measure displacement in the cat's viewBox. Hover and tiny hand jitter
    // don't count, and once petting, the head follows the mitten more closely.
    if (Math.hypot(x - prev.x, y - prev.y) < (mood === 'pet' ? 3 : 24)) return
    stroke.current = { id: e.pointerId, x, y, time: e.timeStamp }
    pet(x)
  }
  function endStroke() { stroke.current = null }

  return (
    <svg ref={svg} className="pairs-cat" data-mood={mood} viewBox="0 0 300 290" fill="none"
      strokeLinecap="round" strokeLinejoin="round" role="button" aria-label="Погладить кота" tabIndex={0}
      onPointerEnter={move} onPointerMove={move} onPointerLeave={endStroke} onPointerCancel={endStroke}
      onClick={() => { if (mood !== 'pet') pet() }}
      onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        if (!e.repeat) pet()
      }}>
      <defs>
        <radialGradient id="nap-shadow">
          <stop stopColor="#1c0302" stopOpacity=".96" />
          <stop offset=".7" stopColor="#250503" stopOpacity=".82" />
          <stop offset="1" stopColor="#200203" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nap-coat" cx=".53" cy="0" r=".96">
          <stop stopColor="#ffde88" /><stop offset=".24" stopColor="#ffa346" />
          <stop offset=".54" stopColor="#ee7128" /><stop offset=".85" stopColor="#ae3f15" />
          <stop offset="1" stopColor="#69200e" />
        </radialGradient>
        <radialGradient id="nap-cream" cx=".56" cy=".2" r=".8">
          <stop stopColor="#fff8d9" /><stop offset=".57" stopColor="#ffe4b2" />
          <stop offset=".86" stopColor="#e9ac78" /><stop offset="1" stopColor="#ac5531" />
        </radialGradient>
        <linearGradient id="nap-ear" x2="0" y2="1">
          <stop stopColor="#f58057" /><stop offset=".55" stopColor="#ffba8b" /><stop offset="1" stopColor="#ffda91" />
        </linearGradient>
        <radialGradient id="nap-blush">
          <stop stopColor="#f36a56" stopOpacity=".58" /><stop offset="1" stopColor="#ff785c" stopOpacity="0" />
        </radialGradient>
        <g id="nap-eye">
          <ellipse rx="11.6" ry="12.2" fill="#6a3017" stroke="#482014" strokeWidth="2.1" />
          <path d="M-10 2Q-2 12 10 1Q7 11 0 11Q-8 11-10 2" fill="#d78a34"/>
          <g className="nap-pupil">
            <ellipse rx="7.5" ry="8.5" fill="#271815" />
            <circle cx="-3" cy="-4" r="3.3" fill="#fff9db"/>
            <circle cx="4" cy="2" r="1.45" fill="#ffe5aa"/>
          </g>
        </g>
        <path id="nap-star" d="M0-12Q2-2 9 0Q2 2 0 12Q-2 2-9 0Q-2-2 0-12" fill="#fff4b1" stroke="#ffbf46" strokeWidth="2"/>
        <g id="nap-paw">
          <path d="M-23 4Q-24-11-6-15Q13-19 22-5Q28 9 15 13Q11 19 3 16Q-5 20-12 15Q-22 16-23 4" fill="url(#nap-cream)" stroke="#812e19" strokeWidth="1.6"/>
          <path d="M-12 15Q-14 9-11 5M3 16Q0 10 3 6" stroke="#ad6043" strokeWidth="1.8"/>
        </g>
        <g id="nap-ear-shape">
          <path d="M-15 9Q-25-15-17-44Q-15-53-5-47Q14-37 27-9" fill="url(#nap-coat)" stroke="#a53b14" strokeWidth="2"/>
          <path d="M-17-41Q-16-53-3-45Q11-37 21-21" stroke="#ffdb83" strokeWidth="3"/>
          <path d="M-9-3Q-17-19-11-39Q3-32 15-13" fill="url(#nap-ear)"/>
          <path d="M-13-6L-14-19L-8-13L-8-22L2-10" fill="#ffe1a3"/>
        </g>
      </defs>
      <ellipse cx="153" cy="179" rx="150" ry="103" fill="url(#nap-shadow)" />
      <ellipse cx="113" cy="208" rx="110" ry="22" fill="url(#nap-shadow)" />
      <ellipse cx="176" cy="245" rx="91" ry="32" fill="url(#nap-shadow)" opacity=".8" />
      <g className="nap-breath">
        <path d="M76 148C63 91 120 31 189 31C255 29 288 94 269 153Q250 207 161 201L92 193Z"
          fill="url(#nap-coat)" stroke="#89300e" strokeWidth="2"/>
        <path d="M102 79Q128 44 164 37L161 34L179 34L174 31Q232 27 257 74" stroke="#ffc968" strokeWidth="4"/>
        <path d="M141 44Q155 54 160 76Q162 52 155 39M177 32Q191 42 195 64Q201 52 193 32M212 36Q234 49 231 75Q244 61 235 47" fill="#bd481a" opacity=".56"/>
        <path d="M203 58Q212 64 214 73M132 61Q139 65 141 72M244 77L249 86" stroke="#ffd679" strokeWidth="2.6"/>
        <path className="nap-rim" d="M125 54Q165 20 212 36Q252 48 266 90Q243 49 213 45L221 50Q186 31 164 40L171 41Q152 40 125 54" fill="#ffefae"/>
        <path d="M89 175Q142 143 218 159L212 189Q172 210 103 196" fill="url(#nap-cream)"/>
      </g>
      <ellipse cx="165" cy="146" rx="63" ry="70" fill="url(#nap-shadow)" opacity=".43"/>
      <path d="M192 116C260 81 289 187 220 202Q187 209 165 195Q153 180 177 164L187 160Q164 139 192 116" fill="url(#nap-coat)"/>
      <path d="M179 136Q196 151 211 151L207 147Q239 152 240 180Q237 207 195 201L166 192L190 161Q179 150 179 136" fill="url(#nap-cream)"/>
      <path d="M205 167Q196 159 181 161M228 115Q231 126 222 134M242 125Q246 137 235 144" stroke="#b0461d" strokeWidth="4" opacity=".6"/>
      <use href="#nap-paw" transform="translate(181 186) rotate(-8)" />
      <g className="nap-tail">
        <path d="M249 113C293 126 291 199 251 227Q212 257 147 250Q113 247 109 230Q112 211 143 214C216 220 259 200 249 158"
          fill="url(#nap-coat)" stroke="#782711" strokeWidth="1.7"/>
        <path d="M249 114Q282 128 277 174Q267 144 247 142" fill="url(#nap-coat)"/>
        <path d="M251 169Q271 168 280 187L276 197Q265 182 249 180M241 193Q259 199 263 216L252 226Q253 212 231 201M212 210Q230 222 226 240L214 245Q219 228 198 213M172 215Q190 225 184 249L173 250Q179 229 161 215" fill="#9f3114" opacity=".7"/>
        <path d="M157 215L162 225L156 223L160 237L153 233L154 250C122 252 92 237 109 220Q118 211 157 215" fill="url(#nap-cream)"/>
        <path d="M114 222Q123 211 151 216M193 215Q228 211 243 191" stroke="#ffd27b" strokeWidth="2.5"/>
      </g>
      <use href="#nap-paw" transform="translate(62 195) rotate(8) scale(1.09)" />
      <use href="#nap-paw" transform="translate(119 193) rotate(-9) scale(1.17)" />
      <path d="M45 150Q85 118 148 147L142 183Q105 173 91 188Q72 175 45 183Z" fill="url(#nap-cream)"/>
      <ellipse className="nap-chin" cx="98" cy="177" rx="78" ry="22" fill="url(#nap-shadow)" opacity=".72"/>
      <g className="nap-nod">
        <g className="nap-face">
          <g transform="translate(52 106) rotate(2)"><use href="#nap-ear-shape" className="nap-ear-left" /></g>
          <g transform="translate(139 104) scale(-1 1)"><use href="#nap-ear-shape" className="nap-ear-right" /></g>
          <path d="M32 132Q45 89 87 85L81 81Q89 79 98 83L94 78Q105 80 110 86Q152 91 164 128L169 138L164 137L171 150L166 148C169 180 122 190 96 189C62 189 22 178 26 151L21 153L29 140L24 142Z"
            fill="url(#nap-coat)" stroke="#913414" strokeWidth="1.6"/>
          <path d="M51 104Q65 89 89 86M99 81L108 87Q126 89 140 99" stroke="#ffdc83" strokeWidth="2.6"/>
          <path d="M67 93Q68 108 79 114Q76 101 79 88M113 88Q119 102 115 113Q125 107 127 92M32 131Q39 137 51 136L36 124M161 128Q149 137 142 134L156 121" fill="#c95423" opacity=".74"/>
          <path d="M26 151Q40 154 66 144Q87 138 92 109L95 114L98 98L102 117L106 113Q110 140 133 145L130 141Q151 150 167 148Q164 184 99 189Q39 185 26 151" fill="url(#nap-cream)"/>
          <ellipse cx="52" cy="152" rx="20" ry="11" fill="url(#nap-blush)"/>
          <ellipse cx="143" cy="152" rx="20" ry="11" fill="url(#nap-blush)"/>
          <path className="nap-closed" d="M51 135Q63 147 77 136M117 136Q131 147 144 134" stroke="#4c2417" strokeWidth="4.3"/>
          <path className="nap-happy" d="M51 139Q64 124 77 139M117 139Q131 124 144 139" stroke="#4c2417" strokeWidth="4.3"/>
          <g className="nap-eyes">
            <use href="#nap-eye" x="64" y="135" />
            <use href="#nap-eye" x="130" y="135" />
          </g>
          <path d="M55 120Q61 116 67 118M126 118Q132 115 138 119" stroke="#ffdf96" strokeWidth="3.3"/>
          <path className="nap-meow" d="M89 161Q98 166 105 161Q103 175 97 175Q91 175 89 161" fill="#cd5450" stroke="#773820" strokeWidth="2"/>
          <path d="M97 152L97 158M86 160Q92 166 97 158Q103 166 110 159" stroke="#773820" strokeWidth="2.4"/>
          <path d="M89 149Q90 144 97 146Q104 144 106 149Q98 161 89 149" fill="#e47766" stroke="#983c29" strokeWidth="1.2"/>
          <path d="M93 148L96 148" stroke="#ffd6aa" strokeWidth="2"/>
          <path d="M62 157Q30 151 7 158M62 162Q32 162 12 174M135 156Q165 149 190 154M134 161Q165 160 184 169" stroke="#ffefbe" strokeWidth="1.7"/>
          <path d="M69 154h.1M75 160h.1M66 164h.1M127 154h.1M119 160h.1M128 164h.1" stroke="#b56342" strokeWidth="2.7"/>
        </g>
      </g>
      {mood === 'pet' && <g className="nap-love">
        <path d="M88 46C79 38 62 29 69 17Q76 7 88 17Q101 5 108 18C114 30 95 41 88 46Z"
          fill="#eb4444" stroke="#ffdb8d" strokeWidth="2.6"/>
        <path d="M74 23Q75 17 81 19" stroke="#fff4d2" strokeWidth="3.2"/>
      </g>}
      {pair && <g key={pair} className="nap-stars">
        <use href="#nap-star" x="44" y="24" />
        <use href="#nap-star" transform="translate(73 12) scale(.6)" />
        {mood === 'win' && <use href="#nap-star" x="116" y="14" />}
      </g>}
      {/* Keep the stroke target still while the cat leans into the gesture. */}
      <path className="nap-fur" d="M26 133L34 64Q39 51 79 83L106 77C174-8 277 31 277 136Q306 257 145 252Q98 251 108 211Q32 223 35 175Q20 161 26 133Z" />
    </svg>
  )
}
