import { useState, useEffect, useRef, useCallback } from 'react'
import { useGameStore, marketSellPrice, marketBuyPrice, type MarketListing } from '../store/gameStore'
import { getSkinById, RARITY_COLORS, RARITY_LABELS, type OwnedSkin } from '../data/skins'
import { renderOwnedSkinAsItem, renderItemWithSkin } from '../engine/skinRenderer'

function fmt(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.floor(n).toString()
}

function useCountdown(targetMs: number): string {
  const [label, setLabel] = useState('')
  useEffect(() => {
    const update = () => {
      const rem = Math.max(0, targetMs - Date.now())
      const h = Math.floor(rem / 3600000)
      const m = Math.floor((rem % 3600000) / 60000)
      const s = Math.floor((rem % 60000) / 1000)
      setLabel(h > 0
        ? `${h}h ${String(m).padStart(2,'0')}m`
        : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`)
    }
    update()
    const iv = setInterval(update, 1000)
    return () => clearInterval(iv)
  }, [targetMs])
  return label
}

// ── Sell Card ─────────────────────────────────────────────────────────────────

function SellCard({ item, selected, onSelect }: { item: OwnedSkin; selected: boolean; onSelect: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(item.skinId)
  const rColor = skin ? RARITY_COLORS[skin.rarity] : '#888'
  const sellPrice = skin ? marketSellPrice(skin.rarity, item.float) : 0

  useEffect(() => {
    if (canvasRef.current) renderOwnedSkinAsItem(canvasRef.current, item)
  }, [item])

  if (!skin) return null
  return (
    <div onClick={onSelect} style={{
      background: selected ? 'rgba(136,71,255,0.18)' : 'var(--bg-card)',
      border: `1px solid ${selected ? rColor : 'var(--border)'}`,
      borderRadius: 6, padding: 8, cursor: 'pointer',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
      transition: 'border-color 0.15s, background 0.15s',
    }}>
      <canvas ref={canvasRef} width={80} height={80} style={{ display: 'block' }} />
      <div style={{ color: rColor, fontSize: 13, textAlign: 'center', fontFamily: 'VT323, monospace' }}>
        {skin.name}
      </div>
      <div style={{ color: 'var(--ore-dust)', fontSize: 13, fontFamily: 'VT323, monospace' }}>
        ⛏ {fmt(sellPrice)}
      </div>
    </div>
  )
}

// ── Sell Confirm Panel ────────────────────────────────────────────────────────

function SellConfirmPanel({ item, onSell, onCancel }: { item: OwnedSkin; onSell: () => void; onCancel: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(item.skinId)
  const rColor = skin ? RARITY_COLORS[skin.rarity] : '#888'
  const sellPrice = skin ? marketSellPrice(skin.rarity, item.float) : 0

  useEffect(() => {
    if (canvasRef.current) renderOwnedSkinAsItem(canvasRef.current, item)
  }, [item])

  if (!skin) return null
  return (
    <div style={{
      width: 220, flexShrink: 0, background: 'var(--bg-panel)',
      borderLeft: '1px solid var(--border)', padding: 20,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
      animation: 'slide-in-right 0.2s ease-out',
    }}>
      <canvas ref={canvasRef} width={160} height={160} style={{ display: 'block' }} />
      <div style={{ color: rColor, fontSize: 20, fontFamily: 'VT323, monospace', textAlign: 'center' }}>
        {skin.name}
      </div>
      <div style={{ color: 'var(--text-dim)', fontSize: 14, fontFamily: 'VT323, monospace', textAlign: 'center' }}>
        {RARITY_LABELS[skin.rarity]} · {item.wear}
      </div>
      <div style={{ color: '#aaa', fontSize: 14, fontFamily: 'VT323, monospace' }}>
        Float: {item.float.toFixed(3)}
      </div>
      <div style={{ width: '100%', height: 1, background: 'var(--border)' }} />
      <div style={{ color: 'var(--ore-dust)', fontSize: 24, fontFamily: 'VT323, monospace' }}>
        ⛏ {fmt(sellPrice)}
      </div>
      <button className="btn" onClick={onSell} style={{ width: '100%', fontSize: 16, padding: '8px 0', background: '#2a1a44', borderColor: rColor, color: rColor }}>
        SELL FOR ⛏ {fmt(sellPrice)}
      </button>
      <button className="btn" onClick={onCancel} style={{ width: '100%', fontSize: 16, padding: '6px 0' }}>
        CANCEL
      </button>
    </div>
  )
}

// ── Listing Card ──────────────────────────────────────────────────────────────

function ListingCard({ listing, onBuy, canAfford }: { listing: MarketListing; onBuy: () => void; canAfford: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(listing.skinId)
  const rColor = skin ? RARITY_COLORS[skin.rarity] : '#888'

  useEffect(() => {
    if (!canvasRef.current || !skin) return
    renderItemWithSkin(canvasRef.current, skin, listing.float, listing.patternIndex)
  }, [listing, skin])

  if (!skin) return null
  return (
    <div style={{
      background: 'var(--bg-card)', border: `1px solid ${rColor}55`,
      borderRadius: 6, padding: 8,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
    }}>
      <canvas ref={canvasRef} width={80} height={80} style={{ display: 'block' }} />
      <div style={{ color: rColor, fontSize: 13, textAlign: 'center', fontFamily: 'VT323, monospace' }}>
        {skin.name}
      </div>
      <div style={{ color: '#777', fontSize: 12, fontFamily: 'VT323, monospace' }}>
        {listing.sellerName}
      </div>
      <div style={{ color: '#aaa', fontSize: 12, fontFamily: 'VT323, monospace' }}>
        {listing.wear} · {listing.float.toFixed(3)}
      </div>
      <div style={{ color: 'var(--ore-dust)', fontSize: 14, fontFamily: 'VT323, monospace' }}>
        ⛏ {fmt(listing.price)}
      </div>
      <button
        className="btn"
        onClick={onBuy}
        disabled={!canAfford}
        style={{ width: '100%', fontSize: 13, padding: '4px 0', marginTop: 2 }}
      >
        {canAfford ? 'BUY' : 'NO FUNDS'}
      </button>
    </div>
  )
}

// ── Main Market Screen ────────────────────────────────────────────────────────

export default function MarketScreen() {
  const [subTab, setSubTab] = useState<'sell' | 'buy'>('sell')
  const [selected, setSelected] = useState<OwnedSkin | null>(null)
  const [filterType, setFilterType] = useState<string>('all')

  const inventory              = useGameStore(s => s.inventory)
  const oreDust                = useGameStore(s => s.oreDust)
  const marketListings         = useGameStore(s => s.marketListings)
  const marketSeed             = useGameStore(s => s.marketSeed)
  const manualRefreshCooldown  = useGameStore(s => s.manualRefreshCooldownUntil)
  const refreshMarket          = useGameStore(s => s.refreshMarket)
  const buyFromMarket          = useGameStore(s => s.buyFromMarket)
  const sellSkin               = useGameStore(s => s.sellSkin)

  // Auto-refresh if stale
  useEffect(() => {
    const currentSeed = Math.floor(Date.now() / 3600000)
    if (marketSeed !== currentSeed || marketListings.length === 0) {
      refreshMarket(false)
    }
  }, [])

  const nextHourMs = (Math.floor(Date.now() / 3600000) + 1) * 3600000
  const refreshCountdown = useCountdown(nextHourMs)
  const cooldownLabel = useCountdown(manualRefreshCooldown)
  const canManualRefresh = Date.now() >= manualRefreshCooldown

  const filtered = filterType === 'all'
    ? inventory
    : inventory.filter(i => getSkinById(i.skinId)?.itemType === filterType)

  const handleSell = useCallback(() => {
    if (!selected) return
    sellSkin(selected.id)
    setSelected(null)
  }, [selected, sellSkin])

  const handleBuy = useCallback((listingId: string) => {
    buyFromMarket(listingId)
  }, [buyFromMarket])

  const ITEM_TYPES = ['all', 'helmet', 'pickaxe', 'lantern', 'gloves', 'vest']

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden', flexDirection: 'column' }}>

      {/* Sub-tab bar */}
      <div style={{
        display: 'flex', background: 'var(--bg-dark)',
        borderBottom: '1px solid var(--border)', flexShrink: 0, padding: '0 16px',
        alignItems: 'center', justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex' }}>
          {(['sell', 'buy'] as const).map(t => (
            <button key={t} onClick={() => { setSubTab(t); setSelected(null) }}
              className="pixel"
              style={{
                padding: '10px 20px',
                background: subTab === t ? 'var(--bg-panel)' : 'transparent',
                border: 'none',
                borderBottom: subTab === t ? '2px solid var(--accent)' : '2px solid transparent',
                color: subTab === t ? 'var(--text)' : 'var(--text-dim)',
                cursor: 'pointer', fontSize: 9, letterSpacing: 1,
              }}>
              {t === 'sell' ? '💰 SELL' : '🛒 BUY'}
            </button>
          ))}
        </div>
        <span style={{ color: 'var(--ore-dust)', fontSize: 15, fontFamily: 'VT323, monospace' }}>
          ⛏ {fmt(oreDust)}
        </span>
      </div>

      {/* Content */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {subTab === 'sell' && (
          <>
            {/* Sell — inventory grid */}
            <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {/* Filter bar */}
              <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6, flexShrink: 0 }}>
                {ITEM_TYPES.map(t => (
                  <button key={t} onClick={() => setFilterType(t)}
                    className="btn"
                    style={{
                      fontSize: 12, padding: '3px 10px',
                      background: filterType === t ? 'var(--accent)' : 'var(--bg-card)',
                      borderColor: filterType === t ? 'var(--accent)' : 'var(--border)',
                      color: filterType === t ? 'white' : 'var(--text-dim)',
                    }}>
                    {t.toUpperCase()}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--text-dim)', fontFamily: 'VT323, monospace', fontSize: 18 }}>
                  {inventory.length === 0 ? 'Open cases to get skins to sell.' : 'No items match this filter.'}
                </div>
              ) : (
                <div style={{ flex: 1, overflowY: 'auto', padding: 12,
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8, alignContent: 'start' }}>
                  {[...filtered].reverse().map(item => (
                    <SellCard key={item.id} item={item}
                      selected={selected?.id === item.id}
                      onSelect={() => setSelected(prev => prev?.id === item.id ? null : item)} />
                  ))}
                </div>
              )}
            </div>

            {/* Sell confirm panel */}
            {selected && (
              <SellConfirmPanel item={selected} onSell={handleSell} onCancel={() => setSelected(null)} />
            )}
          </>
        )}

        {subTab === 'buy' && (
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {/* Refresh bar */}
            <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <span style={{ color: 'var(--text-dim)', fontFamily: 'VT323, monospace', fontSize: 15 }}>
                AUTO-REFRESH IN: <span style={{ color: 'var(--text)' }}>{refreshCountdown}</span>
              </span>
              <button
                className="btn"
                disabled={!canManualRefresh}
                onClick={() => refreshMarket(true)}
                style={{ fontSize: 13, padding: '4px 14px' }}
              >
                {canManualRefresh ? 'REFRESH NOW' : `WAIT ${cooldownLabel}`}
              </button>
            </div>

            {marketListings.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--text-dim)', fontFamily: 'VT323, monospace', fontSize: 18 }}>
                No listings available. Click REFRESH NOW to load.
              </div>
            ) : (
              <div style={{ flex: 1, overflowY: 'auto', padding: 12,
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10, alignContent: 'start' }}>
                {marketListings.map(listing => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    canAfford={oreDust >= listing.price}
                    onBuy={() => handleBuy(listing.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
