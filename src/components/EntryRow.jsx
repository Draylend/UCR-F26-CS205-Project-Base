import { useHealthData } from '../context/HealthDataContext'

function EntryRow({ entry, dataKey, label, main, detail }) {
  const { deleteEntry } = useHealthData()

  return (
    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
      <div className="flex-1">
        <span className="font-medium text-gray-800">{main}</span>
        {detail && <span className="text-gray-500 text-sm ml-2">• {detail}</span>}
        {entry.note && (
          <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap break-words">{entry.note}</p>
        )}
      </div>
      <button
        onClick={() => {
          if (window.confirm(`Delete this ${label} entry?`)) {
            deleteEntry(dataKey, entry.id)
          }
        }}
        className="text-red-500 hover:text-red-700 font-medium text-sm ml-4 px-2 py-1 rounded hover:bg-red-50 transition-colors"
        title="Delete this entry"
      >
        Delete
      </button>
    </div>
  )
}

export default EntryRow
