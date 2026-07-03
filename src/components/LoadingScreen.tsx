interface Props {
  message?: string
}

export function LoadingScreen({ message }: Props) {
  return (
    <div className="loading-screen">
      <div className="loading-logo">PIA</div>
      <div className="loading-spinner" />
      {message && <p className="loading-msg">{message}</p>}
    </div>
  )
}
