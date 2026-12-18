const landscape = `<defs>
  <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#68ceff"/><stop offset=".52" stop-color="#d6fbff"/></linearGradient>
  <linearGradient id="grass" x2="0" y2="1"><stop stop-color="#b4ee71"/><stop offset=".44" stop-color="#ddf793"/><stop offset="1" stop-color="#8bdd65"/></linearGradient>
  <g id="cloud" fill="#fffefa"><path d="M-110 0q-16-28 28-30 14-34 45-26C-18-132 72-105 70-51Q109-61 122-29Q158-27 151-4Q115 14-110 0"/><path d="M-87 20h47m8 0h14" stroke="#fffefa" stroke-width="9" stroke-linecap="round"/></g>
  <g id="tree" stroke-linejoin="round" stroke-width="4"><path fill="#b47644" stroke="#725735" d="M-11 0l4-76h17l2 76z"/>
  <path fill="#4ec27b" stroke="#348766" d="M-41-112q-2-61 40-61t43 61c53 58-1 98-43 71-47 26-91-20-40-71Z"/>
  <path fill="#7bd85e" d="M-39-111Q-36-174 4-170C39-167 49-69 12-66Q-21-58-28-75Q-85-64-39-111"/>
  <path stroke="#c1f577" stroke-linecap="round" stroke-width="9" d="M-20-128l7-14m-29 51 3-4"/></g>
  <g id="bush"><path fill="#69c856" stroke="#409849" stroke-width="3" d="M-90 0q-5-38 39-37c11-71 106-63 102-5q38-7 42 42"/><path fill="#a1e94c" d="M-85-10q5-28 38-24C-40-97 47-88 49-41Q32-55 7-31q-34-19-48 9z"/></g>
  <g id="flower"><path fill="#5ab447" d="M-15 9q15-4 15 7Q3 4 18 6Q9 23 0 19z"/><path d="M0-5c-11-20-24 0-10 3-20 3-7 22 4 9 1 19 22 10 12-2 18 9 18-14 2-9 9-17-14-21-8-1" fill="currentColor"/><circle r="6" fill="#ffb928"/></g>
  <g id="tuft"><path fill="#6abe4a" d="M-12-4l9 4 1-10 4 10 11-6-8 11h-11z"/></g>
  <g id="fence" stroke="#b07c41" stroke-width="3" fill="#ffd689"><path d="M-26-34h55v14h-55z"/><path d="M-9 0v-46l9-7 9 7V0"/><circle cy="-27" r="2"/></g>
  </defs>`

function use(id: string, left: number, top: number, size: number, color = 'white') {
  return `<use href="#${id}" transform="translate(${left},${top}) scale(${size})" color="${color}"/>`
}

function bank(sign: number) {
  return `<g transform="scale(${sign},1)">
    ${use('tree', 588, 391, 1.3)}${use('tree', 472, 408, .83)}${use('tree', 245, 399, .6)}
    ${use('bush', 375, 418, .89)}${use('bush', 172, 410, .53)}
    ${Array.from({length: 13}, (_, index) => use('fence', 141+index*49, 428-index*3, .98)).join('')}
    ${use('bush', 516, 418, .96)}${use('bush', 331, 423, .63)}
    ${use('bush', 566, 828, 2.3)}${use('bush', 351, 846, 1.7)}${use('bush', 202, 846, 1.12)}
    ${use('flower', 183, 779, 1.04)}${use('flower', 222, 794, .81, '#ffa8ab')}
    ${use('flower', 355, 733, 1.33)}${use('flower', 393, 756, 1.04, '#ffad96')}
  </g>`
}

export function meadow() {
  const petals = Array.from({length: 124}, (_, index) => {
    const left = (index*313)%1747-872
    const depth = (index*71)%364
    if (Math.abs(left)<146) return ''
    return use(index%4===0 ? 'flower' : 'tuft',left,438+depth,.38+depth/510,index%3 ? '#fffdf0':'#ffb3b4')
  }).join('')
  return `<svg class="world" viewBox="-960 0 1920 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${landscape}<path fill="url(#sky)" d="M-960 0H960V800H-960Z"/>
    ${use('cloud',-268,221,.83)}${use('cloud',275,149,.72)}${use('cloud',-529,111,.7)}${use('cloud',553,286,1.34)}
    ${use('cloud',-105,104,.32)}${use('cloud',128,271,.5)}
    <path fill="#f4ffff" d="M-960 275Q-560 336-520 315t120 26Q-286 282-180 339q70-47 144 21 87-64 134-28 116-88 207-26 118-98 240 15L960 212v230H-960Z"/>
    <path fill="#91dfba" d="M-960 243Q-610 272-456 370Q-378 153-262 333Q-205 221-81 378Q112 271 184 332Q296 108 398 340Q515 190 680 329L960 245v211H-960Z"/>
    <path fill="#83d973" d="M-960 302Q-582 318-509 376Q-422 281-325 345Q-191 313-48 424Q235 318 286 365Q525 233 630 358L960 334V466H-960Z"/>
    <path fill="url(#grass)" d="M-960 399Q-570 353 0 418Q560 353 960 410V800H-960Z"/>
    <path fill="#eefca6" opacity=".66" d="M-760 509Q-270 381 296 469T700 470Q457 533 242 509T-760 509M-465 621Q-107 549 296 614Q-74 589-465 621"/>
    ${petals}${bank(1)}${bank(-1)}
  </svg>`
}
