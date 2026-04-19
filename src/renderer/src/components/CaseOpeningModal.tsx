import { useState, useEffect, useRef, useCallback } from 'react'
import type { OwnedSkin, SkinDefinition } from '../data/skins'
import { getSkinById, RARITY_COLORS, RARITY_LABELS, MYTHIC_PICKAXES } from '../data/skins'
import { renderItemWithSkin, renderOwnedSkinAsItem } from '../engine/skinRenderer'
import { CASES, type CaseDefinition } from '../data/cases'

interface Props {
  caseId: string
  bulkCount: number
  onClose: () => void
  onOpen: () => OwnedSkin | null
}

type Phase = 'idle' | 'spinning' | 'reveal'

const ITEM_W = 108   // px per reel tile
const ITEM_GAP = 6
const STEP = ITEM_W + ITEM_GAP
const VISIBLE = 7    // tiles visible at once
const REEL_TOTAL = 48
const RESULT_IDX = 40  // where the result lands (must leave VISIBLE/2 room at end)

export default function CaseOpeningModal({ caseId, bulkCount, onClose, onOpen }: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [results, setResults] = useState<OwnedSkin[]>([])
  const caseDef = CASES.find(c => c.id === caseId)!
  const isBulk = bulkCount > 1

  const handleOpen = useCallback(() => {
    if (phase !== 'idle') return
    setPhase('spinning')
    const opened: OwnedSkin[] = []
    for (let i = 0; i < bulkCount; i++) {
      const skin = onOpen()
      if (skin) opened.push(skin)
    }
    setResults(opened)
    if (isBulk) setTimeout(() => setPhase('reveal'), 800)
  }, [phase, bulkCount, onOpen, isBulk])

  const handleRevealDone = () => setPhase('reveal')

  const handleReset = () => { setPhase('idle'); setResults([]) }

  if (isBulk) {
    return (
      <BulkRevealModal
        caseDef={caseDef}
        bulkCount={bulkCount}
        phase={phase}
        results={results}
        onOpen={handleOpen}
        onClose={onClose}
      />
    )
  }

  return (
    <Overlay onClick={phase === 'reveal' ? () => { handleReset(); onClose() } : undefined}>
      <div
        style={{
          background: 'var(--bg-panel)',
          border: `2px solid ${caseDef.accentColor}`,
          width: 760,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0,
          position: 'relative',
          overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', borderBottom: `1px solid ${caseDef.accentColor}44` }}>
          <span className="pixel" style={{ fontSize: 9, color: caseDef.accentColor }}>{caseDef.name.toUpperCase()}</span>
          {phase !== 'spinning' && (
            <button className="btn" onClick={() => { handleReset(); onClose() }} style={{ fontSize: 12, padding: '3px 10px' }}>✕</button>
          )}
        </div>

        {/* Reel or idle state */}
        {phase === 'idle' && <IdleState caseDef={caseDef} onOpen={handleOpen} />}
        {(phase === 'spinning' || phase === 'reveal') && results[0] && (
          <ReelAnimation
            caseDef={caseDef}
            result={results[0]}
            onDone={handleRevealDone}
          />
        )}

        {/* Result reveal */}
        {phase === 'reveal' && results[0] && (
          <ResultReveal
            result={results[0]}
            onClose={() => { handleReset(); onClose() }}
            onAgain={() => { handleReset() }}
          />
        )}
      </div>
    </Overlay>
  )
}

// ─── Idle state ───────────────────────────────────────────────────────────────

function IdleState({ caseDef, onOpen }: { caseDef: CaseDefinition; onOpen: () => void }) {
  return (
    <div style={{ padding: '32px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, width: '100%' }}>
      <CaseIcon color={caseDef.color} accentColor={caseDef.accentColor} size={110} />

      {/* Skin pool preview */}
      <div style={{ width: '100%' }}>
        <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 10, letterSpacing: 2 }}>CONTAINS</div>
        <SkinPoolPreview caseDef={caseDef} />
      </div>

      <button className="btn btn-accent" onClick={onOpen} style={{ fontSize: 20, padding: '14px 60px', width: '100%', letterSpacing: 2 }}>
        OPEN CASE
      </button>
    </div>
  )
}

// ─── Skin pool preview (like CS2 "contains" section) ─────────────────────────

function SkinPoolPreview({ caseDef }: { caseDef: CaseDefinition }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {caseDef.skins.map(skin => (
        <SkinPoolTile key={skin.id} skin={skin} isMystery={false} />
      ))}
      {/* Mythic pickaxe — always shown as mystery */}
      <SkinPoolTile skin={null} isMystery accentColor={caseDef.accentColor} label="Mythic Pickaxe" />
    </div>
  )
}

function SkinPoolTile({ skin, isMystery, accentColor, label }: {
  skin: SkinDefinition | null
  isMystery: boolean
  accentColor?: string
  label?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rarityColor = skin ? RARITY_COLORS[skin.rarity] : (accentColor ?? '#e4ae33')

  useEffect(() => {
    if (!canvasRef.current || isMystery || !skin) return
    renderItemWithSkin(canvasRef.current, skin, 0.1, 42)
  }, [skin, isMystery])

  return (
    <div style={{
      width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4
    }}>
      <div style={{
        width: 64, height: 64,
        border: `2px solid ${rarityColor}`,
        background: 'var(--bg-dark)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        position: 'relative', overflow: 'hidden'
      }}>
        {isMystery ? (
          <span style={{ fontSize: 28, color: rarityColor, fontWeight: 'bold' }}>?</span>
        ) : (
          <canvas ref={canvasRef} width={60} height={60} style={{ display: 'block' }} />
        )}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, background: rarityColor }} />
      </div>
      <span style={{ fontSize: 10, color: rarityColor, textAlign: 'center', lineHeight: 1.2, wordBreak: 'break-word' }}>
        {isMystery ? (label ?? '?') : skin?.name}
      </span>
    </div>
  )
}

