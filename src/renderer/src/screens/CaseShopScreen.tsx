import { useState } from 'react'
import { CASES } from '../data/cases'
import { useGameStore } from '../store/gameStore'
import CaseOpeningModal from '../components/CaseOpeningModal'

function fmt(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return n.toString()
}

const BUY_QUANTITIES = [1, 10, 100] as const

export default function CaseShopScreen() {
  const oreDust = useGameStore(s => s.oreDust)
  const gems = useGameStore(s => s.gems)
  const casesOwned = useGameStore(s => s.casesOwned)
  const buyCase = useGameStore(s => s.buyCase)
  const openOwnedCase = useGameStore(s => s.openOwnedCase)

  const [openingCaseId, setOpeningCaseId] = useState<string | null>(null)
  const [buyQty, setBuyQty] = useState<1 | 10 | 100>(1)

  const handleBuy = (caseId: string, unitCost: number, qty: number, currency: 'oreDust' | 'gems') => {
    const totalCost = unitCost * qty
    buyCase(caseId, totalCost, currency, qty)
  }

  const handleOpen = (caseId: string) => {
    const owned = casesOwned[caseId] || 0
    if (owned < 1) return
    setOpeningCaseId(caseId)
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
      <div style={{ marginBottom: 20, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="pixel" style={{ fontSize: 11, color: 'var(--text-dim)' }}>CASE SHOP</span>
          <p style={{ color: 'var(--text-dim)', fontSize: 15, marginTop: 6 }}>
            Each case shares the Mythic Pickaxe pool (~0.26% chance).
          </p>
        </div>

        {/* Buy quantity selector */}
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <span style={{ fontSize: 14, color: 'var(--text-dim)', marginRight: 8 }}>BUY QTY:</span>
          {BUY_QUANTITIES.map(q => (
            <button
              key={q}
              className={`btn ${buyQty === q ? 'btn-accent' : ''}`}
              onClick={() => setBuyQty(q as 1 | 10 | 100)}
              style={{ fontSize: 14, padding: '6px 14px', minWidth: 50 }}
            >
              ×{q}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {CASES.map(c => {
          const owned = casesOwned[c.id] || 0
          const totalCost = c.oreDustCost * buyQty
          const canAffordDust = oreDust >= totalCost
          const canAffordGems = c.gemCost ? gems >= c.gemCost * buyQty : false

          return (
            <div key={c.id} style={{
              background: 'var(--bg-card)',
              border: `1px solid ${c.accentColor}44`,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}>
              <CaseArt color={c.color} accentColor={c.accentColor} />

              <div>
                <div style={{ fontSize: 17, color: c.accentColor, marginBottom: 2 }}>{c.name}</div>
                <div style={{ fontSize: 13, color: 'var(--text-dim)' }}>{c.description}</div>
              </div>

              <SkinRarityStrip skins={c.skins} />

              {/* Owned badge */}
              {owned > 0 && (
                <div style={{ fontSize: 14, color: 'var(--ore-dust)' }}>
                  ⛏ {owned} in inventory
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {/* Buy row */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn"
                    disabled={!canAffordDust}
                    onClick={() => handleBuy(c.id, c.oreDustCost, buyQty, 'oreDust')}
                    style={{ flex: 1, fontSize: 14 }}
                  >
                    ⛏ {fmt(totalCost)}
                    {buyQty > 1 && <span style={{ color: 'var(--text-dim)', fontSize: 12 }}> ×{buyQty}</span>}
                  </button>
                  {c.gemCost && (
                    <button
                      className="btn"
                      disabled={!canAffordGems}
                      onClick={() => handleBuy(c.id, c.gemCost!, buyQty, 'gems')}
                      style={{ flex: 1, fontSize: 14, color: 'var(--gems)' }}
                    >
                      💎 {c.gemCost * buyQty}
                    </button>
                  )}
                </div>

                {/* Open row */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-accent"
                    disabled={owned < 1}
                    onClick={() => handleOpen(c.id)}
                    style={{ flex: 1, fontSize: 14 }}
                  >
                    OPEN 1 {owned > 0 ? `(${owned})` : ''}
                  </button>
                  <button
                    className="btn btn-accent"
                    disabled={owned < 10}
                    onClick={() => setOpeningCaseId(`${c.id}__bulk10`)}
                    style={{ flex: 1, fontSize: 14 }}
                    title={owned < 10 ? `Need 10 cases (have ${owned})` : 'Open 10 at once'}
                  >
                    OPEN 10
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {openingCaseId && (() => {
        const isBulk = openingCaseId.includes('__bulk')
        const caseId = openingCaseId.split('__')[0]
        const bulkCount = isBulk ? parseInt(openingCaseId.split('bulk')[1]) : 1
        return (
          <CaseOpeningModal
            caseId={caseId}
            bulkCount={bulkCount}
            onClose={() => setOpeningCaseId(null)}
            onOpen={() => openOwnedCase(caseId)}
          />
        )
      })()}
    </div>
  )
}

function CaseArt({ color, accentColor }: { color: string; accentColor: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <svg width="90" height="72" viewBox="0 0 100 80">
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

function SkinRarityStrip({ skins }: { skins: Array<{ rarity: string }> }) {
  const rarityOrder = ['chipped', 'roughCut', 'polished', 'reinforced', 'masterwork', 'legendary']
  const colors: Record<string, string> = {
    chipped: '#b0b0b0', roughCut: '#5e98d9', polished: '#4b69ff',
    reinforced: '#8847ff', masterwork: '#d32ce6', legendary: '#eb4b4b'
  }
  const counts = rarityOrder.map(r => skins.filter(s => s.rarity === r).length)
  return (
    <div style={{ display: 'flex', gap: 2, height: 5 }}>
      {rarityOrder.map((r, i) => counts[i] > 0 && (
        <div key={r} style={{ flex: counts[i], background: colors[r], borderRadius: 2, opacity: 0.8 }} />
      ))}
      <div style={{ flex: 1, background: '#e4ae33', borderRadius: 2, opacity: 0.8 }} />
    </div>
  )
}
