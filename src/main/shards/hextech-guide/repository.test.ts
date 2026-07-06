import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { HextechGuideRepository } from './repository'

const electronMock = vi.hoisted(() => ({
  app: {
    isPackaged: false
  }
}))

vi.mock('electron', () => electronMock)

function sha256(raw: string | Buffer) {
  return crypto.createHash('sha256').update(raw).digest('hex')
}

describe('HextechGuideRepository', () => {
  beforeEach(() => {
    electronMock.app.isPackaged = false
  })

  it('resolves packaged built-in content from the unpacked resources directory', () => {
    const resourcesPath = path.join('/Applications/League Akari.app', 'Contents', 'Resources')
    Object.defineProperty(process, 'resourcesPath', {
      value: resourcesPath,
      configurable: true
    })

    electronMock.app.isPackaged = true

    expect(new HextechGuideRepository().getBuiltinRoot()).toBe(
      path.join(resourcesPath, 'app.asar.unpacked', 'resources', 'hextech-guide')
    )
  })

  it('verifies local JSON content with sha256 checksums', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hextech-guide-'))
    const file = path.join(dir, 'data.json')
    const raw = Buffer.from('{"ok":true}\n')
    await fs.writeFile(file, raw)

    const repository = new HextechGuideRepository()

    await expect(repository.readJson(file, { checksum: `sha256:${sha256(raw)}` })).resolves.toEqual(
      { ok: true }
    )

    await expect(
      repository.readJson(file, { checksum: `sha256:${'0'.repeat(64)}` })
    ).rejects.toThrow('Checksum mismatch')
  })

  it('verifies HTTP JSON content with ETag headers', async () => {
    const http = {
      get: vi.fn(async () => ({
        data: Buffer.from('{"ok":true}'),
        headers: {
          etag: '"guide-v1"'
        }
      }))
    }
    const repository = new HextechGuideRepository(http as any)

    await expect(
      repository.readJson('https://example.test/guide.json', { etag: 'guide-v1' })
    ).resolves.toEqual({ ok: true })

    await expect(
      repository.readJson('https://example.test/guide.json', { etag: 'guide-v2' })
    ).rejects.toThrow('ETag mismatch')
  })
})
