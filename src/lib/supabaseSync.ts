import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Turn } from '../store'

export type SyncTask = { id: string; text: string; due: string; done: boolean }
export type SyncNote = { id: string; text: string }
export type FridaySnapshot = {
  version: 1
  turns: Turn[]
  tasks: SyncTask[]
  notes: SyncNote[]
  lessonsDone: string[]
}
type SyncRow = { payload: FridaySnapshot; updated_at: string }

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
export const syncConfigured = Boolean(url && publishableKey)

export const syncClient: SupabaseClient | null = syncConfigured
  ? createClient(url!, publishableKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null

function safeSnapshot(value: unknown): FridaySnapshot {
  const input = value && typeof value === 'object' ? value as Partial<FridaySnapshot> : {}
  return {
    version: 1,
    turns: Array.isArray(input.turns) ? input.turns.filter((item) => item && typeof item.id === 'string' && (item.role === 'user' || item.role === 'jarvis') && typeof item.text === 'string').slice(-40) : [],
    tasks: Array.isArray(input.tasks) ? input.tasks.filter((item) => item && typeof item.id === 'string' && typeof item.text === 'string') : [],
    notes: Array.isArray(input.notes) ? input.notes.filter((item) => item && typeof item.id === 'string' && typeof item.text === 'string') : [],
    lessonsDone: Array.isArray(input.lessonsDone) ? input.lessonsDone.filter((item): item is string => typeof item === 'string').slice(-100) : [],
  }
}

export function mergeSnapshots(local: FridaySnapshot, cloud: FridaySnapshot): FridaySnapshot {
  const turns = new Map<string, Turn>()
  for (const turn of [...local.turns, ...cloud.turns]) turns.set(turn.id, turn)
  const tasks = new Map<string, SyncTask>()
  for (const task of [...local.tasks, ...cloud.tasks]) tasks.set(task.id, task)
  const notes = new Map<string, SyncNote>()
  for (const note of [...local.notes, ...cloud.notes]) notes.set(note.id, note)
  return {
    version: 1,
    turns: [...turns.values()].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)).slice(-40),
    tasks: [...tasks.values()],
    notes: [...notes.values()],
    lessonsDone: [...new Set([...local.lessonsDone, ...cloud.lessonsDone])].slice(-100),
  }
}

export async function readCloudSnapshot(userId: string): Promise<{ snapshot: FridaySnapshot; updatedAt: string } | null> {
  if (!syncClient) throw new Error('Supabase is not configured for this Friday build.')
  const { data, error } = await syncClient
    .from('friday_sync')
    .select('payload, updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return { snapshot: safeSnapshot((data as SyncRow).payload), updatedAt: (data as SyncRow).updated_at }
}

export async function writeCloudSnapshot(userId: string, snapshot: FridaySnapshot): Promise<string> {
  if (!syncClient) throw new Error('Supabase is not configured for this Friday build.')
  const { data, error } = await syncClient
    .from('friday_sync')
    .upsert({ user_id: userId, payload: safeSnapshot(snapshot) }, { onConflict: 'user_id' })
    .select('updated_at')
    .single()
  if (error) throw error
  return data.updated_at as string
}
