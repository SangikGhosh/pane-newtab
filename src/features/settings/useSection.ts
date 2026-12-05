import { useSettings, type SectionKey, type Settings } from '../../state/settings'

/** Values of one settings section plus a setter that merges a patch. */
export function useSection<S extends SectionKey>(section: S): [Settings[S], (patch: Partial<Settings[S]>) => void] {
  const values = useSettings((s) => s.settings[section])
  const update = useSettings((s) => s.update)
  return [values, (patch) => update(section, patch)]
}