// ─── Reel animation ───────────────────────────────────────────────────────────

function buildReel(caseDef: CaseDefinition, result: OwnedSkin): SkinDefinition[] {
  const resultSkin = getSkinById(result.skinId)!
  const pool = [...caseDef.skins]

  const tiles: SkinDefinition[] = []
  for (let i = 0; i < REEL_TOTAL; i++) {
    if (i === RESULT_IDX) {
      tiles.push(resultSkin)
    } else {
      tiles.push(pool[Math.floor(Math.random() * pool.length)])
    }
  }
  return tiles
}

function ReelAnimation({ caseDef, result, onDone }: {
  caseDef: CaseDefinition
  result: OwnedSkin
  onDone: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [tiles] = useState(() => buildReel(caseDef, result))
  const [animating, setAnimating] = useState(false)
  const doneFired = useRef(false)
  const resultSkin = getSkinById(result.skinId)!

  // Container is VISIBLE * STEP wide, centered
  const containerW = VISIBLE * STEP - ITEM_GAP
  // We want result tile center at container center
  const centerOffset = Math.floor(VISIBLE / 2) * STEP + ITEM_W / 2
  const finalTranslate = -(RESULT_IDX * STEP - centerOffset + ITEM_W / 2)

  useEffect(() => {
    const t = setTimeout(() => setAnimating(true), 60)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!animating || doneFired.current) return
    const t = setTimeout(() => {
      doneFired.current = true
      onDone()
    }, 4800)
    return () => clearTimeout(t)
  }, [animating, onDone])

  return (
    <div style={{ width: '100%', padding: '32px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>
      {/* Reel viewport */}
      <div style={{
        width: containerW,
        overflow: 'hidden',
        position: 'relative',
        background: 'var(--bg-dark)',
        border: `1px solid var(--border)`,
      }}>
        {/* Center indicator line */}
        <div style={{
          position: 'absolute', top: 0, bottom: 0,
          left: '50%', transform: 'translateX(-50%)',
          width: ITEM_W + 4,
          background: `${caseDef.accentColor}22`,
          border: `2px solid ${caseDef.accentColor}`,
          zIndex: 10,
          pointerEvents: 'none'
        }} />
        {/* Arrow markers */}
        <div style={{ position: 'absolute', top: -1, left: '50%', transform: 'translateX(-50%)', zIndex: 11, pointerEvents: 'none' }}>
          <Triangle color={caseDef.accentColor} dir="down" />
        </div>
        <div style={{ position: 'absolute', bottom: -1, left: '50%', transform: 'translateX(-50%)', zIndex: 11, pointerEvents: 'none' }}>
          <Triangle color={caseDef.accentColor} dir="up" />
        </div>

        {/* Scrolling track */}
        <div
          ref={containerRef}
          style={{
            display: 'flex',
            gap: ITEM_GAP,
            padding: `10px 0`,
            transform: animating ? `translateX(${finalTranslate}px)` : 'translateX(0px)',
            transition: animating
              ? 'transform 4.6s cubic-bezier(0.12, 0.8, 0.28, 1.0)'
              : 'none',
            willChange: 'transform'
          }}
        >
          {tiles.map((skin, i) => (
            <ReelTile
              key={i}
              skin={skin}
              isResult={i === RESULT_IDX}
              resultFloat={result.float}
              resultPattern={result.patternIndex}
              resultSkin={resultSkin}
            />
          ))}
        </div>
      </div>

      <div style={{ height: 32, display: 'flex', alignItems: 'center' }}>
        <span style={{ color: 'var(--text-dim)', fontSize: 14, letterSpacing: 3, animation: 'none' }}>
          {animating ? 'OPENING...' : ''}
        </span>
      </div>
    </div>
  )
}

function ReelTile({ skin, isResult, resultFloat, resultPattern, resultSkin }: {
  skin: SkinDefinition
  isResult: boolean
  resultFloat: number
  resultPattern: number
  resultSkin: SkinDefinition
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const isMythic = skin.rarity === 'mythic'
  const rarityColor = RARITY_COLORS[skin.rarity]

  useEffect(() => {
    if (!canvasRef.current) return
    if (isMythic) return // shown as ?
    if (isResult) {
      renderItemWithSkin(canvasRef.current, resultSkin, resultFloat, resultPattern)
    } else {
      renderItemWithSkin(canvasRef.current, skin, 0.1 + Math.random() * 0.3, Math.floor(Math.random() * 1000))
    }
  }, [skin, isResult, resultFloat, resultPattern, resultSkin, isMythic])

  return (
    <div style={{
      width: ITEM_W, flexShrink: 0,
      display: 'flex', flexDirection: 'column',
      border: `2px solid ${isResult ? rarityColor : rarityColor + '66'}`,
      background: isResult ? rarityColor + '11' : 'var(--bg-card)',
      overflow: 'hidden'
    }}>
      <div style={{ width: ITEM_W, height: ITEM_W, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        {isMythic ? (
          <span style={{ fontSize: 44, color: '#e4ae33', fontFamily: 'Press Start 2P, monospace' }}>?</span>
        ) : (
          <canvas ref={canvasRef} width={ITEM_W} height={ITEM_W} style={{ display: 'block' }} />
        )}
      </div>
      <div style={{ padding: '3px 5px', borderTop: `2px solid ${rarityColor}`, background: rarityColor + '22' }}>
        <div style={{ fontSize: 10, color: rarityColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {isMythic ? '???' : skin.name}
        </div>
        <div style={{ fontSize: 9, color: 'var(--text-dim)' }}>
          {isMythic ? 'MYTHIC' : RARITY_LABELS[skin.rarity]}
        </div>
      </div>
    </div>
  )
}

function Triangle({ color, dir }: { color: string; dir: 'up' | 'down' }) {
  const size = 12
  return (
    <div style={{
      width: 0, height: 0,
      borderLeft: `${size}px solid transparent`,
      borderRight: `${size}px solid transparent`,
      ...(dir === 'down'
        ? { borderTop: `${size}px solid ${color}` }
        : { borderBottom: `${size}px solid ${color}` })
    }} />
  )
}

// ─── Result reveal ────────────────────────────────────────────────────────────

function ResultReveal({ result, onClose, onAgain }: {
  result: OwnedSkin
  onClose: () => void
  onAgain: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(result.skinId)!
  const rarityColor = RARITY_COLORS[skin.rarity]

  useEffect(() => {
    if (canvasRef.current) renderOwnedSkinAsItem(canvasRef.current, result)
  }, [result])

  return (
    <div style={{
      width: '100%',
      borderTop: `1px solid ${rarityColor}44`,
      padding: '20px 24px',
      display: 'flex',
      gap: 24,
      alignItems: 'center',
      animation: 'reveal-slide 0.35s ease-out',
      background: rarityColor + '08'
    }}>
      {/* Item preview */}
      <div style={{ border: `2px solid ${rarityColor}`, flexShrink: 0, animation: 'pulse-glow 2s infinite', color: rarityColor }}>
        <canvas ref={canvasRef} width={150} height={150} style={{ display: 'block' }} />
      </div>

      {/* Info */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 22, color: rarityColor }}>{skin.name}</div>
        <div style={{ fontSize: 14, color: 'var(--text-dim)' }}>
          {skin.itemType.toUpperCase()} — {RARITY_LABELS[skin.rarity].toUpperCase()}
        </div>
        <div style={{ display: 'flex', gap: 20 }}>
          <FloatStat label="FLOAT"   value={result.float.toFixed(6)} />
          <FloatStat label="WEAR"    value={result.wear} />
          <FloatStat label="PATTERN" value={`#${result.patternIndex}`} />
        </div>
        {/* Float bar */}
        <div style={{ position: 'relative', height: 8, background: 'linear-gradient(to right, #aaa, #5e98d9, #4b69ff, #8847ff, #d32ce6)', borderRadius: 2, marginTop: 2 }}>
          <div style={{
            position: 'absolute', top: -3, left: `${result.float * 100}%`,
            width: 3, height: 14, background: 'white', transform: 'translateX(-50%)',
            boxShadow: '0 0 4px white'
          }} />
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
        <button className="btn btn-accent" onClick={onAgain} style={{ fontSize: 15, padding: '10px 20px' }}>OPEN AGAIN</button>
        <button className="btn" onClick={onClose} style={{ fontSize: 15, padding: '10px 20px' }}>CLOSE</button>
      </div>
    </div>
  )
}

// ─── Bulk open ────────────────────────────────────────────────────────────────

function BulkRevealModal({ caseDef, bulkCount, phase, results, onOpen, onClose }: {
  caseDef: CaseDefinition
  bulkCount: number
  phase: Phase
  results: OwnedSkin[]
  onOpen: () => void
  onClose: () => void
}) {
  const rarityOrder = ['mythic', 'legendary', 'masterwork', 'reinforced', 'polished', 'roughCut', 'chipped']
  const sortedResults = [...results].sort((a, b) => {
    const sa = getSkinById(a.skinId), sb = getSkinById(b.skinId)
    return rarityOrder.indexOf(sa?.rarity ?? 'chipped') - rarityOrder.indexOf(sb?.rarity ?? 'chipped')
  })

  return (
    <Overlay>
      <div style={{
        background: 'var(--bg-panel)',
        border: `2px solid ${caseDef.accentColor}`,
        padding: 24,
        width: 'min(900px, 95vw)',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        gap: 16
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="pixel" style={{ fontSize: 9, color: caseDef.accentColor }}>
            OPENING {bulkCount} × {caseDef.name.toUpperCase()}
          </span>
          {phase === 'reveal' && (
            <button className="btn" onClick={onClose} style={{ fontSize: 14, padding: '4px 10px' }}>✕ CLOSE</button>
          )}
        </div>

        {phase === 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: '20px 0' }}>
            <CaseIcon color={caseDef.color} accentColor={caseDef.accentColor} size={100} />
            <button className="btn btn-accent" onClick={onOpen} style={{ fontSize: 18, padding: '12px 60px' }}>
              OPEN {bulkCount} CASES
            </button>
          </div>
        )}

        {phase === 'spinning' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '20px 0' }}>
            <CaseIcon color={caseDef.color} accentColor={caseDef.accentColor} size={100} spinning />
            <div style={{ color: 'var(--text-dim)', letterSpacing: 3, fontSize: 18 }}>OPENING {bulkCount} CASES...</div>
          </div>
        )}

        {phase === 'reveal' && results.length > 0 && (
          <>
            <BulkSummary results={results} />
            <div style={{ overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 6 }}>
                {sortedResults.map(item => <BulkResultCard key={item.id} item={item} />)}
              </div>
            </div>
          </>
        )}
      </div>
    </Overlay>
  )
}

function BulkSummary({ results }: { results: OwnedSkin[] }) {
  const counts: Record<string, number> = {}
  results.forEach(r => {
    const skin = getSkinById(r.skinId)
    if (skin) counts[skin.rarity] = (counts[skin.rarity] || 0) + 1
  })
  const rarityOrder = ['mythic', 'legendary', 'masterwork', 'reinforced', 'polished', 'roughCut', 'chipped']
  const labels: Record<string, string> = { chipped: 'Chipped', roughCut: 'Rough Cut', polished: 'Polished', reinforced: 'Reinforced', masterwork: 'Masterwork', legendary: 'Legendary', mythic: 'MYTHIC' }
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      {rarityOrder.filter(r => counts[r] > 0).map(r => (
        <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 10, height: 10, background: RARITY_COLORS[r as keyof typeof RARITY_COLORS], borderRadius: 2 }} />
          <span style={{ color: RARITY_COLORS[r as keyof typeof RARITY_COLORS], fontSize: 14 }}>
            {labels[r]}: {counts[r]}
          </span>
        </div>
      ))}
    </div>
  )
}

