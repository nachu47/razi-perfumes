'use client';
import { useEffect } from 'react';

/**
 * Copies each column heading into its cells (data-label) for tables marked as stack
 * tables, so on phones every row can show as a card of "label: value" lines.
 * Watches the page because admin tables load and re-render on the client.
 */
export default function TableLabels({ selector }: { selector: string }) {
  useEffect(() => {
    const label = () => {
      document.querySelectorAll<HTMLTableElement>(selector).forEach((table) => {
        const heads = Array.from(table.tHead?.rows[0]?.cells ?? []).map((th) => th.textContent?.trim() ?? '');
        for (const body of Array.from(table.tBodies))
          for (const row of Array.from(body.rows))
            Array.from(row.cells).forEach((td, i) => {
              const text = td.colSpan > 1 ? '' : (heads[i] ?? '');
              if (td.dataset.label !== text) td.dataset.label = text;
            });
      });
    };
    label();
    const obs = new MutationObserver(label);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [selector]);
  return null;
}
