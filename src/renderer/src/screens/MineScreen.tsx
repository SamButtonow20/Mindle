import { useState, useEffect, useRef, useCallback } from 'react'
import { useGameStore, upgradeCost } from '../store/gameStore'
import { getSkinById, RARITY_COLORS } from '../data/skins'
import { drawMiner, bestEquippedRarity, clearSkinCache, type EquippedSkins } from '../engine/minerRenderer'

interface Particle { id: number; x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface FloatText { id: number; x: number; y: number; value: string }

function fmt(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.floor(n).toString()
}

const ORE_COLORS = ['#f0c040', '#c8c8c8', '#88ccff', '#ff9944', '#cc66ff', '#44ffaa']

export default function MineScreen() {
  const click      = useGameStore(s => s.click)
  const clickPower = useGameStore(s => s.clickPower)
  const upgrades   = useGameStore(s => s.upgrades)
  const oreDust    = useGameStore(s => s.oreDust)
  const buyUpgrade = useGameStore(s => s.buyUpgrade)
  const tick       = useGameStore(s => s.tick)
  const equipped   = useGameStore(s => s.equipped)
  const inventory  = useGameStore(s => s.inventory)

  const [pressing, setPressing]     = useState(false)
  const [particles, setParticles]   = useState<Particle[]>([])
  const [floatTexts, setFloatTexts] = useState<FloatText[]>([])

  const idRef       = useRef(0)
  const minerRef    = useRef<HTMLCanvasElement>(null)
  const caveRef     = useRef<HTMLCanvasElement>(null)
  const frameRef    = useRef<number>(0)
  const timeRef     = useRef(0)
  const pressingRef = useRef(false)
  pressingRef.current = pressing

  const equippedSkins: EquippedSkins = {
    helmet:  equipped.helmet  ? inventory.find(i => i.id === equipped.helmet)  ?? null : null,
    pickaxe: equipped.pickaxe ? inventory.find(i => i.id === equipped.pickaxe) ?? null : null,
    lantern: equipped.lantern ? inventory.find(i => i.id === equipped.lantern) ?? null : null,
    gloves:  equipped.gloves  ? inventory.find(i => i.id === equipped.gloves)  ?? null : null,
    vest:    equipped.vest    ? inventory.find(i => i.id === equipped.vest)    ?? null : null,
  }

  const equippedSkinsRef = useRef(equippedSkins)
  equippedSkinsRef.current = equippedSkins

  const bestRarity = bestEquippedRarity(equippedSkins)
  const auraColor  = bestRarity ? RARITY_COLORS[bestRarity] : null

  useEffect(() => {
    const interval = setInterval(() => tick(0.1), 100)
    return () => clearInterval(interval)
  }, [tick])

  useEffect(() => { clearSkinCache() }, [equipped])

  // ── Animation loop ────────────────────────────────────────────────────────
  useEffect(() => {
    let last = performance.now()
    let lastCaveFrame = -1

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      timeRef.current += dt
      const t = timeRef.current

      const bob   = Math.sin(t * 1.8) * 3
      const swing = Math.sin(t * 1.4) * 0.07

      if (minerRef.current) {
        const ctx = minerRef.current.getContext('2d')!
        drawMiner(ctx, equippedSkinsRef.current, bob, pressingRef.current, swing)
      }

      // Cave at 30fps
      const caveFrame = Math.floor(t * 30)
      if (caveRef.current && caveFrame !== lastCaveFrame) {
        lastCaveFrame = caveFrame
        drawCave(caveRef.current.getContext('2d')!, caveRef.current.width, caveRef.current.height, t)
      }

      setParticles(prev => {
        if (prev.length === 0) return prev
        return prev
          .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.22, life: p.life - dt * 1.6 }))
          .filter(p => p.life > 0)
      })

