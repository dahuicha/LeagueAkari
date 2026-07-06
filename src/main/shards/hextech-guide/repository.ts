import { USER_AGENT } from '@shared/constants/common'
import axios, { AxiosInstance } from 'axios'
import { app } from 'electron'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

export interface HextechGuideFileIntegrity {
  checksum?: string
  etag?: string
}

function isHttpUrl(value: string) {
  return value.startsWith('https://') || value.startsWith('http://')
}

function normalizeEtag(value: string) {
  const normalized = value.trim().replace(/^W\//, '')
  if (normalized.startsWith('"') && normalized.endsWith('"')) {
    return normalized.slice(1, -1)
  }

  return normalized
}

function bufferFromResponseData(data: unknown) {
  if (Buffer.isBuffer(data)) {
    return data
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data)
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  }

  if (typeof data === 'string') {
    return Buffer.from(data, 'utf-8')
  }

  return Buffer.from(JSON.stringify(data), 'utf-8')
}

export class HextechGuideRepository {
  private readonly _http: AxiosInstance

  constructor(http: AxiosInstance = axios.create({ headers: { 'User-Agent': USER_AGENT } })) {
    this._http = http
  }

  getBuiltinRoot() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'hextech-guide')
    }

    return path.join(process.cwd(), 'resources', 'hextech-guide')
  }

  resolveReference(reference: string, base: string) {
    if (isHttpUrl(reference)) {
      return reference
    }

    if (isHttpUrl(base)) {
      return new URL(reference, base.endsWith('/') ? base : `${base}/`).toString()
    }

    return path.resolve(base, reference)
  }

  async readJson<T>(location: string, integrity?: HextechGuideFileIntegrity): Promise<T> {
    let raw: Buffer
    let responseEtag: string | undefined

    if (isHttpUrl(location)) {
      const response = await this._http.get<ArrayBuffer>(location, {
        responseType: 'arraybuffer',
        transformResponse: [(data) => data]
      })
      raw = bufferFromResponseData(response.data)
      responseEtag = response.headers.etag
    } else {
      raw = await fs.readFile(location)
    }

    this._verifyIntegrity(location, raw, integrity, responseEtag)
    return JSON.parse(raw.toString('utf-8')) as T
  }

  private _verifyIntegrity(
    location: string,
    raw: Buffer,
    integrity: HextechGuideFileIntegrity | undefined,
    responseEtag: string | undefined
  ) {
    if (!integrity) {
      return
    }

    if (integrity.checksum) {
      const [algorithm, expected] = integrity.checksum.split(':', 2)
      if (algorithm.toLowerCase() !== 'sha256' || !expected) {
        throw new Error(`Unsupported checksum for ${location}`)
      }

      const actual = crypto.createHash('sha256').update(raw).digest('hex')
      if (actual !== expected.toLowerCase()) {
        throw new Error(`Checksum mismatch for ${location}`)
      }

      return
    }

    if (integrity.etag) {
      if (!responseEtag) {
        throw new Error(`Missing ETag header for ${location}`)
      }

      if (normalizeEtag(responseEtag) !== normalizeEtag(integrity.etag)) {
        throw new Error(`ETag mismatch for ${location}`)
      }
    }
  }
}
