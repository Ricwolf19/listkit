import { describe, expect, it } from 'vitest'

import type { FilterDefinition } from '../types/filters'
import { readSavedFilters, sameFilterState, toSavedFilters } from './saved'

type Row = { status: string; tags: string[]; total: number; createdAt: string }

const DEFS: FilterDefinition<Row>[] = [
	{ id: 'status', field: 'status', label: 'Status', type: 'select' },
	{ id: 'tags', field: 'tags', label: 'Tags', type: 'multi-select' },
	{ id: 'total', field: 'total', label: 'Total', type: 'number-range' },
	{ id: 'created', field: 'createdAt', label: 'Created', type: 'date-range' },
]

const SORT_FIELDS = new Set(['name', 'total'])
const DEFAULT_SORT = { field: 'name', dir: 'asc' } as const

const read = (raw: unknown) =>
	readSavedFilters(raw, DEFS, SORT_FIELDS, DEFAULT_SORT)

describe('readSavedFilters', () => {
	it('reads a valid entry in declaration order', () => {
		const state = read({
			v: 1,
			filters: { tags: ['a', 'b'], status: 'open' },
			sort: { field: 'total', dir: 'desc' },
		})

		expect(state).toEqual({
			filters: [
				{ id: 'status', field: 'status', type: 'select', value: 'open' },
				{ id: 'tags', field: 'tags', type: 'multi-select', value: ['a', 'b'] },
			],
			sort: { field: 'total', dir: 'desc' },
		})
	})

	it('drops ids the list no longer defines', () => {
		const state = read({ v: 1, filters: { gone: 'x', status: 'open' } })

		expect(state?.filters.map(f => f.id)).toEqual(['status'])
	})

	it('drops values of the wrong shape or that apply nothing', () => {
		const state = read({
			v: 1,
			filters: {
				status: 42,
				tags: [],
				total: { min: 'cheap' },
				created: { from: '2026-01-01' },
			},
		})

		expect(state?.filters).toEqual([
			{
				id: 'created',
				field: 'createdAt',
				type: 'date-range',
				value: { from: '2026-01-01', to: undefined },
			},
		])
	})

	it('hands back the value the URL will read', () => {
		const state = read({ v: 1, filters: { total: { max: 500, min: 100 } } })

		expect(state?.filters[0]?.value).toEqual({ min: 100, max: 500 })
	})

	it('opens unsorted when the entry saved no sort', () => {
		expect(read({ v: 1, filters: {} })).toEqual({ filters: [] })
	})

	it('falls back to the default sort for a field it cannot sort by', () => {
		expect(
			read({ v: 1, filters: {}, sort: { field: 'dropped', dir: 'asc' } })?.sort
		).toEqual(DEFAULT_SORT)
		expect(
			read({ v: 1, filters: {}, sort: { field: 'total', dir: 'up' } })?.sort
		).toEqual(DEFAULT_SORT)
	})

	it('ignores anything that is not a version-1 entry', () => {
		for (const raw of [
			null,
			'f_status=open',
			[],
			{ filters: { status: 'open' } },
			{ v: 2, filters: { status: 'open' } },
			{ v: 1, filters: ['open'] },
		]) {
			expect(read(raw)).toBeNull()
		}
	})
})

describe('toSavedFilters', () => {
	it('round-trips through readSavedFilters', () => {
		const state = read({
			v: 1,
			filters: { status: 'open', total: { min: 10 } },
			sort: { field: 'total', dir: 'asc' },
		})!

		expect(read(JSON.parse(JSON.stringify(toSavedFilters(state))))).toEqual(
			state
		)
	})

	it('saves no sort for an unsorted list', () => {
		expect(toSavedFilters({ filters: [] })).toEqual({ v: 1, filters: {} })
	})
})

describe('sameFilterState', () => {
	it('compares what the URL would carry, not object identity', () => {
		const a = {
			filters: [
				{
					id: 'total',
					field: 'total',
					type: 'number-range' as const,
					value: { max: 5, min: 1 },
				},
			],
			sort: { field: 'name', dir: 'asc' as const },
		}
		const b = {
			filters: [
				{
					id: 'total',
					field: 'total',
					type: 'number-range' as const,
					value: { min: 1, max: 5 },
				},
			],
			sort: { field: 'name', dir: 'asc' as const },
		}

		expect(sameFilterState(a, b)).toBe(true)
		expect(sameFilterState(a, { ...b, sort: undefined })).toBe(false)
		expect(sameFilterState(a, { filters: [], sort: b.sort })).toBe(false)
	})
})
