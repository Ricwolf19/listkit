// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FilterSelect } from './FilterSelect'

afterEach(cleanup)

const OPTIONS = ['Small', 'Medium', 'Large'].map(label => ({
	value: label.toLowerCase(),
	label,
}))

const openWithQuery = (query: string) => {
	const onChange = vi.fn()
	render(
		<FilterSelect
			value='large'
			onChange={onChange}
			options={OPTIONS}
			placeholder='Any size'
		/>
	)
	const trigger = screen.getByRole('combobox')
	fireEvent.click(trigger)
	fireEvent.change(screen.getByPlaceholderText('Buscar…'), {
		target: { value: query },
	})
	return { onChange, trigger }
}

const optionLabels = () =>
	screen
		.getAllByRole('button')
		.map(b => b.textContent ?? '')
		.filter(text => OPTIONS.some(o => o.label === text))

describe('FilterSelect while the page scrolls', () => {
	it('closes when the user scrolls, keeping the query and the value', () => {
		const { onChange, trigger } = openWithQuery('med')
		fireEvent.touchMove(window)
		fireEvent.scroll(document)

		expect(trigger.getAttribute('aria-expanded')).toBe('false')
		expect(onChange).not.toHaveBeenCalled()
		expect(trigger.textContent).toContain('Large')

		fireEvent.click(trigger)
		expect(
			(screen.getByPlaceholderText('Buscar…') as HTMLInputElement).value
		).toBe('med')
		expect(optionLabels()).toEqual(['Medium'])
	})

	it('stays open when the browser scrolls on its own', () => {
		// iOS scrolls the page to keep the focused search box above the keyboard.
		const { trigger } = openWithQuery('med')
		fireEvent.scroll(document)

		expect(trigger.getAttribute('aria-expanded')).toBe('true')
	})

	it('focuses the search box once, not again on every re-measure', () => {
		const { trigger } = openWithQuery('')
		const search = screen.getByPlaceholderText('Buscar…')
		expect(document.activeElement).toBe(search)
		const focus = vi.spyOn(search, 'focus')
		fireEvent.scroll(document)
		window.dispatchEvent(new Event('resize'))

		expect(trigger.getAttribute('aria-expanded')).toBe('true')
		expect(focus).not.toHaveBeenCalled()
	})
})
