import {
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react'

/** How long a finger rests on a header before it picks the column up. */
const LONG_PRESS_MS = 400

/** Movement that reads as a scroll, not as a finger resting to pick up. */
const MOVE_TOLERANCE_PX = 8

/**
 * How long after a drop its click is swallowed. A window, not a one-shot flag:
 * a drop that lands on another header fires no click at all, and a flag left
 * armed would eat the next real tap.
 */
const SWALLOW_CLICK_MS = 500

type Press = {
	key: string
	pointerId: number
	startX: number
	startY: number
	timer: ReturnType<typeof setTimeout>
	active: boolean
	over: string | null
	cleanup: () => void
}

/** The header key under a viewport point, if it is one of the table's. */
const headerKeyAt = (x: number, y: number): string | null =>
	document.elementFromPoint(x, y)?.closest<HTMLElement>('th[data-col]')?.dataset
		.col ?? null

/**
 * Touch-and-hold column reordering for the table header.
 *
 * @remarks
 * Native HTML5 drag, which the header uses under a mouse, barely exists on
 * touch — and where it does, the long-press turns into a drag lift that
 * cancels any pointer gesture already running. So a touch device gets its own
 * path: hold a header for {@link LONG_PRESS_MS} to pick it up, slide over
 * another, lift to drop.
 *
 * The hold is what keeps scrolling intact: a finger that moves before the
 * timer fires is a scroll, and the press is dropped. Once the column is picked
 * up, `touchmove` is prevented so the table stops panning under the drag — the
 * browser would otherwise take the gesture and end it with `pointercancel`.
 * The tap that ends a drag is swallowed, so dropping a column never also sorts
 * it.
 */
export function useTouchColumnReorder(
	enabled: boolean,
	onReorder: ((fromKey: string, toKey: string) => void) | undefined
) {
	const [dragKey, setDragKey] = useState<string | null>(null)
	const [overKey, setOverKey] = useState<string | null>(null)
	const pressRef = useRef<Press | null>(null)
	const swallowClickUntilRef = useRef(0)

	const end = useCallback(() => {
		pressRef.current?.cleanup()
		pressRef.current = null
		setDragKey(null)
		setOverKey(null)
	}, [])

	useEffect(() => end, [end])

	const onPointerDown = useCallback(
		(event: ReactPointerEvent, key: string) => {
			if (!enabled || event.pointerType === 'mouse') return
			end()

			const blockScroll = (e: TouchEvent) => {
				if (pressRef.current?.active) e.preventDefault()
			}
			const onMove = (e: PointerEvent) => {
				const press = pressRef.current
				if (!press || e.pointerId !== press.pointerId) return
				if (!press.active) {
					const moved = Math.hypot(
						e.clientX - press.startX,
						e.clientY - press.startY
					)
					if (moved > MOVE_TOLERANCE_PX) end()
					return
				}
				const over = headerKeyAt(e.clientX, e.clientY)
				if (over !== press.over) {
					press.over = over
					setOverKey(over)
				}
			}
			const onUp = (e: PointerEvent) => {
				const press = pressRef.current
				if (!press || e.pointerId !== press.pointerId) return
				if (press.active) {
					swallowClickUntilRef.current = Date.now() + SWALLOW_CLICK_MS
					if (press.over && press.over !== press.key) {
						onReorder?.(press.key, press.over)
					}
				}
				end()
			}

			const cleanup = () => {
				clearTimeout(timer)
				document.removeEventListener('pointermove', onMove)
				document.removeEventListener('pointerup', onUp)
				document.removeEventListener('pointercancel', end)
				document.removeEventListener('touchmove', blockScroll)
			}

			const timer = setTimeout(() => {
				const press = pressRef.current
				if (!press) return
				press.active = true
				press.over = press.key
				setDragKey(press.key)
				setOverKey(press.key)
				navigator.vibrate?.(10)
			}, LONG_PRESS_MS)

			pressRef.current = {
				key,
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				timer,
				active: false,
				over: null,
				cleanup,
			}
			document.addEventListener('pointermove', onMove)
			document.addEventListener('pointerup', onUp)
			document.addEventListener('pointercancel', end)
			// Non-passive, or `preventDefault` is ignored and the table scrolls.
			document.addEventListener('touchmove', blockScroll, { passive: false })
		},
		[enabled, end, onReorder]
	)

	/** Swallows the click that ends a drag, so a drop never also sorts. */
	const onClickCapture = useCallback((event: ReactMouseEvent) => {
		if (Date.now() > swallowClickUntilRef.current) return
		swallowClickUntilRef.current = 0
		event.preventDefault()
		event.stopPropagation()
	}, [])

	/** A long-press is ours: no callout or context menu over the header. */
	const onContextMenu = useCallback(
		(event: ReactMouseEvent) => {
			if (enabled) event.preventDefault()
		},
		[enabled]
	)

	return { dragKey, overKey, onPointerDown, onClickCapture, onContextMenu }
}
