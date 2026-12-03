import {
	FileDown,
	Loader2,
	RotateCcw,
	Save,
	Settings,
	Table2,
} from 'lucide-react'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useLabels } from '../context/ListKitContext'
import type { ShortcutId } from '../hooks/shortcutRegistry'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { useIsNarrow } from '../hooks/useIsNarrow'
import { useOutsideClick } from '../hooks/useOutsideClick'
import { type ColorTheme, getColorTheme } from '../theme/colorTheme'
import type { Density } from '../types/list'
import { cn } from '../utils/cn'
import { Checkbox } from './Checkbox'
import { ColumnManagerPanel, type ColumnManagerProps } from './ColumnManager'
import { ScrollArea } from './ScrollArea'
import { ShortcutKeys } from './ShortcutKeys'

/** Props for {@link TableOptionsMenu}. */
export type TableOptionsMenuProps = {
	/** Density segmented control. Omit to hide the section. */
	density?: { value: Density; onChange: (density: Density) => void }
	/** Export actions. Omit to hide the section. */
	exportControl?: {
		onExportPage: () => void
		onExportAll?: () => void
		/** Open the export configuration dialog; replaces the direct actions. */
		onConfigure?: () => void
		exporting?: boolean
	}
	/** Column manager. Omit to hide the section. */
	columns?: ColumnManagerProps
	/** Show/hide the quick-filter bar. Omit when the list declares no quick filters. */
	quickFilters?: { visible: boolean; onToggle: (visible: boolean) => void }
	/** Save or reset the user's filters. Omit when no filter storage is active. */
	savedFilters?: {
		/** The applied filters or sort differ from what the list opens with. */
		dirty: boolean
		/** There is something to reset: a saved entry, or filters off their defaults. */
		canReset: boolean
		onSave: () => void
		onReset: () => void
	}
	colorTheme?: ColorTheme
}

function Section({
	title,
	shortcut,
	children,
}: {
	title: string
	/** Shown beside the heading, so the control teaches its own key. */
	shortcut?: ShortcutId
	children: ReactNode
}) {
	return (
		<div className='px-1 py-1.5'>
			<div className='flex items-center justify-between gap-2 px-1 pb-1.5'>
				<p className='text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400'>
					{title}
				</p>
				{shortcut && <ShortcutKeys id={shortcut} />}
			</div>
			{children}
		</div>
	)
}

/**
 * One toolbar button that folds the list's secondary controls — density,
 * export, the column manager, saved filters — into a single popover, so
 * enabling several features never floods the toolbar. Only the sections you
 * pass are shown, and the essentials (view toggle, result count) stay in the
 * toolbar itself.
 */
