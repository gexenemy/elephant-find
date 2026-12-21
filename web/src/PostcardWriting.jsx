import { useId, useState } from 'react'
import './postcardWriting.css'

// Pen travel in the original 1920 × 1280 print. Each entry is a mask path,
// brush diameter, duration and start in the original pen rhythm. Only the JPEG
// supplies the visible ink, including the dry edges of the chalk.
const flag = [
  ['M1315 148 C1327 130 1302 121 1283 152 C1254 200 1280 230 1307 196', 18, 355, 80],
  ['M1356 141 L1331 212', 16, 130, 520],
  ['M1337 177 L1368 180', 13, 75, 662],
  ['M1379 145 Q1363 182 1354 214', 16, 140, 753],
  ['M1398 178 C1385 165 1363 217 1383 213 C1397 211 1406 179 1394 177 Q1385 188 1403 190 L1414 189', 15, 225, 921],
  ['M1414 189 C1449 173 1449 142 1433 157 C1418 170 1398 224 1417 218 C1432 214 1440 183 1420 191 L1413 196', 16, 260, 1146],
  ['M1455 185 Q1430 234 1453 221 C1466 212 1465 193 1446 204', 16, 175, 1426],
  ['M1483 190 C1470 220 1463 239 1485 219', 15, 108, 1617],
  ['M1485 228 L1510 193 L1506 226 Q1540 184 1536 203 C1531 220 1520 243 1532 239', 15, 225, 1737],
  ['M1300 246 C1310 233 1331 239 1310 257 C1279 285 1295 294 1318 277', 16, 218, 2172],
  ['M1351 247 C1338 234 1316 288 1337 285 C1350 284 1360 239 1345 246 Q1339 258 1357 260', 16, 190, 2414],
  ['M1391 251 C1380 235 1356 277 1366 282 Q1377 289 1394 248', 15, 153, 2624],
  ['M1394 248 C1389 262 1370 338 1346 322 C1336 313 1361 293 1390 287', 16, 229, 2777],
  ['M1425 254 C1411 241 1388 298 1411 292 C1424 288 1437 249 1418 253 Q1413 267 1433 267', 15, 188, 3027],
  ['M1429 297 L1456 260 L1453 291 Q1492 242 1482 274 C1477 292 1469 312 1481 306', 16, 240, 3231],
  ['M1519 253 L1502 296', 16, 129, 3549],
  ['M1499 309 L1497 313', 15, 75, 3736],
]
const sky = [
  ['M179 155 C177 123 143 128 125 155 C103 186 102 241 138 280 Q166 306 210 284', 35, 265, 0],
  ['M210 284 C238 267 244 222 226 210 C207 195 193 218 201 231 Q205 242 215 236', 25, 155, 265],
  ['M312 87 C301 131 332 213 320 234', 33, 120, 500],
  ['M285 176 Q322 144 366 144', 26, 85, 640],
  ['M378 57 C354 64 360 201 384 210 Q400 218 409 188', 28, 170, 745],
  ['M445 119 C420 107 409 144 414 164 C420 185 452 174 450 140 Q450 127 441 119 L451 128 Q479 119 498 85', 29, 215, 935],
  ['M498 85 C517 43 480 36 477 77 C475 94 476 129 480 155 C484 190 512 174 510 133 C508 100 486 111 478 134', 29, 285, 1150],
  ['M538 98 Q537 180 558 164 C581 144 571 123 541 129', 24, 150, 1460],
  ['M594 92 Q585 177 610 150', 22, 80, 1630],
  ['M625 146 Q635 176 658 95 C670 159 676 152 715 87 C697 145 717 193 752 170 C768 160 755 139 750 157', 31, 285, 1735],
  ['M270 314 C283 291 320 281 301 321 C271 379 304 398 333 348', 26, 185, 2215],
  ['M361 272 C335 274 331 340 364 335 C389 331 387 259 356 274', 25, 160, 2425],
  ['M444 250 C417 228 394 296 413 307 Q428 315 448 270', 25, 135, 2605],
  ['M444 239 C461 303 462 405 422 401 C412 400 406 372 421 348 Q438 320 474 294', 29, 270, 2740],
  ['M498 226 C479 245 482 283 505 279 C530 275 535 219 510 223 L498 226', 23, 155, 3020],
  ['M536 277 Q551 302 569 205 Q583 309 621 206 C601 275 640 287 646 265', 30, 305, 3195],
]

