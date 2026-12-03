import {
	ChevronDown,
	Download,
	Loader2,
	SlidersHorizontal,
	X,
} from 'lucide-react'
import { useState } from 'react'

import { useLabels } from '../context/ListKitContext'
import { LIST_MENU_GROUP, useExclusiveMenu } from '../hooks/useExclusiveMenu'
import { useMenuNavigation } from '../hooks/useMenuNavigation'
import { usePopover } from '../hooks/usePopover'
import { type ColorTheme, getColorTheme } from '../theme/colorTheme'
import type {
	BulkAction,
	BulkActionItem,
	SelectionActionHelpers,
} from '../types/config'
import type { ListQuery } from '../types/data'
import { cn } from '../utils/cn'
import { Button } from './Button'
import { PopupPortal } from './PopupPortal'

/** Props for {@link SelectionBar}. */
export type SelectionBarProps<T> = {
	/** Number of selected rows (resolved — total minus exclusions in all-matching). */
	count: number
	/** The selected rows, passed to bulk actions and export. */
	selected: T[]
	/** Keys of the selected rows, passed to bulk actions as a helper. */
	selectedKeys: (string | number)[]
	/** Rows the user unticked after escalating to all-matching. */
	excludedKeys: (string | number)[]
	/** The query the selection is relative to, handed to bulk actions. */
	query: ListQuery
	/** Bulk actions to render. */
	actions?: BulkAction<T>[]
	/** Clear the selection. */
	onClear: () => void
	/**
	 * Write the file immediately with the columns on screen — the one-click
	 * path for "I just want these rows".
	 */
	onExportSelected?: () => void
	/**
	 * Open the export dialog scoped to the selection, to choose fields and their
	 * order before generating.
	 */
	onConfigureExport?: () => void
	/**
	 * Offer "select all N matching results" — shown while the selection is
	 * explicit and more rows match than are picked. Omit to hide.
	 */
	onSelectAllMatching?: () => void
	/** Total matching rows, for the select-all-matching wording. */
	totalCount?: number
	/** True while the selection is the virtual "all matching" one. */
	allMatching?: boolean
	colorTheme?: ColorTheme
}

/** A bar control's flex sizing: a full-width row on mobile, natural width inline. */
const FLEX_ITEM = 'grow basis-40 sm:grow-0 sm:basis-auto'

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
	typeof (value as PromiseLike<unknown> | undefined)?.then === 'function'

/**
 * One bulk action: a button, or a button opening its `items`.
 *
 * Busy while the promise a handler returned is pending — the spinner takes the
 * icon's place and the control refuses a second click, so a slow round trip
 * neither reads as "nothing happened" nor runs twice. A `disabled` reason
 * rides a wrapper's tooltip: a disabled button takes no pointer events of its
 * own, so its title would never show.
 */
function BulkActionControl<T>({
	action,
	selected,
	helpers,
	colorTheme,
}: {
	action: BulkAction<T>
	selected: T[]
	helpers: SelectionActionHelpers
	colorTheme: ColorTheme
}) {
	const theme = getColorTheme(colorTheme)
	const [busy, setBusy] = useState(false)
	const { open, toggle, close, anchorRef, popupRef, position } =
		usePopover<HTMLButtonElement>({ width: 'auto', minWidth: 200 })
	useExclusiveMenu(LIST_MENU_GROUP, close, open)
	useMenuNavigation(popupRef, open)

	const run = (handler: BulkActionItem<T>['onClick']) => {
		const result = handler(selected, helpers)
		if (!isThenable(result)) return
		setBusy(true)
		// `finally`, not `catch`: a rejection stays the consumer's to handle.
		void Promise.resolve(result).finally(() => setBusy(false))
	}

	const reason = action.disabled?.(selected, helpers) || undefined
	const icon = busy ? <Loader2 className='h-4 w-4 animate-spin' /> : action.icon
	const className = cn('whitespace-nowrap', reason ? 'w-full' : FLEX_ITEM)

	const button = action.items ? (
		<Button
			ref={anchorRef}
			variant={action.variant ?? 'outline'}
			size='sm'
			disabled={!!reason || busy}
			aria-haspopup='menu'
			aria-expanded={open}
			aria-busy={busy || undefined}
			onClick={toggle}
			className={className}
		>
			{icon}
			{action.label}
			<ChevronDown
				aria-hidden='true'
				className={cn(
					'h-4 w-4 transition-transform duration-150 ease-out motion-reduce:transition-none',
					open && 'rotate-180'
				)}
			/>
		</Button>
	) : (
		<Button
			variant={action.variant ?? 'outline'}
			size='sm'
			disabled={!!reason || busy}
			aria-busy={busy || undefined}
			onClick={() => run(action.onClick)}
			className={className}
		>
			{icon}
			{action.label}
		</Button>
	)

	return (
		<>
			{reason ? (
				<span title={reason} className={cn('inline-flex', FLEX_ITEM)}>
					{button}
				</span>
			) : (
				button
			)}
			{open && action.items && (
				<PopupPortal position={position} popupRef={popupRef}>
					<div
						role='menu'
						aria-label={action.label}
						className='min-w-44 overflow-hidden rounded-xl border border-gray-200 bg-white p-1 shadow-xl dark:border-gray-700 dark:bg-gray-800'
					>
						{action.items.map((item, i) => {
							const itemReason = item.disabled?.(selected, helpers) || undefined
							return (
								<button
									key={i}
									type='button'
									role='menuitem'
									disabled={!!itemReason}
									title={itemReason}
									onClick={() => {
										close()
										run(item.onClick)
									}}
									className={cn(
										'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-gray-700 transition-colors hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-700',
										itemReason &&
											'cursor-not-allowed opacity-40 hover:bg-transparent'
									)}
								>
									{item.icon && (
										<span className={cn('shrink-0', theme.accentText)}>
											{item.icon}
										</span>
									)}
									{item.label}
								</button>
							)
						})}
					</div>
				</PopupPortal>
			)}
		</>
	)
}

