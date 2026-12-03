import { describe, expect, it } from 'vitest'

import type { ColumnDef } from '../types/config'
import { escapeCsvField, rowsToCsv } from './exportCsv'

/**
 * A spreadsheet runs a cell that opens with `=`, `+`, `-`, `@`, a tab or a
 * carriage return as a formula, so a value a user typed (a name, a note) can
 * call `HYPERLINK`, `WEBSERVICE` or DDE the moment an operator opens the
 * export. These pin the OWASP mitigation: such a cell is prefixed with `'`.
 */
describe('escapeCsvField: formula neutralization', () => {
	it.each([
		['=1+1', "'=1+1"],
		['+SUM(A1:A9)', "'+SUM(A1:A9)"],
		['-2+3+cmd|"/C calc"!A0', `"'-2+3+cmd|""/C calc""!A0"`],
		['@SUM(1+1)', "'@SUM(1+1)"],
		['\t=1+1', "'\t=1+1"],
		['\r=1+1', `"'\r=1+1"`],
	])('prefixes %j', (field, cell) => {
		expect(escapeCsvField(field, ',')).toBe(cell)
	})

	it('prefixes before quoting, so the quote wraps the prefix', () => {
		expect(escapeCsvField('=HYPERLINK("http://example.test","x")', ',')).toBe(
			`"'=HYPERLINK(""http://example.test"",""x"")"`
		)
	})

	it.each(['-12', '+3.5', '-.5', '-1e3', '-1,234.56'])(
		'keeps the signed number %j a number',
		field => {
			expect(escapeCsvField(field, ';')).toBe(field)
		}
	)

	it('prefixes a sign that is not followed by a number', () => {
		expect(escapeCsvField('-', ',')).toBe("'-")
		expect(escapeCsvField('+1 (555) 010-0199', ',')).toBe("'+1 (555) 010-0199")
		expect(escapeCsvField('-1+1', ',')).toBe("'-1+1")
	})

	it('leaves text whose trigger is not the first character alone', () => {
		expect(escapeCsvField('a=b', ',')).toBe('a=b')
		expect(escapeCsvField('user@example.test', ',')).toBe('user@example.test')
		expect(escapeCsvField(' =1+1', ',')).toBe(' =1+1')
		expect(escapeCsvField('', ',')).toBe('')
	})

	it('still quotes per RFC 4180', () => {
		expect(escapeCsvField('Ana, S.A.', ',')).toBe('"Ana, S.A."')
		expect(escapeCsvField('say "hi"', ',')).toBe('"say ""hi"""')
		expect(escapeCsvField('a;b', ';')).toBe('"a;b"')
	})
})

describe('rowsToCsv', () => {
	type Row = { name: string; balance: number }
	const columns: ColumnDef<Row>[] = [
		{ key: 'name', header: 'Name' },
		{ key: 'balance', header: '+/- Balance' },
	]

	it('neutralizes formula cells and headers, keeping negative numbers', () => {
		const csv = rowsToCsv(
			[
				{ name: '=HYPERLINK("http://example.test")', balance: -40 },
				{ name: 'Ana', balance: 12 },
			],
			columns
		)
		expect(csv.split('\r\n')).toEqual([
			"Name,'+/- Balance",
			`"'=HYPERLINK(""http://example.test"")",-40`,
			'Ana,12',
		])
	})
})
