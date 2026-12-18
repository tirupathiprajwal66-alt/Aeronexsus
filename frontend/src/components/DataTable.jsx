import { ArrowUpDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function DataTable({
  columns,
  rows,
  loading = false,
  searchPlaceholder = 'Search records...',
  filterOptions = null,
  filterKey = 'status',
  emptyText = 'No matching records found.',
  onRowClick = null,
}) {
  const [search, setSearch] = useState('');
  const [filterVal, setFilterVal] = useState('');
  const [sortKey, setSortKey] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  const filteredAndSorted = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = rows.filter((row) => {
      if (filterVal && String(row[filterKey] || '').toLowerCase() !== filterVal.toLowerCase()) {
        return false;
      }
      if (!query) return true;
      return columns.some((col) => {
        const raw = col.searchValue ? col.searchValue(row) : row[col.key];
        return String(raw || '').toLowerCase().includes(query);
      });
    });

    if (sortKey) {
      const colDef = columns.find((c) => c.key === sortKey);
      result = [...result].sort((a, b) => {
        const va = colDef?.sortValue ? colDef.sortValue(a) : a[sortKey];
        const vb = colDef?.sortValue ? colDef.sortValue(b) : b[sortKey];
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        const cmp =
          typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb));
        return sortAsc ? cmp : -cmp;
      });
    }
    return result;
  }, [rows, columns, search, filterVal, filterKey, sortKey, sortAsc]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div>
      <div className="table-toolbar">
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '360px' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: '32px' }}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {filterOptions && (
            <select
              className="select"
              style={{ width: 'auto', minWidth: '160px' }}
              value={filterVal}
              onChange={(e) => setFilterVal(e.target.value)}
            >
              <option value="">All Statuses</option>
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
          <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Showing {filteredAndSorted.length} of {rows.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading operational records...
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)' }}>
          {emptyText}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={col.sortable !== false ? 'sortable' : ''}
                    onClick={() => col.sortable !== false && handleSort(col.key)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {col.label}
                      {col.sortable !== false && <ArrowUpDown size={12} />}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((row, idx) => (
                <tr
                  key={row.id || row.pnr || idx}
                  onClick={(e) => {
                    if (!onRowClick) return;
                    if (e.target.closest('button, a, select, input, label')) return;
                    onRowClick(row);
                  }}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((col) => (
                    <td key={col.key}>
                      {col.render ? col.render(row) : row[col.key] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
