import { type ReactNode, useEffect, useState } from 'react'
import { type Category, getCategories, getProduct, getProducts, type ProductCard } from './api'
import { API_URL, DASHBOARD_URL } from './config'

// ---------------------------------------------------------------------------
// Routing: #/ (shop), #/?c=audio&q=lamp, #/p/1001 (product)
// ---------------------------------------------------------------------------

type Route = { page: 'shop'; category: string; q: string } | { page: 'product'; id: number }

const parse = (hash: string): Route => {
	const product = /^#\/p\/(\d+)/.exec(hash)
	if (product) return { page: 'product', id: Number(product[1]) }
	const params = new URLSearchParams(hash.split('?')[1] ?? '')
	return { page: 'shop', category: params.get('c') ?? '', q: params.get('q') ?? '' }
}

const shopHref = (category: string, q: string) => {
	const params = new URLSearchParams()
	if (category) params.set('c', category)
	if (q) params.set('q', q)
	const query = params.toString()
	return query ? `#/?${query}` : '#/'
}

function useRoute(): Route {
	const [route, setRoute] = useState(() => parse(window.location.hash))
	useEffect(() => {
		const update = () => {
			setRoute(parse(window.location.hash))
			window.scrollTo({ top: 0 })
		}
		window.addEventListener('hashchange', update)
		return () => window.removeEventListener('hashchange', update)
	}, [])
	return route
}

/** Loads on mount and whenever `key` changes; ignores answers to superseded requests. */
function useLoad<T>(key: string, load: () => Promise<T>): { data?: T; error?: string } {
	const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key: '' })
	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` identifies the request
	useEffect(() => {
		let live = true
		load().then(
			(data) => live && setState({ key, data }),
			(error: unknown) =>
				live && setState({ key, error: error instanceof Error ? error.message : String(error) }),
		)
		return () => {
			live = false
		}
	}, [key])
	return state.key === key ? state : {}
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export function App() {
	const route = useRoute()
	const categories = useLoad('categories', getCategories)
	const icons = new Map((categories.data ?? []).map((c) => [c.slug, c.icon]))
	return (
		<div className="app">
			<Header route={route} />
			<main>
				{route.page === 'shop' ? (
					<Shop categories={categories.data ?? []} category={route.category} q={route.q} icons={icons} />
				) : (
					<ProductPage id={route.id} icons={icons} />
				)}
			</main>
			<Footer />
		</div>
	)
}

function Header({ route }: { route: Route }) {
	const current = route.page === 'shop' ? route : { category: '', q: '' }
	const [q, setQ] = useState(current.q)
	useEffect(() => setQ(current.q), [current.q])
	return (
		<header className="header">
			<a href="#/" className="logo">
				<span aria-hidden="true">🛍️</span> Demo Shop
			</a>
			<form
				className="search"
				onSubmit={(e) => {
					e.preventDefault()
					window.location.hash = shopHref(current.category, q.trim())
				}}
			>
				<input
					type="search"
					placeholder="Search lamps, tents, headphones…"
					value={q}
					onChange={(e) => setQ(e.target.value)}
					aria-label="Search products"
				/>
			</form>
			<a className="dashboard-link" href={`${DASHBOARD_URL}/demo`} target="_blank" rel="noopener">
				Open the dashboard ↗
			</a>
		</header>
	)
}

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

function Shop({
	categories,
	category,
	q,
	icons,
}: {
	categories: Category[]
	category: string
	q: string
	icons: Map<string, string>
}) {
	const products = useLoad(`products:${category}:${q}`, () => getProducts(category, q))
	const active = categories.find((c) => c.slug === category)
	return (
		<>
			<section className="hero">
				<h1>{active ? active.name : q ? `Results for “${q}”` : 'Things worth keeping'}</h1>
				<p className="muted">
					{products.data
						? `${products.data.total} ${products.data.total === 1 ? 'product' : 'products'}`
						: 'Loading…'}
				</p>
			</section>
			<nav className="chips" aria-label="Categories">
				<a href={shopHref('', q)} className={category === '' ? 'chip on' : 'chip'}>
					All
				</a>
				{categories.map((c) => (
					<a key={c.slug} href={shopHref(c.slug, q)} className={category === c.slug ? 'chip on' : 'chip'}>
						<span aria-hidden="true">{c.icon}</span> {c.name}
					</a>
				))}
			</nav>
			{products.error && <Problem message={products.error} />}
			<div className="grid">
				{products.data?.items.map((p) => (
					<Card key={p.id} product={p} icon={icons.get(p.category) ?? '📦'} />
				))}
				{products.data?.items.length === 0 && <p className="muted">Nothing matches that search.</p>}
			</div>
		</>
	)
}

function Card({ product, icon }: { product: ProductCard; icon: string }) {
	const image = product.images[0]
	return (
		<a className="card" href={`#/p/${product.id}`}>
			<Swatch color={image?.dominantColor} icon={icon} label={image?.alt ?? product.title}>
				{product.flags.clearance && <span className="badge">Clearance</span>}
				{!product.availability.inStock && <span className="badge muted-badge">Sold out</span>}
			</Swatch>
			<div className="card-body">
				<span className="brand">{product.brand}</span>
				<b>{product.title}</b>
				<Stars value={product.rating.average} count={product.rating.count} />
				<Price amount={product.price.amount} compareAt={product.price.compareAt} />
			</div>
		</a>
	)
}

