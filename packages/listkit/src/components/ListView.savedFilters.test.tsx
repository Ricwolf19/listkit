// @vitest-environment happy-dom
/**
 * Saved filters only ever seed a pristine URL, and only a click writes them:
 * the URL stays the list's single source of truth (AGENTS.md invariant 8).
 */
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryAdapter } from '../adapters/memory'
import { defineListConfig } from '../config/defineListConfig'
import { ListKitProvider } from '../context/ListKitContext'
import { useBrowserRouterAdapter } from '../hooks/useBrowserRouterAdapter'
import type { DataAdapter, ListQuery } from '../types/data'
import {
	type FilterStorage,
	localStorageFilters,
	type SavedFilters,
} from '../types/filterStorage'
import { ListView, type ListViewProps } from './ListView'

type Row = { id: number; name: string; status: string; tags: string[] }

const ROWS: Row[] = [
	{ id: 1, name: 'Ana', status: 'open', tags: ['vip'] },
	{ id: 2, name: 'Beto', status: 'closed', tags: [] },
	{ id: 3, name: 'Caro', status: 'open', tags: ['new'] },
]

const config = (id: string) =>
	defineListConfig<Row>({
		id,
		table: {
			columns: [
				{ key: 'name', header: 'Name', sortable: true },
				{ key: 'status', header: 'Status' },
			],
		},
		getItemKey: row => row.id,
		defaultSort: { field: 'name', dir: 'asc' },
		filters: [
			{
				id: 'main',
				filters: [
					{
						id: 'status',
						field: 'status',
						label: 'Status',
						type: 'select',
						options: [
							{ value: 'open', label: 'Open' },
							{ value: 'closed', label: 'Closed' },
						],
						defaultValue: 'open',
					},
					{
						id: 'tags',
						field: 'tags',
						label: 'Tags',
						type: 'multi-select',
						options: [
							{ value: 'vip', label: 'VIP' },
							{ value: 'new', label: 'New' },
						],
					},
				],
			},
		],
	})

const memoryStorage = (entries: Record<string, unknown> = {}) => {
	const store = new Map<string, unknown>(Object.entries(entries))
	const storage = {
		get: vi.fn((key: string) => (store.get(key) as SavedFilters) ?? null),
		set: vi.fn((key: string, value: SavedFilters) => {
			store.set(key, value)
		}),
		remove: vi.fn((key: string) => {
			store.delete(key)
		}),
	} satisfies FilterStorage
	return { store, storage }
}

/** Records every query the list fetches, so a test can read the first one. */
const spyAdapter = () => {
	const queries: ListQuery[] = []
	const memory = memoryAdapter(ROWS)
	const adapter: DataAdapter<Row> = {
		fetch: (query, signal) => {
			queries.push(query)
			return memory.fetch(query, signal)
		},
	}
	return { adapter, queries }
}

function Router({ children }: { children: ReactNode }) {
	return (
		<ListKitProvider router={useBrowserRouterAdapter()}>
			{children}
		</ListKitProvider>
	)
}

const renderList = (props: Partial<ListViewProps<Row>> & { id: string }) => {
	const { id, ...rest } = props
	return render(
		<Router>
			<ListView<Row> config={config(id)} data={ROWS} {...rest} />
		</Router>
	)
}

const url = () => new URLSearchParams(window.location.search)

/** Opens the Options menu (the toolbar renders it once per breakpoint). */
const openOptions = () => {
	fireEvent.click(screen.getAllByRole('button', { name: 'Options' })[0]!)
	return within(screen.getByRole('menu'))
}

beforeEach(() => {
	window.history.replaceState(null, '', '/')
	window.localStorage.clear()
})

afterEach(cleanup)

