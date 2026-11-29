import * as React from "react";

import { cn } from "@/lib/utils";
import i18n from "@/i18n/config";
import { CARD_QUERY, useRowActions } from "@/components/ui/table-row-actions";

/**
 * Gives every body cell the text of its column header (data-label) and marks
 * the checkbox, title, actions and full-width cells. On phones the CSS in
 * index.css uses this to show each row as a card ("Client: …, Total: …"), so
 * no column is lost. On wider screens the table looks as before, and gets a
 * minimum width so columns never squeeze letter by letter (it scrolls instead).
 */
function labelCells(table: HTMLTableElement, titleColumn?: number) {
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  const selectAll = headRow?.querySelector('th [role=checkbox], th input[type=checkbox]')?.closest('th');
  if (selectAll) {
    const text = i18n.language?.startsWith('en') ? 'Select all' : 'Tout sélectionner';
    if (selectAll.dataset.selectAll !== text) selectAll.dataset.selectAll = text;
  }
  const labels: string[] = [];
  if (headRow) {
    for (const th of Array.from(headRow.cells)) {
      const text = (th.textContent || '').replace(/\s+/g, ' ').trim();
      for (let i = 0; i < th.colSpan; i++) labels.push(text);
    }
  }
  let dataColumns = 0;
  const sections = [...Array.from(table.tBodies), ...(table.tFoot ? [table.tFoot] : [])];
  for (const section of sections) {
    const isTotals = section === table.tFoot;
    for (const row of Array.from(section.rows)) {
      let col = 0;
      let titleDone = false;
      const cells = Array.from(row.cells);
      cells.forEach((cell, index) => {
        let kind = '';
        if (isTotals) kind = index === 0 ? 'title' : '';
        else if (cell.colSpan > 1 && cell.colSpan >= labels.length - 1) kind = 'full';
        else if (cell.querySelector(':scope > [role=checkbox], :scope > input[type=checkbox], :scope > div > [role=checkbox]') && (cell.textContent || '').trim() === '') kind = 'select';
        else if (index === cells.length - 1 && !(cell.textContent || '').trim() && cell.querySelector('button, a')) kind = 'actions';
        else if (titleColumn !== undefined ? col === titleColumn : !titleDone) { kind = 'title'; titleDone = true; }
        if (cell.dataset.cell !== kind) cell.dataset.cell = kind;
        // On cards the actions cell is itself the "⋮" menu button
        if (kind === 'actions' && window.matchMedia(CARD_QUERY).matches) {
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.setAttribute('aria-haspopup', 'menu');
          cell.setAttribute('aria-label', 'Actions');
        } else if (cell.getAttribute('aria-haspopup') === 'menu') {
          for (const name of ['role', 'tabindex', 'aria-haspopup', 'aria-label']) cell.removeAttribute(name);
        }
        const unlabelled = kind === 'full' || kind === 'select' || kind === 'actions' || (isTotals && (kind === 'title' || !(cell.textContent || '').trim()));
        const label = unlabelled ? '' : labels[col] || '';
        if (cell.dataset.label !== label) cell.dataset.label = label;
        col += cell.colSpan;
      });
      dataColumns = Math.max(dataColumns, col);
    }
  }
  const columns = labels.length || dataColumns;
  const minWidth = columns >= 5 ? `${columns * 6.5}rem` : '';
  if (table.style.getPropertyValue('--table-min') !== minWidth) table.style.setProperty('--table-min', minWidth);
}

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & {
  /** Phones: show rows as cards (default true) */
  mobileCards?: boolean;
  /** Column (counting from 0, checkbox included) used as the card title; default: first column after the checkbox */
  mobileTitleColumn?: number;
}>(
  ({ className, mobileCards = true, mobileTitleColumn, ...props }, ref) => {
    const innerRef = React.useRef<HTMLTableElement | null>(null);
    const setRefs = React.useCallback((node: HTMLTableElement | null) => {
      innerRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as React.MutableRefObject<HTMLTableElement | null>).current = node;
    }, [ref]);

    React.useLayoutEffect(() => {
      const table = innerRef.current;
      if (!table || !mobileCards) return;
      let frame = 0;
      const run = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => labelCells(table, mobileTitleColumn)); };
      labelCells(table, mobileTitleColumn);
      const observer = new MutationObserver(run);
      observer.observe(table, { childList: true, subtree: true, characterData: true });
      const cards = window.matchMedia(CARD_QUERY);
      cards.addEventListener('change', run);
      return () => { observer.disconnect(); cards.removeEventListener('change', run); cancelAnimationFrame(frame); };
    }, [mobileCards, mobileTitleColumn]);

    const rowActionsMenu = useRowActions(innerRef, mobileCards);

    return (
      <div className="relative w-full overflow-auto">
        <table
          ref={setRefs}
          data-mobile-cards={mobileCards ? '' : undefined}
          className={cn("w-full caption-bottom text-sm table-auto", className)}
          {...props}
        />
        {rowActionsMenu}
      </div>
    );
  },
);
Table.displayName = "Table";

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <thead ref={ref} className={cn("[&_tr]:border-b", className)} {...props} />,
);
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />
  ),
);
TableBody.displayName = "TableBody";

const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tfoot ref={ref} className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)} {...props} />
  ),
);
TableFooter.displayName = "TableFooter";

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn("border-b transition-colors data-[state=selected]:bg-muted hover:bg-muted/50", className)}
      {...props}
    />
  ),
);
TableRow.displayName = "TableRow";

const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <th
      ref={ref}
      className={cn(
        "h-12 px-4 text-left align-middle font-medium text-muted-foreground overflow-hidden text-ellipsis [&:has([role=checkbox])]:pr-0",
        className,
      )}
      {...props}
    />
  ),
);
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={cn("px-4 py-3 align-middle overflow-hidden text-ellipsis [&:has([role=checkbox])]:pr-0", className)} {...props} />
  ),
);
TableCell.displayName = "TableCell";

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  ({ className, ...props }, ref) => (
    <caption ref={ref} className={cn("mt-4 text-sm text-muted-foreground", className)} {...props} />
  ),
);
TableCaption.displayName = "TableCaption";

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