/**
 * Minimalist bar shown above the list when rows are selected: a count, a clear
 * control, optional "export selected", and the configured bulk actions. Neutral
 * and compact so it never crowds the toolbar; every label is translatable. Bulk
 * actions receive the selected rows plus the selection helpers — including
 * `mode`, so an action can tell a page of picks from a virtual "all matching"
 * selection it must resolve server-side.
 *
 * @typeParam T - The row type.
 */
export function SelectionBar<T>({
	count,
	selected,
	selectedKeys,
	excludedKeys,
	query,
	actions = [],
	onClear,
	onExportSelected,
	onConfigureExport,
	onSelectAllMatching,
	totalCount = 0,
	allMatching = false,
	colorTheme = 'red',
}: SelectionBarProps<T>) {
	const labels = useLabels()
	const theme = getColorTheme(colorTheme)
	if (count === 0) return null

	const helpers: SelectionActionHelpers = {
		selectedKeys,
		mode: allMatching ? 'all-matching' : 'explicit',
		excludedKeys,
		query,
		clear: onClear,
	}

	return (
		<div className='mt-2 mb-3 flex flex-col gap-2.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:py-2 dark:border-gray-800 dark:bg-gray-900'>
			{/* Count + clear: a self-contained row on mobile (count left, clear right). */}
			<div className='flex items-center justify-between gap-3 sm:justify-start'>
				<span className='flex items-center gap-2.5'>
					<span
						className={cn('h-2 w-2 shrink-0 rounded-full', theme.primaryBg)}
						aria-hidden='true'
					/>
					<span className='text-sm font-semibold text-gray-800 tabular-nums dark:text-gray-200'>
						{labels.selected(count)}
					</span>
					{allMatching && (
						<span className='hidden text-xs text-gray-500 sm:inline dark:text-gray-400'>
							{labels.allMatchingSelected}
						</span>
					)}
					{!allMatching && onSelectAllMatching && totalCount > count && (
						<button
							type='button'
							onClick={onSelectAllMatching}
							className={cn(
								'cursor-pointer text-xs font-semibold hover:underline',
								theme.accentText
							)}
						>
							{labels.selectAllMatching(totalCount)}
						</button>
					)}
				</span>
				<button
					type='button'
					onClick={onClear}
					className='inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200'
				>
					<X className='h-3.5 w-3.5' />
					{labels.clearSelection}
				</button>
			</div>

			{/* Actions: grow to fill the row on mobile (so they don't wrap raggedly),
			    natural width inline on desktop. */}
			<div className='flex flex-wrap items-center gap-2'>
				{/* Two paths on purpose: the common case is one click with what's on
				    screen, and the deliberate case opens the dialog. Making the fast
				    path go through a dialog taxes every routine export. */}
				{onExportSelected && (
					<Button
						variant='outline'
						size='sm'
						onClick={onExportSelected}
						className={cn('whitespace-nowrap', FLEX_ITEM)}
					>
						<Download className='h-4 w-4' />
						{labels.exportSelected}
					</Button>
				)}
				{onConfigureExport && (
					<Button
						variant='outline'
						size='sm'
						onClick={onConfigureExport}
						className={cn('whitespace-nowrap', FLEX_ITEM)}
					>
						<SlidersHorizontal className='h-4 w-4' />
						{labels.exportSelectedConfigure}
					</Button>
				)}
				{actions.map((action, i) => (
					<BulkActionControl<T>
						key={i}
						action={action}
						selected={selected}
						helpers={helpers}
						colorTheme={colorTheme}
					/>
				))}
			</div>
		</div>
	)
}
