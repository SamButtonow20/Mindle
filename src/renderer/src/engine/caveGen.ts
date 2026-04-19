export type TileType = 'wall' | 'floor' | 'ore_s' | 'ore_m' | 'ore_l' | 'spike' | 'exit'

export interface CaveData {
  W: number
  H: number
  tiles: TileType[][]
  playerStart: { x: number; y: number }   // float world coords (tile centre)
  oreValues: Record<string, number>
  batSpawns: { x: number; y: number }[]   // float world coords
}

function makeRng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5
    return (s >>> 0) / 0xffffffff
  }
}

interface Room { x: number; y: number; w: number; h: number }

function overlaps(rooms: Room[], r: Room): boolean {
  return rooms.some(o =>
    r.x <= o.x + o.w && r.x + r.w >= o.x &&
    r.y <= o.y + o.h && r.y + r.h >= o.y
  )
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function generateCave(depth: number, seed: number): CaveData {
  const W = 22, H = 16
  const tiles: TileType[][] = Array.from({ length: H }, () => new Array<TileType>(W).fill('wall'))
  const rng = makeRng(seed * 2053 + depth * 7919)

  // ── Rooms ─────────────────────────────────────────────────────────────────
  const rooms: Room[] = []
  const targetRooms = Math.min(4 + depth, 10)

  for (let attempt = 0; attempt < 300 && rooms.length < targetRooms; attempt++) {
    const w = 3 + Math.floor(rng() * 5)
    const h = 3 + Math.floor(rng() * 4)
    const x = 1 + Math.floor(rng() * (W - w - 1))
    const y = 1 + Math.floor(rng() * (H - h - 1))
    const room: Room = { x, y, w, h }
    if (!overlaps(rooms, room)) {
      rooms.push(room)
      for (let ry = y; ry < y + h; ry++)
        for (let rx = x; rx < x + w; rx++)
          tiles[ry][rx] = 'floor'
    }
  }

  if (rooms.length < 2) {
    const r1 = { x: 1, y: 1, w: 5, h: 5 }
    const r2 = { x: 15, y: 10, w: 5, h: 5 }
    rooms.push(r1, r2)
    for (const r of [r1, r2])
      for (let ry = r.y; ry < r.y + r.h; ry++)
        for (let rx = r.x; rx < r.x + r.w; rx++)
          tiles[ry][rx] = 'floor'
  }

  // ── Corridors ─────────────────────────────────────────────────────────────
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i]
    const ax = Math.floor(a.x + a.w / 2), ay = Math.floor(a.y + a.h / 2)
    const bx = Math.floor(b.x + b.w / 2), by = Math.floor(b.y + b.h / 2)
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) tiles[ay][x] = 'floor'
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) tiles[y][bx] = 'floor'
  }

  // ── Border walls (wall tiles adjacent to at least one floor tile) ─────────
  const borders: { x: number; y: number }[] = []
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (tiles[y][x] !== 'wall') continue
      if (
        tiles[y - 1][x] === 'floor' || tiles[y + 1][x] === 'floor' ||
        tiles[y][x - 1] === 'floor' || tiles[y][x + 1] === 'floor'
      ) borders.push({ x, y })
    }
  }
  shuffle(borders, rng)

  // ── Ore embedded in border walls ──────────────────────────────────────────
  const oreValues: Record<string, number> = {}
  const fr = rooms[0]
  const lr = rooms[rooms.length - 1]
  // Keep first-room border clear so the player isn't immediately mining
  const firstRoomBorder = new Set(
    borders.filter(b => b.x >= fr.x - 1 && b.x <= fr.x + fr.w && b.y >= fr.y - 1 && b.y <= fr.y + fr.h)
           .map(b => `${b.x},${b.y}`)
  )

  const oreTarget = Math.min(borders.length, 6 + depth * 3)
  let orePlaced = 0
  for (const { x, y } of borders) {
    if (orePlaced >= oreTarget) break
    if (firstRoomBorder.has(`${x},${y}`)) continue
    if (tiles[y][x] !== 'wall') continue  // might have been taken by exit already
    const r = rng()
    const type: TileType = r < 0.55 ? 'ore_s' : r < 0.85 ? 'ore_m' : 'ore_l'
    const base = type === 'ore_s' ? 25 : type === 'ore_m' ? 90 : 280
    tiles[y][x] = type
    oreValues[`${x},${y}`] = Math.floor(base * depth * (0.8 + rng() * 0.4))
    orePlaced++
  }

  // ── Exit on a border wall in the last room ────────────────────────────────
  let exitSet = false
  for (const { x, y } of borders) {
    if (exitSet) break
    if (tiles[y][x] !== 'wall') continue  // taken by ore
    if (x >= lr.x && x <= lr.x + lr.w && y >= lr.y && y <= lr.y + lr.h) {
      tiles[y][x] = 'exit'
      exitSet = true
    }
  }
  // Fallback: use last un-used border wall
  if (!exitSet) {
    for (let i = borders.length - 1; i >= 0 && !exitSet; i--) {
      if (tiles[borders[i].y][borders[i].x] === 'wall') {
        tiles[borders[i].y][borders[i].x] = 'exit'
        exitSet = true
      }
    }
  }

  // ── Spikes on floor tiles in mid-to-late rooms ────────────────────────────
  for (let i = 2; i < rooms.length; i++) {
    const room = rooms[i]
    const spikes = Math.floor(rng() * depth)
    for (let j = 0; j < spikes; j++) {
      const sx = room.x + Math.floor(rng() * room.w)
      const sy = room.y + Math.floor(rng() * room.h)
      if (tiles[sy][sx] === 'floor') tiles[sy][sx] = 'spike'
    }
  }

  // ── Bat spawns (float world coords, depth 2+) ─────────────────────────────
  const batSpawns: { x: number; y: number }[] = []
  if (depth >= 2) {
    for (let i = Math.max(2, rooms.length - 3); i < rooms.length - 1; i++) {
      if (rng() < 0.5) {
        const room = rooms[i]
        const bx = room.x + Math.floor(rng() * room.w)
        const by = room.y + Math.floor(rng() * room.h)
        if (tiles[by][bx] === 'floor') batSpawns.push({ x: bx + 0.5, y: by + 0.5 })
      }
    }
  }

  // ── Player start: centre of first room ───────────────────────────────────
  const playerStart = { x: fr.x + fr.w / 2, y: fr.y + fr.h / 2 }

  return { W, H, tiles, playerStart, oreValues, batSpawns }
}
