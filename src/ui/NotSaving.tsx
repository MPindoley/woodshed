import { useEffect, useState } from 'react'
import { canSave, NOT_SAVING } from '../data/db'

/** One plain line when the browser can't save practice data; nothing when it can. */
export function NotSaving() {
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    void canSave().then((ok) => setBlocked(!ok))
  }, [])
  return blocked && <p className="text-base">✗ {NOT_SAVING}</p>
}
