// @vitest-environment happy-dom
/**
 * "Select all N matching" is offered from the first pick: checking a single
 * row is enough, with no detour through the page header or row by row.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { defineListConfig } from '../config/defineListConfig'
import { ListView } from './ListView'

afterEach(cleanup)

type Row = { id: number; name: string }

const DATA: Row[] = Array.from({ length: 12 }, (_, i) => ({
	id: i + 1,
	name: `Row ${i + 1}`,
}))

const renderList = (id: string, selection: Record<string, unknown> = {}) =>
	render(
		<ListView<Row>
			config={defineListConfig<Row>({
				id,
				pageSize: 5,
				table: { columns: [{ key: 'name', header: 'Name' }] },
				getItemKey: row => row.id,
				selection,
			})}
			data={DATA}
		/>
	)

/** The memory adapter resolves asynchronously — wait for the first paint. */
const pickFirstRow = async () => {
	const [, first] = await screen.findAllByRole('checkbox')
	fireEvent.click(first!)
}

describe('select all matching', () => {
	it('is offered once a single row is picked', async () => {
		renderList('select-all-first-pick')
		await pickFirstRow()

		fireEvent.click(
			await screen.findByRole('button', {
				name: 'Select all 12 matching results',
			})
		)
		expect(await screen.findByText('12 selected')).toBeTruthy()
	})

	it('stays away when the list opts out', async () => {
		renderList('select-all-opt-out', { allowSelectAllMatching: false })
		await pickFirstRow()

		await screen.findByText('1 selected')
		expect(
			screen.queryByRole('button', { name: /matching results/ })
		).toBeNull()
	})
})
