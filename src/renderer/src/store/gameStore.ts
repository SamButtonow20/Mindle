import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { openCase } from '../data/cases'
import type { OwnedSkin, ItemType } from '../data/skins'
import { getSkinById } from '../data/skins'

export interface Upgrade {
  id: string
  name: string
  description: string
  level: number
  maxLevel: number
  baseCost: number
  costMultiplier: number
  effect: 'clickPower' | 'idleRate' | 'caseChance'
  effectValue: number
}

const BASE_UPGRADES: Upgrade[] = [
  { id: 'pickaxe_quality', name: 'Pickaxe Quality', description: '+1 Ore Dust per click', level: 0, maxLevel: 50, baseCost: 100, costMultiplier: 1.4, effect: 'clickPower', effectValue: 1 },
  { id: 'mining_speed',    name: 'Mining Speed',    description: '+0.5 Ore Dust/sec idle',  level: 0, maxLevel: 50, baseCost: 250, costMultiplier: 1.5, effect: 'idleRate',   effectValue: 0.5 },
  { id: 'hired_miner',     name: 'Hired Miner',     description: '+2 Ore Dust/sec idle',    level: 0, maxLevel: 20, baseCost: 2000, costMultiplier: 1.8, effect: 'idleRate',  effectValue: 2 },
  { id: 'explosive_tip',   name: 'Explosive Tip',   description: '+5 Ore Dust per click',   level: 0, maxLevel: 20, baseCost: 5000, costMultiplier: 1.6, effect: 'clickPower', effectValue: 5 },
  { id: 'deep_drill',      name: 'Deep Drill',      description: '+10 Ore Dust/sec idle',   level: 0, maxLevel: 10, baseCost: 25000, costMultiplier: 2.0, effect: 'idleRate', effectValue: 10 }
]

function upgradeCost(upgrade: Upgrade): number {
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.level))
}

interface GameState {
  oreDust: number
  gems: number
  totalOreDustEarned: number
  totalClicks: number
  clickPower: number
  idleRate: number
  upgrades: Upgrade[]
  inventory: OwnedSkin[]
  casesOwned: Record<string, number>
  lastSaveTime: number
  equipped: Record<ItemType, string | null>  // itemType → OwnedSkin.id

  // Actions
  click: () => void
  addOreDust: (amount: number) => void
  addGems: (amount: number) => void
  buyUpgrade: (upgradeId: string) => boolean
  buyCase: (caseId: string, cost: number, currency: 'oreDust' | 'gems', qty?: number) => boolean
  openOwnedCase: (caseId: string) => OwnedSkin | null
  tick: (deltaSeconds: number) => void
  equip: (ownedSkinId: string) => void
  unequip: (slot: ItemType) => void
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      oreDust: 0,
      gems: 0,
      totalOreDustEarned: 0,
      totalClicks: 0,
      clickPower: 1,
      idleRate: 0,
      upgrades: BASE_UPGRADES.map(u => ({ ...u })),
      inventory: [],
      casesOwned: {},
      lastSaveTime: Date.now(),
      equipped: { helmet: null, pickaxe: null, lantern: null, gloves: null, vest: null },

      click: () => {
        const { clickPower } = get()
        set(s => ({
          oreDust: s.oreDust + clickPower,
          totalOreDustEarned: s.totalOreDustEarned + clickPower,
          totalClicks: s.totalClicks + 1
        }))
      },

      addOreDust: (amount) => set(s => ({
        oreDust: s.oreDust + amount,
        totalOreDustEarned: s.totalOreDustEarned + amount
      })),

      addGems: (amount) => set(s => ({ gems: s.gems + amount })),

      buyUpgrade: (upgradeId) => {
        const { upgrades, oreDust } = get()
        const upgrade = upgrades.find(u => u.id === upgradeId)
        if (!upgrade || upgrade.level >= upgrade.maxLevel) return false
        const cost = upgradeCost(upgrade)
        if (oreDust < cost) return false

        set(s => {
          const newUpgrades = s.upgrades.map(u => {
            if (u.id !== upgradeId) return u
            return { ...u, level: u.level + 1 }
          })
          const clickPower = 1 + newUpgrades
            .filter(u => u.effect === 'clickPower')
            .reduce((acc, u) => acc + u.effectValue * u.level, 0)
          const idleRate = newUpgrades
            .filter(u => u.effect === 'idleRate')
            .reduce((acc, u) => acc + u.effectValue * u.level, 0)
          return {
            upgrades: newUpgrades,
            oreDust: s.oreDust - cost,
            clickPower,
            idleRate
          }
        })
        return true
      },

      buyCase: (caseId, cost, currency, qty = 1) => {
        const state = get()
        if (currency === 'oreDust' && state.oreDust < cost) return false
        if (currency === 'gems' && state.gems < cost) return false
        set(s => ({
          oreDust: currency === 'oreDust' ? s.oreDust - cost : s.oreDust,
          gems: currency === 'gems' ? s.gems - cost : s.gems,
          casesOwned: { ...s.casesOwned, [caseId]: (s.casesOwned[caseId] || 0) + qty }
        }))
        return true
      },

      openOwnedCase: (caseId) => {
        const { casesOwned } = get()
        if (!casesOwned[caseId] || casesOwned[caseId] < 1) return null
        const skin = openCase(caseId)
        set(s => ({
          casesOwned: { ...s.casesOwned, [caseId]: s.casesOwned[caseId] - 1 },
          inventory: [...s.inventory, skin]
        }))
        return skin
      },

      equip: (ownedSkinId) => {
        const { inventory } = get()
        const item = inventory.find(i => i.id === ownedSkinId)
        if (!item) return
        const skin = getSkinById(item.skinId)
        if (!skin) return
        set(s => ({ equipped: { ...s.equipped, [skin.itemType]: ownedSkinId } }))
      },

      unequip: (slot) => {
        set(s => ({ equipped: { ...s.equipped, [slot]: null } }))
      },

      tick: (deltaSeconds) => {
        const { idleRate } = get()
        if (idleRate <= 0) return
        const earned = idleRate * deltaSeconds
        set(s => ({
          oreDust: s.oreDust + earned,
          totalOreDustEarned: s.totalOreDustEarned + earned
        }))
      }
    }),
    {
      name: 'motherloot-save',
      version: 1
    }
  )
)

export { upgradeCost }
