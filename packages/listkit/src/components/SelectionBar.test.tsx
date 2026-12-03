// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { BulkAction, BulkActionItem } from '../types/config'
import type { ListQuery } from '../types/data'
import { SelectionBar, type SelectionBarProps } from './SelectionBar'

afterEach(cleanup)

type Row = { id: number }

const QUERY: ListQuery = {
	search: 'abc',
	filters: [{ id: 'status', field: 'status', type: 'select', value: 'open' }],
	page: 1,
	pageSize: 20,
}

const renderBar = (
	onClick: BulkActionItem<Row>['onClick'],
	overrides: Partial<SelectionBarProps<Row>> = {}
) =>
	render(
		<SelectionBar<Row>
			count={2}
			selected={[{ id: 1 }, { id: 2 }]}
			selectedKeys={[1, 2]}
			excludedKeys={[]}
			query={QUERY}
			actions={[{ label: 'Archive', onClick }]}
			onClear={() => {}}
			{...overrides}
		/>
	)

/** A handler whose promise settles when the test says so. */
const pending = () => {
	let settle = () => {}
	const handler = vi.fn(
		() =>
			new Promise<void>(resolve => {
				settle = resolve
			})
	)
	return { handler, settle: () => settle() }
}

const button = (name: string) =>
	screen.getByRole('button', { name }) as HTMLButtonElement

describe('SelectionBar bulk-action helpers', () => {
	it("reports 'explicit' when the user picked the rows", () => {
		const onClick = vi.fn()
		renderBar(onClick)
		screen.getByRole('button', { name: 'Archive' }).click()

		const [rows, helpers] = onClick.mock.calls[0]!
		expect(rows).toEqual([{ id: 1 }, { id: 2 }])
		expect(helpers.mode).toBe('explicit')
		expect(helpers.excludedKeys).toEqual([])
	})

	// The whole point of the escalation: an action that keyed off `selectedKeys`
	// here would touch the loaded page and silently spare every other one.
	it("hands the query and the exclusions over in 'all-matching'", () => {
		const onClick = vi.fn()
		renderBar(onClick, {
			count: 12_000,
			allMatching: true,
			totalCount: 12_000,
			excludedKeys: [7, 9],
		})
		screen.getByRole('button', { name: 'Archive' }).click()

		const helpers = onClick.mock.calls[0]![1]
		expect(helpers.mode).toBe('all-matching')
		expect(helpers.excludedKeys).toEqual([7, 9])
		expect(helpers.query).toEqual(QUERY)
		// Only the rows this client loaded — never the 12,000.
		expect(helpers.selectedKeys).toEqual([1, 2])
	})
})

describe('SelectionBar bulk-action states', () => {
	it('is busy while the promise it returned is pending, and runs once', async () => {
		const { handler, settle } = pending()
		renderBar(handler)

		fireEvent.click(button('Archive'))
		expect(button('Archive').disabled).toBe(true)
		expect(button('Archive').getAttribute('aria-busy')).toBe('true')
		fireEvent.click(button('Archive'))
		expect(handler).toHaveBeenCalledTimes(1)

		settle()
		await waitFor(() => expect(button('Archive').disabled).toBe(false))
		expect(button('Archive').hasAttribute('aria-busy')).toBe(false)
	})

	it('stays idle for a handler that returns nothing', () => {
		renderBar(vi.fn())
		fireEvent.click(button('Archive'))
		expect(button('Archive').disabled).toBe(false)
	})

	it('greys out with its reason, and never runs', () => {
		const onClick = vi.fn()
		const disabled = vi.fn(() => 'Nothing to archive')
		renderBar(onClick, { actions: [{ label: 'Archive', onClick, disabled }] })

		expect(button('Archive').disabled).toBe(true)
		// On a wrapper: a disabled button takes no pointer events, so its own
		// title would never show.
		expect(button('Archive').closest('[title]')?.getAttribute('title')).toBe(
			'Nothing to archive'
		)
		fireEvent.click(button('Archive'))
		expect(onClick).not.toHaveBeenCalled()
		// The gate reads the same selection the action would run on.
		expect(disabled).toHaveBeenCalledWith(
			[{ id: 1 }, { id: 2 }],
			expect.objectContaining({ mode: 'explicit', selectedKeys: [1, 2] })
		)
	})
})

describe('SelectionBar bulk-action menu', () => {
	const menuAction = (
		xml: BulkActionItem<Row>['onClick'],
		pdf: BulkActionItem<Row>['onClick'] = vi.fn()
	): BulkAction<Row> => ({
		label: 'Download',
		items: [
			{ label: 'XML', onClick: xml },
			{ label: 'PDF', onClick: pdf, disabled: () => 'No PDFs here' },
		],
	})

	it('groups choices behind one button, each running on the selection', () => {
		const xml = vi.fn()
		const pdf = vi.fn()
		renderBar(vi.fn(), { actions: [menuAction(xml, pdf)] })
		expect(screen.queryByRole('menu')).toBeNull()

		fireEvent.click(button('Download'))
		const [xmlItem, pdfItem] = within(screen.getByRole('menu')).getAllByRole(
			'menuitem'
		) as HTMLButtonElement[]
		expect(pdfItem!.disabled).toBe(true)
		expect(pdfItem!.title).toBe('No PDFs here')

		fireEvent.click(xmlItem!)
		expect(xml).toHaveBeenCalledWith(
			[{ id: 1 }, { id: 2 }],
			expect.objectContaining({ mode: 'explicit', selectedKeys: [1, 2] })
		)
		expect(pdf).not.toHaveBeenCalled()
		// Picking a choice closes the menu.
		expect(screen.queryByRole('menu')).toBeNull()
	})

	it('keeps the button busy while the chosen item runs', async () => {
		const { handler, settle } = pending()
		renderBar(vi.fn(), { actions: [menuAction(handler)] })

		fireEvent.click(button('Download'))
		fireEvent.click(screen.getByRole('menuitem', { name: 'XML' }))
		expect(button('Download').disabled).toBe(true)
		expect(button('Download').getAttribute('aria-busy')).toBe('true')

		settle()
		await waitFor(() => expect(button('Download').disabled).toBe(false))
	})
})

describe('SelectionBar select-all-matching', () => {
	it('offers every match while more rows match than are picked', () => {
		const onSelectAllMatching = vi.fn()
		renderBar(vi.fn(), { count: 1, totalCount: 30, onSelectAllMatching })

		fireEvent.click(
			screen.getByRole('button', { name: 'Select all 30 matching results' })
		)
		expect(onSelectAllMatching).toHaveBeenCalledTimes(1)
	})

	it('has nothing to offer once every match is picked', () => {
		renderBar(vi.fn(), {
			count: 30,
			totalCount: 30,
			onSelectAllMatching: vi.fn(),
		})
		expect(
			screen.queryByRole('button', { name: /matching results/ })
		).toBeNull()
	})
})
