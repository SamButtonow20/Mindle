import { useGameStore } from '../store/gameStore'

function fmt(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.floor(n).toString()
}

export default function HUD() {
  const oreDust = useGameStore(s => s.oreDust)
  const gems = useGameStore(s => s.gems)
  const idleRate = useGameStore(s => s.idleRate)
  const clickPower = useGameStore(s => s.clickPower)

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 24,
      padding: '8px 20px',
      background: 'var(--bg-panel)',
      borderBottom: '1px solid var(--border)',
      flexShrink: 0
    }}>
      <span className="pixel" style={{ fontSize: 10, color: '#e4ae33', letterSpacing: 1 }}>
        MINDLE
      </span>
      <div style={{ flex: 1 }} />

      <Stat icon="⛏" label="ORE DUST" value={fmt(oreDust)} color="var(--ore-dust)" />
      <Stat icon="💎" label="GEMS" value={fmt(gems)} color="var(--gems)" />
      <Stat icon="👆" label="PER CLICK" value={fmt(clickPower)} color="#aaaaff" />
      <Stat icon="⏱" label="PER SEC" value={fmt(idleRate)} color="#aaffaa" />
    </div>
  )
}

function Stat({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 80 }}>
      <span style={{ fontSize: 12, color: 'var(--text-dim)', letterSpacing: 1 }}>{icon} {label}</span>
      <span style={{ fontSize: 22, color, fontWeight: 'bold' }}>{value}</span>
    </div>
  )
}
