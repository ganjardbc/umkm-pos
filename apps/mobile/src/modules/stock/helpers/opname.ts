// No imports: opname.check.ts runs it in plain Node.
export type CountRow = { product_id: string; system: number; /** As typed; empty means not counted. */ counted: string };

/** The products that were counted, ready to send, and how many differ from the system stock. */
export function opnameCounts(rows: CountRow[]) {
  const counted = rows.filter((row) => row.counted !== '');
  return {
    counts: counted.map((row) => ({ product_id: row.product_id, counted_qty: Number(row.counted) })),
    differing: counted.filter((row) => Number(row.counted) !== row.system).length,
  };
}
