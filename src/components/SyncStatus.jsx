import { useHealthData } from '../context/HealthDataContext'

const LABELS = {
  loading: 'Connecting...',
  saving: 'Saving...',
  synced: 'Saved to your account',
  offline: 'Offline: saved on this device',
  error: 'Could not save to your account',
  local: 'Only on this device',
}

const DOTS = {
  loading: 'bg-gray-400',
  saving: 'bg-amber-400',
  synced: 'bg-green-500',
  offline: 'bg-amber-500',
  error: 'bg-red-500',
  local: 'bg-amber-500',
}

// A small indicator for the header: whether your data is safely in the cloud
export function SyncStatus() {
  const { sync, retrySync } = useHealthData()
  const action = { offline: 'Retry', error: 'Retry', local: 'Upload' }[sync.status]

  return (
    <div className="flex items-center gap-2" data-testid="sync-status" data-status={sync.status} title={sync.message || undefined}>
      <span className={`inline-block w-2 h-2 rounded-full ${DOTS[sync.status]}`} aria-hidden="true" />
      {/* On a phone the dot says enough while all is well; the words appear when something needs attention */}
      <span role="status" className={['synced', 'saving', 'loading'].includes(sync.status) ? 'sr-only sm:not-sr-only' : ''}>{LABELS[sync.status]}</span>
      {action && (
        <button onClick={retrySync} data-testid="sync-retry" className="underline text-indigo-600 hover:text-indigo-800">
          {action}
        </button>
      )}
    </div>
  )
}

// Appears once, when this browser holds data from before the cloud existed and the account has none yet
export function MigrationBanner() {
  const { migration, uploadLocal, skipUpload } = useHealthData()
  if (!migration) return null

  const parts = [
    [migration.trackers, 'tracker'],
    [migration.entries, 'entry', 'entries'],
    [migration.goals, 'goal'],
  ].map(([n, one, many]) => `${n} ${n === 1 ? one : many ?? `${one}s`}`)

  return (
    <div className="mb-6 rounded-lg border border-indigo-200 bg-white p-4 shadow-sm" data-testid="migration-banner" role="region" aria-label="Upload your data">
      <p className="font-medium text-gray-800">Your data is only on this device</p>
      <p className="mt-1 text-sm text-gray-600">
        Found {parts.join(', ')}. Upload them to your account to keep them safe and use them on other devices. Notes are encrypted before they are stored.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={uploadLocal} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">
          Upload to my account
        </button>
        <button onClick={skipUpload} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50">
          Not now
        </button>
      </div>
    </div>
  )
}
