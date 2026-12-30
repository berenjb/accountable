/** Opens in a new tab. Shown without the "https://" to keep it short. */
export function Website({ address }: { address: string | null }) {
  if (!address) return null
  return (
    <a className="link" href={address} target="_blank" rel="noreferrer">
      {address.replace(/^https?:\/\//, '')}
    </a>
  )
}
