export type Rarity = 'chipped' | 'roughCut' | 'polished' | 'reinforced' | 'masterwork' | 'legendary' | 'mythic'
export type ItemType = 'helmet' | 'pickaxe' | 'lantern' | 'gloves' | 'vest'
export type WearTier = 'Factory New' | 'Minimal Wear' | 'Field-Tested' | 'Well-Worn' | 'Battle-Scarred'

export interface SkinDefinition {
  id: string
  name: string
  itemType: ItemType
  rarity: Rarity
  // Canvas rendering config — colors and pattern algo used to draw this skin
  colors: string[]
  patternAlgo: 'noise' | 'gradient' | 'stripe' | 'fracture' | 'gem' | 'flame' | 'aurora' | 'rust' | 'vein' | 'rune'
  description: string
}

export interface OwnedSkin {
  id: string           // unique instance id
  skinId: string       // references SkinDefinition.id
  float: number        // 0.0 - 1.0
  patternIndex: number // 0 - 999
  wear: WearTier
  caseId: string
  acquiredAt: number
}

export function floatToWear(float: number): WearTier {
  if (float < 0.07) return 'Factory New'
  if (float < 0.15) return 'Minimal Wear'
  if (float < 0.38) return 'Field-Tested'
  if (float < 0.45) return 'Well-Worn'
  return 'Battle-Scarred'
}

export const RARITY_COLORS: Record<Rarity, string> = {
  chipped:    '#b0b0b0',
  roughCut:   '#5e98d9',
  polished:   '#4b69ff',
  reinforced: '#8847ff',
  masterwork: '#d32ce6',
  legendary:  '#eb4b4b',
  mythic:     '#e4ae33'
}

export const RARITY_LABELS: Record<Rarity, string> = {
  chipped:    'Chipped',
  roughCut:   'Rough Cut',
  polished:   'Polished',
  reinforced: 'Reinforced',
  masterwork: 'Masterwork',
  legendary:  'Legendary',
  mythic:     'Mythic'
}

// Drop weights per rarity (like CS2)
export const RARITY_WEIGHTS: Record<Exclude<Rarity, 'mythic'>, number> = {
  chipped:    7992,
  roughCut:   1596,
  polished:   361,
  reinforced: 90,
  masterwork: 26,
  legendary:  10
}
export const MYTHIC_WEIGHT = 26 // ~0.26% chance, replaces any drop

// ─── Shared Mythic Pickaxe Pool ───────────────────────────────────────────────
export const MYTHIC_PICKAXES: SkinDefinition[] = [
  {
    id: 'mythic_obsidian_cleaver',
    name: 'Obsidian Cleaver',
    itemType: 'pickaxe',
    rarity: 'mythic',
    colors: ['#1a1a2e', '#16213e', '#0f3460', '#533483'],
    patternAlgo: 'fracture',
    description: 'Forged from pure volcanic obsidian, its edge never dulls.'
  },
  {
    id: 'mythic_lava_forged',
    name: 'Lava-Forged Devastator',
    itemType: 'pickaxe',
    rarity: 'mythic',
    colors: ['#ff4500', '#ff6b00', '#ff8c00', '#ffd700'],
    patternAlgo: 'flame',
    description: 'Tempered in the heart of a volcano. Still warm to the touch.'
  },
  {
    id: 'mythic_crystal_fang',
    name: 'Crystal Fang',
    itemType: 'pickaxe',
    rarity: 'mythic',
    colors: ['#00d4ff', '#0099cc', '#7b2fff', '#c0f0ff'],
    patternAlgo: 'gem',
    description: 'Grown over centuries in an underground crystal cave.'
  },
  {
    id: 'mythic_glacial_spike',
    name: 'Glacial Spike',
    itemType: 'pickaxe',
    rarity: 'mythic',
    colors: ['#e0f7ff', '#a8e6ff', '#4fc3f7', '#0288d1'],
    patternAlgo: 'aurora',
    description: 'A shard of ancient glacier, impossibly sharp.'
  },
  {
    id: 'mythic_runic_excavator',
    name: 'Runic Excavator',
    itemType: 'pickaxe',
    rarity: 'mythic',
    colors: ['#c9a84c', '#8b6914', '#4a3728', '#2d1f0e'],
    patternAlgo: 'rune',
    description: 'Ancient runes pulse with forgotten power.'
  }
]

