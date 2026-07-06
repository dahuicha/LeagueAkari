import { describe, expect, it } from 'vitest'

import {
  HextechGuideChampionIndexV1Schema,
  HextechGuideManifestV1Schema,
  HextechGuideV1Schema
} from '.'

const VALID_CHECKSUM = `sha256:${'a'.repeat(64)}`

function createBuild() {
  return {
    buildId: 'vayne-aa-three-ring',
    tier: 'SS',
    title: 'High-frequency on-hit build',
    summary: 'Stack attack-speed and on-hit effects.',
    oneLine: 'Prioritize on-hit augments before defensive items.',
    playstyle: ['kite', 'on-hit'],
    warnings: ['High target priority, needs defensive itemization later.'],
    tags: ['attack-speed', 'on-hit', 'sustain'],
    augments: {
      required: [{ name: 'Dual Wield' }],
      preferred: [{ name: 'Tap Dancer' }, { name: 'Twice Thrice' }],
      alternatives: [{ name: 'Omni Soul' }],
      traps: [{ name: 'Pure burst without attack speed' }]
    },
    items: {
      core: [
        { name: "Guinsoo's Rageblade", note: 'Primary on-hit scaler' },
        { name: 'Blade of the Ruined King' }
      ],
      situational: [{ name: 'Quicksilver Sash' }]
    },
    matchupTips: {
      burstEnemy: 'Buy durability earlier.'
    }
  }
}

function createGuide(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    guideId: 'vayne-hex-14.13-aa-three-ring',
    championId: 67,
    championAlias: 'Vayne',
    championName: 'Vayne',
    mode: 'hex-aram',
    patch: '14.13',
    updatedAt: '2026-07-06T00:00:00.000Z',
    status: 'active',
    source: 'manual',
    confidence: 'high',
    checksum: VALID_CHECKSUM,
    primaryBuildId: 'vayne-aa-three-ring',
    builds: [createBuild()],
    ...overrides
  }
}

describe('Hextech guide schemas', () => {
  it('accepts a valid manifest with cache identity', () => {
    const result = HextechGuideManifestV1Schema.safeParse({
      schemaVersion: 1,
      contentVersion: '2026.07.06.1',
      mode: 'hex-aram',
      currentPatch: '14.13',
      updatedAt: '2026-07-06T00:00:00.000Z',
      champions: {
        url: 'champions.json',
        checksum: VALID_CHECKSUM
      },
      patches: [
        {
          patch: '14.13',
          status: 'current',
          guideBasePath: 'guides/14.13',
          updatedAt: '2026-07-06T00:00:00.000Z'
        }
      ]
    })

    expect(result.success).toBe(true)
  })

  it('rejects a manifest file reference without checksum or etag', () => {
    const result = HextechGuideManifestV1Schema.safeParse({
      schemaVersion: 1,
      contentVersion: '2026.07.06.1',
      mode: 'hex-aram',
      currentPatch: '14.13',
      updatedAt: '2026-07-06T00:00:00.000Z',
      champions: {
        url: 'champions.json'
      },
      patches: [
        {
          patch: '14.13',
          status: 'current',
          guideBasePath: 'guides/14.13',
          updatedAt: '2026-07-06T00:00:00.000Z'
        }
      ]
    })

    expect(result.success).toBe(false)
  })

  it('accepts a searchable champion index', () => {
    const result = HextechGuideChampionIndexV1Schema.safeParse({
      schemaVersion: 1,
      contentVersion: '2026.07.06.1',
      mode: 'hex-aram',
      currentPatch: '14.13',
      updatedAt: '2026-07-06T00:00:00.000Z',
      champions: [
        {
          championId: 67,
          alias: 'Vayne',
          name: 'Vayne',
          title: 'The Night Hunter',
          roles: ['marksman'],
          searchKeywords: ['vayne', 'vn', 'wei en'],
          guideStatus: 'active',
          guideUrl: 'guides/14.13/67.json',
          guideChecksum: VALID_CHECKSUM,
          guideUpdatedAt: '2026-07-06T00:00:00.000Z'
        }
      ]
    })

    expect(result.success).toBe(true)
  })

  it('rejects an active champion guide without external integrity', () => {
    const result = HextechGuideChampionIndexV1Schema.safeParse({
      schemaVersion: 1,
      contentVersion: '2026.07.06.1',
      mode: 'hex-aram',
      currentPatch: '14.13',
      updatedAt: '2026-07-06T00:00:00.000Z',
      champions: [
        {
          championId: 67,
          alias: 'Vayne',
          name: 'Vayne',
          title: 'The Night Hunter',
          roles: ['marksman'],
          searchKeywords: ['vayne'],
          guideStatus: 'active',
          guideUrl: 'guides/14.13/67.json',
          guideUpdatedAt: '2026-07-06T00:00:00.000Z'
        }
      ]
    })

    expect(result.success).toBe(false)
  })

  it('accepts an active manual guide with at least one build', () => {
    const result = HextechGuideV1Schema.safeParse(createGuide())

    expect(result.success).toBe(true)
  })

  it('requires non-missing guides to include builds', () => {
    const result = HextechGuideV1Schema.safeParse(createGuide({ builds: [] }))

    expect(result.success).toBe(false)
  })

  it('accepts a missing guide only when builds are empty', () => {
    const result = HextechGuideV1Schema.safeParse(
      createGuide({
        status: 'missing',
        source: 'manual',
        confidence: 'high',
        builds: [],
        primaryBuildId: undefined,
        missingReason: 'No maintained guide for this patch.'
      })
    )

    expect(result.success).toBe(true)
  })

  it('rejects a generated guide that claims high confidence', () => {
    const result = HextechGuideV1Schema.safeParse(
      createGuide({
        source: 'generated',
        confidence: 'high'
      })
    )

    expect(result.success).toBe(false)
  })

  it('rejects a generated guide that is already marked active', () => {
    const result = HextechGuideV1Schema.safeParse(
      createGuide({
        source: 'generated',
        confidence: 'low',
        status: 'active'
      })
    )

    expect(result.success).toBe(false)
  })

  it('rejects a generated guide with SS tier builds', () => {
    const result = HextechGuideV1Schema.safeParse(
      createGuide({
        source: 'generated',
        confidence: 'low',
        status: 'draft',
        builds: [createBuild()]
      })
    )

    expect(result.success).toBe(false)
  })

  it('accepts a low-confidence generated fallback guide', () => {
    const result = HextechGuideV1Schema.safeParse(
      createGuide({
        source: 'generated',
        confidence: 'low',
        status: 'draft',
        fallbackFromPatch: '14.12',
        builds: [
          {
            ...createBuild(),
            tier: 'B'
          }
        ]
      })
    )

    expect(result.success).toBe(true)
  })
})
