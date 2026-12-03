// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FilterSelect } from './FilterSelect'

afterEach(() => {
	cleanup()
	vi.restoreAllMocks()
})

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

describe('FilterSelect inline, as the touch sheet renders it', () => {
	const openInline = () => {
		render(
			<FilterSelect
				value='large'
				onChange={vi.fn()}
				options={OPTIONS}
				placeholder='Any size'
				inline
			/>
		)
		const trigger = screen.getByRole('combobox')
		fireEvent.click(trigger)
		return { trigger, search: screen.getByPlaceholderText('Buscar…') }
	}

	it('renders the menu in the flow, under its trigger, not in a portal', () => {
		const { trigger, search } = openInline()

		expect(trigger.parentElement?.contains(search)).toBe(true)
		expect(search.closest('[data-lk-popup]')).toBeNull()
	})

	it('leaves the search box for a tap instead of summoning the keyboard', () => {
		const { search } = openInline()

		expect(document.activeElement).not.toBe(search)
	})

	it('brings the whole menu into view when it opens', () => {
		const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
		openInline()

		expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
	})

	it('stays open while the sheet scrolls, since it scrolls with it', () => {
		const { trigger, search } = openInline()
		fireEvent.change(search, { target: { value: 'med' } })
		fireEvent.touchMove(window)
		fireEvent.scroll(document)

		expect(trigger.getAttribute('aria-expanded')).toBe('true')
		expect(optionLabels()).toEqual(['Medium'])
	})

	it('still closes on a press outside and picks on a tap', () => {
		const onChange = vi.fn()
		render(
			<FilterSelect
				value=''
				onChange={onChange}
				options={OPTIONS}
				placeholder='Any size'
				inline
			/>
		)
		const trigger = screen.getByRole('combobox')
		fireEvent.click(trigger)
		fireEvent.click(screen.getByRole('button', { name: 'Small' }))

		expect(onChange).toHaveBeenCalledWith('small')
		expect(trigger.getAttribute('aria-expanded')).toBe('false')

		fireEvent.click(trigger)
		fireEvent.mouseDown(document.body)
		expect(trigger.getAttribute('aria-expanded')).toBe('false')
	})
})
