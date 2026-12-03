// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { useAnchoredPopup } from './useAnchoredPopup'

/** The DOM test environment gives every element a zero rect, so anchors are stubbed. */
const anchorAt = (top: number, bottom: number) => {
	const el = document.createElement('div')
	el.getBoundingClientRect = () =>
		({
			top,
			bottom,
			left: 200,
			right: 400,
			width: 200,
			height: bottom - top,
		}) as DOMRect
	return { current: el }
}

const place = (top: number, bottom: number) => {
	const ref = anchorAt(top, bottom)
	return renderHook(() => useAnchoredPopup(ref, true)).result.current!
}

const H = window.innerHeight
// The keyboard shrinks the visual viewport and leaves `innerHeight` alone.
const KEYBOARD = 300

const stubVisualViewport = (offsetTop = 0) => {
	const visual = Object.assign(new EventTarget(), {
		offsetTop,
		height: H - KEYBOARD,
	})
	Object.defineProperty(window, 'visualViewport', {
		configurable: true,
		value: visual,
	})
	return visual
}

afterEach(() => {
	cleanup()
	Reflect.deleteProperty(window, 'visualViewport')
})

describe('useAnchoredPopup with an on-screen keyboard', () => {
	it('hangs below when nothing covers the viewport', () => {
		Reflect.deleteProperty(window, 'visualViewport')
		const box = place(300, 330)

		expect(box.above).toBe(false)
		expect(box.top).toBe(330 + 4)
	})

	it('flips up rather than hang behind the keyboard', () => {
		stubVisualViewport()
		const box = place(300, 330)

		expect(box.above).toBe(true)
		expect(box.maxHeight).toBe(300 - 8)
	})

	it('caps the height at the keyboard when it still hangs below', () => {
		stubVisualViewport()
		const box = place(60, 90)

		expect(box.above).toBe(false)
		expect(box.maxHeight).toBe(H - KEYBOARD - 90 - 8)
	})

	it('measures the room above from the top of what is on screen', () => {
		stubVisualViewport(100)
		const box = place(H - KEYBOARD + 60, H - KEYBOARD + 90)

		expect(box.above).toBe(true)
		expect(box.maxHeight).toBe(H - KEYBOARD + 60 - 100 - 8)
	})

	// Neither event reaches `window`, so without these listeners a menu opened
	// before the keyboard keeps hanging behind it.
	it.each(['resize', 'scroll'])('re-measures on a visual viewport %s', type => {
		const visual = stubVisualViewport()
		visual.height = H
		const ref = anchorAt(300, 330)
		const { result } = renderHook(() => useAnchoredPopup(ref, true))
		expect(result.current!.above).toBe(false)

		visual.height = H - KEYBOARD
		act(() => {
			visual.dispatchEvent(new Event(type))
		})

		expect(result.current!.above).toBe(true)
	})
})
