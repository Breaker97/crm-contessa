import * as React from "react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ColumnDef<T> {
  key: string;
  header: React.ReactNode;
  className?: string;
  cell: (item: T) => React.ReactNode;
}

interface ResponsiveDataViewProps<T> {
  data: T[];
  keyExtractor: (item: T) => string;
  columns: ColumnDef<T>[];
  renderMobileCard: (item: T) => React.ReactNode;
  emptyState?: React.ReactNode;
}

/**
 * Mobile-first data presentation:
 * - Renders touch-friendly stacked cards on mobile (< md)
 * - Renders a clean, bordered data table on desktop (>= md)
 */
export function ResponsiveDataView<T>({
  data,
  keyExtractor,
  columns,
  renderMobileCard,
  emptyState,
}: ResponsiveDataViewProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <>
      {/* Mobile Card List */}
      <div className="grid grid-cols-1 gap-3 min-w-0 md:hidden">
        {data.map((item) => (
          <div key={keyExtractor(item)} className="min-w-0 max-w-full">
            {renderMobileCard(item)}
          </div>
        ))}
      </div>

      {/* Desktop Data Table */}
      <Card className="hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((col) => (
                <TableHead key={col.key} className={col.className}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item) => (
              <TableRow key={keyExtractor(item)}>
                {columns.map((col) => (
                  <TableCell key={col.key} className={col.className}>
                    {col.cell(item)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
