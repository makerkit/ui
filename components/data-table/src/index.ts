'use client';
export { DataTable } from './table';
export type {
  DataTableProps,
  TableTranslate,
  StackedRow,
  TablePager,
  Destination,
  Pagination,
  Selection,
  ScopedSelection,
} from './types';
export type { Preferences, TableView } from './preferences';
export type { ViewStorage } from './view-store';
export type {
  ColumnDef,
  SortingState,
  PaginationState,
  ColumnFiltersState,
  Table,
  CellContext,
  HeaderContext,
} from '@tanstack/react-table';
export {
  type BulkSelection,
  type SelectionState,
  selectionReducer,
  toBulkSelection,
  isSelected,
  NOTHING_SELECTED,
} from './selection';
export { EditableCell, type EditProps } from './editor';
export {
  TextCell,
  PersonCell,
  CopyCell,
  LinkCell,
  ValueCell,
  ProgressCell,
  StatusCell,
} from './cells';
export { formatValue, type ValueFormat } from './value-format';
export { TableSelect } from './table-select';

/*!
MIT License

Copyright (c) 2026 MakerKit

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
