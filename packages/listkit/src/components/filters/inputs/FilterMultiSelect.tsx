import { Check, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { useLabels } from '../../../context/ListKitContext'
import { type ColorTheme, getColorTheme } from '../../../theme/colorTheme'
import type {
	FilterOption,
	MultiSelectFilterValue,
} from '../../../types/filters'
import { cn } from '../../../utils/cn'
import { foldText } from '../../../utils/foldText'

export type FilterMultiSelectProps = {
	value: MultiSelectFilterValue | undefined
	onChange: (value: MultiSelectFilterValue) => void
	options: FilterOption[]
	/**
	 * Show a search box above the options. The quick-filter popover turns it
	 * on; the sidebar already has its own filter search and leaves it off.
	 */
	searchable?: boolean
	/** Focus the search box on mount (only with `searchable`). */
	autoFocus?: boolean
	colorTheme?: ColorTheme
}

/**
 * A checklist of options in one scrolling column, the options that were
 * selected when it opened listed first.
 *
 * @remarks
 * The order is taken once, on mount: re-sorting on every toggle would move the
 * option out from under the pointer as it is checked. The column scrolls past
 * a fixed height so a long catalog (states, accountants) neither stretches the
 * filter panel nor splits into two columns that read out of order. The search
 * only hides rows: a checked option it filters out stays checked.
 */
export function FilterMultiSelect({
	value,
	onChange,
	options,
	searchable = false,
	autoFocus = false,
	colorTheme = 'red',
}: FilterMultiSelectProps) {
	const labels = useLabels()
	const theme = getColorTheme(colorTheme)
	const selected = value ?? []
	const [selectedOnOpen] = useState(() => new Set(selected))
	const [query, setQuery] = useState('')
	const searchRef = useRef<HTMLInputElement>(null)
	const ordered = useMemo(
		() =>
			selectedOnOpen.size === 0
				? options
				: [
						...options.filter(o => selectedOnOpen.has(o.value)),
						...options.filter(o => !selectedOnOpen.has(o.value)),
					],
		[options, selectedOnOpen]
	)
	const visible = useMemo(() => {
		const needle = foldText(query.trim())
		return needle
			? ordered.filter(o => foldText(o.label).includes(needle))
			: ordered
	}, [ordered, query])

	// An effect, not the `autoFocus` attribute: the popover is portaled and
	// positioned a commit after mount, and focusing earlier scrolls the page.
	useEffect(() => {
		if (searchable && autoFocus)
			searchRef.current?.focus({ preventScroll: true })
	}, [searchable, autoFocus])

	const toggle = (v: string) =>
		onChange(
			selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]
		)

	// Indexed by position in `visible`, so roving focus never lands on a row the
	// search hides. Rebuilt every render; stale slots past the end are ignored.
	const optionRefs = useRef<(HTMLInputElement | null)[]>([])
	const focusOption = (index: number) => {
		if (index < 0) searchRef.current?.focus()
		else optionRefs.current[Math.min(index, visible.length - 1)]?.focus()
	}

	// Popover only: the sidebar wraps its inputs in a form where Enter applies
	// the filters, so taking Enter (or the arrows) there would break that.
	const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'ArrowDown' && visible.length > 0) {
			e.preventDefault()
			focusOption(0)
		} else if (e.key === 'Enter') {
			e.preventDefault()
			const first = visible[0]
			if (first) toggle(first.value)
		}
	}
	const onOptionKeyDown = (
		e: React.KeyboardEvent<HTMLInputElement>,
		index: number,
		value: string
	) => {
		if (e.key === 'ArrowDown') {
			e.preventDefault()
			focusOption(index + 1)
		} else if (e.key === 'ArrowUp') {
			e.preventDefault()
			focusOption(index - 1)
		} else if (e.key === 'Enter') {
			// A native checkbox ignores Enter; Space already toggles on its own.
			e.preventDefault()
			toggle(value)
		}
	}

	const list = (
		<div className='flex max-h-64 flex-col gap-1 overflow-y-auto overscroll-contain'>
			{visible.length === 0 && query.trim() ? (
				<p className='px-2 py-1.5 text-sm text-gray-400 dark:text-gray-500'>
					{labels.noOptionMatches}
				</p>
			) : (
				visible.map((o, index) => {
					const checked = selected.includes(o.value)
					return (
						<label
							key={o.value}
							// The checkbox is sr-only, so its focus shows on the row. Neutral:
							// the theme's ring is a `focus:` class, which a label never gets.
							className='flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-gray-50 has-[:focus-visible]:bg-gray-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gray-400 dark:hover:bg-gray-700 dark:has-[:focus-visible]:bg-gray-700 dark:has-[:focus-visible]:ring-gray-500'
						>
							<span
								className={cn(
									'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
									checked
										? cn(theme.primaryBg, 'border-transparent')
										: 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'
								)}
							>
								{checked && <Check className='h-3 w-3 text-white' />}
							</span>
							<input
								ref={el => {
									optionRefs.current[index] = el
								}}
								type='checkbox'
								className='sr-only'
								checked={checked}
								onChange={() => toggle(o.value)}
								onKeyDown={
									searchable
										? e => onOptionKeyDown(e, index, o.value)
										: undefined
								}
							/>
							<span className='text-gray-700 dark:text-gray-300'>
								{o.label}
							</span>
						</label>
					)
				})
			)}
		</div>
	)

	if (!searchable) return list

	// The search sits outside the scroll, so it stays put on a long catalog.
	return (
		<div className='flex flex-col gap-2'>
			<div className='relative'>
				<Search className='pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-400 dark:text-gray-500' />
				<input
					ref={searchRef}
					type='search'
					value={query}
					onChange={e => setQuery(e.target.value)}
					onKeyDown={onSearchKeyDown}
					placeholder={labels.searchOptions}
					aria-label={labels.searchOptions}
					autoComplete='off'
					className={cn(
						'h-8 w-full rounded-md border border-gray-200 bg-white pr-2 pl-8 text-sm text-gray-900 placeholder-gray-400 focus:ring-1 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500',
						theme.focusRing,
						theme.focusBorder
					)}
				/>
			</div>
			{list}
		</div>
	)
}
