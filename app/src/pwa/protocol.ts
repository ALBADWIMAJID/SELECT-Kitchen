export interface OfflineAsset {
  url: string
  type: string
  bytes: number
  sha256: string
  required: true
}

export interface OfflineRelease {
  version: string
  appVersion: string
  reviewVersion: string
  assets: OfflineAsset[]
}

export type PwaCommand = {
  type: 'SELECT_CHECK' | 'SELECT_RETRY' | 'SELECT_ACTIVATE'
}

export type PwaFailure = 'quota' | 'network' | 'integrity' | 'storage'

export interface PwaStatusMessage {
  type: 'SELECT_STATUS'
  state: 'NOT_READY' | 'DOWNLOADING' | 'READY' | 'FAILED'
  completed: number
  total: number
  version: string
  appVersion: string
  updatedAt: string | null
  reason?: PwaFailure
}
