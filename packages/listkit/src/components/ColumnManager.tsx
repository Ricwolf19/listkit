import { ChevronDown, ChevronUp, Columns3, GripVertical } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'

import { useLabels } from '../context/ListKitContext'
import { useCanHover } from '../hooks/useCanHover'
import type { ColumnPrefItem } from '../hooks/useColumnPrefs'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { useOutsideClick } from '../hooks/useOutsideClick'
import { type ColorTheme, getColorTheme } from '../theme/colorTheme'
import { cn } from '../utils/cn'
import { Checkbox } from './Checkbox'
import { ScrollArea } from './ScrollArea'

/** Props for {@link ColumnManagerPanel} and {@link ColumnManager}. */
export type ColumnManagerProps = {
	/** Columns in current order with their visibility. */
	items: ColumnPrefItem[]
	/** Toggle a column's visibility. */
	onToggle: (key: string) => void
	/** Move a column up (`-1`) or down (`1`). */
	onMove: (key: string, dir: -1 | 1) => void
	/** Reorder a column from one index to another (drag-and-drop). */
	onReorder: (fromIndex: number, toIndex: number) => void
	/** Restore the configured columns/order. */
	onReset: () => void
	colorTheme?: ColorTheme
}

/**
 * The column-manager body: hide/show checkboxes plus drag (or arrow) reordering.
 * Rendered inside {@link ColumnManager}'s popover and the consolidated table
 * options menu, so the same UI works standalone or embedded.
 */
export function ColumnManagerPanel({
	items,
	onToggle,
	onMove,
	onReorder,
	onReset,
	colorTheme = 'red',
}: ColumnManagerProps) {
	const labels = useLabels()
	const theme = getColorTheme(colorTheme)
	const [dragIndex, setDragIndex] = useState<number | null>(null)
	const [overIndex, setOverIndex] = useState<number | null>(null)
	// Native drag-and-drop barely works on touch; there the arrows are the way
	// to reorder, so they get a finger-sized target instead.
	const canDrag = useCanHover()

	const endDrag = () => {
		setDragIndex(null)
		setOverIndex(null)
	}

	const arrow = cn(
		'flex items-center justify-center rounded text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300 disabled:cursor-not-allowed disabled:opacity-30',
		canDrag ? 'h-6 w-6' : 'h-9 w-9'
	)

	return (
		<div>
			<div className='flex items-center justify-between px-2 py-1'>
				<span className='text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
					{labels.columns}
				</span>
				<button
					type='button'
					onClick={onReset}
					className={cn(
						'cursor-pointer text-xs font-semibold hover:underline',
						theme.accentText
					)}
				>
					{labels.resetColumns}
				</button>
			</div>
			<ScrollArea className='max-h-72' wrapperClassName='mt-1'>
				<ul>
					{items.map((item, index) => {
						const isDropTarget =
							dragIndex !== null && overIndex === index && dragIndex !== index
						return (
							<li
								key={item.key}
								draggable={canDrag || undefined}
								onDragStart={canDrag ? () => setDragIndex(index) : undefined}
								onDragEnter={canDrag ? () => setOverIndex(index) : undefined}
								onDragOver={canDrag ? e => e.preventDefault() : undefined}
								onDrop={
									canDrag
										? () => {
												if (dragIndex !== null) onReorder(dragIndex, index)
												endDrag()
											}
										: undefined
								}
								onDragEnd={canDrag ? endDrag : undefined}
								className={cn(
									'relative flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700',
									dragIndex === index && 'opacity-40'
								)}
							>
								{isDropTarget && (
									<span
										className={cn(
											'absolute inset-x-2 -top-px h-0.5 rounded-full',
											theme.primaryBg
										)}
									/>
								)}
								{canDrag && (
									<GripVertical className='h-4 w-4 shrink-0 cursor-grab text-gray-300 active:cursor-grabbing dark:text-gray-600' />
								)}
								<Checkbox
									checked={item.visible}
									onChange={() => onToggle(item.key)}
									colorTheme={colorTheme}
									aria-label={item.label}
								/>
								<span className='min-w-0 flex-1 truncate text-sm text-gray-700 dark:text-gray-300'>
									{item.label}
								</span>
								<button
									type='button'
									onClick={() => onMove(item.key, -1)}
									disabled={index === 0}
									className={arrow}
									aria-label={`${item.label} ↑`}
								>
									<ChevronUp className='h-4 w-4' />
								</button>
								<button
									type='button'
									onClick={() => onMove(item.key, 1)}
									disabled={index === items.length - 1}
									className={arrow}
									aria-label={`${item.label} ↓`}
								>
									<ChevronDown className='h-4 w-4' />
								</button>
							</li>
						)
					})}
				</ul>
			</ScrollArea>
		</div>
	)
}

/**
 * Standalone dropdown that hides/shows and reorders table columns — drag the
 * rows (or use the arrows). Pairs with {@link useColumnPrefs} (which persists the
 * choices). `<ListView>` now folds this into a single options menu, but the
 * standalone button stays exported for custom toolbars.
 */
export function ColumnManager(props: ColumnManagerProps) {
	const labels = useLabels()
	const [open, setOpen] = useState(false)
	const ref = useRef<HTMLDivElement>(null)

	const close = useCallback(() => setOpen(false), [])
	useOutsideClick(ref, open, close)
	useEscapeKey(open, close)

	return (
		<div className='relative' ref={ref}>
			<button
				type='button'
				onClick={() => setOpen(o => !o)}
				title={labels.columns}
				aria-label={labels.columns}
				aria-expanded={open}
				className='flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
			>
				<Columns3 className='h-4 w-4' />
			</button>

			{open && (
				<div className='absolute right-0 z-40 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-700 dark:bg-gray-800'>
					<ColumnManagerPanel {...props} />
				</div>
			)}
		</div>
	)
}