// Feather the paper around each letter into the local yellow or sky blue.
// Center, radii, paper sample and index of the last stroke under the patch.
const yellow = [
  [1297, 172, 46, 74, '#f4d652', 0],
  [1356, 179, 53, 63, '#f4d653', 3],
  [1393, 195, 36, 37, '#f4d655', 4],
  [1427, 188, 42, 58, '#f4d652', 5],
  [1464, 209, 46, 41, '#f4d653', 7],
  [1513, 217, 42, 49, '#f4d650', 8],
  [1325, 264, 64, 43, '#f4d651', 10],
  [1376, 273, 39, 50, '#f4d651', 12],
  [1358, 312, 32, 28, '#f4d651', 12],
  [1418, 273, 38, 38, '#f4d650', 13],
  [1462, 282, 53, 43, '#f4d650', 14],
  [1509, 284, 34, 56, '#f4d64e', 16],
]
const blue = [
  [164, 215, 119, 130, '#416f7b', 1],
  [350, 150, 117, 138, '#3e6c79', 4],
  [466, 114, 106, 114, '#3e6b78', 6],
  [584, 129, 99, 77, '#406c78', 8],
  [696, 131, 117, 87, '#3d6b79', 9],
  [323, 330, 106, 93, '#3d6b78', 11],
  [385, 291, 89, 82, '#3b6776', 12],
  [432, 323, 71, 129, '#3a6673', 13],
  [513, 254, 64, 67, '#3c6876', 14],
  [589, 249, 101, 79, '#3e6976', 15],
]

// Scale the pauses between strokes along with the strokes themselves.
// Round the boundaries so the last mark lands exactly on the final pose.
function fitPen(path, duration) {
  const first = path[0][3]
  const last = path.at(-1)
  const span = last[3] + last[2] - first
  const at = ms => Math.round((ms - first) * duration / span)
  return path.map(([d, width, time, start]) => [d, width, at(start + time) - at(start), at(start)])
}

export default function PostcardWriting({ second = false, writing, delay = 0, duration, heartPrint }) {
  const id = useId()
  const [finished, setFinished] = useState(false)
  if (finished) return null

  const strokes = fitPen(second ? sky : flag, duration)
  const paper = second ? blue : yellow
  const [x, y, w, h] = second ? [32, 0, 800, 464] : [1248, 96, 312, 252]
  const style = {
    left: x * 100 / 1920 + '%', top: y * 100 / 1280 + '%',
    width: w * 100 / 1920 + '%', height: h * 100 / 1280 + '%',
  }
  return <>
    <svg className={writing ? 'postcard-writing writing' : 'postcard-writing'} style={style}
      viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        {writing && <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h}>
          <rect x={x} y={y} width={w} height={h} fill="white" />
          <g fill="none" stroke="black" strokeLinecap="round" strokeLinejoin="round">
            {strokes.map(([d, width, time, start]) => (
              <path key={start} d={d} pathLength="1" strokeWidth={width}
                style={{ animationDuration: time + 'ms', animationDelay: (delay + start) + 'ms' }} />
            ))}
          </g>
        </mask>}
      </defs>
      <g mask={writing ? `url(#${id})` : undefined}>
        {paper.map(([cx, cy, rx, ry, color, last], i) => {
          const [, , time, start] = strokes[last]
          return <g className="postcard-paper-tone" key={i} fill={color} transform={`translate(${cx} ${cy}) scale(${rx} ${ry})`}
            style={{ animationDelay: (delay + start + time) + 'ms' }}
            onAnimationEnd={second && i === paper.length - 1 ? () => setFinished(true) : undefined}>
            {/* Approximate the soft edge with solid fills. Cold SVG gradients
                can delay the first rotation on integrated graphics. */}
            <circle r=".98" fillOpacity=".12" />
            <circle r=".935" fillOpacity=".25" />
            <circle r=".89" fillOpacity=".33" />
            <circle r=".845" fillOpacity=".5" />
            <circle r=".8" />
          </g>
        })}
      </g>
    </svg>
    {!second && <span className={writing ? 'postcard-heart writing' : 'postcard-heart'} aria-hidden="true"
      style={{ '--stamp': (delay + duration) + 'ms' }}
      onAnimationEnd={event => {
        if (event.animationName === 'postcard-seal') setFinished(true)
      }}>
      <span className="postcard-stamp" style={heartPrint} />
    </span>}
  </>
}