// ─── Case 1: The Cavern Case ──────────────────────────────────────────────────
export const CAVERN_CASE_SKINS: SkinDefinition[] = [
  { id: 'cav_helmet_moss',       name: 'Moss Coat',         itemType: 'helmet',  rarity: 'chipped',    colors: ['#4a5240', '#6b7a5a', '#3d4a35'], patternAlgo: 'noise',    description: '' },
  { id: 'cav_vest_stone',        name: 'Stonework',         itemType: 'vest',    rarity: 'chipped',    colors: ['#6b6b6b', '#8a8a8a', '#4a4a4a'], patternAlgo: 'noise',    description: '' },
  { id: 'cav_gloves_dirt',       name: 'Earthen Wrap',      itemType: 'gloves',  rarity: 'chipped',    colors: ['#7a5c3a', '#9a7a52', '#5c4228'], patternAlgo: 'noise',    description: '' },
  { id: 'cav_lantern_dim',       name: 'Dim Ember',         itemType: 'lantern', rarity: 'roughCut',   colors: ['#cc5500', '#ff7700', '#3a1a00'], patternAlgo: 'gradient', description: '' },
  { id: 'cav_vest_shale',        name: 'Shale Plating',     itemType: 'vest',    rarity: 'roughCut',   colors: ['#555566', '#7a7a8a', '#333344'], patternAlgo: 'stripe',   description: '' },
  { id: 'cav_helmet_stalagmite', name: 'Stalactite',        itemType: 'helmet',  rarity: 'roughCut',   colors: ['#aaa0c0', '#8870a0', '#ccbbdd'], patternAlgo: 'fracture', description: '' },
  { id: 'cav_helmet_flint',      name: 'Flint Crown',       itemType: 'helmet',  rarity: 'polished',   colors: ['#c8c8c0', '#a0a098', '#6a6a62'], patternAlgo: 'fracture', description: '' },
  { id: 'cav_gloves_cave',       name: 'Cave Pearl',        itemType: 'gloves',  rarity: 'polished',   colors: ['#d4cfe8', '#b0a8d0', '#8880b0'], patternAlgo: 'gem',      description: '' },
  { id: 'cav_lantern_glow',      name: 'Bioluminescent',    itemType: 'lantern', rarity: 'reinforced', colors: ['#00ff88', '#00cc66', '#004422'], patternAlgo: 'aurora',   description: '' },
  { id: 'cav_helmet_crystal',    name: 'Cave Crystal',      itemType: 'helmet',  rarity: 'reinforced', colors: ['#99eeff', '#44aacc', '#002233'], patternAlgo: 'gem',      description: '' },
  { id: 'cav_vest_shadow',       name: 'Shadow Cloak',      itemType: 'vest',    rarity: 'masterwork', colors: ['#1a1a2e', '#16213e', '#8800ff'], patternAlgo: 'aurora',   description: '' },
  { id: 'cav_gloves_darkstone',  name: 'Darkstone Grip',    itemType: 'gloves',  rarity: 'legendary',  colors: ['#0d0d1a', '#2222ff', '#00ffcc'], patternAlgo: 'vein',     description: '' }
]

