// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { CardContext, ColumnDef } from '../types/config'
import { AutoCard } from './AutoCard'
import { Table } from './Table'

afterEach(cleanup)

type Row = { id: string }

// One renderer, two surfaces: the auto-card reuses every column's `render`, so
// a cell built for a table row needs to know when it lands on a card instead.
const columns: ColumnDef<Row>[] = [
	{ key: 'where', header: 'Where', render: (_row, _i, ctx) => ctx.surface },
]

describe('column render surface', () => {
	it('tells a column it is drawing an auto-card line', () => {
		const ctx = {
			index: 0,
			actions: {},
			colorTheme: 'red',
		} as unknown as CardContext<Row>
		render(
			<AutoCard item={{ id: '1' }} index={0} columns={columns} ctx={ctx} />
		)
		expect(screen.getByText('card')).toBeTruthy()
	})

	it('tells a column it is drawing a table cell', () => {
		render(
			<Table data={[{ id: '1' }]} columns={columns} keyExtractor={r => r.id} />
		)
		expect(screen.getByText('table')).toBeTruthy()
	})
})
