import {
  CAVERN_CASE_SKINS,
  MAGMA_CASE_SKINS,
  CRYSTAL_CASE_SKINS,
  ARCTIC_CASE_SKINS,
  ANCIENT_CASE_SKINS,
  MYTHIC_PICKAXES,
  RARITY_WEIGHTS,
  MYTHIC_WEIGHT,
  type SkinDefinition,
  type OwnedSkin,
  floatToWear
} from './skins'

export interface CaseDefinition {
  id: string
  name: string
  description: string
  oreDustCost: number
  gemCost?: number
  color: string       // primary color for case art
  accentColor: string
  skins: SkinDefinition[]
}

export const CASES: CaseDefinition[] = [
  {
    id: 'cavern_case',
    name: 'The Cavern Case',
    description: 'Discovered deep underground. Contains cave-dwelling cosmetics.',
    oreDustCost: 50,
    color: '#2a2a3a',
    accentColor: '#7a6aaa',
    skins: CAVERN_CASE_SKINS
  },
  {
    id: 'magma_case',
    name: 'The Magma Case',
    description: 'Forged in volcanic heat. Contains fire-tempered cosmetics.',
    oreDustCost: 50,
    color: '#3a1500',
    accentColor: '#ff4400',
    skins: MAGMA_CASE_SKINS
  },
  {
    id: 'crystal_case',
    name: 'The Crystal Case',
    description: 'Grown over millennia. Contains prismatic gem cosmetics.',
    oreDustCost: 50,
    color: '#1a0033',
    accentColor: '#8800ff',
    skins: CRYSTAL_CASE_SKINS
  },
  {
    id: 'arctic_case',
    name: 'The Arctic Case',
    description: 'Preserved in permafrost. Contains frozen tundra cosmetics.',
    oreDustCost: 50,
    color: '#001133',
    accentColor: '#00aaff',
    skins: ARCTIC_CASE_SKINS
  },
  {
    id: 'ancient_case',
    name: 'The Ancient Case',
    description: 'Unearthed from ruins. Contains artifacts of a lost civilization.',
    oreDustCost: 50,
    color: '#1a1200',
    accentColor: '#cc9900',
    skins: ANCIENT_CASE_SKINS
  }
]

function weightedRandom(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return weights.length - 1
}

export function openCase(caseId: string): OwnedSkin {
  const caseDef = CASES.find(c => c.id === caseId)!
  const float = Math.random()
  const patternIndex = Math.floor(Math.random() * 1000)

  // Check mythic first (~0.26%)
  const totalNonMythic = Object.values(RARITY_WEIGHTS).reduce((a, b) => a + b, 0)
  const isMythic = Math.random() < MYTHIC_WEIGHT / (totalNonMythic + MYTHIC_WEIGHT)

  let skin: SkinDefinition
  if (isMythic) {
    skin = MYTHIC_PICKAXES[Math.floor(Math.random() * MYTHIC_PICKAXES.length)]
  } else {
    // Group skins by rarity
    const rarityOrder = ['chipped', 'roughCut', 'polished', 'reinforced', 'masterwork', 'legendary'] as const
    const weights = rarityOrder.map(r => RARITY_WEIGHTS[r])
    const pickedRarity = rarityOrder[weightedRandom(weights)]
    const pool = caseDef.skins.filter(s => s.rarity === pickedRarity)
    skin = pool[Math.floor(Math.random() * pool.length)]
  }

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    skinId: skin.id,
    float,
    patternIndex,
    wear: floatToWear(float),
    caseId,
    acquiredAt: Date.now()
  }
}
