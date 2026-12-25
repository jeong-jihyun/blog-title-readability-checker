/* 메뉴마다 쓰는 그림. 모두 직접 그린 SVG이며 색은 globals.css의 연두·하늘·남색 계열에 맞춘다. */

const INK = '#12344d', MINT = '#aeedb4', SKY = '#90caff', PALE = '#eaf6fb', LINE = '#c3dfeb', CORAL = '#ffb8a8', SUN = '#ffd97a'
type Face = 'smile' | 'happy' | 'look' | 'wink'

/** 손거울 친구. 유리 가운데가 (0,0)이다. */
function Mirror({ x, y, s = 1, tilt = 0, face = 'smile', children }: { x: number; y: number; s?: number; tilt?: number; face?: Face; children?: React.ReactNode }) {
  const dx = face === 'look' ? 4 : 0
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      <rect x="-7" y="34" width="14" height="34" rx="7" fill={SKY} stroke={INK} strokeWidth="2.5" />
      <circle r="38" fill="url(#art-g)" stroke={INK} strokeWidth="2.5" />
      <circle r="29" fill="#fff" stroke={INK} strokeWidth="2" />
      <path d="M-20-8A22 22 0 0 1-8-20" fill="none" stroke={SKY} strokeWidth="4" strokeLinecap="round" />
      <circle cx="-16" cy="7" r="4.5" fill={CORAL} opacity=".75" /><circle cx="16" cy="7" r="4.5" fill={CORAL} opacity=".75" />
      {face === 'happy' ? <path d="M-14-1q4-6 8 0M6-1q4-6 8 0" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
        : <><circle cx={-10 + dx} cy="-2" r="3.2" fill={INK} />{face === 'wink' ? <path d="M6-1q4-5 8 0" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" /> : <circle cx={10 + dx} cy="-2" r="3.2" fill={INK} />}</>}
      <path d={face === 'happy' ? 'M-7 7q7 9 14 0z' : `M${-5 + dx} 8q5 5 10 0`} fill={face === 'happy' ? CORAL : 'none'} stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {children}
    </g>
  )
}
const Star = ({ x, y, s = 1, c = SUN }: { x: number; y: number; s?: number; c?: string }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-8Q1.5-1.5 8 0Q1.5 1.5 0 8Q-1.5 1.5-8 0Q-1.5-1.5 0-8z" fill={c} />
const Bar = ({ x, y, w, c = LINE }: { x: number; y: number; w: number; c?: string }) => <rect x={x} y={y} width={w} height="6" rx="3" fill={c} />
const Paper = ({ x, y, w, h, children, tilt = 0 }: { x: number; y: number; w: number; h: number; tilt?: number; children?: React.ReactNode }) => <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}><rect x={x} y={y} width={w} height={h} rx="10" fill="#fff" stroke={INK} strokeWidth="2.5" />{children}</g>
const Pencil = ({ x, y, tilt }: { x: number; y: number; tilt: number }) => <g transform={`translate(${x} ${y}) rotate(${tilt})`} stroke={INK} strokeWidth="2.2" strokeLinejoin="round"><path d="M-6-44h12v8h-12z" fill={CORAL} /><path d="M-6-36h12V0h-12z" fill={SUN} /><path d="M-6 0h12L0 13z" fill="#fff" /><path d="M-2.2 8.5h4.4L0 13z" fill={INK} /></g>

const SCENES = {
  check: <><Paper x={24} y={26} w={82} h={104} tilt={-5}><Bar x={36} y={40} w={46} c={SKY} /><Bar x={36} y={56} w={58} /><Bar x={36} y={70} w={50} /><Bar x={36} y={84} w={58} c={MINT} /><Bar x={36} y={98} w={36} /></Paper><Mirror x={132} y={66} tilt={10} face="look" /><Star x={184} y={28} /><Star x={92} y={14} s={0.7} c={MINT} /></>,
  title: <><path d="M26 22h118a12 12 0 0 1 12 12v38a12 12 0 0 1-12 12H72l-14 16v-16H26a12 12 0 0 1-12-12V34a12 12 0 0 1 12-12z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="30" y="38" width="72" height="12" rx="6" fill="url(#art-g)" /><Bar x={30} y={60} w={50} /><g stroke={INK} strokeWidth="2.2"><rect x="12" y="116" width="104" height="20" rx="5" fill={SUN} /><path d="M26 116v8M40 116v11M54 116v8M68 116v11M82 116v8M96 116v11" strokeLinecap="round" /></g><Mirror x={150} y={82} s={0.88} tilt={6} face="wink" /><Star x={184} y={22} s={0.9} /></>,
  body: <><g stroke={INK} strokeWidth="2.5" strokeLinejoin="round"><path d="M100 48C84 34 48 32 22 40v84c26-8 62-6 78 8z" fill="#fff" /><path d="M100 48c16-14 52-16 78-8v84c-26-8-62-6-78 8z" fill={PALE} /></g><g fill="none" strokeWidth="5" strokeLinecap="round"><path d="M36 58c16-3 34-2 48 5" stroke={SKY} /><path d="M36 74c16-3 34-2 48 5M36 90c16-3 34-2 48 5" stroke={LINE} /><path d="M36 106c10-2 20-2 30 0" stroke={MINT} /></g><Mirror x={136} y={58} s={0.82} tilt={8} face="smile" /><Pencil x={60} y={44} tilt={28} /><Star x={20} y={22} s={0.8} /></>,
  history: <><g stroke={INK} strokeWidth="2.5" strokeLinejoin="round"><path d="M22 46a8 8 0 0 1 8-8h26l10 12h54a8 8 0 0 1 8 8v66a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z" fill={SKY} /><path d="M38 30h70a6 6 0 0 1 6 6v52H32V36a6 6 0 0 1 6-6z" fill="#fff" /></g><Bar x={44} y={42} w={40} c={MINT} /><Bar x={44} y={54} w={56} /><path d="M18 70h114l-8 56a8 8 0 0 1-8 6H34a8 8 0 0 1-8-6z" fill="url(#art-g)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M66 92v16M58 101l8 8 8-8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><Mirror x={154} y={74} s={0.86} tilt={8} face="happy" /><Star x={182} y={24} /></>,
  my: <><path d="M20 134h160" stroke={LINE} strokeWidth="5" strokeLinecap="round" /><Mirror x={96} y={62} tilt={-4} face="happy"><path d="M37 12c12-2 20-12 22-24M-37 12c-10 4-16 12-16 20" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><circle cx="60" cy="-16" r="5.5" fill={MINT} stroke={INK} strokeWidth="2.2" /></Mirror><g stroke={INK} strokeWidth="2.2" strokeLinejoin="round"><path d="M32 100c-14-4-16-18-14-26 10 2 16 12 14 26zM32 100c12-6 16-18 12-30-10 4-14 16-12 30z" fill={MINT} /><path d="M18 104h28l-4 28H22z" fill={CORAL} /></g><Star x={174} y={52} /><Star x={160} y={96} s={0.7} c={SKY} /></>,
  fix: <><Paper x={22} y={24} w={90} h={108} tilt={-3}><Bar x={35} y={40} w={60} /><Bar x={35} y={56} w={46} c={CORAL} /><path d="M34 59h48" stroke={INK} strokeWidth="2" strokeLinecap="round" /><Bar x={35} y={74} w={62} c={MINT} /><Bar x={35} y={90} w={50} c={MINT} /><Bar x={35} y={106} w={34} /></Paper><Pencil x={104} y={78} tilt={32} /><Mirror x={152} y={84} s={0.86} tilt={8} face="look" /><Star x={176} y={24} /><Star x={156} y={32} s={0.6} c={SKY} /></>,
  copy: <><g stroke={INK} strokeWidth="2.5" strokeLinejoin="round"><rect x="24" y="30" width="88" height="104" rx="12" fill="url(#art-g)" /><rect x="34" y="42" width="68" height="82" rx="6" fill="#fff" /><rect x="50" y="20" width="36" height="20" rx="7" fill={SUN} /></g><Bar x={44} y={56} w={46} c={SKY} /><Bar x={44} y={70} w={40} /><circle cx="68" cy="99" r="15" fill={MINT} stroke={INK} strokeWidth="2.5" /><path d="M61 99l5 6 9-11" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><Mirror x={148} y={68} s={0.94} tilt={8} face="happy" /><Star x={186} y={24} /><Star x={120} y={22} s={0.7} c={MINT} /></>,
  rules: <><g stroke={INK} strokeWidth="2.5"><rect x="18" y="30" width="98" height="100" rx="14" fill="#fff" /></g>{[[52, 84, SKY], [78, 54, MINT], [104, 74, SUN]].map(([y, x, c]) => <g key={y}><path d={`M34 ${y}h66`} stroke={LINE} strokeWidth="6" strokeLinecap="round" /><circle cx={x} cy={y} r="8.5" fill={c as string} stroke={INK} strokeWidth="2.5" /></g>)}<Mirror x={150} y={70} s={0.94} tilt={8} face="wink" /><Star x={186} y={24} /></>,
  empty: <><ellipse cx="100" cy="138" rx="54" ry="6" fill={PALE} /><Mirror x={100} y={62} face="look" /><path d="M150 34c0-9 14-9 14 0 0 6-7 6-7 12M157 55v.5" fill="none" stroke={SKY} strokeWidth="5" strokeLinecap="round" /><Star x={42} y={46} c={MINT} /></>,
}
export type Scene = keyof typeof SCENES
export function Art({ name, className = 'art' }: { name: Scene; className?: string }) {
  return <svg className={className} viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="art-g" x1="0" x2="1"><stop offset=".06" stopColor={MINT} /><stop offset=".88" stopColor={SKY} /></linearGradient></defs>{SCENES[name]}</svg>
}
