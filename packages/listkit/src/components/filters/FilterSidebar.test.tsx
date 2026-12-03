// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FilterSection } from '../../types/filters'
import { FilterSidebar } from './FilterSidebar'

const SECTIONS: FilterSection[] = [
	{
		id: 'piece',
		filters: [
			{
				id: 'size',
				field: 'size',
				label: 'Size',
				type: 'select',
				placeholder: 'Any size',
				options: [
					{ value: 's', label: 'Small' },
					{ value: 'l', label: 'Large' },
				],
			},
		],
	},
]

/** `useCanHover` asks for a fine pointer that hovers: a mouse, not a finger. */
const pointer = (canHover: boolean) =>
	vi.spyOn(window, 'matchMedia').mockImplementation(
		query =>
			({
				matches: canHover,
				media: query,
				addEventListener: () => {},
				removeEventListener: () => {},
			}) as unknown as MediaQueryList
	)

const openSizeMenu = () => {
	render(
		<FilterSidebar
			open
			onClose={() => {}}
			sections={SECTIONS}
			params={{ get: () => null, set: () => {}, setMany: () => {} }}
		/>
	)
	fireEvent.click(screen.getByRole('combobox'))
	return screen.getByPlaceholderText('Buscar…')
}

afterEach(() => {
	cleanup()
	vi.restoreAllMocks()
})

describe('FilterSidebar select menus', () => {
	it('puts the menu in the sheet on touch, where iOS keeps it above the keyboard', () => {
		pointer(false)
		const search = openSizeMenu()

		expect(screen.getByRole('dialog').contains(search)).toBe(true)
		expect(search.closest('[data-lk-popup]')).toBeNull()
	})

	it('keeps the floating menu with a mouse', () => {
		pointer(true)
		const search = openSizeMenu()

		expect(search.closest('[data-lk-popup]')).not.toBeNull()
	})
})
