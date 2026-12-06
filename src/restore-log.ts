import { definePlugin } from 'proxy-analytics'

/**
 * Demo only. When the edge proxy removed fields from a response, logs what
 * crossed the network and what the shop's code got instead. The proxy sends
 * the response without the removed fields (objects and arrays keep their
 * outline, so a fully removed object arrives as {}); the SDK puts a
 * placeholder back in each removed spot ("", 0, false or null) before any
 * code reads it, so nothing that touches a removed field gets undefined.
 */

const FILTER_HEADER = 'x-pa-filter'
const SEGMENT = /\[\*\]|\{\*\}|\["(?:[^"\\]|\\.)*"\]|[^.[]+/g

type Segment = { readonly kind: 'each' } | { readonly kind: 'key'; readonly key: string }

const parse = (path: string): Segment[] =>
	(path.match(SEGMENT) ?? []).map((seg) =>
		seg === '[*]' || seg === '{*}'
			? { kind: 'each' }
			: { kind: 'key', key: seg.startsWith('["') ? (JSON.parse(seg.slice(1, -1)) as string) : seg },
	)

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

/** The value at a path; `[*]` and `{*}` take the first element. */
const firstAt = (data: unknown, path: readonly Segment[]): unknown => {
	let current = data
	for (const seg of path) {
		if (!isObject(current)) return undefined
		current = seg.kind === 'each' ? Object.values(current)[0] : current[seg.key]
	}
	return current
}

/** Deletes the field at a path everywhere it occurs (the copy is ours to change). */
const strip = (data: unknown, path: readonly Segment[]): void => {
	const [seg, ...rest] = path
	if (seg === undefined || !isObject(data)) return
	if (seg.kind === 'each') {
		for (const child of Object.values(data)) strip(child, rest)
	} else if (rest.length === 0) {
		delete data[seg.key]
	} else {
		strip(data[seg.key], rest)
	}
}

/** "abc~description:s,variants[*].sku:s" → ["description", "variants[*].sku"] */
const removedPaths = (id: string): string[] => {
	const at = id.lastIndexOf('~')
	if (at === -1) return []
	return id
		.slice(at + 1)
		.split(',')
		.map((entry) => entry.slice(0, entry.lastIndexOf(':')))
}

// Once per endpoint and filter: browsing back and forth shouldn't flood the console.
const logged = new Set<string>()

export const restoreLog = definePlugin({
	name: 'demo-restore-log',
	transformData(data, event) {
		const id = event.header(FILTER_HEADER)
		if (id === null || logged.has(`${event.endpoint} ${id}`)) return data
		logged.add(`${event.endpoint} ${id}`)
		const removed = removedPaths(id)
		if (removed.length === 0) return data

		// Copies, made before the SDK starts tracking: inspecting them doesn't count as reads.
		const received = structuredClone(data)
		const sent = structuredClone(data)
		for (const path of removed) strip(sent, parse(path))

		console.groupCollapsed(
			`%c[proxy-analytics demo]%c ${event.endpoint}: ${removed.length === 1 ? '1 field' : `${removed.length} fields`} removed by the proxy, placeholders put back by the SDK`,
			'color:#e8590c;font-weight:bold',
			'',
		)
		console.info(
			[
				'1. The API sent its full response to the proxy, which removed the fields turned off in the dashboard.',
				'   That smaller response is what crossed the network (the Network tab shows it).',
				'2. The SDK checked the response against the x-pa-filter header and put a placeholder where each',
				'   removed field was, so code that still reads one gets "", 0, false or null, never undefined.',
				'   A field the shop still reads shows up blank on the page: turn it back on in the dashboard.',
			].join('\n'),
		)
		console.table(
			Object.fromEntries(
				removed.map((path) => [path, { placeholder: JSON.stringify(firstAt(received, parse(path))) }]),
			),
		)
		console.log('Over the network:', sent)
		console.log('What the shop receives:', received)
		console.groupEnd()
		return data
	},
})
