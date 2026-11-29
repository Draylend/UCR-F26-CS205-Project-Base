function NoteInput({ value, onChange }) {
  return (
    <label className="block text-sm text-gray-600 mb-4">
      Note (optional)
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        placeholder="Add more detail about this entry..."
        className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
      />
    </label>
  )
}

export default NoteInput
