import { useState, useEffect, useRef } from 'react'
import HUD from './components/HUD'
import MineScreen from './screens/MineScreen'
import CaseShopScreen from './screens/CaseShopScreen'
import InventoryScreen from './screens/InventoryScreen'
import MarketScreen from './screens/MarketScreen'
import { useGameStore, ACHIEVEMENTS, type Achievement } from './store/gameStore'

type Tab = 'mine' | 'cases' | 'inventory' | 'market'

function AchievementToasts() {
  const unlockedAchievements = useGameStore(s => s.unlockedAchievements)
  const [toasts, setToasts] = useState<(Achievement & { key: number })[]>([])
  const prevUnlocked = useRef<string[]>([])
  const keyRef = useRef(0)

  useEffect(() => {
    const prev = prevUnlocked.current
    const newIds = unlockedAchievements.filter(id => !prev.includes(id))
    if (newIds.length === 0) { prevUnlocked.current = unlockedAchievements; return }
    prevUnlocked.current = unlockedAchievements
    const newToasts = newIds.map(id => {
      const def = ACHIEVEMENTS.find(a => a.id === id)
      if (!def) return null
      return { ...def, key: keyRef.current++ }
    }).filter(Boolean) as (Achievement & { key: number })[]
    if (newToasts.length === 0) return
    setToasts(prev => [...prev, ...newToasts])
    newToasts.forEach(t => {
      setTimeout(() => setToasts(prev => prev.filter(x => x.key !== t.key)), 4000)
    })
  }, [unlockedAchievements])

  if (toasts.length === 0) return null

  return (
    <div style={{
      position: 'fixed', bottom: 80, right: 20, zIndex: 1000,
      display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'none'
    }}>
      {toasts.map(a => (
        <div key={a.key} style={{
          background: 'rgba(18,12,32,0.97)',
          border: '1px solid #8847ff',
          borderRadius: 8, padding: '10px 16px',
          animation: 'achievement-in 0.35s ease-out',
          fontFamily: 'VT323, monospace',
          minWidth: 220,
          boxShadow: '0 4px 20px rgba(136,71,255,0.35)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
            <span style={{ fontSize: 22 }}>{a.icon}</span>
            <span style={{ color: '#8847ff', fontSize: 12, letterSpacing: 2 }}>ACHIEVEMENT UNLOCKED</span>
          </div>
          <div style={{ color: 'white', fontSize: 20 }}>{a.label}</div>
          <div style={{ color: '#aaa', fontSize: 14 }}>{a.description}</div>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('mine')
  const inventory  = useGameStore(s => s.inventory)
  const casesOwned = useGameStore(s => s.casesOwned)
  const totalCases = Object.values(casesOwned).reduce((a, b) => a + b, 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <HUD />

      {/* Tab bar */}
      <div style={{ display: 'flex', background: 'var(--bg-dark)', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        {([
          { id: 'mine',      label: '⛏  MINE',      badge: null },
          { id: 'cases',     label: '📦  CASES',     badge: totalCases > 0 ? totalCases : null },
          { id: 'inventory', label: '🎒  INVENTORY', badge: inventory.length > 0 ? inventory.length : null },
          { id: 'market',    label: '⚖  MARKET',    badge: null },
        ] as const).map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className="pixel"
            style={{
              padding: '12px 24px',
              background: tab === t.id ? 'var(--bg-panel)' : 'transparent',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
              color: tab === t.id ? 'var(--text)' : 'var(--text-dim)',
              cursor: 'pointer', fontSize: 8, letterSpacing: 1,
              position: 'relative', transition: 'color 0.15s'
            }}
          >
            {t.label}
            {t.badge !== null && (
              <span style={{
                position: 'absolute', top: 6, right: 8,
                background: 'var(--accent)', color: 'white',
                fontSize: 10, borderRadius: 8, padding: '1px 5px',
                fontFamily: 'VT323, monospace'
              }}>
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Screen */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex' }}>
        {tab === 'mine'      && <MineScreen />}
        {tab === 'cases'     && <CaseShopScreen />}
        {tab === 'inventory' && <InventoryScreen />}
        {tab === 'market'    && <MarketScreen />}
      </div>

      <AchievementToasts />
    </div>
  )
}
