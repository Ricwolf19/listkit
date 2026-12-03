// @vitest-environment happy-dom
import { cleanup, fireEvent, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useDismissOnScroll } from './useDismissOnScroll'

const setup = (active = true) => {
	const popup = document.createElement('div')
	const list = document.createElement('ul')
	popup.append(list)
	document.body.append(popup)
	const onDismiss = vi.fn()
	const hook = renderHook(
		({ on }) => useDismissOnScroll({ current: popup }, on, onDismiss),
		{ initialProps: { on: active } }
	)
	return { popup, list, onDismiss, hook }
}

afterEach(() => {
	cleanup()
	vi.useRealTimers()
	document.body.innerHTML = ''
})

describe('useDismissOnScroll', () => {
	it('dismisses on a page scroll that follows a touch drag', () => {
		const { onDismiss } = setup()
		fireEvent.touchMove(window)
		fireEvent.scroll(document)

		expect(onDismiss).toHaveBeenCalledTimes(1)
	})

	it('dismisses on a nested scroller that follows a wheel turn', () => {
		const { onDismiss } = setup()
		const sheet = document.createElement('div')
		document.body.append(sheet)
		fireEvent.wheel(sheet)
		fireEvent.scroll(sheet)

		expect(onDismiss).toHaveBeenCalledTimes(1)
	})

	it('ignores a scroll no gesture caused', () => {
		const { onDismiss } = setup()
		fireEvent.scroll(document)

		expect(onDismiss).not.toHaveBeenCalled()
	})

	it('ignores a scroll long after the last gesture', () => {
		vi.useFakeTimers()
		const { onDismiss } = setup()
		fireEvent.touchMove(window)
		vi.advanceTimersByTime(1000)
		fireEvent.scroll(document)

		expect(onDismiss).not.toHaveBeenCalled()
	})

	it('ignores the popup scrolling its own content', () => {
		const { list, onDismiss } = setup()
		fireEvent.wheel(list)
		fireEvent.scroll(list)

		expect(onDismiss).not.toHaveBeenCalled()
	})

	it('listens only while active', () => {
		const { onDismiss, hook } = setup(false)
		fireEvent.touchMove(window)
		fireEvent.scroll(document)
		expect(onDismiss).not.toHaveBeenCalled()

		hook.rerender({ on: true })
		hook.rerender({ on: false })
		fireEvent.touchMove(window)
		fireEvent.scroll(document)
		expect(onDismiss).not.toHaveBeenCalled()
	})
})
