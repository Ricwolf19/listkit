import { type ReactNode, type RefObject, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import type { AnchoredPosition } from '../hooks/useAnchoredPopup'
import { cn } from '../utils/cn'

/**
 * The last native press React routed through each popup's subtree, keyed by
 * the popup's ref. React bubbles synthetic events along the component tree,
 * so a press inside another library's portal (a UI kit's select opened
 * from inside this popup) still passes through here — while the DOM, which
 * the outside-click listener reads, says it landed somewhere else entirely.
 */
const pressesInside = new WeakMap<
	RefObject<HTMLDivElement | null>,
	MouseEvent
>()

/**
 * Whether `event` is a press that started inside the popup behind `popupRef`,
 * including inside any portal a descendant opened. Checked before dismissing.
 */
export const wasPressedInside = (
	popupRef: RefObject<HTMLDivElement | null>,
	event: MouseEvent
): boolean => pressesInside.get(popupRef) === event

/** Props for {@link PopupPortal}. */
export type PopupPortalProps = {
	position: AnchoredPosition | null
	/** Attached so an outside-click check can treat the popup as "inside". */
	popupRef?: RefObject<HTMLDivElement | null>
	className?: string
	children: ReactNode
}

/**
 * Renders a popup into `document.body`, fixed at the box from
 * {@link useAnchoredPopup}, so no ancestor's `overflow` can clip it.
 *
 * @remarks
 * Sits above the overlay tier (`z-100`: modal, filter sidebar, options sheet)
 * on purpose: a
 * select opened inside either must paint over its panel. Returns `null` on the
 * server and until the position has been measured, so the first paint never
 * lands in the wrong place.
 */
export const PopupPortal = ({
	position,
	popupRef,
	className,
	children,
}: PopupPortalProps) => {
	const [mounted, setMounted] = useState(false)

	useEffect(() => setMounted(true), [])

	if (!mounted || !position) return null

	const { above: _above, maxHeight, maxWidth, ...box } = position

	return createPortal(
		// `data-lk-popup` lets an outside-click owner recognise presses inside a
		// NESTED popup: a select opened within a quick-filter popover portals its
		// menu here as a SIBLING of the popover, so a plain containment check
		// reads choosing an option as "outside" and closes — unmounting the menu
		// before its click can land.
		<div
			ref={popupRef}
			data-lk-popup=''
			className={cn('fixed z-110', className)}
			style={{ ...box, maxHeight, maxWidth }}
			// Capture phase: React runs it from the portal container's listener,
			// before the event reaches the `document` listener that dismisses.
			onMouseDownCapture={
				popupRef
					? event => pressesInside.set(popupRef, event.nativeEvent)
					: undefined
			}
		>
			{children}
		</div>,
		document.body
	)
}
