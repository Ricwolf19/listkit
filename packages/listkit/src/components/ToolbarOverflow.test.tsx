// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { ToolbarOverflow } from './ToolbarOverflow'

afterEach(cleanup)

/** A control that opens its options in its own portal, like a UI-kit select. */
const ForeignPortal = () =>
	createPortal(<button type='button'>foreign option</button>, document.body)

const openMenu = () => fireEvent.click(screen.getByRole('button'))

describe('ToolbarOverflow dismissal', () => {
	// On a phone the toolbar folds custom content (a catalog switcher) into this
	// menu. Choosing one of that select's options — portaled by another library,
	// outside the menu's DOM — closed the menu on mousedown and unmounted the
	// select before its click could change anything.
	it('stays open for a press inside a portal its content opened', () => {
		render(<ToolbarOverflow actions={[]} customContent={<ForeignPortal />} />)
		openMenu()

		fireEvent.mouseDown(screen.getByText('foreign option'))

		expect(screen.queryByRole('menu')).not.toBeNull()
	})

	it('still closes on a press outside', () => {
		render(<ToolbarOverflow actions={[]} customContent={<span>item</span>} />)
		openMenu()

		fireEvent.mouseDown(document.body)

		expect(screen.queryByRole('menu')).toBeNull()
	})
})
