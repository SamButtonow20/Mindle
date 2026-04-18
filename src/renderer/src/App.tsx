import { useState } from 'react'
import HUD from './components/HUD'
import MineScreen from './screens/MineScreen'
import CaseShopScreen from './screens/CaseShopScreen'
import InventoryScreen from './screens/InventoryScreen'
import { useGameStore } from './store/gameStore'

type Tab = 'mine' | 'cases' | 'inventory'

export default function App() {
  const [tab, setTab] = useState<Tab>('mine')
  const inventory = useGameStore(s => s.inventory)
  const casesOwned = useGameStore(s => s.casesOwned)
  const totalCases = Object.values(casesOwned).reduce((a, b) => a + b, 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <HUD />

      {/* Tab bar */}
      <div style={{
        display: 'flex',
        background: 'var(--bg-dark)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0
      }}>
        {([
          { id: 'mine',      label: '⛏  MINE',      badge: null },
          { id: 'cases',     label: '📦  CASES',     badge: totalCases > 0 ? totalCases : null },
          { id: 'inventory', label: '🎒  INVENTORY', badge: inventory.length > 0 ? inventory.length : null }
        ] as const).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="pixel"
            style={{
              padding: '12px 24px',
              background: tab === t.id ? 'var(--bg-panel)' : 'transparent',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
              color: tab === t.id ? 'var(--text)' : 'var(--text-dim)',
              cursor: 'pointer',
              fontSize: 8,
              letterSpacing: 1,
              position: 'relative',
              transition: 'color 0.15s'
            }}
          >
            {t.label}
            {t.badge !== null && (
              <span style={{
                position: 'absolute',
                top: 6,
                right: 8,
                background: 'var(--accent)',
                color: 'white',
                fontSize: 10,
                borderRadius: 8,
                padding: '1px 5px',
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
      </div>
    </div>
  )
}
