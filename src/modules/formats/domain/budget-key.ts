/**
 * Whether the budget key rows fit the agency's columns. When the agency asks
 * for none, any rows are ignored. Otherwise there is at least one row, every
 * row has a value per column (blank allowed) and the first row is complete:
 * later rows may leave blank what repeats the row above, as agencies print it.
 */
export function isValidBudgetKey(columns: string[], rows: string[][]): boolean {
  if (columns.length === 0) return true;
  if (rows.length === 0) return false;
  if (rows.some((row) => row.length !== columns.length || row.every((value) => value === ""))) return false;
  return rows[0].every((value) => value !== "");
}
