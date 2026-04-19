import type { OwnedSkin, Rarity } from '../data/skins'
import { getSkinById, RARITY_COLORS } from '../data/skins'
import { renderSkin } from './skinRenderer'

export interface EquippedSkins {
  helmet:  OwnedSkin | null
  pickaxe: OwnedSkin | null
  lantern: OwnedSkin | null
  gloves:  OwnedSkin | null
  vest:    OwnedSkin | null
}

const skinCache = new Map<string, HTMLCanvasElement>()

function getSkinCanvas(owned: OwnedSkin, size: number): HTMLCanvasElement {
  const key = `${owned.id}_${size}`
  if (skinCache.has(key)) return skinCache.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = size
  const skin = getSkinById(owned.skinId)
  if (skin) renderSkin(c, skin, owned.float, owned.patternIndex)
  skinCache.set(key, c)
  return c
}

export function clearSkinCache() { skinCache.clear() }

function paintSkinOnPath(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  owned: OwnedSkin,
  x: number, y: number, w: number, h: number,
  alpha = 0.85
) {
  ctx.save()
  ctx.clip(path)
  ctx.globalAlpha = alpha
  const sc = getSkinCanvas(owned, Math.max(w, h) * 2)
  ctx.drawImage(sc, x, y, w, h)
  ctx.globalAlpha = 1
  ctx.restore()
}

function rr(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D()
  p.roundRect(x, y, w, h, r)
  return p
}

// ─── Main draw ────────────────────────────────────────────────────────────────

