/** The token view's sections, in page order, for the jump bar under the header. */

export interface Section {
  id: string;
  label: string;
}

export const TOKEN_SECTIONS: readonly Section[] = [
  { id: 'overview', label: 'Chart' },
  { id: 'stand', label: 'Where you stand' },
  { id: 'exit', label: 'Cheapest exit' },
  { id: 'walls', label: 'Walls' },
  { id: 'snapshot', label: 'Snapshot' },
  { id: 'notes', label: 'Sources' },
];

/**
 * The section in view: the last one whose top has scrolled above `offset` pixels from the top of
 * the window. `tops` are each section's top relative to the window, in page order.
 */
export function activeSection(tops: readonly (number | null)[], offset: number): number {
  let active = 0;
  tops.forEach((t, i) => {
    if (t !== null && t <= offset) active = i;
  });
  return active;
}
