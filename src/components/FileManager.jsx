import { useState, useRef, useEffect } from 'react'
import { useHealthData } from '../context/HealthDataContext'

function FileManager() {
  const { exportData, importData, clearData, setupFileHandle, loadFromFile, fileHandle, fileStatus } = useHealthData()
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [importSuccess, setImportSuccess] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (fileStatus === 'saved') {
      setTimeout(() => setImportSuccess(false), 2000)
    }
  }, [fileStatus])

  const handleExport = () => {
    const data = exportData()
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `health-tracking-data-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        const content = event.target.result
        setImportText(content)
        handleImport(content)
      }
      reader.readAsText(file)
    }
  }

  const handleImport = (jsonString = importText) => {
    setImportError('')
    setImportSuccess(false)
    
    if (!jsonString.trim()) {
      setImportError('Please provide JSON data')
      return
    }

    const success = importData(jsonString)
    if (success) {
      setImportSuccess(true)
      setImportText('')
      setTimeout(() => setImportSuccess(false), 3000)
    } else {
      setImportError('Invalid data format. Please check your JSON structure.')
    }
  }

  const handleClear = () => {
    if (window.confirm('Clear all data? This deletes every entry and custom tracker and restores the starter trackers. It cannot be undone.')) {
      clearData()
      setImportText('')
      setImportSuccess(true)
      setTimeout(() => setImportSuccess(false), 3000)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-semibold text-gray-800 mb-4">
        Data Management
      </h2>

      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium text-gray-700 mb-2">Auto-Save Status</h3>
          <p className="text-sm text-gray-600 mb-3">
            Your data is already saved to your account. If you also want a backup copy on this computer, choose a file here and it will be updated whenever you make changes. This is optional, and the file stays connected only until you close or reload the page.
          </p>
          {fileHandle ? (
            <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-700">
                <strong>Auto-save enabled:</strong> {fileHandle.name || 'File selected'}
              </p>
              {fileStatus === 'saving' && (
                <p className="text-xs text-green-600 mt-1">Saving...</p>
              )}
              {fileStatus === 'saved' && (
                <p className="text-xs text-green-600 mt-1">Saved successfully!</p>
              )}
              {fileStatus === 'error' && (
                <p className="text-xs text-red-600 mt-1">Error saving to file</p>
              )}
            </div>
          ) : (
            <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-700">
                No backup file chosen. Your data is saved to your account and to this browser.
              </p>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                const success = await setupFileHandle()
                if (success) {
                  setImportSuccess(true)
                  setTimeout(() => setImportSuccess(false), 3000)
                }
              }}
              className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              {fileHandle ? 'Change File Location' : 'Set Up File Now'}
            </button>
            <button
              onClick={async () => {
                const success = await loadFromFile()
                if (success) {
                  setImportSuccess(true)
                  setTimeout(() => setImportSuccess(false), 3000)
                }
              }}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Load from File
            </button>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-4">
          <h3 className="text-lg font-medium text-gray-700 mb-2">Manual Export</h3>
          <p className="text-sm text-gray-600 mb-3">
            Download your data as a JSON file that you can edit directly
          </p>
          <button
            onClick={handleExport}
            className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            Export to JSON File
          </button>
        </div>

        <div className="border-t border-gray-200 pt-4">
          <h3 className="text-lg font-medium text-gray-700 mb-2">Import Data</h3>
          <p className="text-sm text-gray-600 mb-3">
            Load data from a JSON file or paste JSON directly
          </p>
          
          <div className="mb-3">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".json"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 transition-colors font-medium mb-2"
            >
              Select JSON File
            </button>
          </div>

          <div className="mb-3">
            <label htmlFor="importText" className="block text-sm font-medium text-gray-700 mb-1">
              Or paste JSON data here:
            </label>
            <textarea
              id="importText"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"trackers": [...], "entries": [...], "goals": [...] }'
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono text-sm"
              rows="8"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => handleImport()}
              className="flex-1 bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition-colors font-medium"
            >
              Import Data
            </button>
            <button
              onClick={handleClear}
              className="flex-1 bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 transition-colors font-medium"
            >
              Clear All Data
            </button>
          </div>

          {importError && (
            <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{importError}</p>
            </div>
          )}

          {importSuccess && (
            <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-600">Data imported successfully!</p>
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 pt-4">
          <h3 className="text-lg font-medium text-gray-700 mb-2">Data Format</h3>
          <p className="text-xs text-gray-600 mb-2">
            Every tracker, including Mood, Sleep, Exercise, Nutrition and Weight, uses the same structure:
          </p>
          <pre className="bg-gray-50 p-3 rounded text-xs overflow-auto max-h-72">
{`{
  "trackers": [
    {
      "id": "9f1c2e7a-4b3d-4c55-8a10-2d6b7e9f0a11",
      "createdAt": "2024-01-15T12:00:00.000Z",
      "name": "Water",
      "oncePerDay": false,
      "fields": [
        { "id": 1, "label": "Glasses", "type": "number", "unit": "glasses", "required": true, "options": [], "daily": "sum" },
        {
          "id": 2, "label": "Source", "type": "dropdown", "required": false,
          "options": [{ "id": 1, "label": "Tap" }, { "id": 2, "label": "Bottled" }]
        },
        {
          "id": 3, "label": "Thirst", "type": "scale", "required": false,
          "options": [{ "id": 0, "label": "None" }, { "id": 1, "label": "Mild" }, { "id": 2, "label": "Strong" }]
        }
      ],
      "analytics": { "trends": true, "goals": true, "heatmap": true, "correlation": true, "prediction": true }
    }
  ],
  "entries": [
    {
      "id": "3b8d5c1e-72aa-4f0e-9d44-6a1e0c2b8f77",
      "createdAt": "2024-01-16T12:00:00.000Z",
      "trackerId": "9f1c2e7a-4b3d-4c55-8a10-2d6b7e9f0a11",
      "date": "1/16/2024",
      "values": { "1": 3, "2": 1, "3": 2 },
      "note": "Optional note"
    }
  ],
  "goals": [
    { "id": "c47e90b2-1d3f-4a68-b5e7-0f9a2d6c3e18", "tracker": "9f1c2e7a-4b3d-4c55-8a10-2d6b7e9f0a11", "variable": "9f1c2e7a-4b3d-4c55-8a10-2d6b7e9f0a11.1", "comparator": "atLeast", "target": 6 }
  ]
}`}
          </pre>
          <p className="text-xs text-gray-600 mt-2">
            Trackers, entries and goals have UUID <code>id</code>s (older numeric ids are converted when you import) and a{' '}
            <code>createdAt</code> time. Entry <code>values</code> are keyed by field <code>id</code>. Dropdown values store the option{' '}
            <code>id</code>. For a <code>scale</code> field each option <code>id</code> is a number on the scale
            (such as 1 to 5), its <code>label</code> is that number&apos;s name, and entries store the number.
            Field types: number, text, date, time, dropdown, scale, checkbox, duration. A{' '}
            <code>duration</code> field has <code>from</code> and <code>to</code> (the ids of two time fields) and stores
            the hours between them. Time fields can have a <code>default</code> of &quot;now&quot; or &quot;HH:MM&quot;;
            number fields can have a <code>unit</code> and <code>allowNegative</code>. With <code>oncePerDay</code>, a new
            entry replaces the earlier one on the same date. In analytics, <code>daily</code> says how several
            entries in one day are combined: &quot;sum&quot;, &quot;avg&quot; or &quot;last&quot;.
          </p>
          <p className="text-xs text-gray-600 mt-2">
            A goal&apos;s <code>variable</code> is <code>&lt;tracker id&gt;.&lt;field id&gt;</code> (or{' '}
            <code>&lt;tracker id&gt;.count</code> for entries per day), and <code>comparator</code> is
            &quot;atLeast&quot; or &quot;atMost&quot;. Trackers and entries are imported together: if either is malformed,
            or an entry points at a missing tracker, both are skipped. Files saved in the older format (separate{' '}
            <code>moodEntries</code>, <code>sleepEntries</code> and so on) are converted automatically.
          </p>
        </div>
      </div>
    </div>
  )
}

export default FileManager
