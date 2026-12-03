// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MultiSelectFilterValue } from '../../../types/filters'
import { FilterMultiSelect } from './FilterMultiSelect'

afterEach(cleanup)

const OPTIONS = ['Alpha', 'Bravo', 'Charlie', 'Delta'].map(label => ({
	value: label.toLowerCase(),
	label,
}))

/** Controlled like `ListView` drives it: `onChange` feeds `value` back. */
const Harness = ({
	initial,
	onChange,
}: {
	initial?: MultiSelectFilterValue
	onChange: (value: MultiSelectFilterValue) => void
}) => {
	const [value, setValue] = useState(initial)
	return (
		<FilterMultiSelect
			value={value}
			options={OPTIONS}
			onChange={next => {
				setValue(next)
				onChange(next)
			}}
		/>
	)
}

const labels = () =>
	screen.getAllByRole('checkbox').map(box => box.closest('label')?.textContent)

describe('FilterMultiSelect', () => {
	it('keeps the declared order when nothing is selected', () => {
		render(<Harness onChange={vi.fn()} />)
		expect(labels()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
	})

	it('lists the options selected on open first', () => {
		render(<Harness initial={['delta', 'bravo']} onChange={vi.fn()} />)
		expect(labels()).toEqual(['Bravo', 'Delta', 'Alpha', 'Charlie'])
	})

	it('does not move an option while it is being checked', () => {
		const onChange = vi.fn()
		render(<Harness onChange={onChange} />)
		fireEvent.click(screen.getByText('Charlie'))
		expect(onChange).toHaveBeenLastCalledWith(['charlie'])
		expect(labels()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
	})

	it('renders one scrolling column', () => {
		const { container } = render(<Harness onChange={vi.fn()} />)
		const list = container.firstElementChild
		expect(list?.className).toContain('flex-col')
		expect(list?.className).toContain('overflow-y-auto')
		expect(list?.className).not.toContain('grid-cols-2')
	})
})