describe('saved filters', () => {
	it('seeds a pristine URL from storage instead of the defaults', async () => {
		const { storage } = memoryStorage({
			'listkit:filters:seed': {
				v: 1,
				filters: { status: 'closed' },
				sort: { field: 'name', dir: 'desc' },
			},
		})
		const { adapter, queries } = spyAdapter()
		renderList({ id: 'seed', adapter, filterStorage: storage })

		await screen.findAllByText('Beto')
		expect(url().get('f_status')).toBe('closed')
		expect(url().get('sort')).toBe('name:desc')
		expect(screen.queryAllByText('Ana')).toHaveLength(0)
		// The first fetch already carries the saved entry: no request is spent
		// on the defaults it replaces.
		expect(queries[0]?.filters).toEqual([
			{ id: 'status', field: 'status', type: 'select', value: 'closed' },
		])
		expect(queries[0]?.sort).toEqual({ field: 'name', dir: 'desc' })
		expect(storage.set).not.toHaveBeenCalled()
	})

	it('leaves a URL that carries filters as it is', async () => {
		window.history.replaceState(null, '', '/?f_tags=vip')
		const { storage } = memoryStorage({
			'listkit:filters:url-wins': {
				v: 1,
				filters: { status: 'closed' },
				sort: { field: 'name', dir: 'desc' },
			},
		})
		renderList({ id: 'url-wins', filterStorage: storage })

		await screen.findAllByText('Ana')
		expect(url().get('f_tags')).toBe('vip')
		expect(url().get('f_status')).toBeNull()
		// Nothing of the saved entry applies — the sort is the config's own.
		expect(url().get('sort')).toBe('name:asc')
	})

	it('leaves an SSR-seeded list as the server rendered it', async () => {
		const { storage } = memoryStorage({
			'listkit:filters:ssr': {
				v: 1,
				filters: { status: 'closed' },
				sort: { field: 'name', dir: 'desc' },
			},
		})
		renderList({
			id: 'ssr',
			filterStorage: storage,
			initialData: { data: ROWS, total: ROWS.length },
		})

		await screen.findAllByText('Ana')
		expect(url().get('f_status')).toBeNull()
		// The sort is the config's own: the saved one never stands in for it.
		expect(url().get('sort')).toBe('name:asc')
		expect(storage.set).not.toHaveBeenCalled()
	})

	it('drops saved values the list can no longer apply', async () => {
		const { storage } = memoryStorage({
			'listkit:filters:stale': {
				v: 1,
				filters: { removed: 'x', status: 42, tags: ['vip'] },
				sort: { field: 'gone', dir: 'asc' },
			},
		})
		renderList({ id: 'stale', filterStorage: storage })

		await screen.findAllByText('Ana')
		expect(url().get('f_tags')).toBe('vip')
		expect(url().get('f_removed')).toBeNull()
		// The saved entry still stands in for the defaults: its bad status is
		// dropped, not replaced by `defaultValue`.
		expect(url().get('f_status')).toBeNull()
		expect(url().get('sort')).toBe('name:asc')
	})

	it('treats a malformed entry as nothing saved', async () => {
		const { storage } = memoryStorage({
			'listkit:filters:malformed': { v: 2, filters: 'f_status=closed' },
		})
		renderList({ id: 'malformed', filterStorage: storage })

		await screen.findAllByText('Ana')
		expect(url().get('f_status')).toBe('open')
	})

	it('saves the applied filters and sort on click, and only then', async () => {
		const { storage } = memoryStorage()
		renderList({ id: 'save', filterStorage: storage })
		await screen.findAllByText('Ana')

		const menu = openOptions()
		const save = menu.getByRole('button', { name: 'Save filters' })
		// Opened on its defaults: nothing differs, nothing to save.
		expect(save).toHaveProperty('disabled', true)

		fireEvent.click(screen.getByRole('button', { name: 'Remove Status' }))
		await waitFor(() => expect(url().get('f_status')).toBeNull())
		expect(save).toHaveProperty('disabled', false)
		expect(save.getAttribute('title')).toBe('Unsaved changes')
		expect(storage.set).not.toHaveBeenCalled()

		fireEvent.click(save)
		expect(storage.set).toHaveBeenCalledWith('listkit:filters:save', {
			v: 1,
			filters: {},
			sort: { field: 'name', dir: 'asc' },
		})
		expect(save).toHaveProperty('disabled', true)
	})

	it('reset drops the saved entry and re-applies the defaults', async () => {
		const { storage, store } = memoryStorage({
			'listkit:filters:reset': {
				v: 1,
				filters: { tags: ['new'] },
				sort: { field: 'name', dir: 'desc' },
			},
		})
		renderList({ id: 'reset', filterStorage: storage })
		await screen.findAllByText('Caro')
		expect(url().get('f_tags')).toBe('new')

		fireEvent.click(
			openOptions().getByRole('button', { name: 'Reset filters' })
		)

		await waitFor(() => expect(url().get('f_status')).toBe('open'))
		expect(url().get('f_tags')).toBeNull()
		expect(url().get('sort')).toBe('name:asc')
		expect(storage.remove).toHaveBeenCalledWith('listkit:filters:reset')
		expect(store.has('listkit:filters:reset')).toBe(false)
	})

	it('uses filterStorageKey as the key', async () => {
		const { storage } = memoryStorage({
			'user-7:orders': { v: 1, filters: { status: 'closed' } },
		})
		renderList({
			id: 'keyed',
			filterStorage: storage,
			filterStorageKey: 'user-7:orders',
		})

		await screen.findAllByText('Beto')
		expect(storage.get).toHaveBeenCalledWith('user-7:orders')
		// Saved without a sort: opens unsorted rather than on `defaultSort`.
		expect(url().get('sort')).toBeNull()
	})

	it('is inert without a storage', async () => {
		window.localStorage.setItem(
			'listkit:filters:off',
			JSON.stringify({ v: 1, filters: { status: 'closed' } })
		)
		renderList({ id: 'off' })
		await screen.findAllByText('Ana')

		expect(url().get('f_status')).toBe('open')
		const menu = openOptions()
		expect(menu.queryByText('Saved filters')).toBeNull()
		expect(menu.queryByRole('button', { name: 'Save filters' })).toBeNull()
	})

	it('reads localStorageFilters back from what it wrote', async () => {
		localStorageFilters.set('listkit:filters:local', {
			v: 1,
			filters: { status: 'closed' },
		})
		renderList({ id: 'local', filterStorage: localStorageFilters })

		await screen.findAllByText('Beto')
		expect(url().get('f_status')).toBe('closed')

		fireEvent.click(
			openOptions().getByRole('button', { name: 'Reset filters' })
		)
		expect(window.localStorage.getItem('listkit:filters:local')).toBeNull()
	})
})
