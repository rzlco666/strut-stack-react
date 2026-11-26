export interface DataTableLabels {
  searchPlaceholder: string;
  clearFilters: string;
  columns: string;
  exportCsv: string;
  noResults: string;
  rowsPerPage: string;
  selected: string;
  dateRange: string;
}

export const defaultDataTableLabels: DataTableLabels = {
  searchPlaceholder: "Search...",
  clearFilters: "Clear filters",
  columns: "Columns",
  exportCsv: "Export CSV",
  noResults: "No results found",
  rowsPerPage: "Rows per page",
  selected: "{count} selected",
  dateRange: "Date range",
};

export interface FacetOption {
  value: string;
  label: string;
  count?: number;
}

export interface FacetFilterConfig {
  id: string;
  title: string;
  options: FacetOption[];
}