function BulkResultCard({ item }: { item: OwnedSkin }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(item.skinId)
  useEffect(() => { if (canvasRef.current && skin) renderOwnedSkinAsItem(canvasRef.current, item) }, [item, skin])
  if (!skin) return null
  const c = RARITY_COLORS[skin.rarity]
  return (
    <div style={{ border: `2px solid ${c}`, background: 'var(--bg-dark)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <canvas ref={canvasRef} width={100} height={100} style={{ width: '100%', display: 'block' }} />
      <div style={{ padding: '3px 5px', borderTop: `1px solid ${c}44` }}>
        <div style={{ fontSize: 11, color: c, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{skin.name}</div>
        <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>{item.wear}</div>
        <div style={{ fontSize: 10, color: 'var(--text-dim)' }}>#{item.patternIndex} · {item.float.toFixed(4)}</div>
      </div>
    </div>
  )
}

// ─── Shared ───────────────────────────────────────────────────────────────────

function Overlay({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }} onClick={onClick}>
      {children}
    </div>
  )
}

function CaseIcon({ color, accentColor, size, spinning }: { color: string; accentColor: string; size: number; spinning?: boolean }) {
  const s = size / 100
  return (
    <div style={{ animation: spinning ? 'spin 0.5s linear infinite' : 'none', transformOrigin: 'center' }}>
      <svg width={size} height={size * 0.8} viewBox="0 0 100 80">
        <rect x="10" y="25" width="80" height="50" fill={color} stroke={accentColor} strokeWidth="2" rx="4" />
        <rect x="5" y="18" width="90" height="16" fill={color} stroke={accentColor} strokeWidth="2" rx="3" />
        <rect x="38" y="14" width="24" height="10" fill={accentColor} opacity="0.8" rx="2" />
        <line x1="10" y1="34" x2="90" y2="34" stroke={accentColor} strokeWidth="1" opacity="0.5" />
        <rect x="42" y="44" width="16" height="12" fill={accentColor} opacity="0.6" rx="2" />
        <circle cx="50" cy="50" r="3" fill={accentColor} />
      </svg>
    </div>
  )
}

function FloatStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 15 }}>{value}</div>
    </div>
  )
}

