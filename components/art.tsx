/** 메뉴마다 쓰는 그림. 파일은 public/art/이름.webp이고, 배경이 투명해야 한다. */
const SIZE = { check: [388, 440], title: [560, 357], body: [453, 440], history: [435, 440], my: [495, 440], fix: [436, 440], copy: [560, 389], rules: [560, 421], empty: [394, 440] } as const
export type Scene = keyof typeof SIZE
export function Art({ name, className = 'art' }: { name: Scene; className?: string }) {
  return <img className={className} src={`/art/${name}.webp`} width={SIZE[name][0]} height={SIZE[name][1]} alt="" decoding="async" />
}
