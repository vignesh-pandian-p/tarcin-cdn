const naturalValueCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

/**
 * Compares arbitrary strings or numbers using human-friendly ordering.
 * Example: "file2" sorts before "file10", regardless of the surrounding text.
 */
export function compareNaturalValues(left, right) {
  return naturalValueCollator.compare(String(left ?? ''), String(right ?? ''))
}
