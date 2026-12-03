import { Check, ChevronDown, Search } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useAnchoredPopup } from '../../../hooks/useAnchoredPopup'
import { useDismissOnScroll } from '../../../hooks/useDismissOnScroll'
import { useEscapeKey } from '../../../hooks/useEscapeKey'
import { useOutsideClick } from '../../../hooks/useOutsideClick'
import { type ColorTheme, getColorTheme } from '../../../theme/colorTheme'
import type { FilterOption } from '../../../types/filters'
import { cn } from '../../../utils/cn'
import { foldText } from '../../../utils/foldText'
import { PopupPortal } from '../../PopupPortal'
import { ScrollArea } from '../../ScrollArea'
import { fieldClass } from './shared'

export type FilterSelectProps = {
	value: string | undefined
	onChange: (value: string) => void
	options: FilterOption[]
	placeholder?: string
	searchable?: boolean
	emptyMessage?: string
	/** Open the dropdown on mount — for a popover host where this select is the whole point. */
	autoOpen?: boolean
	/**
	 * Render the menu in the page flow, under the trigger, instead of floating
	 * it — for a touch sheet. A floating menu is pinned to the screen, and when
	 * its search box summons the iOS keyboard, iOS scrolls that whole layer up
	 * and the search box goes off the top. In the flow, the box scrolls with
	 * the sheet like any other field there, which iOS keeps above the keyboard.
	 * The search box also waits for a tap rather than summoning the keyboard
	 * over the options the moment the menu opens.
	 */
	inline?: boolean
	colorTheme?: ColorTheme
}

