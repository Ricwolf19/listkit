import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'

import { type ColorTheme, getColorTheme } from '../../../theme/colorTheme'
import type {
	FilterOption,
	MultiSelectFilterValue,
} from '../../../types/filters'
import { cn } from '../../../utils/cn'

export type FilterMultiSelectProps = {
	value: MultiSelectFilterValue | undefined
	onChange: (value: MultiSelectFilterValue) => void
	options: FilterOption[]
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
 * filter panel nor splits into two columns that read out of order.
 */
export function FilterMultiSelect({
	value,
	onChange,
	options,
	colorTheme = 'red',
}: FilterMultiSelectProps) {
	const theme = getColorTheme(colorTheme)
	const selected = value ?? []
	const [selectedOnOpen] = useState(() => new Set(selected))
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
	const toggle = (v: string) =>
		onChange(
			selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]
		)

	return (
		<div className='flex max-h-64 flex-col gap-1 overflow-y-auto overscroll-contain'>
			{ordered.map(o => {
				const checked = selected.includes(o.value)
				return (
					<label
						key={o.value}
						className='flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700'
					>
						<span
							className={cn(
								'flex h-4 w-4 items-center justify-center rounded border',
								checked
									? cn(theme.primaryBg, 'border-transparent')
									: 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'
							)}
						>
							{checked && <Check className='h-3 w-3 text-white' />}
						</span>
						<input
							type='checkbox'
							className='sr-only'
							checked={checked}
							onChange={() => toggle(o.value)}
						/>
						<span className='text-gray-700 dark:text-gray-300'>{o.label}</span>
					</label>
				)
			})}
		</div>
	)
}