export function TableOptionsMenu({
	density,
	exportControl,
	columns,
	quickFilters,
	savedFilters,
	colorTheme = 'red',
}: TableOptionsMenuProps) {
	const labels = useLabels()
	const theme = getColorTheme(colorTheme)
	const [open, setOpen] = useState(false)
	const ref = useRef<HTMLDivElement>(null)
	const sheetRef = useRef<HTMLDivElement>(null)
	const isNarrow = useIsNarrow()

	const close = useCallback(() => setOpen(false), [])
	// The phone sheet is portaled out of `ref`, so a press inside it would
	// otherwise read as outside and close it before the tap lands.
	const onOutside = useCallback(
		(event: MouseEvent) => {
			if (sheetRef.current?.contains(event.target as Node)) return
			close()
		},
		[close]
	)
	useOutsideClick(ref, open, onOutside)
	useEscapeKey(open, close)

	if (!density && !exportControl && !columns && !quickFilters && !savedFilters)
		return null

	const exporting = exportControl?.exporting ?? false
	const menuItem =
		'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-gray-700 dark:text-gray-300 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50'

	const overlay = (
		<>
			{/* Mobile backdrop — the menu becomes a bottom sheet on small screens
			    so it never opens off the edge of the viewport. */}
			<button
				type='button'
				aria-hidden='true'
				tabIndex={-1}
				onClick={() => setOpen(false)}
				className='fixed inset-0 z-100 bg-black/30 sm:hidden'
			/>
			<div
				ref={sheetRef}
				role='menu'
				className={cn(
					// Above its own scrim (`z-100`) on mobile, still under
					// PopupPortal's `z-110` so a select opened inside wins. On
					// desktop the scrim is hidden and this is a plain dropdown.
					'z-101 border-gray-200 bg-white shadow-xl sm:z-50 dark:border-gray-700 dark:bg-gray-800',
					// Mobile: bottom sheet (full width, safe-area aware).
					'fixed inset-x-0 bottom-0 rounded-t-2xl border-t p-2 pb-[max(env(safe-area-inset-bottom),1rem)]',
					// Desktop: dropdown anchored to the button.
					'sm:absolute sm:inset-x-auto sm:right-0 sm:bottom-auto sm:mt-2 sm:w-72 sm:rounded-xl sm:border sm:p-1'
				)}
			>
				{/* Bottom-sheet affordance + title (mobile only). */}
				<div className='sm:hidden'>
					<div className='mx-auto mb-2 h-1 w-9 rounded-full bg-gray-300' />
					<p className='px-2 pb-2 text-sm font-semibold text-gray-900 dark:text-gray-100'>
						{labels.options}
					</p>
				</div>

				<ScrollArea className='max-h-[70vh] sm:max-h-[70vh]'>
					<div className='divide-y divide-gray-100 dark:divide-gray-700'>
						{quickFilters && (
							<Section title={labels.quickFilters}>
								<label className={cn(menuItem, 'justify-between')}>
									<span>{labels.showQuickFilters}</span>
									<Checkbox
										checked={quickFilters.visible}
										onChange={quickFilters.onToggle}
										colorTheme={colorTheme}
										aria-label={labels.showQuickFilters}
									/>
								</label>
							</Section>
						)}

						{savedFilters && (
							<Section title={labels.savedFilters}>
								<button
									type='button'
									className={menuItem}
									disabled={!savedFilters.dirty}
									onClick={savedFilters.onSave}
									title={savedFilters.dirty ? labels.unsavedFilters : undefined}
								>
									<Save className={cn('h-4 w-4', theme.accentText)} />
									{labels.saveFilters}
									{savedFilters.dirty && (
										<span
											aria-hidden='true'
											className={cn(
												'ml-auto h-2 w-2 shrink-0 rounded-full',
												theme.primaryBg
											)}
										/>
									)}
								</button>
								<button
									type='button'
									className={menuItem}
									disabled={!savedFilters.canReset}
									onClick={savedFilters.onReset}
								>
									<RotateCcw className={cn('h-4 w-4', theme.accentText)} />
									{labels.resetFilters}
								</button>
							</Section>
						)}

						{density && (
							<Section title={labels.density} shortcut='toggleDensity'>
								<div className='flex rounded-lg border border-gray-200 p-0.5 dark:border-gray-700'>
									{(['comfortable', 'compact'] as Density[]).map(d => (
										<button
											key={d}
											type='button'
											onClick={() => density.onChange(d)}
											className={cn(
												'flex-1 cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
												density.value === d
													? cn(theme.primaryBg, theme.primaryText)
													: 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
											)}
										>
											{d === 'comfortable'
												? labels.densityComfortable
												: labels.densityCompact}
										</button>
									))}
								</div>
							</Section>
						)}

						{exportControl?.onConfigure && (
							<Section title={labels.exportData}>
								<button
									type='button'
									className={menuItem}
									disabled={exporting}
									onClick={() => {
										setOpen(false)
										exportControl.onConfigure!()
									}}
								>
									{exporting ? (
										<Loader2 className='h-4 w-4 animate-spin text-gray-400 dark:text-gray-500' />
									) : (
										<FileDown className={cn('h-4 w-4', theme.accentText)} />
									)}
									{labels.exportConfigure}
								</button>
							</Section>
						)}

						{exportControl && !exportControl.onConfigure && (
							<Section title={labels.exportData}>
								<button
									type='button'
									className={menuItem}
									disabled={exporting}
									onClick={() => {
										setOpen(false)
										exportControl.onExportPage()
									}}
								>
									<Table2 className={cn('h-4 w-4', theme.accentText)} />
									{labels.exportCurrentPage}
								</button>
								{exportControl.onExportAll && (
									<button
										type='button'
										className={menuItem}
										disabled={exporting}
										onClick={() => {
											setOpen(false)
											exportControl.onExportAll!()
										}}
									>
										{exporting ? (
											<Loader2 className='h-4 w-4 animate-spin text-gray-400 dark:text-gray-500' />
										) : (
											<FileDown className={cn('h-4 w-4', theme.accentText)} />
										)}
										{labels.exportAll}
									</button>
								)}
							</Section>
						)}

						{columns && (
							// The panel renders its own "Columns / Reset" header, so it
							// acts as this section's heading — no extra <Section> title.
							<div className='px-1 py-1.5'>
								<ColumnManagerPanel {...columns} colorTheme={colorTheme} />
							</div>
						)}
					</div>
				</ScrollArea>
			</div>
		</>
	)

	return (
		<div className='relative' ref={ref}>
			<button
				type='button'
				onClick={() => setOpen(o => !o)}
				title={labels.options}
				aria-label={labels.options}
				aria-expanded={open}
				className={cn(
					'flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 transition-colors',
					open
						? 'border-gray-300 bg-gray-100 text-gray-900 dark:border-gray-500 dark:bg-gray-700 dark:text-gray-100'
						: 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
				)}
			>
				<Settings className='h-4 w-4' />
				<span className='hidden text-sm font-medium sm:inline'>
					{labels.options}
				</span>
			</button>

			{open &&
				(isNarrow
					? // On a phone the sheet goes to `body`: rendered inline it shares
						// every stacking context above the toolbar, so any ancestor with a
						// transform, filter or z-index can lay an app header over its scrim.
						createPortal(overlay, document.body)
					: overlay)}
		</div>
	)
}
