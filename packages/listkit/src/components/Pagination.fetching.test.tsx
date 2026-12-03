// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Pagination } from './Pagination'

afterEach(cleanup)

const props = {
	currentPage: 1,
	totalPages: 3,
	totalItems: 60,
	itemsPerPage: 20,
	onPageChange: () => {},
	pageSize: { value: 20, options: [20, 200], onChange: () => {} },
}

// With placeholder data (TanStack's keep-previous), going from 20 to 200 rows
// kept the old page on screen with `isLoading` false: nothing said the list
// was working until 200 rows appeared at once.
describe('pagination while a page loads behind the current one', () => {
	it('shows a spinner beside the rows-per-page control', () => {
		render(<Pagination {...props} isFetching />)
		const control = screen.getAllByLabelText('Rows')[0]!.closest('div')!
		expect(control.contains(screen.getByRole('status'))).toBe(true)
	})

	it('shows no spinner when nothing is in flight', () => {
		render(<Pagination {...props} />)
		expect(screen.queryByRole('status')).toBeNull()
	})

	it('shows one spinner, not two, during a full load', () => {
		render(<Pagination {...props} isLoading isFetching />)
		expect(screen.getAllByRole('status')).toHaveLength(1)
	})
})
