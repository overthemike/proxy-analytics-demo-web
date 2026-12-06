import { API_URL } from './config'

/**
 * Only the fields the shop uses: the API sends far more (SEO, warehouse,
 * supplier, audit, translations…), which is the point of the demo.
 */
export interface ProductCard {
	id: number
	title: string
	brand: string
	category: string
	price: { amount: number; compareAt: number | null }
	rating: { average: number; count: number }
	images: Array<{ dominantColor: string; alt: string }>
	availability: { inStock: boolean }
	flags: { clearance: boolean }
}

export interface Product extends ProductCard {
	summary: string
	description: string
	highlights: string[]
	specs: {
		weight: { value: number; unit: string }
		dimensions: { width: number; height: number; depth: number; unit: string }
		material: string
		color: string
		warranty: string
	}
	shipping: { estimatedDays: { min: number; max: number } }
	reviews: Array<{
		id: string
		author: { name: string; verified: boolean }
		rating: number
		title: string
		body: string
		createdAt: string
	}>
}

export interface Category {
	slug: string
	name: string
	icon: string
}

const get = async <T>(path: string): Promise<T> => {
	const res = await fetch(`${API_URL}${path}`)
	if (!res.ok) throw new Error(`${res.status} from ${path}`)
	return (await res.json()) as T
}

export const getCategories = () =>
	get<{ categories: Category[] }>('/api/categories').then((r) => r.categories)

export const getProducts = (category: string, q: string) => {
	const params = new URLSearchParams({ limit: '24' })
	if (category) params.set('category', category)
	if (q) params.set('q', q)
	return get<{ total: number; items: ProductCard[] }>(`/api/products?${params}`)
}

export const getProduct = (id: number) => get<Product>(`/api/products/${id}`)
