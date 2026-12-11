// A tracker's icon followed by its name
function TrackerName({ tracker, className = '' }) {
  return (
    <span className={className}>
      {tracker.icon && <span aria-hidden="true" className="mr-1.5">{tracker.icon}</span>}
      {tracker.name}
    </span>
  )
}

export default TrackerName