// ─── Case 2: The Magma Case ───────────────────────────────────────────────────
export const MAGMA_CASE_SKINS: SkinDefinition[] = [
  { id: 'mag_helmet_ash',        name: 'Ash Coat',          itemType: 'helmet',  rarity: 'chipped',    colors: ['#3d3030', '#5a4545', '#2a2020'], patternAlgo: 'noise',    description: '' },
  { id: 'mag_gloves_ember',      name: 'Ember Wrap',        itemType: 'gloves',  rarity: 'chipped',    colors: ['#8b2500', '#cc4400', '#4a1500'], patternAlgo: 'noise',    description: '' },
  { id: 'mag_vest_scorch',       name: 'Scorched Plate',    itemType: 'vest',    rarity: 'chipped',    colors: ['#4a3020', '#7a5030', '#2a1a10'], patternAlgo: 'rust',     description: '' },
  { id: 'mag_lantern_flame',     name: 'Open Flame',        itemType: 'lantern', rarity: 'roughCut',   colors: ['#ff2200', '#ff6600', '#ffaa00'], patternAlgo: 'flame',    description: '' },
  { id: 'mag_vest_cinder',       name: 'Cinder Plate',      itemType: 'vest',    rarity: 'roughCut',   colors: ['#5c2a00', '#8a4000', '#3a1a00'], patternAlgo: 'gradient', description: '' },
  { id: 'mag_helmet_lava',       name: 'Lava Flow',         itemType: 'helmet',  rarity: 'roughCut',   colors: ['#ff4500', '#cc2200', '#661100'], patternAlgo: 'vein',     description: '' },
  { id: 'mag_helmet_volcanic',   name: 'Volcanic Crown',    itemType: 'helmet',  rarity: 'polished',   colors: ['#cc2200', '#ff4400', '#ff8800'], patternAlgo: 'flame',    description: '' },
  { id: 'mag_gloves_magma',      name: 'Magma Grip',        itemType: 'gloves',  rarity: 'polished',   colors: ['#ff5500', '#cc3300', '#881100'], patternAlgo: 'vein',     description: '' },
  { id: 'mag_lantern_inferno',   name: 'Inferno',           itemType: 'lantern', rarity: 'reinforced', colors: ['#ff0000', '#ff4400', '#ffffff'], patternAlgo: 'flame',    description: '' },
  { id: 'mag_helmet_molten',     name: 'Molten Core',       itemType: 'helmet',  rarity: 'reinforced', colors: ['#ff6600', '#ffaa00', '#cc3300'], patternAlgo: 'fracture', description: '' },
  { id: 'mag_vest_dragonscale',  name: 'Dragonscale',       itemType: 'vest',    rarity: 'masterwork', colors: ['#cc0000', '#ff4400', '#ffcc00'], patternAlgo: 'fracture', description: '' },
  { id: 'mag_gloves_suncore',    name: 'Suncore Grip',      itemType: 'gloves',  rarity: 'legendary',  colors: ['#ffdd00', '#ff8800', '#ff0000'], patternAlgo: 'flame',    description: '' }
]

// ─── Case 3: The Crystal Case ─────────────────────────────────────────────────
export const CRYSTAL_CASE_SKINS: SkinDefinition[] = [
  { id: 'cry_helmet_quartz',    name: 'Quartz Coat',        itemType: 'helmet',  rarity: 'chipped',    colors: ['#d4cfe8', '#b8b0d8', '#9898c0'], patternAlgo: 'noise',    description: '' },
  { id: 'cry_gloves_pale',      name: 'Pale Wrap',          itemType: 'gloves',  rarity: 'chipped',    colors: ['#e0ddf0', '#c8c4e8', '#a0a0c8'], patternAlgo: 'noise',    description: '' },
  { id: 'cry_vest_shard',       name: 'Shard Weave',        itemType: 'vest',    rarity: 'chipped',    colors: ['#c0bcd8', '#a0a0c0', '#8080a8'], patternAlgo: 'fracture', description: '' },
  { id: 'cry_lantern_prism',    name: 'Prism',              itemType: 'lantern', rarity: 'roughCut',   colors: ['#ff88ff', '#88ffff', '#ffff88'], patternAlgo: 'aurora',   description: '' },
  { id: 'cry_vest_amethyst',    name: 'Amethyst Plate',     itemType: 'vest',    rarity: 'roughCut',   colors: ['#9933cc', '#6600aa', '#cc66ff'], patternAlgo: 'gem',      description: '' },
  { id: 'cry_helmet_sapphire',  name: 'Sapphire Crown',     itemType: 'helmet',  rarity: 'roughCut',   colors: ['#0044ff', '#0088ff', '#00ccff'], patternAlgo: 'gem',      description: '' },
  { id: 'cry_helmet_emerald',   name: 'Emerald Crown',      itemType: 'helmet',  rarity: 'polished',   colors: ['#00aa44', '#00cc66', '#00ff88'], patternAlgo: 'gem',      description: '' },
  { id: 'cry_gloves_ruby',      name: 'Ruby Grip',          itemType: 'gloves',  rarity: 'polished',   colors: ['#cc0033', '#ff0044', '#ff4477'], patternAlgo: 'gem',      description: '' },
  { id: 'cry_lantern_diamond',  name: 'Diamond Light',      itemType: 'lantern', rarity: 'reinforced', colors: ['#eeffff', '#aaeeff', '#ffffff'], patternAlgo: 'gem',      description: '' },
  { id: 'cry_helmet_rainbow',   name: 'Rainbow Geode',      itemType: 'helmet',  rarity: 'reinforced', colors: ['#ff0088', '#ff8800', '#00ff88', '#0088ff'], patternAlgo: 'aurora', description: '' },
  { id: 'cry_vest_celestial',   name: 'Celestial',          itemType: 'vest',    rarity: 'masterwork', colors: ['#220044', '#6600cc', '#cc00ff', '#ffffff'], patternAlgo: 'aurora', description: '' },
  { id: 'cry_gloves_prismatic', name: 'Prismatic Grip',     itemType: 'gloves',  rarity: 'legendary',  colors: ['#ff00ff', '#00ffff', '#ffff00', '#ffffff'], patternAlgo: 'aurora', description: '' }
]

