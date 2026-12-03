import { type RefObject, useEffect } from 'react'

/**
 * How recently a wheel turn or a touch drag must have happened for a scroll to
 * count as the user's. A finger dragging the page fires `touchmove` on every
 * frame it scrolls, so the window only has to bridge one frame and the
 * browser's dispatch order.
 */
const GESTURE_WINDOW_MS = 150

/**
 * Run `onDismiss` when the user scrolls the page, or any scroller other than
 * the popup itself, while `active`.
 *
 * @remarks
 * A portaled popup is `position: fixed` and follows its anchor on every
 * scroll, so it slides over sticky headers and out of the scroller it belongs
 * to. Closing is what a native `<select>` does.
 *
 * Only a scroll that follows a wheel turn or a touch drag counts. The browser
 * scrolls on its own too: iOS moves the page to keep a focused field above the
 * keyboard, on focus and on every keystroke. A plain `scroll` listener would
 * close a search box the moment it was focused. A scroll inside `popupRef` (its
 * option list) never dismisses, but a drag there that chains to the page
 * does, because it is the page that moves.
 */
export const useDismissOnScroll = (
	popupRef: RefObject<HTMLElement | null>,
	active: boolean,
	onDismiss: () => void
): void => {
	useEffect(() => {
		if (!active) return
		let gestureAt = Number.NEGATIVE_INFINITY
		const onGesture = () => {
			gestureAt = performance.now()
		}
		const onScroll = (event: Event) => {
			if (performance.now() - gestureAt > GESTURE_WINDOW_MS) return
			const target = event.target
			if (target instanceof Node && popupRef.current?.contains(target)) return
			onDismiss()
		}
		const gesture = { capture: true, passive: true }
		window.addEventListener('wheel', onGesture, gesture)
		window.addEventListener('touchmove', onGesture, gesture)
		// Capture: `scroll` does not bubble, and a nested scroller (a modal body,
		// a filter sheet) is the usual case.
		window.addEventListener('scroll', onScroll, true)
		return () => {
			window.removeEventListener('wheel', onGesture, gesture)
			window.removeEventListener('touchmove', onGesture, gesture)
			window.removeEventListener('scroll', onScroll, true)
		}
	}, [popupRef, active, onDismiss])
}
