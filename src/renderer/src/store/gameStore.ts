import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { openCase } from '../data/cases'
import type { OwnedSkin, ItemType, Rarity, WearTier } from '../data/skins'
import { getSkinById, ALL_SKINS, floatToWear, RARITY_WEIGHTS, MYTHIC_WEIGHT } from '../data/skins'
import { seededRandom } from '../engine/skinRenderer'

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

export interface MarketListing {
  id: string
  skinId: string
  float: number
  patternIndex: number
  wear: WearTier
  price: number
  sellerName: string
  caseId: string
}

export interface Achievement {
  id: string
  label: string
  description: string
  icon: string
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_click',     label: 'First Strike',      icon: '⛏',  description: 'Mine your first ore' },
  { id: 'clicks_100',      label: 'Getting Warmed Up', icon: '🔥', description: '100 total clicks' },
  { id: 'clicks_1000',     label: 'Dedicated Miner',   icon: '💪', description: '1,000 total clicks' },
  { id: 'clicks_10000',    label: 'Machine',            icon: '🤖', description: '10,000 total clicks' },
  { id: 'ore_1k',          label: 'Dust Collector',    icon: '💨', description: 'Earn 1,000 ore dust total' },
  { id: 'ore_100k',        label: 'Ore Baron',          icon: '👑', description: 'Earn 100,000 ore dust total' },
  { id: 'ore_1m',          label: 'Mine Tycoon',        icon: '💰', description: 'Earn 1,000,000 ore dust total' },
  { id: 'first_skin',      label: 'Dressed to Dig',    icon: '🎽', description: 'Open your first skin' },
  { id: 'first_legendary', label: 'Legendary Find',    icon: '🔴', description: 'Unbox a legendary skin' },
  { id: 'first_mythic',    label: 'Myth Made Real',     icon: '✨', description: 'Unbox a mythic pickaxe' },
  { id: 'full_loadout',    label: 'Fully Loaded',       icon: '🎖', description: 'Equip all 5 item slots' },
  { id: 'combo_30',        label: 'Frenzy Mode',        icon: '⚡', description: 'Reach a 30-hit combo' },
  { id: 'first_event',     label: 'Lucky Strike',       icon: '🌟', description: 'Trigger a mining event' },
  { id: 'first_crit',      label: 'Critical Mass',      icon: '💥', description: 'Land your first crit hit' },
  { id: 'market_sell',     label: 'Merchant',           icon: '⚖',  description: 'Sell a skin on the market' },
]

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

// ── Market helpers ────────────────────────────────────────────────────────────

const MARKET_BASE_BUY: Record<Rarity, number> = {
  chipped: 35, roughCut: 150, polished: 500,
  reinforced: 2000, masterwork: 8000, legendary: 35000, mythic: 150000
}
const MARKET_SELL_RATIO: Record<Rarity, number> = {
  chipped: 0.57, roughCut: 0.60, polished: 0.60,
  reinforced: 0.60, masterwork: 0.625, legendary: 0.629, mythic: 0.667
}

export function marketBuyPrice(rarity: Rarity, float: number): number {
  return Math.max(1, Math.floor(MARKET_BASE_BUY[rarity] * (1 - float * 0.30)))
}
export function marketSellPrice(rarity: Rarity, float: number): number {
  return Math.max(1, Math.floor(marketBuyPrice(rarity, float) * MARKET_SELL_RATIO[rarity]))
}

const NPC_NAMES = [
  'DustDigger99', 'PicProwler', 'StoneSam', 'GemHoarder', 'CrystalCarl',
  'PickaxePete', 'RockSmasher', 'CaveKing', 'OreHunter', 'LanternLuke',
  'VeinVictor', 'MoltenMike', 'FrostMiner', 'GoldSeeker', 'DarkDriller',
  'BoulderBob', 'StalacTom', 'GlowGary', 'IronIsabel', 'RubyRex',
  'AmberAnn', 'QuartzQuinn', 'DiamondDave', 'GarnetGus', 'TitaniumTed',
  'NuggetNina', 'SlateSteve', 'CopperCara', 'ObsidianOllie', 'MythrilMae',
]

