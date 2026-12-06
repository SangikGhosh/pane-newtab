import { useEffect, useState } from 'react'
import { isExtension } from '../../../lib/env'
import { Row } from '../../../ui/controls'
import { hasStocksAccess, requestStocksAccess } from './yahoo'

/** Whether Pane may read Yahoo Finance; null until known. Follows grants made anywhere, such as another widget. */
export function useStocksAccess(): boolean | null {
  const [access, setAccess] = useState<boolean | null>(null)
  useEffect(() => {
    const refresh = () => void hasStocksAccess().then(setAccess)
    refresh()
    if (!isExtension) return
    chrome.permissions.onAdded.addListener(refresh)
    chrome.permissions.onRemoved.addListener(refresh)
    return () => {
      chrome.permissions.onAdded.removeListener(refresh)
      chrome.permissions.onRemoved.removeListener(refresh)
    }
  }, [])
  return access
}

/** The Settings row for Stocks, under Connections. */
export function StocksAccess() {
  const access = useStocksAccess()
  return (
    <Row label="Stocks (Yahoo Finance)">
      {access ? (
        <span className="text-secondary text-[12px]">Allowed</span>
      ) : (
        <button type="button" className="btn btn-primary" disabled={access === null} onClick={() => void requestStocksAccess()}>
          Allow…
        </button>
      )}
    </Row>
  )
}