export function drawMiner(
  ctx: CanvasRenderingContext2D,
  equipped: EquippedSkins,
  bobY: number,
  pressing: boolean,
  lanternSwing: number
) {
  const W  = ctx.canvas.width
  const H  = ctx.canvas.height
  const cx = W / 2
  ctx.clearRect(0, 0, W, H)

  // All positions relative to character base
  const base    = H * 0.86 + bobY
  const bootTop = base - 22
  const legTop  = bootTop - 70
  const bodyTop = legTop - 108
  const headTop = bodyTop - 76
  const helmTop = headTop - 10

  const bodyW = 80
  const bodyX = cx - bodyW / 2
  const headW = 60
  const headX = cx - headW / 2
  const armW  = 24
  const armH  = 82

  // Ground shadow
  const shadow = ctx.createRadialGradient(cx, base + 6, 2, cx, base + 6, 70)
  shadow.addColorStop(0, 'rgba(0,0,0,0.55)')
  shadow.addColorStop(1, 'transparent')
  ctx.fillStyle = shadow
  ctx.beginPath(); ctx.ellipse(cx, base + 6, 68, 16, 0, 0, Math.PI * 2); ctx.fill()

  // ── BOOTS ──────────────────────────────────────────────────────────────────
  const bootLPath = rr(cx - 42, bootTop, 34, 22, 6)
  const bootRPath = rr(cx + 8,  bootTop, 34, 22, 6)
  ctx.fillStyle = '#2c1f10'; ctx.fill(bootLPath); ctx.fill(bootRPath)
  // toe cap highlight
  ctx.fillStyle = '#3a2818'
  ctx.fillRect(cx - 42, bootTop + 16, 34, 3)
  ctx.fillRect(cx + 8,  bootTop + 16, 34, 3)
  // sole
  ctx.fillStyle = '#1a1008'
  ctx.fill(rr(cx - 44, bootTop + 18, 38, 6, 4))
  ctx.fill(rr(cx + 6,  bootTop + 18, 38, 6, 4))

  // ── LEGS ───────────────────────────────────────────────────────────────────
  const legLPath = rr(cx - 40, legTop, 28, bootTop - legTop, 5)
  const legRPath = rr(cx + 12, legTop, 28, bootTop - legTop, 5)
  ctx.fillStyle = '#243550'; ctx.fill(legLPath); ctx.fill(legRPath)
  // seam / crease
  ctx.fillStyle = '#1c2a40'
  ctx.fillRect(cx - 36, legTop + 12, 4, 42)
  ctx.fillRect(cx + 32, legTop + 12, 4, 42)
  // leg highlight
  const legHL = ctx.createLinearGradient(cx - 40, 0, cx - 12, 0)
  legHL.addColorStop(0, 'rgba(255,255,255,0.06)'); legHL.addColorStop(1, 'transparent')
  ctx.fillStyle = legHL; ctx.fill(legLPath)

  // ── BODY ───────────────────────────────────────────────────────────────────
  const bodyPath = rr(bodyX, bodyTop, bodyW, 108, 8)
  // base vest color
  const bodyGrad = ctx.createLinearGradient(bodyX, bodyTop, bodyX + bodyW, bodyTop + 108)
  bodyGrad.addColorStop(0, '#2e4a6a')
  bodyGrad.addColorStop(1, '#1e3450')
  ctx.fillStyle = bodyGrad; ctx.fill(bodyPath)

  if (equipped.vest) {
    paintSkinOnPath(ctx, bodyPath, equipped.vest, bodyX, bodyTop, bodyW, 108)
  }

  // chest pocket
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  ctx.fill(rr(bodyX + 8, bodyTop + 18, 24, 18, 3))
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1
  ctx.stroke(rr(bodyX + 8, bodyTop + 18, 24, 18, 3))

  // center seam
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(cx, bodyTop + 10); ctx.lineTo(cx, bodyTop + 96); ctx.stroke()

  // shoulder seams
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(bodyX, bodyTop + 10); ctx.lineTo(bodyX + 8, bodyTop + 8); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(bodyX + bodyW, bodyTop + 10); ctx.lineTo(bodyX + bodyW - 8, bodyTop + 8); ctx.stroke()

  // belt
  ctx.fillStyle = '#1a1008'
  ctx.fill(rr(bodyX - 2, bodyTop + 96, bodyW + 4, 12, 3))
  // buckle
  ctx.fillStyle = '#c8a030'
  ctx.fill(rr(cx - 9, bodyTop + 97, 18, 10, 2))
  ctx.fillStyle = '#e4c050'
  ctx.fill(rr(cx - 6, bodyTop + 99, 12, 6, 1))
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fill(rr(cx - 3, bodyTop + 101, 6, 2, 1))

  // ── ARMS ───────────────────────────────────────────────────────────────────
  const lArmX = bodyX - armW - 6
  const rArmX = bodyX + bodyW + 6
  const armY  = bodyTop + 10

  const lArmPath = rr(lArmX, armY, armW, armH, 8)
  const rArmPath = rr(rArmX, armY, armW, armH, 8)
  ctx.fillStyle = '#2e4a6a'; ctx.fill(lArmPath); ctx.fill(rArmPath)
  if (equipped.vest) {
    paintSkinOnPath(ctx, lArmPath, equipped.vest, lArmX, armY, armW, armH, 0.65)
    paintSkinOnPath(ctx, rArmPath, equipped.vest, rArmX, armY, armW, armH, 0.65)
  }

  // ── GLOVES ─────────────────────────────────────────────────────────────────
  const gloveY  = armY + armH - 6
  const gloveH  = 36
  const lGlovePath = rr(lArmX - 2, gloveY, armW + 4, gloveH, 8)
  const rGlovePath = rr(rArmX - 2, gloveY, armW + 4, gloveH, 8)

  const gloveBase = '#7a5230'
  ctx.fillStyle = gloveBase; ctx.fill(lGlovePath); ctx.fill(rGlovePath)
  if (equipped.gloves) {
    paintSkinOnPath(ctx, lGlovePath, equipped.gloves, lArmX - 2, gloveY, armW + 4, gloveH)
    paintSkinOnPath(ctx, rGlovePath, equipped.gloves, rArmX - 2, gloveY, armW + 4, gloveH)
  }
  // knuckle lines
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5
  for (let i = 0; i < 3; i++) {
    const ky = gloveY + 10 + i * 7
    ctx.beginPath(); ctx.moveTo(lArmX, ky); ctx.lineTo(lArmX + armW + 2, ky); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(rArmX - 2, ky); ctx.lineTo(rArmX + armW + 2, ky); ctx.stroke()
  }
  // glove thumb nubs
  ctx.fillStyle = '#6a4220'
  ctx.fill(rr(lArmX + armW, gloveY + 4, 10, 12, 4))
  ctx.fill(rr(rArmX - 10, gloveY + 4, 10, 12, 4))

  // ── PICKAXE ────────────────────────────────────────────────────────────────
  drawPickaxe(ctx, equipped.pickaxe, lArmX + armW / 2, gloveY + gloveH, pressing)

  // ── LANTERN ────────────────────────────────────────────────────────────────
  drawLantern(ctx, equipped.lantern, rArmX + armW / 2, gloveY + 6, lanternSwing)

  // ── NECK ───────────────────────────────────────────────────────────────────
  ctx.fillStyle = '#c89060'
  ctx.fill(rr(cx - 11, bodyTop - 16, 22, 20, 4))
  // neck shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  ctx.fillRect(cx - 11, bodyTop - 16, 22, 6)

  // ── HEAD ───────────────────────────────────────────────────────────────────
  const facePath = rr(headX, headTop, headW, 76, 14)
  // skin tone base
  const faceGrad = ctx.createLinearGradient(headX, headTop, headX + headW, headTop + 76)
  faceGrad.addColorStop(0, '#ddb878')
  faceGrad.addColorStop(0.5, '#c8a060')
  faceGrad.addColorStop(1, '#b89050')
  ctx.fillStyle = faceGrad; ctx.fill(facePath)

  // cheek blush
  ctx.fillStyle = 'rgba(200,100,80,0.15)'
  ctx.beginPath(); ctx.ellipse(headX + 10, headTop + 50, 10, 7, 0, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(headX + headW - 10, headTop + 50, 10, 7, 0, 0, Math.PI * 2); ctx.fill()

  // eyebrows
  ctx.fillStyle = '#5a3810'
  ctx.fill(rr(headX + 8,  headTop + 22, 16, 5, 3))
  ctx.fill(rr(headX + headW - 24, headTop + 22, 16, 5, 3))

  // eye whites
  ctx.fillStyle = '#f0ece0'
  ctx.fill(rr(headX + 8,  headTop + 32, 16, 14, 4))
  ctx.fill(rr(headX + headW - 24, headTop + 32, 16, 14, 4))
  // irises
  ctx.fillStyle = '#3a2808'
  ctx.fill(rr(headX + 11, headTop + 34, 10, 10, 3))
  ctx.fill(rr(headX + headW - 21, headTop + 34, 10, 10, 3))
  // pupils
  ctx.fillStyle = '#0a0808'
  ctx.fill(rr(headX + 13, headTop + 36, 6, 6, 2))
  ctx.fill(rr(headX + headW - 19, headTop + 36, 6, 6, 2))
  // eye shine
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.fill(rr(headX + 12, headTop + 35, 3, 3, 1))
  ctx.fill(rr(headX + headW - 20, headTop + 35, 3, 3, 1))

  // nose
  ctx.fillStyle = '#b08848'
  ctx.beginPath(); ctx.ellipse(cx, headTop + 52, 5, 4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(0,0,0,0.15)'
  ctx.beginPath(); ctx.ellipse(cx - 4, headTop + 54, 2.5, 2, 0, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(cx + 4, headTop + 54, 2.5, 2, 0, 0, Math.PI * 2); ctx.fill()

  // mouth / moustache
  ctx.fillStyle = '#7a4a10'
  ctx.fill(rr(headX + 12, headTop + 60, headW - 24, 8, 4))
  // teeth
  ctx.fillStyle = '#f0ead8'
  ctx.fill(rr(headX + 16, headTop + 62, 10, 5, 2))
  ctx.fill(rr(headX + headW - 26, headTop + 62, 10, 5, 2))

  // beard
  const beard = new Path2D()
  beard.moveTo(headX + 6, headTop + 66)
  beard.quadraticCurveTo(cx, headTop + 92, headX + headW - 6, headTop + 66)
  beard.lineTo(headX + headW - 6, headTop + 76)
  beard.quadraticCurveTo(cx, headTop + 100, headX + 6, headTop + 76)
  beard.closePath()
  const beardGrad = ctx.createLinearGradient(headX, headTop + 66, headX, headTop + 100)
  beardGrad.addColorStop(0, '#8a5818'); beardGrad.addColorStop(1, '#6a4010')
  ctx.fillStyle = beardGrad; ctx.fill(beard)
  // beard strands
  ctx.strokeStyle = '#a06820'; ctx.lineWidth = 1
  for (let i = 0; i < 6; i++) {
    const bx = headX + 10 + i * 7
    ctx.beginPath()
    ctx.moveTo(bx, headTop + 68)
    ctx.bezierCurveTo(bx - 2, headTop + 78, bx + 3, headTop + 88, bx - 1, headTop + 96)
    ctx.stroke()
  }

  // ── HELMET ─────────────────────────────────────────────────────────────────
  const helmPath = new Path2D()
  helmPath.moveTo(headX - 8, headTop + 20)
  helmPath.lineTo(headX - 4, headTop + 8)
  helmPath.arc(cx, helmTop - 4, headW / 2 + 10, Math.PI * 0.82, Math.PI * 0.18, false)
  helmPath.lineTo(headX + headW + 8, headTop + 20)
  helmPath.lineTo(headX + headW + 6, headTop + 34)
  helmPath.lineTo(headX - 6, headTop + 34)
  helmPath.closePath()

  // helmet base color with gradient
  const helmGrad = ctx.createLinearGradient(headX - 10, helmTop - 10, headX + headW + 10, headTop + 34)
  helmGrad.addColorStop(0, '#dd5500')
  helmGrad.addColorStop(0.5, '#cc4400')
  helmGrad.addColorStop(1, '#992200')
  ctx.fillStyle = helmGrad; ctx.fill(helmPath)

  if (equipped.helmet) {
    paintSkinOnPath(ctx, helmPath, equipped.helmet, headX - 10, helmTop - 10, headW + 20, 55, 0.88)
  }

  // helmet rim shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fill(rr(headX - 8, headTop + 26, headW + 16, 10, 4))

  // helmet highlight sheen
  const helmSheen = ctx.createLinearGradient(headX, helmTop, headX + headW, helmTop + 20)
  helmSheen.addColorStop(0, 'rgba(255,255,255,0.22)')
  helmSheen.addColorStop(0.5, 'rgba(255,255,255,0.06)')
  helmSheen.addColorStop(1, 'transparent')
  ctx.fillStyle = helmSheen; ctx.fill(helmPath)

  // helmet strap
  ctx.strokeStyle = '#551100'; ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(headX - 5, headTop + 34)
  ctx.lineTo(headX + 6, headTop + 76)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(headX + headW + 5, headTop + 34)
  ctx.lineTo(headX + headW - 6, headTop + 76)
  ctx.stroke()

  // helmet light housing
  ctx.fillStyle = '#1a1a1a'
  ctx.fill(rr(cx - 16, helmTop + 2, 32, 22, 6))
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.stroke(rr(cx - 16, helmTop + 2, 32, 22, 6))

  // helmet light color from equipped lantern
  const lightColor = equipped.lantern
    ? RARITY_COLORS[getSkinById(equipped.lantern.skinId)?.rarity ?? 'chipped']
    : '#ffee88'

  // outer glow
  const lglow = ctx.createRadialGradient(cx, helmTop + 13, 4, cx, helmTop + 13, 36)
  lglow.addColorStop(0, lightColor + 'cc')
  lglow.addColorStop(0.5, lightColor + '44')
  lglow.addColorStop(1, 'transparent')
  ctx.fillStyle = lglow
  ctx.beginPath(); ctx.ellipse(cx, helmTop + 13, 36, 26, 0, 0, Math.PI * 2); ctx.fill()

  // lens
  ctx.fillStyle = lightColor
  ctx.beginPath(); ctx.ellipse(cx, helmTop + 13, 9, 8, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.beginPath(); ctx.ellipse(cx - 3, helmTop + 10, 3.5, 2.5, 0, 0, Math.PI * 2); ctx.fill()
}

// ─── Pickaxe ─────────────────────────────────────────────────────────────────

function drawPickaxe(
  ctx: CanvasRenderingContext2D,
  owned: OwnedSkin | null,
  handX: number, handY: number,
  pressing: boolean
) {
  ctx.save()
  ctx.translate(handX, handY)
  // Swing: rotate around grip point
  const swingAngle = pressing ? 0.55 : -0.15
  ctx.rotate(swingAngle)

  // Handle — long wooden shaft
  const handleGrad = ctx.createLinearGradient(-5, 0, 5, 0)
  handleGrad.addColorStop(0, '#c4883a')
  handleGrad.addColorStop(0.4, '#a06828')
  handleGrad.addColorStop(1, '#784c18')
  ctx.fillStyle = handleGrad
  ctx.fill(rr(-5, 0, 12, 90, 4))
  // handle grain lines
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1
  for (let i = 10; i < 90; i += 14) {
    ctx.beginPath(); ctx.moveTo(-4, i); ctx.lineTo(6, i + 4); ctx.stroke()
  }
  // grip wrap
  ctx.strokeStyle = '#6a3c10'; ctx.lineWidth = 3
  for (let i = 60; i < 82; i += 8) {
    ctx.beginPath(); ctx.moveTo(-6, i); ctx.lineTo(8, i); ctx.stroke()
  }

  // Pickaxe head — proper pick shape
  ctx.save()
  ctx.translate(1, -4)

  const headPath = new Path2D()
  // Main curved pick body
  headPath.moveTo(-10, 8)        // left base
  headPath.lineTo(-30, -5)       // left horn tip
  headPath.lineTo(-26, -12)      // left horn point
  headPath.lineTo(-8, -2)        // back edge
  headPath.lineTo(0, -18)        // top arc center
  headPath.lineTo(8, -4)         // front edge
  headPath.lineTo(28, -14)       // right pick tip
  headPath.lineTo(30, -6)        // right point
  headPath.lineTo(12, 4)         // right base
  headPath.quadraticCurveTo(1, 12, -10, 8) // bottom curve
  headPath.closePath()

  if (owned) {
    // fill with skin texture
    const sc = getSkinCanvas(owned, 100)
    ctx.save()
    ctx.clip(headPath)
    ctx.drawImage(sc, -32, -20, 64, 36)
    ctx.restore()
    // rarity outline
    const rarityCol = RARITY_COLORS[getSkinById(owned.skinId)?.rarity ?? 'chipped']
    ctx.strokeStyle = rarityCol
    ctx.lineWidth = 2
    ctx.stroke(headPath)
    // secondary dark outline
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.8; ctx.stroke(headPath)
  } else {
    // default steel look
    const steelGrad = ctx.createLinearGradient(-32, -18, 32, 10)
    steelGrad.addColorStop(0, '#9aa8b8')
    steelGrad.addColorStop(0.4, '#c8d4e0')
    steelGrad.addColorStop(1, '#6a7888')
    ctx.fillStyle = steelGrad; ctx.fill(headPath)
    ctx.strokeStyle = '#445566'; ctx.lineWidth = 1.5; ctx.stroke(headPath)
  }

  // edge shine
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(28, -14); ctx.lineTo(30, -6); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-30, -5); ctx.stroke()

  // glow for rare+
  if (owned) {
    const skin = getSkinById(owned.skinId)
    if (skin && ['masterwork', 'legendary', 'mythic'].includes(skin.rarity)) {
      const gc = ctx.createRadialGradient(0, -8, 4, 0, -8, 40)
      gc.addColorStop(0, RARITY_COLORS[skin.rarity] + '88')
      gc.addColorStop(1, 'transparent')
      ctx.fillStyle = gc
      ctx.beginPath(); ctx.ellipse(0, -8, 40, 30, 0, 0, Math.PI * 2); ctx.fill()
    }
  }

  ctx.restore() // head transform
  ctx.restore() // main transform
}

// ─── Lantern ─────────────────────────────────────────────────────────────────

function drawLantern(
  ctx: CanvasRenderingContext2D,
  owned: OwnedSkin | null,
  handX: number, handY: number,
  swing: number
) {
  ctx.save()
  ctx.translate(handX, handY)
  ctx.rotate(swing)

  // chain links
  ctx.strokeStyle = '#888'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -4); ctx.stroke()
  ctx.fillStyle = '#777'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(0, -20 + i * 8, 3, 2, 0, 0, Math.PI * 2); ctx.fill()
  }

  const lanternColor = owned
    ? RARITY_COLORS[getSkinById(owned.skinId)?.rarity ?? 'chipped']
    : '#ffcc66'

  // outer glow
  const glow = ctx.createRadialGradient(0, 18, 2, 0, 18, 50)
  glow.addColorStop(0, lanternColor + 'aa')
  glow.addColorStop(0.5, lanternColor + '33')
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.beginPath(); ctx.ellipse(0, 18, 50, 44, 0, 0, Math.PI * 2); ctx.fill()

  // lantern body
  const bodyPath = rr(-14, -2, 28, 34, 5)
  if (owned) {
    const sc = getSkinCanvas(owned, 80)
    ctx.save()
    ctx.clip(bodyPath)
    ctx.drawImage(sc, -14, -2, 28, 34)
    ctx.restore()
    ctx.strokeStyle = lanternColor; ctx.lineWidth = 2; ctx.stroke(bodyPath)
  } else {
    const bodyGrad = ctx.createLinearGradient(-14, 0, 14, 0)
    bodyGrad.addColorStop(0, '#555060'); bodyGrad.addColorStop(1, '#3a3545')
    ctx.fillStyle = bodyGrad; ctx.fill(bodyPath)
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5; ctx.stroke(bodyPath)
  }

  // glass panels (3 vertical)
  ctx.fillStyle = lanternColor + '55'
  ctx.fill(rr(-10, 4, 7, 20, 2))
  ctx.fill(rr(-2,  2, 4, 24, 2))
  ctx.fill(rr(3,   4, 7, 20, 2))

  // horizontal frame bars
  ctx.strokeStyle = owned ? lanternColor + 'aa' : '#666'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(14, 8); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-14, 22); ctx.lineTo(14, 22); ctx.stroke()

  // top cap
  const capGrad = ctx.createLinearGradient(-10, -10, 10, -2)
  capGrad.addColorStop(0, '#888'); capGrad.addColorStop(1, '#555')
  ctx.fillStyle = capGrad; ctx.fill(rr(-10, -10, 20, 10, 4))
  // hook ring
  ctx.strokeStyle = '#666'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(0, -10, 5, Math.PI, 0); ctx.stroke()

  // bottom drip cap
  ctx.fillStyle = '#666'; ctx.fill(rr(-8, 32, 16, 6, 4))

  ctx.restore()
}

// ─── Best rarity ─────────────────────────────────────────────────────────────

const RARITY_RANK: Record<string, number> = {
  chipped: 0, roughCut: 1, polished: 2, reinforced: 3, masterwork: 4, legendary: 5, mythic: 6
}

export function bestEquippedRarity(equipped: EquippedSkins): Rarity | null {
  let best: Rarity | null = null
  let bestRank = -1
  for (const item of Object.values(equipped)) {
    if (!item) continue
    const skin = getSkinById(item.skinId)
    if (!skin) continue
    const rank = RARITY_RANK[skin.rarity] ?? 0
    if (rank > bestRank) { bestRank = rank; best = skin.rarity }
  }
  return best
}
