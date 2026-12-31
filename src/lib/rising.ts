const BETWEEN_ROWS_MS = 40
const LAST_ROW_WITH_DELAY = 8

/** The rows of a list rise one after another when it first appears, and all
 *  from the ninth on at once. */
export function risingAfter(position: number): string {
  return `${Math.min(position, LAST_ROW_WITH_DELAY) * BETWEEN_ROWS_MS}ms`
}
