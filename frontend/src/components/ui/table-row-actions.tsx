import * as React from "react";
import { createPortal } from "react-dom";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Row actions on phones and tablets. Where tables are shown as cards, the
 * actions cell becomes a "⋮" button at the top right of the card (styled in
 * index.css) and its buttons are listed here as a menu. Choosing an entry
 * clicks the original button, so every table keeps its own handlers.
 */

/** Same breakpoint as the card layout in index.css. */
export const CARD_QUERY = "(max-width: 1023.98px)";

interface RowAction {
  label: string;
  /** Markup of the button's own icon (rendered by us, never user content) */
  icon: string;
  color: string;
  danger: boolean;
  disabled: boolean;
  button: HTMLElement;
}

interface MenuState {
  id: number;
  cell: HTMLElement;
  anchor: DOMRect;
  actions: RowAction[];
}

function readActions(cell: HTMLElement): RowAction[] {
  return Array.from(cell.querySelectorAll<HTMLElement>("button, a[href]")).map((button) => ({
    label: button.getAttribute("title") || button.getAttribute("aria-label") || button.textContent?.trim() || "Action",
    icon: button.querySelector("svg")?.outerHTML ?? "",
    color: getComputedStyle(button).color,
    danger: /text-(red|destructive)/.test(button.className),
    disabled: (button as HTMLButtonElement).disabled === true,
    button,
  }));
}

export function useRowActions(tableRef: React.RefObject<HTMLTableElement>, enabled: boolean) {
  const [menu, setMenu] = React.useState<MenuState | null>(null);
  const menuRef = React.useRef<MenuState | null>(null);
  menuRef.current = menu;
  const dismissed = React.useRef<{ cell: HTMLElement; at: number } | null>(null);
  const count = React.useRef(0);

  const close = React.useCallback(() => {
    if (menuRef.current) dismissed.current = { cell: menuRef.current.cell, at: Date.now() };
    setMenu(null);
  }, []);

  React.useEffect(() => {
    const table = tableRef.current;
    if (!table || !enabled) return;

    // The buttons inside the cell are hidden on cards, so a tap lands on the cell itself.
    // Clicks on the buttons themselves (desktop, or sent by the menu) pass through.
    const actionsCell = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return el?.tagName === "TD" && el.dataset.cell === "actions" && window.matchMedia(CARD_QUERY).matches ? el : null;
    };
    const toggle = (cell: HTMLElement) => {
      const last = dismissed.current;
      if (menuRef.current?.cell === cell) return close();
      if (last && last.cell === cell && Date.now() - last.at < 300) return;
      setMenu({ id: ++count.current, cell, anchor: cell.getBoundingClientRect(), actions: readActions(cell) });
    };
    const onClick = (event: MouseEvent) => {
      const cell = actionsCell(event.target);
      if (!cell) return;
      event.preventDefault();
      event.stopPropagation(); // rows that open on click must not react
      toggle(cell);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const cell = actionsCell(event.target);
      if (!cell || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      event.stopPropagation();
      toggle(cell);
    };

    table.addEventListener("click", onClick);
    table.addEventListener("keydown", onKeyDown);
    return () => {
      table.removeEventListener("click", onClick);
      table.removeEventListener("keydown", onKeyDown);
    };
  }, [tableRef, enabled, close]);

  // The menu is pinned where the button was: close it when the page moves.
  React.useEffect(() => {
    if (!menu) return;
    const onScroll = (event: Event) => {
      if (!(event.target as HTMLElement).closest?.('[role="menu"]')) close();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [menu, close]);

  if (!menu) return null;
  const { anchor } = menu;

  return (
    <DropdownMenu key={menu.id} open modal={false} onOpenChange={(open) => !open && close()}>
      {createPortal(
        <DropdownMenuTrigger asChild>
          <span
            aria-hidden="true"
            className="pointer-events-none fixed"
            style={{ left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height }}
          />
        </DropdownMenuTrigger>,
        document.body,
      )}
      <DropdownMenuContent
        align="end"
        sideOffset={4}
        collisionPadding={8}
        className="min-w-[12rem] max-w-[calc(100vw-1rem)]"
        onCloseAutoFocus={(event) => event.preventDefault()}
        // React events bubble through portals: keep them away from the table row
        onClick={(event) => event.stopPropagation()}
      >
        {menu.actions.map((action, index) => (
          <DropdownMenuItem
            key={index}
            disabled={action.disabled}
            className={`min-h-[40px] cursor-pointer gap-2.5 ${action.danger ? "text-destructive focus:text-destructive" : ""}`}
            // Called right away so printing/downloading still counts as the user's tap
            onSelect={() => {
              action.button.click();
              close();
            }}
          >
            <span
              className="flex shrink-0 [&>svg]:h-4 [&>svg]:w-4"
              style={{ color: action.color }}
              dangerouslySetInnerHTML={{ __html: action.icon }}
            />
            <span className="min-w-0 break-words">{action.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
