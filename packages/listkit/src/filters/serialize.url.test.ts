import { describe, expect, it } from 'vitest'

import type { FilterComponentType } from '../types/filters'
import { toReadableQuery } from '../utils/readableQuery'
import { decodeFilterValue, encodeFilterValue } from './serialize'

/** Each type's applied value, and how the address bar shows it. */
const CASES: [FilterComponentType, unknown, string][] = [
	['multi-select', ['pending', 'in_progress'], 'pending,in_progress'],
	['multi-select', ['pending'], 'pending'],
	['select', 'with', 'with'],
	['boolean', true, 'true'],
	['boolean', false, 'false'],
	['text', { value: 'ipad 3', match: 'partial' }, 'ipad 3'],
	['text', { value: 'ipad 3', match: 'exact' }, '=ipad 3'],
	[
		'date-range',
		{ from: '2026-09-01', to: '2026-09-30' },
		'2026-09-01..2026-09-30',
	],
	['date-range', { from: '2026-09-01' }, '2026-09-01..'],
	['date-range', { to: '2026-09-30' }, '..2026-09-30'],
	['number-range', { min: 100, max: 500.5 }, '100..500.5'],
	['number-range', { min: 100 }, '100..'],
	['number-range', { max: -20 }, '..-20'],
]

describe('filter values in the URL', () => {
	it.each(CASES)('writes a %s %j as %s', (type, value, readable) => {
		expect(encodeFilterValue(type, value)).toBe(readable)
	})

	it.each(CASES)('reads a %s %j back from %s', (type, value, readable) => {
		expect(decodeFilterValue(type, readable)).toEqual(value)
	})

	// Every link and bookmark made before the readable format holds JSON.
	it.each(CASES)('still opens the old JSON form of a %s %j', (type, value) => {
		expect(decodeFilterValue(type, JSON.stringify(value))).toEqual(value)
	})

	it('keeps a comma inside a list item', () => {
		const value = ['a,b', 'c']
		const readable = encodeFilterValue('multi-select', value)
		expect(readable).toBe('a%2Cb,c')
		expect(decodeFilterValue('multi-select', readable)).toEqual(value)
	})

	it('marks a partial text that would read as exact or as JSON', () => {
		for (const text of ['=x', '~x', '[x', '{x', '"x']) {
			const value = { value: text, match: 'partial' }
			expect(
				decodeFilterValue('text', encodeFilterValue('text', value))
			).toEqual(value)
		}
	})

	it('writes an option that starts like JSON as JSON, and reads it back', () => {
		expect(
			decodeFilterValue('select', encodeFilterValue('select', '[draft]'))
		).toBe('[draft]')
	})

	// Cleared ranges must leave the URL, not linger as `f_x=..`.
	it('encodes an empty range as nothing', () => {
		expect(encodeFilterValue('date-range', {})).toBe('')
		expect(encodeFilterValue('number-range', {})).toBe('')
	})

	it('reads a malformed value as no filter', () => {
		expect(decodeFilterValue('date-range', '2026-09-01')).toBeNull()
		expect(decodeFilterValue('boolean', 'yes')).toBeNull()
		expect(decodeFilterValue('multi-select', '[broken')).toBeNull()
	})
})

describe('toReadableQuery', () => {
	it('keeps commas, colons and equals signs legible', () => {
		const params = new URLSearchParams()
		params.set('f_status', 'pending,in_progress')
		params.set('sort', 'createdAt:desc')
		params.set('f_name', '=ipad 3')
		expect(toReadableQuery(params)).toBe(
			'f_status=pending,in_progress&sort=createdAt:desc&f_name==ipad+3'
		)
	})

	it('round-trips through URLSearchParams', () => {
		const params = new URLSearchParams()
		params.set('f_tags', 'a%2Cb,c+d')
		params.set('q', 'café & más')
		const read = new URLSearchParams(toReadableQuery(params))
		expect(read.get('f_tags')).toBe('a%2Cb,c+d')
		expect(read.get('q')).toBe('café & más')
	})
})