export function FilterSelect({
	value,
	onChange,
	options,
	placeholder = 'Seleccionar…',
	searchable = true,
	emptyMessage = 'Sin opciones',
	autoOpen = false,
	inline = false,
	colorTheme = 'red',
}: FilterSelectProps) {
	const theme = getColorTheme(colorTheme)
	const [open, setOpen] = useState(false)
	const [query, setQuery] = useState('')
	const [highlighted, setHighlighted] = useState(-1)
	const ref = useRef<HTMLDivElement>(null)
	const popupRef = useRef<HTMLDivElement>(null)
	const triggerRef = useRef<HTMLButtonElement>(null)
	const searchRef = useRef<HTMLInputElement>(null)
	const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

	// Floating, the menu is portaled to document.body so the sidebar's scroll
	// area can't clip the options; the anchored box follows the trigger on
	// scroll/resize. An inline menu is a child of `ref` and needs no box.
	const position = useAnchoredPopup(ref, open && !inline, { width: 'anchor' })

	const close = useCallback(() => {
		setOpen(false)
		setQuery('')
		setHighlighted(-1)
	}, [])

	// A floating menu renders outside `ref` (portal), so a press inside it must
	// be recognised as "inside" before dismissing.
	const onOutside = useCallback(
		(e: MouseEvent) => {
			if (popupRef.current?.contains(e.target as Node)) return
			close()
		},
		[close]
	)
	useOutsideClick(ref, open, onOutside)
	useEscapeKey(open, close)

	// Scrolling the sidebar or the page away from an open menu closes it, as a
	// native select does, instead of letting the fixed menu ride over the
	// sheet's header. The query survives, so reopening shows the same matches;
	// the value is untouched. An inline menu scrolls with the sheet and cannot
	// drift, so it stays open: closing it would also race the scroll iOS makes
	// to lift a just-tapped search box above the keyboard.
	const dismissOnScroll = useCallback(() => setOpen(false), [])
	useDismissOnScroll(popupRef, open && !inline, dismissOnScroll)

	// Mount-only: `autoOpen` arms the first open, every later one stays user-driven.
	useEffect(() => {
		if (autoOpen) setOpen(true)
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	// Without a search box the keyboard handler lives on the trigger, so an
	// auto-opened dropdown would start with its arrow keys dead. The portal
	// mounts the search input only once the anchor is measured, a commit after
	// `open`, so the ref is still null then: hence `placed`. Never the box
	// itself, which changes on every scroll: iOS re-reveals an element focused
	// again, so each re-measure scrolled the sheet under a finger that was
	// typing, and the menu chased its trigger off the top of the screen.
	// `preventScroll` keeps the first focus from jumping the sidebar too.
	const placed = position !== null
	useEffect(() => {
		if (!open || inline || !placed) return
		if (searchable) searchRef.current?.focus({ preventScroll: true })
		else triggerRef.current?.focus({ preventScroll: true })
	}, [open, searchable, placed, inline])

	// An inline menu pushes the fields below it down; bring all of it into view
	// so every option is reachable without scrolling the sheet first.
	useEffect(() => {
		if (open && inline) popupRef.current?.scrollIntoView({ block: 'nearest' })
	}, [open, inline])

	const selected = options.find(o => o.value === value)
	const visible = query
		? options.filter(o => foldText(o.label).includes(foldText(query)))
		: options

	useEffect(() => {
		setHighlighted(-1)
	}, [open, visible.length])

	useEffect(() => {
		if (highlighted >= 0) {
			itemRefs.current[highlighted]?.scrollIntoView({ block: 'nearest' })
		}
	}, [highlighted])

	const choose = (v: string) => {
		onChange(v)
		close()
	}

	const onKeyDown = (e: React.KeyboardEvent) => {
		switch (e.key) {
			case 'ArrowDown':
				e.preventDefault()
				if (!open) {
					setOpen(true)
					if (visible.length > 0) setHighlighted(0)
				} else if (visible.length > 0) {
					setHighlighted(prev => (prev + 1 >= visible.length ? 0 : prev + 1))
				}
				break
			case 'ArrowUp':
				e.preventDefault()
				if (open && visible.length > 0) {
					setHighlighted(prev => (prev - 1 < 0 ? visible.length - 1 : prev - 1))
				}
				break
			case 'Enter':
				e.preventDefault()
				if (open && highlighted >= 0 && highlighted < visible.length) {
					choose(visible[highlighted]!.value)
				} else if (!open) {
					setOpen(true)
				}
				break
			case 'Escape':
				e.preventDefault()
				close()
				break
			case 'Tab':
				if (open) setOpen(false)
				break
		}
	}

	const menu = (
		<div className='flex max-h-full flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800'>
			{searchable && (
				<div className='relative shrink-0 border-b border-gray-100 p-2 dark:border-gray-700'>
					<Search className='absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500' />
					<input
						ref={searchRef}
						value={query}
						onChange={e => setQuery(e.target.value)}
						onKeyDown={onKeyDown}
						placeholder='Buscar…'
						autoComplete='off'
						className='w-full rounded-md border border-gray-200 py-1.5 pr-3 pl-8 text-sm focus:outline-none dark:border-gray-700'
					/>
				</div>
			)}
			<ScrollArea className='max-h-56 py-1' wrapperClassName='flex-1'>
				{value && (
					<button
						type='button'
						onClick={() => choose('')}
						className='block w-full cursor-pointer px-3 py-2 text-left text-sm text-gray-400 hover:bg-gray-50 dark:text-gray-500 dark:hover:bg-gray-700'
					>
						Limpiar selección
					</button>
				)}
				{visible.length === 0 ? (
					<div className='px-3 py-2 text-sm text-gray-400 dark:text-gray-500'>
						{emptyMessage}
					</div>
				) : (
					visible.map((o, index) => (
						<button
							key={o.value}
							ref={el => {
								itemRefs.current[index] = el
							}}
							type='button'
							onClick={() => choose(o.value)}
							className={cn(
								'flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm',
								o.value === value
									? 'font-medium text-gray-900 dark:text-gray-100'
									: 'text-gray-700 dark:text-gray-300',
								index === highlighted
									? 'bg-gray-100 dark:bg-gray-700'
									: 'hover:bg-gray-50 dark:hover:bg-gray-700'
							)}
						>
							{o.label}
							{o.value === value && (
								<Check className='h-4 w-4 text-gray-500 dark:text-gray-400' />
							)}
						</button>
					))
				)}
			</ScrollArea>
		</div>
	)

	return (
		<div className='relative' ref={ref}>
			<button
				ref={triggerRef}
				type='button'
				role='combobox'
				aria-expanded={open}
				onClick={() => setOpen(o => !o)}
				onKeyDown={onKeyDown}
				className={cn(
					fieldClass(theme),
					'flex cursor-pointer items-center justify-between text-left',
					open && 'border-gray-300 dark:border-gray-600'
				)}
			>
				<span
					className={
						selected
							? 'text-gray-900 dark:text-gray-100'
							: 'text-gray-400 dark:text-gray-500'
					}
				>
					{selected?.label ?? placeholder}
				</span>
				<ChevronDown
					className={cn(
						'h-4 w-4 shrink-0 text-gray-400 transition-transform dark:text-gray-500',
						open && 'rotate-180'
					)}
				/>
			</button>

			{open &&
				(inline ? (
					<div ref={popupRef} className='mt-1'>
						{menu}
					</div>
				) : (
					<PopupPortal position={position} popupRef={popupRef}>
						{menu}
					</PopupPortal>
				))}
		</div>
	)
}
