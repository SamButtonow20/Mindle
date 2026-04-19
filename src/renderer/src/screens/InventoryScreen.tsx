import { useState, useEffect, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { getSkinById, RARITY_COLORS, RARITY_LABELS, type OwnedSkin, type ItemType } from '../data/skins'
import { renderOwnedSkinAsItem } from '../engine/skinRenderer'

const SLOT_LABELS: Record<ItemType, string> = {
  helmet:  '⛑  Helmet',
  pickaxe: '⛏  Pickaxe',
  lantern: '🔦  Lantern',
  gloves:  '🧤  Gloves',
  vest:    '🦺  Vest'
}

const SLOT_ORDER: ItemType[] = ['helmet', 'pickaxe', 'lantern', 'gloves', 'vest']

export default function InventoryScreen() {
  const inventory = useGameStore(s => s.inventory)
  const equipped  = useGameStore(s => s.equipped)
  const equip     = useGameStore(s => s.equip)
  const unequip   = useGameStore(s => s.unequip)
  const [selected, setSelected] = useState<OwnedSkin | null>(null)

  // Filter state
  const [filterType, setFilterType] = useState<ItemType | 'all'>('all')

  const filtered = filterType === 'all'
    ? inventory
    : inventory.filter(i => getSkinById(i.skinId)?.itemType === filterType)

  const isEquipped = (item: OwnedSkin) =>
    Object.values(equipped).includes(item.id)

  const equippedSlotFor = (item: OwnedSkin): ItemType | null => {
    const skin = getSkinById(item.skinId)
    if (!skin) return null
    return equipped[skin.itemType] === item.id ? skin.itemType : null
  }

  return (
    <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

      {/* Left: Loadout panel */}
      <div style={{
        width: 220,
        background: 'var(--bg-panel)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        padding: 14,
        gap: 10,
        flexShrink: 0
      }}>
        <span className="pixel" style={{ fontSize: 8, color: 'var(--text-dim)' }}>LOADOUT</span>
        {SLOT_ORDER.map(slot => {
          const equippedId = equipped[slot]
          const equippedItem = equippedId ? inventory.find(i => i.id === equippedId) : null
          const skin = equippedItem ? getSkinById(equippedItem.skinId) : null
          return (
            <LoadoutSlot
              key={slot}
              slot={slot}
              item={equippedItem ?? null}
              skin={skin ?? undefined}
              onUnequip={() => unequip(slot)}
            />
          )
        })}
      </div>

      {/* Center: Inventory grid */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Filter bar */}
        <div style={{
          display: 'flex',
          gap: 6,
          padding: '10px 14px',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
          flexWrap: 'wrap',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: 14, color: 'var(--text-dim)', marginRight: 4 }}>FILTER:</span>
          {(['all', ...SLOT_ORDER] as const).map(f => (
            <button
              key={f}
              className={`btn ${filterType === f ? 'btn-accent' : ''}`}
              onClick={() => setFilterType(f)}
              style={{ fontSize: 13, padding: '4px 10px' }}
            >
              {f === 'all' ? 'ALL' : f.toUpperCase()}
            </button>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: 14, color: 'var(--text-dim)' }}>
            {filtered.length} items
          </span>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
          {filtered.length === 0 ? (
            <div style={{ color: 'var(--text-dim)', fontSize: 16, textAlign: 'center', marginTop: 60 }}>
              {inventory.length === 0 ? 'No items yet. Open some cases!' : 'No items in this category.'}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
              {[...filtered].reverse().map(item => (
                <InventoryCard
                  key={item.id}
                  item={item}
                  selected={selected?.id === item.id}
                  equippedSlot={equippedSlotFor(item)}
                  onClick={() => setSelected(selected?.id === item.id ? null : item)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Inspect + equip panel */}
      {selected && (
        <InspectPanel
          item={selected}
          isEquipped={isEquipped(selected)}
          equippedSlot={equippedSlotFor(selected)}
          onEquip={() => equip(selected.id)}
          onUnequip={() => {
            const slot = equippedSlotFor(selected)
            if (slot) unequip(slot)
          }}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

// ─── Loadout Slot ─────────────────────────────────────────────────────────────

function LoadoutSlot({ slot, item, skin, onUnequip }: {
  slot: ItemType
  item: OwnedSkin | null
  skin: ReturnType<typeof getSkinById> | undefined
  onUnequip: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current && item) renderOwnedSkinAsItem(canvasRef.current, item)
    else if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d')!
      ctx.clearRect(0, 0, 56, 56)
    }
  }, [item])

  const rarityColor = skin ? RARITY_COLORS[skin.rarity] : 'var(--border)'

  return (
    <div style={{
      border: `1px solid ${rarityColor}`,
      background: 'var(--bg-dark)',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 8px'
    }}>
      <div style={{ flexShrink: 0, border: `1px solid ${rarityColor}44`, width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {item
          ? <canvas ref={canvasRef} width={40} height={40} style={{ display: 'block' }} />
          : <span style={{ fontSize: 18, opacity: 0.3 }}>?</span>
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{SLOT_LABELS[slot]}</div>
        {skin
          ? <div style={{ fontSize: 12, color: rarityColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{skin.name}</div>
          : <div style={{ fontSize: 12, color: 'var(--border)' }}>Empty</div>
        }
      </div>
      {item && (
        <button
          className="btn"
          onClick={onUnequip}
          title="Unequip"
          style={{ fontSize: 11, padding: '2px 6px', flexShrink: 0 }}
        >
          ✕
        </button>
      )}
    </div>
  )
}

// ─── Inventory Card ───────────────────────────────────────────────────────────

function InventoryCard({ item, selected, equippedSlot, onClick }: {
  item: OwnedSkin
  selected: boolean
  equippedSlot: ItemType | null
  onClick: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(item.skinId)

  useEffect(() => {
    if (canvasRef.current && skin) renderOwnedSkinAsItem(canvasRef.current, item)
  }, [item, skin])

  if (!skin) return null
  const rarityColor = RARITY_COLORS[skin.rarity]

  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg-card)',
        border: `2px solid ${selected ? rarityColor : equippedSlot ? rarityColor + '88' : '#2a2a4a'}`,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        transform: selected ? 'scale(1.04)' : 'scale(1)',
        transition: 'border-color 0.15s, transform 0.1s',
        position: 'relative'
      }}
    >
      {equippedSlot && (
        <div style={{
          position: 'absolute', top: 3, right: 3, zIndex: 1,
          background: rarityColor, color: '#000',
          fontSize: 9, padding: '1px 4px', borderRadius: 2,
          fontFamily: 'VT323, monospace'
        }}>
          ON
        </div>
      )}
      <canvas ref={canvasRef} width={110} height={110} style={{ width: '100%', display: 'block' }} />
      <div style={{ padding: '4px 6px', borderTop: `1px solid ${rarityColor}44` }}>
        <div style={{ fontSize: 12, color: rarityColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {skin.name}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{item.wear}</div>
      </div>
    </div>
  )
}

// ─── Inspect Panel ────────────────────────────────────────────────────────────

function InspectPanel({ item, isEquipped, equippedSlot, onEquip, onUnequip, onClose }: {
  item: OwnedSkin
  isEquipped: boolean
  equippedSlot: ItemType | null
  onEquip: () => void
  onUnequip: () => void
  onClose: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skin = getSkinById(item.skinId)

  useEffect(() => {
    if (canvasRef.current && skin) renderOwnedSkinAsItem(canvasRef.current, item)
  }, [item, skin])

  if (!skin) return null
  const rarityColor = RARITY_COLORS[skin.rarity]

  return (
    <div style={{
      width: 280,
      background: 'var(--bg-panel)',
      borderLeft: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      padding: 16,
      gap: 14,
      flexShrink: 0,
      overflowY: 'auto'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="pixel" style={{ fontSize: 8, color: 'var(--text-dim)' }}>INSPECT</span>
        <button className="btn" onClick={onClose} style={{ fontSize: 12, padding: '2px 8px' }}>✕</button>
      </div>

      <div style={{ border: `2px solid ${rarityColor}`, padding: 2 }}>
        <canvas ref={canvasRef} width={244} height={244} style={{ width: '100%', display: 'block' }} />
      </div>

      <div>
        <div style={{ fontSize: 20, color: rarityColor }}>{skin.name}</div>
        <div style={{ fontSize: 14, color: 'var(--text-dim)', marginTop: 2 }}>
          {skin.itemType.toUpperCase()} · {RARITY_LABELS[skin.rarity].toUpperCase()}
        </div>
        {equippedSlot && (
          <div style={{ marginTop: 6, fontSize: 13, color: rarityColor, background: rarityColor + '22', padding: '3px 8px', display: 'inline-block' }}>
            ✓ EQUIPPED
          </div>
        )}
      </div>

      {/* Equip / Unequip */}
      {isEquipped ? (
        <button className="btn" onClick={onUnequip} style={{ fontSize: 16, padding: '10px' }}>
          UNEQUIP
        </button>
      ) : (
        <button className="btn btn-accent" onClick={onEquip} style={{ fontSize: 16, padding: '10px' }}>
          EQUIP TO {skin.itemType.toUpperCase()} SLOT
        </button>
      )}

      {/* Stats */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <InspectRow label="Float"   value={item.float.toFixed(8)} />
        <InspectRow label="Wear"    value={item.wear} />
        <InspectRow label="Pattern" value={`#${item.patternIndex}`} />
      </div>

      {/* Float bar */}
      <div>
        <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>FLOAT METER</div>
        <div style={{ height: 10, background: 'linear-gradient(to right, #aaa, #5e98d9, #4b69ff, #8847ff, #d32ce6)', borderRadius: 2, position: 'relative' }}>
          <div style={{
            position: 'absolute', top: -3, left: `${item.float * 100}%`,
            width: 4, height: 16, background: 'white',
            transform: 'translateX(-50%)', boxShadow: '0 0 4px white'
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
          <span>FN</span><span>MW</span><span>FT</span><span>WW</span><span>BS</span>
        </div>
      </div>
    </div>
  )
}

function InspectRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
      <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>{label}</span>
      <span style={{ fontSize: 14 }}>{value}</span>
    </div>
  )
}
