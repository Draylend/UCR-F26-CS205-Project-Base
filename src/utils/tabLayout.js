// Decides which tabs fit in the bar and which go into the "More" menu.
//   width: room available; gap: space between tabs
//   sizes: { dashboard, plus, more, trackers: [width per tracker], right: [width per right-hand tab] }
//   active: index of the open tracker tab (or -1); it always stays visible so you can see where you are
// Returns { visible: [tracker indexes], overflow: [tracker indexes], rightInMenu }
export function layoutTabs({ width, gap, sizes, active = -1 }) {
  const all = sizes.trackers.map((_, i) => i)
  const need = (count, widths) => widths.reduce((sum, w) => sum + w, 0) + gap * (count - 1)

  const fits = (visible, withMore, rightInline) => {
    const widths = [sizes.dashboard, ...visible.map((i) => sizes.trackers[i]), ...(withMore ? [sizes.more] : []), sizes.plus, ...(rightInline ? sizes.right : [])]
    return need(widths.length, widths) <= width
  }
  // The first n trackers, with the open one swapped in if it would otherwise be hidden
  const firstN = (n) => {
    const list = all.slice(0, n)
    if (active >= 0 && !list.includes(active)) {
      if (list.length === 0) return [active]
      list[list.length - 1] = active
    }
    return list
  }

  if (!(width > 0)) return { visible: all, overflow: [], rightInMenu: false }
  if (fits(all, false, true)) return { visible: all, overflow: [], rightInMenu: false }

  for (const rightInline of [true, false]) {
    for (let n = all.length - 1; n >= 0; n--) {
      const visible = firstN(n)
      if (fits(visible, true, rightInline)) {
        return { visible, overflow: all.filter((i) => !visible.includes(i)), rightInMenu: !rightInline }
      }
    }
  }
  // Nothing fits (a very narrow screen): keep just the open tracker and put the rest in the menu
  const visible = firstN(0)
  return { visible, overflow: all.filter((i) => !visible.includes(i)), rightInMenu: true }
}