      frameRef.current = requestAnimationFrame(loop)
    }

    frameRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  const spawnParticles = useCallback((x: number, y: number) => {
    const count = 5 + Math.floor(Math.random() * 5)
    const newParticles: Particle[] = Array.from({ length: count }, () => ({
      id: idRef.current++,
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 3.5,
      vy: -(1.5 + Math.random() * 3),
      life: 0.7 + Math.random() * 0.5,
      color: ORE_COLORS[Math.floor(Math.random() * ORE_COLORS.length)],
      size: 4 + Math.random() * 6
    }))
    setParticles(prev => [...prev, ...newParticles])
  }, [])

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    click()
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    spawnParticles(x, y)
    const textId = idRef.current++
    const label = `+${fmt(clickPower)}`
    setFloatTexts(prev => [...prev, { id: textId, x, y, value: label }])
    setTimeout(() => setFloatTexts(prev => prev.filter(t => t.id !== textId)), 900)
  }, [click, clickPower, spawnParticles])

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

      {/* ── Mine viewport ─────────────────────────────────────────────────── */}
      <div
        style={{ flex: 1, position: 'relative', overflow: 'hidden', cursor: 'crosshair' }}
        onClick={handleClick}
        onMouseDown={() => setPressing(true)}
        onMouseUp={() => setPressing(false)}
        onMouseLeave={() => setPressing(false)}
      >
        {/* Visible build badge for diagnostic verification */}
        <div style={{
          position: 'absolute',
          top: 12,
          right: 12,
          padding: '6px 10px',
          background: 'rgba(220,60,60,0.88)',
          color: 'white',
          fontSize: 12,
          fontWeight: 'bold',
          letterSpacing: 1,
          borderRadius: 6,
          pointerEvents: 'none',
          zIndex: 2,
          fontFamily: 'VT323, monospace'
        }}>
          NEW BUILD 2026-04-18
        </div>

        {/* Cave canvas — stretched to fill */}
        <canvas
          ref={caveRef}
          width={800} height={640}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        />

        {/* Rarity aura behind character */}
        {auraColor && (
          <div style={{
            position: 'absolute',
            left: '50%', bottom: '6%',
            transform: 'translate(-50%, 0)',
            width: 320, height: 420,
            background: `radial-gradient(ellipse at 50% 70%, ${auraColor}55 0%, ${auraColor}22 35%, transparent 70%)`,
            pointerEvents: 'none',
            animation: 'pulse-glow 2.8s ease-in-out infinite',
          }} />
        )}

        {/* Miner canvas */}
        <canvas
          ref={minerRef}
          width={300} height={420}
          style={{
            position: 'absolute',
            left: '50%', bottom: '5%',
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
            filter: pressing ? 'brightness(1.15)' : 'brightness(1)',
            transition: 'filter 0.08s'
          }}
        />

        {/* CLICK TO MINE */}
        <div style={{
          position: 'absolute', bottom: '2%', left: '50%',
          transform: 'translateX(-50%)',
          color: 'rgba(255,255,255,0.22)',
          fontSize: 13, letterSpacing: 5,
          pointerEvents: 'none',
          fontFamily: 'VT323, monospace'
        }}>
          CLICK TO MINE
        </div>

        {/* Particles */}
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {particles.map(p => (
            <rect
              key={p.id}
              x={p.x} y={p.y}
              width={p.size} height={p.size}
              fill={p.color}
              opacity={Math.max(0, Math.min(1, p.life * 1.5))}
              transform={`rotate(${p.id * 45 % 360} ${p.x + p.size / 2} ${p.y + p.size / 2})`}
            />
          ))}
        </svg>

        {/* Float texts */}
        {floatTexts.map(ft => (
          <div key={ft.id} style={{
            position: 'absolute',
            left: ft.x - 20, top: ft.y - 20,
            color: '#f0c040', fontSize: 24, fontWeight: 'bold',
            pointerEvents: 'none',
            animation: 'float-up 0.9s ease-out forwards',
            textShadow: '0 0 10px #c8a020, 0 2px 4px rgba(0,0,0,0.8)',
            whiteSpace: 'nowrap',
            fontFamily: 'VT323, monospace'
          }}>
            {ft.value}
          </div>
        ))}

        {/* Rarity badge */}
        {bestRarity && (
          <div style={{
            position: 'absolute', top: 12, left: 12,
            color: auraColor!, fontSize: 13, letterSpacing: 2,
            background: 'rgba(0,0,0,0.6)',
            border: `1px solid ${auraColor!}88`,
            padding: '5px 12px',
            fontFamily: 'VT323, monospace'
          }}>
            ✦ {bestRarity.toUpperCase()} EQUIPPED
          </div>
        )}
      </div>

      {/* ── Upgrades panel ─────────────────────────────────────────────────── */}
      <div style={{
        width: 310,
        background: 'var(--bg-panel)',
        borderLeft: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        flexShrink: 0
      }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="pixel" style={{ fontSize: 9, color: 'var(--text-dim)' }}>UPGRADES</span>
          <span style={{ fontSize: 14, color: 'var(--text-dim)' }}>⛏ {fmt(oreDust)}</span>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {upgrades.map(upg => {
            const cost      = upgradeCost(upg)
            const canAfford = oreDust >= cost
            const maxed     = upg.level >= upg.maxLevel
            return (
              <div key={upg.id} style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                padding: '10px 12px',
                display: 'flex', flexDirection: 'column', gap: 4
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 16 }}>{upg.name}</span>
                  <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>{upg.level}/{upg.maxLevel}</span>
                </div>
                <span style={{ fontSize: 14, color: 'var(--text-dim)' }}>{upg.description}</span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <span style={{ color: canAfford ? 'var(--ore-dust)' : '#555', fontSize: 15 }}>⛏ {fmt(cost)}</span>
                  <button className="btn" disabled={!canAfford || maxed} onClick={() => buyUpgrade(upg.id)} style={{ fontSize: 14, padding: '4px 12px' }}>
                    {maxed ? 'MAXED' : 'BUY'}
                  </button>
                </div>
                <div style={{ height: 3, background: 'var(--border)', marginTop: 2 }}>
                  <div style={{ height: '100%', width: `${(upg.level / upg.maxLevel) * 100}%`, background: 'var(--accent)', transition: 'width 0.3s' }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ─── Cave renderer ────────────────────────────────────────────────────────────

function drawCave(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  // Rich cave base with subtle purple-blue gradient and stronger contrast
  ctx.fillStyle = '#2b1f44'
  ctx.fillRect(0, 0, W, H)

  const background = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, W * 0.95)
  background.addColorStop(0, 'rgba(140,110,220,0.24)')
  background.addColorStop(0.4, 'rgba(50,35,85,0.14)')
  background.addColorStop(1, 'rgba(20,12,35,0.98)')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)

  // Stone block grid with a more visible pattern
  const blockW = 90, blockH = 48
  const stoneA = ['#6b5d9a', '#584b84', '#6b5e9d', '#4d3d74']
  const stoneB = ['#544a78', '#463b68', '#584d82', '#3b3359']
  for (let row = 0; row <= Math.ceil(H / blockH); row++) {
    const offset = (row % 2) * (blockW / 2)
    for (let col = -1; col <= Math.ceil(W / blockW); col++) {
      const bx = col * blockW + offset
      const by = row * blockH
      const colors = (row + col) % 2 === 0 ? stoneA : stoneB
      ctx.fillStyle = colors[(row * 3 + col * 5) % colors.length]
      ctx.fillRect(bx + 2, by + 2, blockW - 4, blockH - 4)

      // stronger stone grain
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(bx + 10, by + blockH - 12)
      ctx.lineTo(bx + blockW - 12, by + 12)
      ctx.stroke()

      ctx.fillStyle = '#1f1734'
      ctx.fillRect(bx, by, blockW, 3)
      ctx.fillRect(bx, by, 3, blockH)
    }
  }

  // Soft fog glow overlay
  const fog = ctx.createLinearGradient(0, 0, 0, H)
  fog.addColorStop(0, 'rgba(255,255,255,0.03)')
  fog.addColorStop(0.35, 'transparent')
  ctx.fillStyle = fog
  ctx.fillRect(0, 0, W, H)

  // Torch warm-light pools — stronger and more dramatic
  const flicker1 = 0.92 + 0.12 * Math.sin(t * 5.3)
  const flicker2 = 0.88 + 0.14 * Math.sin(t * 4.1 + 1.2)
  const flicker3 = 0.92 + 0.08 * Math.sin(t * 6.7 + 2.4)
  const flicker4 = 0.89 + 0.13 * Math.sin(t * 3.9 + 3.6)
  drawTorchLight(ctx, W * 0.09,  H * 0.36, flicker1, W, H)
  drawTorchLight(ctx, W * 0.91,  H * 0.34, flicker2, W, H)
  drawTorchLight(ctx, W * 0.15,  H * 0.68, flicker3, W, H)
  drawTorchLight(ctx, W * 0.85,  H * 0.70, flicker4, W, H)

  // Ore veins embedded in walls
  drawOreVeins(ctx, W, H, t)

  // Stalactites
  drawStalactites(ctx, W, t)

  // Side walls — darker stone masses
  drawCaveWalls(ctx, W, H)

  // Floor
  drawFloor(ctx, W, H)

  // Torch sconces
  drawTorchSconce(ctx, W * 0.09,  H * 0.36, flicker1, t)
  drawTorchSconce(ctx, W * 0.91,  H * 0.34, flicker2, t)
  drawTorchSconce(ctx, W * 0.15,  H * 0.68, flicker3, t)
  drawTorchSconce(ctx, W * 0.85,  H * 0.70, flicker4, t)
}

function drawTorchLight(ctx: CanvasRenderingContext2D, x: number, y: number, intensity: number, W: number, H: number) {
  // Big warm amber pool — higher opacity and additive glow
  const r = ctx.createRadialGradient(x, y, 0, x, y, 260)
  r.addColorStop(0,    `rgba(255,190,70,${0.80 * intensity})`)
  r.addColorStop(0.25, `rgba(245,145,35,${0.55 * intensity})`)
  r.addColorStop(0.55, `rgba(215,95,25,${0.32 * intensity})`)
  r.addColorStop(1,    'transparent')
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = r
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

function drawTorchSconce(ctx: CanvasRenderingContext2D, x: number, y: number, intensity: number, t: number) {
  // Wall bracket
  ctx.fillStyle = '#6a5038'
  ctx.fillRect(x - 5, y, 10, 18)
  ctx.fillStyle = '#4a3020'
  ctx.fillRect(x - 10, y + 14, 20, 6)

  // Torch handle
  ctx.fillStyle = '#a07040'
  ctx.fillRect(x - 4, y - 20, 8, 24)

  // Flame
  const fH = 18 + 5 * Math.sin(t * 8 + x)
  const flicker = Math.sin(t * 14 + x * 0.5) * 2.5
  ctx.save()
  ctx.translate(x + flicker * 0.4, y - 20)
  const flame = new Path2D()
  flame.moveTo(-7, 2)
  flame.quadraticCurveTo(-9 + flicker, -fH * 0.4, 0, -fH)
  flame.quadraticCurveTo(9 + flicker, -fH * 0.4, 7, 2)
  flame.closePath()
  const fg = ctx.createLinearGradient(0, 2, 0, -fH)
  fg.addColorStop(0, `rgba(255,50,0,${intensity})`)
  fg.addColorStop(0.35, `rgba(255,160,0,${intensity})`)
  fg.addColorStop(0.7, `rgba(255,230,80,${intensity * 0.85})`)
  fg.addColorStop(1, `rgba(255,255,210,${intensity * 0.5})`)
  ctx.fillStyle = fg; ctx.fill(flame)
  // bright core
  ctx.fillStyle = `rgba(255,245,200,${intensity * 0.75})`
  ctx.beginPath(); ctx.ellipse(0, -fH * 0.5, 3, fH * 0.3, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawOreVeins(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const veins = [
    { x: 0.07, y: 0.30, color: '#f0c040', size: 40, speed: 1.3 },
    { x: 0.93, y: 0.44, color: '#60a8ff', size: 34, speed: 0.9 },
    { x: 0.05, y: 0.62, color: '#dd55ee', size: 30, speed: 1.7 },
    { x: 0.95, y: 0.26, color: '#44ee88', size: 26, speed: 1.1 },
    { x: 0.88, y: 0.70, color: '#ff6655', size: 32, speed: 0.8 },
    { x: 0.10, y: 0.80, color: '#66ddff', size: 22, speed: 1.4 },
  ]
  veins.forEach(v => {
    const pulse = 0.70 + 0.30 * Math.sin(t * v.speed + v.x * 8)
    const vx = v.x * W, vy = v.y * H

    // Outer glow
    const grd = ctx.createRadialGradient(vx, vy, 2, vx, vy, v.size * 2.8 * pulse)
    grd.addColorStop(0,   v.color + 'ff')
    grd.addColorStop(0.25, v.color + 'aa')
    grd.addColorStop(0.55, v.color + '44')
    grd.addColorStop(1,   'transparent')
    ctx.fillStyle = grd
    ctx.beginPath(); ctx.ellipse(vx, vy, v.size * 2.4 * pulse, v.size * 1.6 * pulse, 0.3, 0, Math.PI * 2); ctx.fill()

    // Crystal cluster
    ctx.fillStyle = v.color
    ctx.globalAlpha = pulse
    for (let i = 0; i < 6; i++) {
      const a  = (i / 6) * Math.PI * 2
      const a2 = ((i + 0.5) / 6) * Math.PI * 2
      const r  = v.size * 0.6
      ctx.beginPath()
      ctx.moveTo(vx, vy)
      ctx.lineTo(vx + Math.cos(a) * r, vy + Math.sin(a) * r)
      ctx.lineTo(vx + Math.cos(a2) * r * 0.5, vy + Math.sin(a2) * r * 0.5)
      ctx.closePath(); ctx.fill()
    }
    ctx.globalAlpha = 1
    // bright center
    ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 0.6 * pulse
    ctx.beginPath(); ctx.ellipse(vx, vy, v.size * 0.12, v.size * 0.12, 0, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1

    // Crack lines
    ctx.strokeStyle = v.color + '88'; ctx.lineWidth = 1.5
    const dir = v.x < 0.5 ? 1 : -1
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + dir * 32, vy + 20); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + dir * 18, vy - 26); ctx.stroke()
  })
}

function drawStalactites(ctx: CanvasRenderingContext2D, W: number, t: number) {
  const stalactites = [
    { x: 0.12, h: 88,  w: 22, drip: true  },
    { x: 0.25, h: 56,  w: 16, drip: false },
    { x: 0.37, h: 108, w: 26, drip: true  },
    { x: 0.50, h: 42,  w: 13, drip: false },
    { x: 0.63, h: 86,  w: 24, drip: true  },
    { x: 0.76, h: 64,  w: 17, drip: false },
    { x: 0.87, h: 50,  w: 14, drip: true  },
  ]
  stalactites.forEach(s => {
    const x = s.x * W
    const dripY = 2 + Math.sin(t * 0.4 + s.x * 7) * 1.5

    // Clearly visible grey-purple stone
    const g = ctx.createLinearGradient(x - s.w / 2, 0, x + s.w / 2, s.h)
    g.addColorStop(0, '#6c6582')
    g.addColorStop(0.5, '#575271')
    g.addColorStop(1, '#423c5a')
    ctx.fillStyle = g

    const p = new Path2D()
    p.moveTo(x - s.w / 2, 0)
    p.lineTo(x + s.w / 2, 0)
    p.quadraticCurveTo(x + s.w * 0.3, s.h * 0.65, x + 2, s.h + dripY)
    p.quadraticCurveTo(x - s.w * 0.3, s.h * 0.65, x - s.w / 2, 0)
    ctx.fill(p)

    // Left-edge highlight (wet rock sheen)
    ctx.strokeStyle = 'rgba(220,210,255,0.34)'; ctx.lineWidth = 1.5
    ctx.stroke(p)
    // Inner highlight streak
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = s.w * 0.18
    ctx.beginPath()
    ctx.moveTo(x - s.w * 0.12, 5)
    ctx.quadraticCurveTo(x, s.h * 0.5, x, s.h * 0.9)
    ctx.stroke()

    if (s.drip) {
      const dropY = s.h + dripY + 5
      ctx.fillStyle = 'rgba(200,230,255,0.78)'
      ctx.beginPath(); ctx.ellipse(x, dropY, 3.5, 5, 0, 0, Math.PI * 2); ctx.fill()
    }
  })
}

function drawCaveWalls(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // Left wall — darker stone, clearly covering left edge
  const lwall = new Path2D()
  lwall.moveTo(0, 0); lwall.lineTo(W * 0.21, 0)
  lwall.lineTo(W * 0.15, H * 0.28); lwall.lineTo(W * 0.19, H * 0.54)
  lwall.lineTo(W * 0.13, H * 0.78); lwall.lineTo(W * 0.17, H)
  lwall.lineTo(0, H); lwall.closePath()
  const lg = ctx.createLinearGradient(0, 0, W * 0.22, 0)
  lg.addColorStop(0, '#332f52'); lg.addColorStop(0.4, '#261f3e'); lg.addColorStop(1, 'transparent')
  ctx.fillStyle = lg; ctx.fill(lwall)
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(W * 0.21, 0); ctx.lineTo(W * 0.15, H * 0.28)
  ctx.lineTo(W * 0.19, H * 0.54); ctx.lineTo(W * 0.13, H * 0.78); ctx.lineTo(W * 0.17, H)
  ctx.stroke()

  // Right wall
  const rwall = new Path2D()
  rwall.moveTo(W, 0); rwall.lineTo(W * 0.79, 0)
  rwall.lineTo(W * 0.85, H * 0.30); rwall.lineTo(W * 0.81, H * 0.56)
  rwall.lineTo(W * 0.87, H * 0.80); rwall.lineTo(W * 0.83, H)
  rwall.lineTo(W, H); rwall.closePath()
  const rg = ctx.createLinearGradient(W, 0, W * 0.78, 0)
  rg.addColorStop(0, '#332f52'); rg.addColorStop(0.4, '#261f3e'); rg.addColorStop(1, 'transparent')
  ctx.fillStyle = rg; ctx.fill(rwall)
  ctx.beginPath()
  ctx.moveTo(W * 0.79, 0); ctx.lineTo(W * 0.85, H * 0.30)
  ctx.lineTo(W * 0.81, H * 0.56); ctx.lineTo(W * 0.87, H * 0.80); ctx.lineTo(W * 0.83, H)
  ctx.stroke()
}

function drawFloor(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const floorY = H * 0.86

  const fg = ctx.createLinearGradient(0, floorY, 0, H)
  fg.addColorStop(0, '#65588c')
  fg.addColorStop(0.35, '#574c77')
  fg.addColorStop(1, '#3d3454')
  ctx.fillStyle = fg
  ctx.fillRect(0, floorY, W, H - floorY)

  ctx.strokeStyle = 'rgba(255,255,255,0.32)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, floorY)
  ctx.lineTo(W, floorY)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  const tileW = 100
  for (let tx = 0; tx < W; tx += tileW) {
    ctx.beginPath(); ctx.moveTo(tx, floorY); ctx.lineTo(tx, H); ctx.stroke()
  }
  ctx.beginPath(); ctx.moveTo(0, floorY + 32); ctx.lineTo(W, floorY + 32); ctx.stroke()

  ctx.strokeStyle = 'rgba(0,0,0,0.38)'
  ctx.lineWidth = 1.5
  const cracks: [number, number][] = [[0.18, 0], [0.42, 0.01], [0.62, -0.005], [0.78, 0.008]]
  cracks.forEach(([x, dy]) => {
    ctx.beginPath()
    ctx.moveTo(x * W, floorY + dy * H)
    ctx.lineTo((x + 0.05) * W, floorY + 14 + dy * H)
    ctx.lineTo((x + 0.03) * W, floorY + 28 + dy * H)
    ctx.stroke()
  })

  ctx.fillStyle = 'rgba(210,190,255,0.82)'
  const rubble: [number, number][] = [[0.26, 5], [0.5, 9], [0.68, 3], [0.36, 15], [0.58, 8]]
  rubble.forEach(([rx, ry]) => {
    ctx.beginPath(); ctx.ellipse(rx * W, floorY + ry, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill()
  })
}
