import { lazy } from 'react'

export const loadSettingsPanel = () => import('./SettingsPanel')
export const loadShortcutEditor = () => import('../shortcuts/ShortcutEditor')

export const SettingsPanel = lazy(loadSettingsPanel)
export const ShortcutEditor = lazy(loadShortcutEditor)
