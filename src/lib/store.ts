import { useSyncExternalStore } from 'react'
import type { Card } from './card'
import type { LL } from './geo'

export interface Spot { name: string; ll: LL }
export interface Track { stopId: string; code: string; dir: number; date: string; dep: number; told?: boolean }
export interface State { favStops: string[]; favLines: string[]; home?: Spot; work?: Spot; recent: Spot[]; cards: Card[]; track?: Track; theme?: 'light' | 'dark' }

const KEY = 'dy'
const EMPTY: State = { favStops: [], favLines: [], recent: [], cards: [] }
const read = (): State => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return EMPTY } }
let state = read()
const subs = new Set<() => void>()

export function update(patch: Partial<State>) {
  state = { ...state, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* gizli sekmede kayıt kapalı olabilir */ }
  subs.forEach((f) => f())
}
export const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)

const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])
export const toggleStop = (id: string) => update({ favStops: toggle(state.favStops, id) })
export const toggleLine = (code: string) => update({ favLines: toggle(state.favLines, code) })
export const remember = (s: Spot) => update({ recent: [s, ...state.recent.filter((r) => r.name !== s.name)].slice(0, 5) })
