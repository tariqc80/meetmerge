"use client";

import { Fragment, useCallback, useMemo, useRef, useState } from "react";
import { cellKey } from "@/lib/grid";
import type { GridCell, GridRow, GridSection } from "@/lib/grid";

interface WeekGridProps {
  sections: GridSection[];
  rows: GridRow[];
  selectedCells: GridCell[];
  onToggleCell: (cell: GridCell) => void;
  onBulkUpdate: (toAdd: GridCell[], toRemove: GridCell[]) => void;
}

interface DragState {
  /** Which section index the drag started in */
  sectionIdx: number;
  /** Start cell coords within that section */
  startColIdx: number;
  startRowIdx: number;
  /** Current cell coords */
  currentColIdx: number;
  currentRowIdx: number;
  /** true = selecting, false = deselecting (based on start cell state) */
  adding: boolean;
}

function getDragRect(drag: DragState) {
  const minCol = Math.min(drag.startColIdx, drag.currentColIdx);
  const maxCol = Math.max(drag.startColIdx, drag.currentColIdx);
  const minRow = Math.min(drag.startRowIdx, drag.currentRowIdx);
  const maxRow = Math.max(drag.startRowIdx, drag.currentRowIdx);
  return { minCol, maxCol, minRow, maxRow };
}

function isInDragRect(drag: DragState, colIdx: number, rowIdx: number): boolean {
  const { minCol, maxCol, minRow, maxRow } = getDragRect(drag);
  return colIdx >= minCol && colIdx <= maxCol && rowIdx >= minRow && rowIdx <= maxRow;
}

export function WeekGrid({
  sections,
  rows,
  selectedCells,
  onToggleCell,
  onBulkUpdate,
}: WeekGridProps) {
  const selectedKeys = useMemo(
    () => new Set(selectedCells.map((c) => cellKey(c.column, c.hour))),
    [selectedCells],
  );
  const hasSublabels = rows.some((r) => r.sublabel);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const handleMouseDown = useCallback(
    (sectionIdx: number, colIdx: number, rowIdx: number, section: GridSection) => {
      const column = section.columns[colIdx].key;
      const hour = rows[rowIdx].hour;
      const state: DragState = {
        sectionIdx,
        startColIdx: colIdx,
        startRowIdx: rowIdx,
        currentColIdx: colIdx,
        currentRowIdx: rowIdx,
        adding: !selectedKeys.has(cellKey(column, hour)),
      };
      dragRef.current = state;
      setDrag(state);
    },
    [selectedKeys, rows],
  );

  const handleMouseEnter = useCallback((sectionIdx: number, colIdx: number, rowIdx: number) => {
    if (!dragRef.current || dragRef.current.sectionIdx !== sectionIdx) return;
    const updated = { ...dragRef.current, currentColIdx: colIdx, currentRowIdx: rowIdx };
    dragRef.current = updated;
    setDrag(updated);
  }, []);

  const handleMouseUp = useCallback(
    (section: GridSection) => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDrag(null);

      // Single cell click — use toggle
      if (d.startColIdx === d.currentColIdx && d.startRowIdx === d.currentRowIdx) {
        onToggleCell({
          column: section.columns[d.startColIdx].key,
          hour: rows[d.startRowIdx].hour,
        });
        return;
      }

      // Multi-cell drag — bulk add or remove
      const { minCol, maxCol, minRow, maxRow } = getDragRect(d);
      const cells: GridCell[] = [];
      for (let ci = minCol; ci <= maxCol; ci++) {
        for (let ri = minRow; ri <= maxRow; ri++) {
          cells.push({ column: section.columns[ci].key, hour: rows[ri].hour });
        }
      }
      if (d.adding) {
        onBulkUpdate(cells, []);
      } else {
        onBulkUpdate([], cells);
      }
    },
    [onToggleCell, onBulkUpdate, rows],
  );

  // Determine visual state of a cell during drag
  const getCellState = useCallback(
    (sectionIdx: number, colIdx: number, rowIdx: number, column: string, hour: number): boolean => {
      const base = selectedKeys.has(cellKey(column, hour));
      if (!drag || drag.sectionIdx !== sectionIdx) return base;
      if (!isInDragRect(drag, colIdx, rowIdx)) return base;
      return drag.adding;
    },
    [selectedKeys, drag],
  );

  return (
    <div
      className="space-y-8 select-none"
      onMouseLeave={() => {
        if (dragRef.current) {
          dragRef.current = null;
          setDrag(null);
        }
      }}
    >
      {sections.map((section, sectionIdx) => (
        <div key={sectionIdx} className="overflow-x-auto">
          <div
            className="grid gap-px bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden"
            style={{
              gridTemplateColumns: `${hasSublabels ? 96 : 80}px repeat(${section.columns.length}, 1fr)`,
            }}
            onMouseUp={() => handleMouseUp(section)}
          >
            {/* Header row */}
            <div className="bg-white dark:bg-gray-900 p-2 text-xs font-medium text-gray-500" />
            {section.columns.map((col) => (
              <div
                key={col.key}
                className="bg-white dark:bg-gray-900 p-1 text-center text-xs font-semibold text-gray-700 dark:text-gray-300"
              >
                {col.label}
              </div>
            ))}

            {/* Time rows */}
            {rows.map((row, rowIdx) => (
              <Fragment key={`row-${row.hour}`}>
                <div className="bg-white dark:bg-gray-900 px-2 text-xs text-gray-500 text-right pr-3 flex flex-col justify-center leading-tight">
                  <span>{row.label}</span>
                  {row.sublabel && (
                    <span className="text-[10px] text-gray-400 dark:text-gray-500">
                      {row.sublabel}
                    </span>
                  )}
                </div>
                {section.columns.map((col, colIdx) => {
                  const selected = getCellState(sectionIdx, colIdx, rowIdx, col.key, row.hour);
                  const inDrag =
                    drag && drag.sectionIdx === sectionIdx && isInDragRect(drag, colIdx, rowIdx);
                  return (
                    <div
                      key={`${col.key}-${row.hour}`}
                      role="gridcell"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleMouseDown(sectionIdx, colIdx, rowIdx, section);
                      }}
                      onMouseEnter={() => handleMouseEnter(sectionIdx, colIdx, rowIdx)}
                      className={`h-8 cursor-pointer transition-colors ${
                        selected
                          ? "bg-blue-500 hover:bg-blue-600"
                          : "bg-white dark:bg-gray-900 hover:bg-blue-100 dark:hover:bg-gray-800"
                      } ${inDrag ? "opacity-80" : ""}`}
                      aria-label={`${col.label} ${row.label}${row.sublabel ? ` (${row.sublabel})` : ""} ${selected ? "selected" : "not selected"}`}
                    />
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