function generateMarketListings(seed: number): MarketListing[] {
  const rand = seededRandom(seed)
  const listings: MarketListing[] = []

  // Weighted rarity pool for market (skew common)
  const rarityPool: Rarity[] = []
  const weights: [Rarity, number][] = [
    ['chipped', 50], ['roughCut', 28], ['polished', 12],
    ['reinforced', 6], ['masterwork', 2], ['legendary', 1], ['mythic', 1],
  ]
  for (const [r, w] of weights) for (let i = 0; i < w; i++) rarityPool.push(r)

  // Non-mythic skins and mythic pickaxes
  const normalSkins = ALL_SKINS.filter(s => s.rarity !== 'mythic')
  const mythicSkins = ALL_SKINS.filter(s => s.rarity === 'mythic')

  for (let i = 0; i < 20; i++) {
    const rarity = rarityPool[Math.floor(rand() * rarityPool.length)]
    const pool = rarity === 'mythic' ? mythicSkins : normalSkins.filter(s => s.rarity === rarity)
    if (pool.length === 0) continue
    const skin = pool[Math.floor(rand() * pool.length)]
    const float = Math.round(rand() * 1000) / 1000
    const patternIndex = Math.floor(rand() * 1000)
    const sellerName = NPC_NAMES[Math.floor(rand() * NPC_NAMES.length)]
    listings.push({
      id: `listing_${seed}_${i}`,
      skinId: skin.id,
      float,
      patternIndex,
      wear: floatToWear(float),
      price: marketBuyPrice(rarity, float),
      sellerName,
      caseId: 'market',
    })
  }
  return listings
}

