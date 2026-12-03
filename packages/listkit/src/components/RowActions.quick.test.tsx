// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { type RowAction, RowActions, type RowActionsProps } from './RowActions'

afterEach(cleanup)

type Row = { id: string }

/** A mouse (hover + fine pointer) or a touch screen. */
const pointer = (canHover: boolean) => {
	window.matchMedia = ((query: string) => ({
		matches: query.includes('hover') ? canHover : false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia
}

const action = (label: string, quick = false): RowAction<Row> => ({
	label,
	icon: <svg />,
	quick,
	onClick: () => {},
})

const menuItems = (props: Partial<RowActionsProps<Row>> = {}) => {
	render(
		<RowActions
			item={{ id: '1' }}
			index={0}
			actions={[action('PDF', true), action('Ver'), action('Cancelar')]}
			{...props}
		/>
	)
	fireEvent.click(screen.getByRole('button', { expanded: false }))
	return screen.getAllByRole('menuitem').map(item => item.textContent)
}

describe('quick actions and the ••• menu', () => {
	// Offered twice, one hover apart, the same action read as two things.
	it('leaves the menu where the quick bar already offers it', () => {
		pointer(true)
		expect(menuItems()).toEqual(['Ver', 'Cancelar'])
	})

	// No hover, no quick bar: the menu is the only way to reach it.
	it('keeps it in the menu on touch', () => {
		pointer(false)
		expect(menuItems()).toEqual(['PDF', 'Ver', 'Cancelar'])
	})

	it('keeps both when the list asks for it', () => {
		pointer(true)
		expect(menuItems({ quickInMenu: true })).toEqual(['PDF', 'Ver', 'Cancelar'])
	})

	it('never turns ••• into a trigger for an empty menu', () => {
		pointer(true)
		expect(menuItems({ actions: [action('PDF', true)] })).toEqual(['PDF'])
	})
})
