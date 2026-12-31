import { useEffect, useState } from 'react'

/** How long someone stops typing before what they typed is used, in milliseconds */
export const TYPING_PAUSE = 200

/** The value, once it has stopped changing for a moment. */
export function useDebounced<T>(value: T, milliseconds = TYPING_PAUSE): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), milliseconds)
    return () => clearTimeout(timer)
  }, [value, milliseconds])
  return settled
}