// ─── Case 4: The Arctic Case ──────────────────────────────────────────────────
export const ARCTIC_CASE_SKINS: SkinDefinition[] = [
  { id: 'arc_helmet_frost',     name: 'Frost Coat',         itemType: 'helmet',  rarity: 'chipped',    colors: ['#c8e8f0', '#a0c8d8', '#80a8c0'], patternAlgo: 'noise',    description: '' },
  { id: 'arc_gloves_tundra',    name: 'Tundra Wrap',        itemType: 'gloves',  rarity: 'chipped',    colors: ['#d0e8f8', '#b0d0e8', '#90b8d8'], patternAlgo: 'noise',    description: '' },
  { id: 'arc_vest_icicle',      name: 'Icicle Plate',       itemType: 'vest',    rarity: 'chipped',    colors: ['#c0e8ff', '#a0d0f0', '#80b8e0'], patternAlgo: 'stripe',   description: '' },
  { id: 'arc_lantern_blizzard', name: 'Blizzard',           itemType: 'lantern', rarity: 'roughCut',   colors: ['#ffffff', '#cceeFF', '#88bbff'], patternAlgo: 'aurora',   description: '' },
  { id: 'arc_vest_permafrost',  name: 'Permafrost Plate',   itemType: 'vest',    rarity: 'roughCut',   colors: ['#445566', '#667788', '#88aacc'], patternAlgo: 'gradient', description: '' },
  { id: 'arc_helmet_snowflake', name: 'Snowflake',          itemType: 'helmet',  rarity: 'roughCut',   colors: ['#ffffff', '#ddeeFF', '#99ccff'], patternAlgo: 'fracture', description: '' },
  { id: 'arc_helmet_glacier',   name: 'Glacier Crown',      itemType: 'helmet',  rarity: 'polished',   colors: ['#66ccff', '#3399ee', '#0066cc'], patternAlgo: 'gem',      description: '' },
  { id: 'arc_gloves_polar',     name: 'Polar Night',        itemType: 'gloves',  rarity: 'polished',   colors: ['#001133', '#003366', '#0055aa'], patternAlgo: 'aurora',   description: '' },
  { id: 'arc_lantern_aurora',   name: 'Aurora Borealis',    itemType: 'lantern', rarity: 'reinforced', colors: ['#00ff88', '#00aaff', '#8800ff'], patternAlgo: 'aurora',   description: '' },
  { id: 'arc_helmet_whiteout',  name: 'Whiteout',           itemType: 'helmet',  rarity: 'reinforced', colors: ['#ffffff', '#eeeeff', '#ccddff'], patternAlgo: 'noise',    description: '' },
  { id: 'arc_vest_frostbite',   name: 'Frostbite',          itemType: 'vest',    rarity: 'masterwork', colors: ['#0011ff', '#0088ff', '#00ffff'], patternAlgo: 'vein',     description: '' },
  { id: 'arc_gloves_absolute',  name: 'Absolute Zero',      itemType: 'gloves',  rarity: 'legendary',  colors: ['#000033', '#0000ff', '#00ffff', '#ffffff'], patternAlgo: 'aurora', description: '' }
]

