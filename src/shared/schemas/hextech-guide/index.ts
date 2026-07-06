import { z } from 'zod'

export const HextechGuideModeSchema = z.enum(['hex-aram'])
export const HextechGuideStatusSchema = z.enum(['active', 'draft', 'deprecated', 'missing'])
export const HextechGuideSourceSchema = z.enum(['manual', 'generated', 'imported'])
export const HextechGuideConfidenceSchema = z.enum(['high', 'medium', 'low'])
export const HextechGuideTierSchema = z.enum(['SS', 'S', 'A', 'B', 'C'])

export const HextechGuideChecksumSchema = z
  .string()
  .regex(/^sha256:[a-f0-9]{64}$/i, 'checksum must use sha256:<hex>')

const HextechGuideRemoteFileSchema = z
  .object({
    url: z.string().min(1),
    checksum: HextechGuideChecksumSchema.optional(),
    etag: z.string().min(1).optional()
  })
  .refine((value) => Boolean(value.checksum || value.etag), {
    message: 'checksum or etag is required'
  })

export const HextechGuideManifestV1Schema = z.object({
  schemaVersion: z.literal(1),
  contentVersion: z.string().min(1),
  mode: HextechGuideModeSchema,
  currentPatch: z.string().min(1),
  updatedAt: z.iso.datetime(),
  champions: HextechGuideRemoteFileSchema,
  patches: z
    .array(
      z.object({
        patch: z.string().min(1),
        status: z.enum(['current', 'previous', 'deprecated']),
        guideBasePath: z.string().min(1),
        updatedAt: z.iso.datetime()
      })
    )
    .min(1)
})

export type HextechGuideManifestV1 = z.infer<typeof HextechGuideManifestV1Schema>

const HextechGuideChampionIndexItemSchema = z
  .object({
    championId: z.number().int().positive(),
    alias: z.string().min(1),
    name: z.string().min(1),
    title: z.string().min(1),
    roles: z.array(z.string().min(1)),
    searchKeywords: z.array(z.string().min(1)),
    guideStatus: HextechGuideStatusSchema.optional(),
    guideUrl: z.string().min(1).optional(),
    guideChecksum: HextechGuideChecksumSchema.optional(),
    guideEtag: z.string().min(1).optional(),
    guideUpdatedAt: z.iso.datetime().optional()
  })
  .refine(
    (champion) =>
      champion.guideStatus !== 'active' || Boolean(champion.guideChecksum || champion.guideEtag),
    {
      message: 'active guides require guideChecksum or guideEtag',
      path: ['guideChecksum']
    }
  )

export const HextechGuideChampionIndexV1Schema = z.object({
  schemaVersion: z.literal(1),
  contentVersion: z.string().min(1),
  mode: HextechGuideModeSchema,
  currentPatch: z.string().min(1),
  updatedAt: z.iso.datetime(),
  champions: z.array(HextechGuideChampionIndexItemSchema).min(1)
})

export type HextechGuideChampionIndexV1 = z.infer<typeof HextechGuideChampionIndexV1Schema>

const HextechGuideNamedEntrySchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().min(1),
  note: z.string().min(1).optional()
})

export const HextechGuideBuildV1Schema = z.object({
  buildId: z.string().min(1),
  tier: HextechGuideTierSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  oneLine: z.string().min(1),
  playstyle: z.array(z.string().min(1)).min(1),
  warnings: z.array(z.string().min(1)),
  tags: z.array(z.string().min(1)),
  augments: z.object({
    required: z.array(HextechGuideNamedEntrySchema),
    preferred: z.array(HextechGuideNamedEntrySchema),
    alternatives: z.array(HextechGuideNamedEntrySchema),
    traps: z.array(HextechGuideNamedEntrySchema)
  }),
  items: z.object({
    core: z.array(HextechGuideNamedEntrySchema).min(1),
    situational: z.array(HextechGuideNamedEntrySchema)
  }),
  matchupTips: z.record(z.string(), z.string()).default({})
})

export type HextechGuideBuildV1 = z.infer<typeof HextechGuideBuildV1Schema>

export const HextechGuideV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    guideId: z.string().min(1),
    championId: z.number().int().positive(),
    championAlias: z.string().min(1),
    championName: z.string().min(1),
    mode: HextechGuideModeSchema,
    patch: z.string().min(1),
    updatedAt: z.iso.datetime(),
    status: HextechGuideStatusSchema,
    source: HextechGuideSourceSchema,
    confidence: HextechGuideConfidenceSchema,
    fallbackFromPatch: z.string().min(1).optional(),
    checksum: HextechGuideChecksumSchema.optional(),
    etag: z.string().min(1).optional(),
    primaryBuildId: z.string().min(1).optional(),
    builds: z.array(HextechGuideBuildV1Schema),
    missingReason: z.string().min(1).optional()
  })
  .refine((guide) => guide.status === 'missing' || guide.builds.length > 0, {
    message: 'non-missing guides require at least one build',
    path: ['builds']
  })
  .refine((guide) => guide.status !== 'missing' || guide.builds.length === 0, {
    message: 'missing guides cannot include builds',
    path: ['builds']
  })
  .refine((guide) => guide.source !== 'generated' || guide.confidence === 'low', {
    message: 'generated guides must be low confidence until manually confirmed',
    path: ['confidence']
  })
  .refine((guide) => guide.source !== 'generated' || guide.status !== 'active', {
    message: 'generated guides cannot be marked active until manually confirmed',
    path: ['status']
  })
  .refine((guide) => guide.source !== 'generated' || guide.builds.every((b) => b.tier !== 'SS'), {
    message: 'generated guides cannot use SS tier until manually confirmed',
    path: ['builds']
  })

export type HextechGuideV1 = z.infer<typeof HextechGuideV1Schema>
