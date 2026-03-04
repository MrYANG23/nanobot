import { getApiUrl, getApiToken } from '../config'
import sessionApi, { Session } from './session'

// Options panel config
export interface ModelOption {
  provider_id: string
  model: string
  name?: string
}

export interface DefaultConfig {
  api?: {
    baseURL?: string
  }
  model?: ModelOption
  theme?: {
    mode?: 'light' | 'dark'
  }
}

export const defaultConfig: DefaultConfig = {
  api: {
    baseURL: getApiUrl('/agent/process'),
  },
  model: undefined,
  theme: {
    mode: 'dark',
  },
}

// Provider API
export const providerApi = {
  async getActiveModels(): Promise<{
    active_llm?: ModelOption
    providers?: Array<{
      id: string
      name: string
      models?: string[]
    }>
  }> {
    const response = await fetch(getApiUrl('/providers'))
    if (!response.ok) {
      throw new Error('Failed to fetch providers')
    }
    return response.json()
  },
}

export { sessionApi }
export type { Session }