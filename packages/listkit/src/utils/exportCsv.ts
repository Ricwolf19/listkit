import type { ColumnDef } from '../types/config'
import { getPath } from './getPath'

/** A value a CSV cell can hold before stringification. */
type CsvCell = string | number | boolean | Date | null | undefined

/** Resolve a column's export header: explicit `label`, else a string `header`, else `key`. */
function exportHeader<T>(col: ColumnDef<T>): string {
	if (col.label) return col.label
	if (typeof col.header === 'string') return col.header
	return col.key
}

/** Stringify one cell value for CSV output. */
function cellToString(value: CsvCell): string {
	if (value === null || value === undefined) return ''
	if (value instanceof Date) return value.toISOString()
	if (typeof value === 'boolean') return value ? 'true' : 'false'
	return String(value)
}

/**
 * A leading character that makes a spreadsheet evaluate the cell as a formula
 * (OWASP "CSV injection"): `=`, `+`, `-`, `@`, tab or carriage return.
 */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/

/**
 * A plain signed number (`-12`, `+3.5`, `-1,234.56`, `-.5`, `-1e3`). It can
 * neither call a function nor reference a cell, so it stays a number: quoting
 * it as text would break every sum over a column of negative amounts.
 */
const SIGNED_NUMBER = /^[+-]\.?\d[\d.,]*(?:[eE][+-]?\d+)?$/

/**
 * Prefix `'` to a field a spreadsheet would run as a formula, so a user who
 * names themselves `=HYPERLINK(…)` exports as text instead of a live link.
 */
function neutralizeFormula(field: string): string {
	return FORMULA_TRIGGER.test(field) && !SIGNED_NUMBER.test(field)
		? `'${field}`
		: field
}

/**
 * Write one CSV field: neutralize a leading formula trigger, then quote the
 * field when it contains a delimiter, quote, or newline (RFC 4180). Every CSV
 * path in the package writes its cells and headers through here.
 */
export function escapeCsvField(field: string, delimiter: string): string {
	const cell = neutralizeFormula(field)
	if (
		cell.includes(delimiter) ||
		cell.includes('"') ||
		cell.includes('\n') ||
		cell.includes('\r')
	) {
		return `"${cell.replace(/"/g, '""')}"`
	}
	return cell
}

/**
 * Serialize rows to a CSV string using the export-eligible columns, in their
 * given order. Hidden columns and those with `exportable: false` are skipped;
 * each cell uses {@link ColumnDef.exportValue} when present, else `item[key]`
 * (dot-paths supported).
 *
 * @typeParam T - The row type.
 * @param data - Rows to serialize.
 * @param columns - Columns in display order (e.g. the resolved/visible columns).
 * @param delimiter - Field delimiter. @defaultValue ','
 * @returns The CSV text (no BOM).
 */
export function rowsToCsv<T>(
	data: T[],
	columns: ColumnDef<T>[],
	delimiter = ','
): string {
	const cols = columns.filter(c => c.exportable !== false && !c.hidden)
	const header = cols
		.map(c => escapeCsvField(exportHeader(c), delimiter))
		.join(delimiter)
	const lines = data.map(item =>
		cols
			.map(col => {
				const raw = col.exportValue
					? col.exportValue(item)
					: (getPath(item, col.key) as CsvCell)
				return escapeCsvField(cellToString(raw), delimiter)
			})
			.join(delimiter)
	)
	return [header, ...lines].join('\r\n')
}

/**
 * Trigger a browser download of `csv` as a UTF-8 file (BOM-prefixed so Excel
 * reads accents correctly). No-op outside the browser.
 *
 * @param csv - The CSV text.
 * @param fileName - File name without extension; `.csv` is appended.
 */
export function downloadCsv(csv: string, fileName: string): void {
	if (typeof window === 'undefined' || typeof document === 'undefined') return
	// UTF-8 BOM so Excel renders accented characters correctly.
	const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8;' })
	const url = URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = url
	a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`
	document.body.appendChild(a)
	a.click()
	document.body.removeChild(a)
	URL.revokeObjectURL(url)
}

/**
 * Serialize `data` with {@link rowsToCsv} and download it with
 * {@link downloadCsv}. The one call the list's export button makes.
 *
 * @typeParam T - The row type.
 * @param data - Rows to export.
 * @param columns - Columns in display order.
 * @param fileName - File name without extension.
 */
export function exportRowsToCsv<T>(
	data: T[],
	columns: ColumnDef<T>[],
	fileName: string
): void {
	downloadCsv(rowsToCsv(data, columns), fileName)
}
