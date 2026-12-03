// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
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

	it('resizes a column from a touch drag on the grip', () => {
		pointer(false)
		const { handle, onResizeColumn } = mount()

		fireEvent.pointerDown(handle, {
			clientX: 100,
			pointerId: 1,
			pointerType: 'touch',
		})
		fireEvent.pointerMove(document, {
			clientX: 160,
			pointerId: 1,
			pointerType: 'touch',
		})

		// happy-dom lays nothing out, so the start width reads 0: the call is
		// the drag distance alone.
		expect(onResizeColumn).toHaveBeenCalledWith('a', 60)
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

describe('touch-and-hold column reorder', () => {
	const touch = { pointerId: 2, pointerType: 'touch', clientY: 10 }

	const mountHeader = (props: Record<string, unknown> = {}) => {
		const onReorderColumn = vi.fn()
		const onSort = vi.fn()
		const utils = render(
			<Table
				data={rows}
				columns={columns.map(c => ({ ...c, sortable: true }))}
				keyExtractor={row => row.id}
				reorderable
				onReorderColumn={onReorderColumn}
				onSort={onSort}
				{...props}
			/>
		)
		const header = (key: string) =>
			utils.container.querySelector<HTMLElement>(`th[data-col="${key}"]`)!
		return { ...utils, header, onReorderColumn, onSort }
	}

	beforeEach(() => {
		pointer(false)
		vi.useFakeTimers()
	})
	afterEach(() => vi.useRealTimers())

	it('picks a column up after a hold and drops it on another header', () => {
		const { header, onReorderColumn } = mountHeader()
		document.elementFromPoint = () => header('b')

		fireEvent.pointerDown(header('a'), { ...touch, clientX: 10 })
		act(() => vi.advanceTimersByTime(400))
		fireEvent.pointerMove(document, { ...touch, clientX: 200 })
		fireEvent.pointerUp(document, { ...touch, clientX: 200 })

		expect(onReorderColumn).toHaveBeenCalledWith('a', 'b')
	})

	// A finger that moves before the hold completes is scrolling the table.
	it('lets a scroll through instead of picking the column up', () => {
		const { header, onReorderColumn } = mountHeader()
		document.elementFromPoint = () => header('b')

		fireEvent.pointerDown(header('a'), { ...touch, clientX: 10 })
		fireEvent.pointerMove(document, { ...touch, clientX: 40 })
		act(() => vi.advanceTimersByTime(400))
		fireEvent.pointerUp(document, { ...touch, clientX: 200 })

		expect(onReorderColumn).not.toHaveBeenCalled()
	})

	it('does not sort the column a drop lands on, but sorts on the next tap', () => {
		const { header, onSort } = mountHeader()
		document.elementFromPoint = () => header('a')
		const sortButton = header('a').querySelector('button')!

		fireEvent.pointerDown(header('a'), { ...touch, clientX: 10 })
		act(() => vi.advanceTimersByTime(400))
		fireEvent.pointerUp(document, { ...touch, clientX: 10 })
		fireEvent.click(sortButton)
		expect(onSort).not.toHaveBeenCalled()

		act(() => vi.advanceTimersByTime(600))
		fireEvent.click(sortButton)
		expect(onSort).toHaveBeenCalledWith('a')
	})
})

describe('double-tap autofit on touch', () => {
	beforeEach(() => {
		pointer(false)
		Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
			configurable: true,
			get: () => 120,
		})
	})
	afterEach(() => {
		delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
	})

	const tap = (handle: Element) => {
		fireEvent.pointerDown(handle, {
			clientX: 100,
			pointerId: 3,
			pointerType: 'touch',
		})
		fireEvent.pointerUp(document, {
			clientX: 100,
			pointerId: 3,
			pointerType: 'touch',
		})
	}

	// `dblclick` is unreliable on touch; two taps on the grip do the same.
	it('sizes the column to its content on a second tap', () => {
		const { handle, onResizeColumn } = mount()
		tap(handle)
		tap(handle)
		expect(onResizeColumn).toHaveBeenCalledWith('a', 121)
	})

	it('leaves the column alone on a single tap', () => {
		const { handle, onResizeColumn } = mount()
		tap(handle)
		expect(onResizeColumn).not.toHaveBeenCalled()
	})
})