// ---------------------------------------------------------------------------
// Product
// ---------------------------------------------------------------------------

function ProductPage({ id, icons }: { id: number; icons: Map<string, string> }) {
	const { data: p, error } = useLoad(`product:${id}`, () => getProduct(id))
	if (error) return <Problem message={error} />
	if (!p) return <p className="muted pad">Loading…</p>
	const icon = icons.get(p.category) ?? '📦'
	return (
		<article className="product">
			<a href="#/" className="back">
				← Back to the shop
			</a>
			<div className="product-grid">
				<div className="gallery">
					<Swatch color={p.images[0]?.dominantColor} icon={icon} label={p.images[0]?.alt ?? p.title} large />
					<div className="thumbs">
						{p.images.slice(1, 5).map((image) => (
							<Swatch key={image.alt} color={image.dominantColor} icon={icon} label={image.alt} />
						))}
					</div>
				</div>
				<div className="details">
					<span className="brand">{p.brand}</span>
					<h1>{p.title}</h1>
					<Stars value={p.rating.average} count={p.rating.count} />
					<Price amount={p.price.amount} compareAt={p.price.compareAt} large />
					<p>{p.summary}</p>
					<ul className="highlights">
						{p.highlights.map((h) => (
							<li key={h}>{h}</li>
						))}
					</ul>
					<button type="button" className="buy" disabled={!p.availability.inStock}>
						{p.availability.inStock ? 'Add to cart' : 'Sold out'}
					</button>
					<p className="small muted">
						Ships in {p.shipping.estimatedDays.min}–{p.shipping.estimatedDays.max} days. This is a demo:
						nothing is for sale.
					</p>
				</div>
			</div>
			<section className="about">
				<h2>About</h2>
				<p>{p.description}</p>
				<dl className="specs">
					<dt>Material</dt>
					<dd>{p.specs.material}</dd>
					<dt>Colour</dt>
					<dd>{p.specs.color}</dd>
					<dt>Weight</dt>
					<dd>
						{p.specs.weight.value} {p.specs.weight.unit}
					</dd>
					<dt>Dimensions</dt>
					<dd>
						{p.specs.dimensions.width} × {p.specs.dimensions.height} × {p.specs.dimensions.depth}{' '}
						{p.specs.dimensions.unit}
					</dd>
					<dt>Warranty</dt>
					<dd>{p.specs.warranty}</dd>
				</dl>
			</section>
			<section className="reviews">
				<h2>Reviews</h2>
				{p.reviews.slice(0, 5).map((r) => (
					<div key={r.id} className="review">
						<div className="review-head">
							<Stars value={r.rating} />
							<b>{r.title}</b>
						</div>
						<p>{r.body}</p>
						<span className="small muted">
							{r.author.name}
							{r.author.verified && ' · verified buyer'} ·{' '}
							{new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
						</span>
					</div>
				))}
			</section>
		</article>
	)
}

// ---------------------------------------------------------------------------
// Bits
// ---------------------------------------------------------------------------

function Swatch({
	color,
	icon,
	label,
	large = false,
	children,
}: {
	color: string | undefined
	icon: string
	label: string
	large?: boolean
	children?: ReactNode
}) {
	return (
		<div
			className={large ? 'swatch large' : 'swatch'}
			style={{
				background: `linear-gradient(135deg, ${color ?? '#ccc'}, color-mix(in srgb, ${color ?? '#ccc'} 55%, white))`,
			}}
			role="img"
			aria-label={label}
		>
			<span className="swatch-icon" aria-hidden="true">
				{icon}
			</span>
			{children}
		</div>
	)
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function Price({
	amount,
	compareAt,
	large = false,
}: {
	amount: number
	compareAt: number | null
	large?: boolean
}) {
	return (
		<span className={large ? 'price large' : 'price'}>
			{money.format(amount)}
			{compareAt !== null && <s className="muted">{money.format(compareAt)}</s>}
		</span>
	)
}

function Stars({ value, count }: { value: number; count?: number }) {
	const full = Math.round(value)
	return (
		<span className="stars" title={`${value.toFixed(1)} out of 5`}>
			{'★★★★★'.slice(0, full)}
			<span className="muted">{'★★★★★'.slice(full)}</span>
			{count !== undefined && <span className="small muted"> ({count})</span>}
		</span>
	)
}

function Problem({ message }: { message: string }) {
	return (
		<p className="problem">
			Couldn’t reach the shop’s API ({message}). Check <code>VITE_API_URL</code>.
		</p>
	)
}

// ---------------------------------------------------------------------------
// Footer: what the API sent this visit, from Resource Timing
// ---------------------------------------------------------------------------

const kb = (bytes: number) =>
	bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`

function useApiTraffic() {
	const [traffic, setTraffic] = useState({ requests: 0, transferred: 0, decoded: 0 })
	useEffect(() => {
		if (typeof PerformanceObserver === 'undefined') return
		const observer = new PerformanceObserver((list) => {
			const entries = list
				.getEntries()
				.filter((e): e is PerformanceResourceTiming => e.name.startsWith(API_URL) && 'transferSize' in e)
			if (entries.length === 0) return
			setTraffic((t) => ({
				requests: t.requests + entries.length,
				transferred: t.transferred + entries.reduce((n, e) => n + e.transferSize, 0),
				decoded: t.decoded + entries.reduce((n, e) => n + e.decodedBodySize, 0),
			}))
		})
		observer.observe({ type: 'resource', buffered: true })
		return () => observer.disconnect()
	}, [])
	return traffic
}

function Footer() {
	const traffic = useApiTraffic()
	return (
		<footer className="footer">
			{traffic.requests > 0 && (
				<p>
					<b>This visit’s API data:</b> {kb(traffic.transferred)} over the network ({kb(traffic.decoded)} of
					JSON), across {traffic.requests} {traffic.requests === 1 ? 'request' : 'requests'}.
				</p>
			)}
			<p className="muted">
				A demo store for{' '}
				<a href={DASHBOARD_URL} target="_blank" rel="noopener">
					proxy-analytics
				</a>
				. Its API runs behind the edge proxy: the dashboard shows which fields these pages actually read, and
				can remove the rest from responses without changing the API.
			</p>
		</footer>
	)
}