// ─── Case 5: The Ancient Case ─────────────────────────────────────────────────
export const ANCIENT_CASE_SKINS: SkinDefinition[] = [
  { id: 'anc_helmet_relic',     name: 'Relic Coat',         itemType: 'helmet',  rarity: 'chipped',    colors: ['#8b7355', '#a08060', '#6b5540'], patternAlgo: 'noise',    description: '' },
  { id: 'anc_gloves_leather',   name: 'Ancient Leather',    itemType: 'gloves',  rarity: 'chipped',    colors: ['#7a6040', '#9a8060', '#5a4030'], patternAlgo: 'noise',    description: '' },
  { id: 'anc_vest_bronze',      name: 'Bronze Plate',       itemType: 'vest',    rarity: 'chipped',    colors: ['#8b5e3c', '#c47a3a', '#6b4a2c'], patternAlgo: 'rust',     description: '' },
  { id: 'anc_lantern_torch',    name: 'Ancient Torch',      itemType: 'lantern', rarity: 'roughCut',   colors: ['#ff9900', '#cc6600', '#ff4400'], patternAlgo: 'flame',    description: '' },
  { id: 'anc_vest_sandstone',   name: 'Sandstone Plate',    itemType: 'vest',    rarity: 'roughCut',   colors: ['#c8a870', '#a88850', '#886840'], patternAlgo: 'gradient', description: '' },
  { id: 'anc_helmet_pharaoh',   name: 'Pharaoh',            itemType: 'helmet',  rarity: 'roughCut',   colors: ['#c9a84c', '#aa8830', '#8b6820'], patternAlgo: 'rune',     description: '' },
  { id: 'anc_helmet_gilded',    name: 'Gilded Crown',       itemType: 'helmet',  rarity: 'polished',   colors: ['#ffdd00', '#cc9900', '#886600'], patternAlgo: 'rune',     description: '' },
  { id: 'anc_gloves_scarab',    name: 'Scarab',             itemType: 'gloves',  rarity: 'polished',   colors: ['#006633', '#009944', '#00bb55'], patternAlgo: 'gem',      description: '' },
  { id: 'anc_lantern_ankh',     name: 'Ankh Light',         itemType: 'lantern', rarity: 'reinforced', colors: ['#ffcc00', '#ff9900', '#cc6600'], patternAlgo: 'rune',     description: '' },
  { id: 'anc_helmet_anubis',    name: 'Anubis',             itemType: 'helmet',  rarity: 'reinforced', colors: ['#1a1a00', '#444400', '#ffdd00'], patternAlgo: 'rune',     description: '' },
  { id: 'anc_vest_eternal',     name: 'Eternal Tomb',       itemType: 'vest',    rarity: 'masterwork', colors: ['#000000', '#222200', '#cc9900', '#ffdd44'], patternAlgo: 'rune', description: '' },
  { id: 'anc_gloves_osiris',    name: "Osiris' Grasp",      itemType: 'gloves',  rarity: 'legendary',  colors: ['#ffcc00', '#ff6600', '#000033', '#ffffff'], patternAlgo: 'rune', description: '' }
]

export const ALL_SKINS: SkinDefinition[] = [
  ...CAVERN_CASE_SKINS,
  ...MAGMA_CASE_SKINS,
  ...CRYSTAL_CASE_SKINS,
  ...ARCTIC_CASE_SKINS,
  ...ANCIENT_CASE_SKINS,
  ...MYTHIC_PICKAXES
]

export function getSkinById(id: string): SkinDefinition | undefined {
  return ALL_SKINS.find(s => s.id === id)
}
