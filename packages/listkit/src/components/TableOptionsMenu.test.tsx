// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { TableOptionsMenu } from './TableOptionsMenu'

afterEach(cleanup)

const viewport = (narrow: boolean) => {
	window.matchMedia = ((query: string) => ({
		matches: query.includes('max-width') ? narrow : false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia
}

const density = { value: 'comfortable' as const, onChange: () => {} }

describe('options sheet placement', () => {
	// Inline, the phone sheet shared every stacking context above the toolbar,
	// so an app header could paint over its scrim.
	it('portals the phone sheet out of the toolbar', () => {
		viewport(true)
		const { container } = render(<TableOptionsMenu density={density} />)
		fireEvent.click(screen.getByRole('button'))

		const sheet = screen.getByRole('menu')
		expect(container.contains(sheet)).toBe(false)
		expect(document.body.contains(sheet)).toBe(true)
	})

	it('keeps a tap inside the portaled sheet from closing it', () => {
		viewport(true)
		render(<TableOptionsMenu density={density} />)
		fireEvent.click(screen.getByRole('button'))

		fireEvent.mouseDown(screen.getByRole('menu'))

		expect(screen.queryByRole('menu')).not.toBeNull()
	})

	it('keeps the desktop dropdown anchored in the toolbar', () => {
		viewport(false)
		const { container } = render(<TableOptionsMenu density={density} />)
		fireEvent.click(screen.getByRole('button'))

		expect(container.contains(screen.getByRole('menu'))).toBe(true)
	})
})