// ── State interface ───────────────────────────────────────────────────────────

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
  equipped: Record<ItemType, string | null>

  // Mine events
  mineEvent: { type: 'gold_vein' | 'echo_chamber' | 'gem_pocket'; label: string; expiresAt: number } | null

  // Achievements
  unlockedAchievements: string[]

  // Market
  marketListings: MarketListing[]
  marketSeed: number
  manualRefreshCooldownUntil: number

  // Actions
  click: (mult?: number) => void
  addOreDust: (amount: number) => void
  addGems: (amount: number) => void
  buyUpgrade: (upgradeId: string) => boolean
  buyCase: (caseId: string, cost: number, currency: 'oreDust' | 'gems', qty?: number) => boolean
  openOwnedCase: (caseId: string) => OwnedSkin | null
  tick: (deltaSeconds: number) => void
  equip: (ownedSkinId: string) => void
  unequip: (slot: ItemType) => void
  triggerMineEvent: () => void
  clearMineEvent: () => void
  unlockAchievement: (id: string) => void
  refreshMarket: (manual?: boolean) => void
  buyFromMarket: (listingId: string) => boolean
  sellSkin: (ownedSkinId: string) => boolean
  bankRunOre: (amount: number) => void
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
      mineEvent: null,
      unlockedAchievements: [],
      marketListings: [],
      marketSeed: 0,
      manualRefreshCooldownUntil: 0,

      click: (mult = 1) => {
        const { clickPower } = get()
        const earned = Math.floor(clickPower * mult)
        set(s => ({
          oreDust: s.oreDust + earned,
          totalOreDustEarned: s.totalOreDustEarned + earned,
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
          const newUpgrades = s.upgrades.map(u =>
            u.id !== upgradeId ? u : { ...u, level: u.level + 1 }
          )
          const clickPower = 1 + newUpgrades
            .filter(u => u.effect === 'clickPower')
            .reduce((acc, u) => acc + u.effectValue * u.level, 0)
          const idleRate = newUpgrades
            .filter(u => u.effect === 'idleRate')
            .reduce((acc, u) => acc + u.effectValue * u.level, 0)
          return { upgrades: newUpgrades, oreDust: s.oreDust - cost, clickPower, idleRate }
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
        const { casesOwned, unlockedAchievements } = get()
        if (!casesOwned[caseId] || casesOwned[caseId] < 1) return null
        const skin = openCase(caseId)
        const newAchievements: string[] = []
        if (!unlockedAchievements.includes('first_skin')) newAchievements.push('first_skin')
        const skinDef = getSkinById(skin.skinId)
        if (skinDef?.rarity === 'legendary' && !unlockedAchievements.includes('first_legendary'))
          newAchievements.push('first_legendary')
        if (skinDef?.rarity === 'mythic' && !unlockedAchievements.includes('first_mythic'))
          newAchievements.push('first_mythic')
        set(s => ({
          casesOwned: { ...s.casesOwned, [caseId]: s.casesOwned[caseId] - 1 },
          inventory: [...s.inventory, skin],
          unlockedAchievements: [...s.unlockedAchievements, ...newAchievements.filter(a => !s.unlockedAchievements.includes(a))]
        }))
        return skin
      },

      equip: (ownedSkinId) => {
        const { inventory, unlockedAchievements } = get()
        const item = inventory.find(i => i.id === ownedSkinId)
        if (!item) return
        const skin = getSkinById(item.skinId)
        if (!skin) return
        set(s => {
          const newEquipped = { ...s.equipped, [skin.itemType]: ownedSkinId }
          const allFilled = Object.values(newEquipped).every(v => v !== null)
          const newAchievements = allFilled && !unlockedAchievements.includes('full_loadout')
            ? ['full_loadout'] : []
          return {
            equipped: newEquipped,
            unlockedAchievements: [...s.unlockedAchievements, ...newAchievements]
          }
        })
      },

      unequip: (slot) => {
        set(s => ({ equipped: { ...s.equipped, [slot]: null } }))
      },

      tick: (deltaSeconds) => {
        const { idleRate, mineEvent } = get()
        if (idleRate <= 0) return
        const eventMult = (mineEvent?.type === 'gold_vein' && mineEvent.expiresAt > Date.now()) ? 3 : 1
        const earned = idleRate * deltaSeconds * eventMult
        set(s => ({
          oreDust: s.oreDust + earned,
          totalOreDustEarned: s.totalOreDustEarned + earned
        }))
      },

      triggerMineEvent: () => {
        const { unlockedAchievements } = get()
        const roll = Math.random()
        let event: GameState['mineEvent']
        if (roll < 0.33) {
          event = { type: 'gold_vein', label: '⛏ GOLD VEIN! 3× Ore', expiresAt: Date.now() + 30000 }
        } else if (roll < 0.66) {
          event = { type: 'echo_chamber', label: '🔊 ECHO CHAMBER! 2× Combo', expiresAt: Date.now() + 30000 }
        } else {
          const gems = 5 + Math.floor(Math.random() * 16)
          event = { type: 'gem_pocket', label: `💎 GEM POCKET! +${gems} Gems`, expiresAt: Date.now() + 30000 }
          set(s => ({ gems: s.gems + gems }))
        }
        const newAchievements = !unlockedAchievements.includes('first_event') ? ['first_event'] : []
        set(s => ({
          mineEvent: event,
          unlockedAchievements: [...s.unlockedAchievements, ...newAchievements]
        }))
      },

      clearMineEvent: () => set({ mineEvent: null }),

      unlockAchievement: (id) => {
        const { unlockedAchievements } = get()
        if (unlockedAchievements.includes(id)) return
        set(s => ({ unlockedAchievements: [...s.unlockedAchievements, id] }))
      },

      refreshMarket: (manual = false) => {
        const now = Date.now()
        if (manual && now < get().manualRefreshCooldownUntil) return
        const seed = Math.floor(now / 3600000)
        set({
          marketListings: generateMarketListings(seed),
          marketSeed: seed,
          ...(manual ? { manualRefreshCooldownUntil: now + 30 * 60 * 1000 } : {})
        })
      },

      buyFromMarket: (listingId) => {
        const { marketListings, oreDust } = get()
        const listing = marketListings.find(l => l.id === listingId)
        if (!listing || oreDust < listing.price) return false
        const newSkin: OwnedSkin = {
          id: `owned_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          skinId: listing.skinId,
          float: listing.float,
          patternIndex: listing.patternIndex,
          wear: listing.wear,
          caseId: 'market',
          acquiredAt: Date.now(),
        }
        set(s => ({
          oreDust: s.oreDust - listing.price,
          inventory: [...s.inventory, newSkin],
          marketListings: s.marketListings.filter(l => l.id !== listingId),
        }))
        return true
      },

      bankRunOre: (amount) => set(s => ({
        oreDust: s.oreDust + amount,
        totalOreDustEarned: s.totalOreDustEarned + amount,
      })),

      sellSkin: (ownedSkinId) => {
        const { inventory, equipped, unlockedAchievements } = get()
        const item = inventory.find(i => i.id === ownedSkinId)
        if (!item) return false
        const skinDef = getSkinById(item.skinId)
        if (!skinDef) return false
        const price = marketSellPrice(skinDef.rarity, item.float)
        const newEquipped = { ...equipped }
        // Unequip if currently equipped
        for (const slot of Object.keys(newEquipped) as ItemType[]) {
          if (newEquipped[slot] === ownedSkinId) newEquipped[slot] = null
        }
        const newAchievements = !unlockedAchievements.includes('market_sell') ? ['market_sell'] : []
        set(s => ({
          inventory: s.inventory.filter(i => i.id !== ownedSkinId),
          oreDust: s.oreDust + price,
          totalOreDustEarned: s.totalOreDustEarned + price,
          equipped: newEquipped,
          unlockedAchievements: [...s.unlockedAchievements, ...newAchievements]
        }))
        return true
      },
    }),
    {
      name: 'motherloot-save',
      version: 1
    }
  )
)

export { upgradeCost }
