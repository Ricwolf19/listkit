// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FilterDefinition } from '../../types/filters'
import { QuickFilterBar } from './QuickFilterBar'

afterEach(cleanup)

const SELECT_DEF: FilterDefinition = {
	id: 'status',
	field: 'status',
	label: 'Estado',
	type: 'select',
	quick: true,
	options: [
		{ value: 'paid', label: 'Pagado' },
		{ value: 'pending', label: 'Pendiente' },
	],
}

const openPill = () => {
	fireEvent.click(screen.getByRole('button', { name: /Estado/ }))
}

describe('QuickFilterPill + nested select', () => {
	/**
	 * The select's menu portals to document.body as a SIBLING of the pill's own
	 * portaled popover. The popover's outside-click must not treat a press on an
	 * option as "outside" — that closed the popover mid-interaction, unmounting
	 * the menu before its click could apply the value. This test IS the bug
	 * report: open pill → choose an option → the value applies. The select's
	 * dropdown arms itself on open (`autoOpen`), so no second click is needed —
	 * and a single-value pick is final, so the whole popover closes with it.
	 */
	it('applies a value chosen from the portaled select menu', () => {
		const onApply = vi.fn()
		render(
			<QuickFilterBar
				defs={[SELECT_DEF]}
				activeFilters={[]}
				onApply={onApply}
				onRemove={() => {}}
			/>
		)

		openPill()
		// The dropdown is already open: one click on the pill, options on screen.
		const option = screen.getByText('Pagado')

		// The press that used to kill the popover; the option must survive it.
		fireEvent.mouseDown(option)
		expect(screen.queryByText('Pagado')).not.toBeNull()

		fireEvent.click(option)
		expect(onApply).toHaveBeenCalledWith('status', 'paid')
		// A select filter is done after one pick — the popover must not linger.
		expect(screen.queryByText('Seleccionar…')).toBeNull()
	})

	it('still closes on a genuinely outside press', () => {
		render(
			<QuickFilterBar
				defs={[SELECT_DEF]}
				activeFilters={[]}
				onApply={() => {}}
				onRemove={() => {}}
			/>
		)

		openPill()
		expect(screen.queryByText('Seleccionar…')).not.toBeNull()

		fireEvent.mouseDown(document.body)
		expect(screen.queryByText('Seleccionar…')).toBeNull()
	})
})

const MULTI_DEF: FilterDefinition = {
	id: 'state',
	field: 'state',
	label: 'Entidad',
	type: 'multi-select',
	quick: true,
	options: [
		{ value: 'mex', label: 'Estado de México' },
		{ value: 'yuc', label: 'Yucatán' },
		{ value: 'nle', label: 'Nuevo León' },
	],
}

const renderMulti = (onApply = vi.fn(), value?: string[]) => {
	render(
		<QuickFilterBar
			defs={[MULTI_DEF]}
			activeFilters={
				value
					? [{ id: 'state', field: 'state', type: 'multi-select', value }]
					: []
			}
			onApply={onApply}
			onRemove={() => {}}
		/>
	)
	fireEvent.click(screen.getByRole('button', { name: /^Entidad/ }))
	return screen.getByRole('searchbox', { name: 'Search options…' })
}

describe('QuickFilterPill + multi-select search', () => {
	it('focuses the option search when the popover opens', () => {
		const search = renderMulti()
		expect(document.activeElement).toBe(search)
	})

	it('filters options ignoring case and accents', () => {
		const search = renderMulti()
		fireEvent.change(search, { target: { value: 'YUCATAN' } })
		expect(screen.queryByText('Yucatán')).not.toBeNull()
		expect(screen.queryByText('Nuevo León')).toBeNull()
		expect(screen.queryByText('Estado de México')).toBeNull()
	})

	it('keeps a hidden selection when toggling a visible option', () => {
		const onApply = vi.fn()
		const search = renderMulti(onApply, ['mex'])
		fireEvent.change(search, { target: { value: 'leon' } })
		fireEvent.click(screen.getByText('Nuevo León'))
		expect(onApply).toHaveBeenCalledWith('state', ['mex', 'nle'])
	})

	it('shows the empty state when nothing matches', () => {
		const search = renderMulti()
		fireEvent.change(search, { target: { value: 'zzz' } })
		expect(screen.queryByText('No options match your search')).not.toBeNull()
	})
})

describe('QuickFilterPill + multi-select keyboard', () => {
	const checkbox = (label: string) =>
		screen.getByRole('checkbox', { name: label })

	it('moves with the arrows across visible options and back to search', () => {
		const search = renderMulti()
		fireEvent.keyDown(search, { key: 'ArrowDown' })
		expect(document.activeElement).toBe(checkbox('Estado de México'))
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
		expect(document.activeElement).toBe(checkbox('Yucatán'))
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
		expect(document.activeElement).toBe(search)
	})

	it('stops on the last option instead of wrapping', () => {
		renderMulti()
		checkbox('Nuevo León').focus()
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
		expect(document.activeElement).toBe(checkbox('Nuevo León'))
	})

	it('only roves over the options the search leaves visible', () => {
		const search = renderMulti()
		fireEvent.change(search, { target: { value: 'nuevo' } })
		fireEvent.keyDown(search, { key: 'ArrowDown' })
		expect(document.activeElement).toBe(checkbox('Nuevo León'))
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
		expect(document.activeElement).toBe(checkbox('Nuevo León'))
	})

	it('toggles the focused option with Enter and keeps the popover open', () => {
		const onApply = vi.fn()
		renderMulti(onApply)
		checkbox('Yucatán').focus()
		fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
		expect(onApply).toHaveBeenCalledWith('state', ['yuc'])
		expect(screen.queryByRole('searchbox')).not.toBeNull()
	})

	it('toggles the first visible match with Enter in the search box', () => {
		const onApply = vi.fn()
		const search = renderMulti(onApply)
		fireEvent.change(search, { target: { value: 'leon' } })
		fireEvent.keyDown(search, { key: 'Enter' })
		expect(onApply).toHaveBeenCalledWith('state', ['nle'])
		expect(screen.queryByRole('searchbox')).not.toBeNull()
	})

	it('does nothing on Enter in the search box when nothing matches', () => {
		const onApply = vi.fn()
		const search = renderMulti(onApply)
		fireEvent.change(search, { target: { value: 'zzz' } })
		fireEvent.keyDown(search, { key: 'Enter' })
		expect(onApply).not.toHaveBeenCalled()
	})

	it('still closes on Escape from an option', () => {
		renderMulti()
		checkbox('Yucatán').focus()
		fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
		expect(screen.queryByRole('searchbox')).toBeNull()
	})
})
