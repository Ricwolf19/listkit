// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ColumnDef } from '../types/config'
import { Table } from './Table'

type Row = { id: string }

const rows: Row[] = [{ id: '1' }]
const columns: ColumnDef<Row>[] = [
	{ key: 'a', header: 'A' },
	{ key: 'b', header: 'B' },
]

/** Every media query answers `matches` — a touch device, or a mouse one. */
const pointer = (fine: boolean) => {
	window.matchMedia = ((query: string) => ({
		matches: query.includes('hover') ? fine : false,
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia
}

beforeEach(() => {
	vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
		fn(0)
		return 1
	})
})

afterEach(() => {
	cleanup()
	vi.unstubAllGlobals()
})

const mount = (onResizeColumn = vi.fn()) => {
	const utils = render(
		<Table
			data={rows}
			columns={columns}
			keyExtractor={row => row.id}
			resizable
			reorderable
			onResizeColumn={onResizeColumn}
		/>
	)
	const handle = utils.container.querySelector('[role="separator"]')!
	return { ...utils, handle, onResizeColumn }
}

describe('column resize on touch', () => {
	// A gesture the browser takes over ends in `pointercancel`, never
	// `pointerup`. Unhandled, the move listener leaked and kept resizing.
	it('stops resizing once the pointer is cancelled', () => {
		pointer(false)
		const { handle, onResizeColumn } = mount()

		fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
		fireEvent.pointerCancel(document, { pointerId: 1 })
		fireEvent.pointerMove(document, { clientX: 160, pointerId: 1 })

		expect(onResizeColumn).not.toHaveBeenCalled()
	})

	it('widens the grip for a finger and keeps it narrow for a mouse', () => {
		pointer(false)
		expect(mount().handle.className).toContain('w-6')
		cleanup()
		pointer(true)
		expect(mount().handle.className).toContain('w-2')
	})

	// Native HTML5 drag barely works on touch, and a draggable header turns the
	// long-press that starts a resize into a drag lift that cancels it.
	it('drops header drag-to-reorder on touch only', () => {
		pointer(false)
		expect(mount().container.querySelector('th[draggable]')).toBeNull()
		cleanup()
		pointer(true)
		expect(mount().container.querySelector('th[draggable]')).not.toBeNull()
	})
})
