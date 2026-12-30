import { getOutlet, getUser } from '@/helpers/auth.ts';
import {
	cartStorageKey,
	parseStoredCart,
	type CartItem,
	type CartOption,
	type PendingCheckoutPayload,
} from '../helpers/cart';

export const makeLineKey = (productId: string, options: CartOption[] = []) =>
	[productId, ...options.map((option) => option.option_id).sort()].join('::');

const writeCartStorage = (self: any) => {
	const key = cartStorageKey(getUser()?.id, getOutlet()?.id);
	self.storageKey = key;
	if (!key) return;
	try {
		localStorage.setItem(
			key,
			JSON.stringify({
				items: self.cartItems,
				pendingCheckout: self.pendingCheckout,
			}),
		);
	} catch {
		// Ignore quota/storage errors so checkout stays usable.
	}
};

export const actions = {
	hydrate() {
		const self = this as any;
		const key = cartStorageKey(getUser()?.id, getOutlet()?.id);
		if (self.storageKey === key && key !== null) return;
		self.storageKey = key;
		if (!key) {
			self.cartItems = [];
			self.pendingCheckout = null;
			return;
		}
		try {
			const stored = parseStoredCart(localStorage.getItem(key));
			self.cartItems = stored.items;
			self.pendingCheckout = stored.pendingCheckout;
		} catch {
			self.cartItems = [];
			self.pendingCheckout = null;
		}
	},

	persistCart() {
		writeCartStorage(this as any);
	},

	setPendingCheckout(payload: PendingCheckoutPayload) {
		const self = this as any;
		self.pendingCheckout = payload;
		writeCartStorage(self);
	},

	clearPendingCheckout() {
		const self = this as any;
		self.pendingCheckout = null;
		writeCartStorage(self);
	},

	completeCheckout() {
		const self = this as any;
		self.cartItems = [];
		self.pendingCheckout = null;
		writeCartStorage(self);
	},

	addToCart(product: any, options: CartOption[] = []) {
		const self = this as any;
		if (self.pendingCheckout) return;
		const inCart = self.productQtyInCart(product.id);
		if (inCart >= product.stock_qty) return;

		const key = makeLineKey(product.id, options);
		const existingItem = self.cartItems.find((item: CartItem) => item.key === key);

		if (existingItem) {
			existingItem.quantity++;
		} else {
			const unitPrice = Number(product.price) + options.reduce((sum, option) => sum + option.price_delta, 0);
			self.cartItems.push({
				key,
				id: product.id,
				name: product.name,
				price: String(unitPrice),
				quantity: 1,
				stock_qty: product.stock_qty,
				thumbnail: product.thumbnail,
				category: product.category,
				options,
			});
		}
		writeCartStorage(self);
	},

	removeFromCart(key: string) {
		const self = this as any;
		if (self.pendingCheckout) return;
		const index = self.cartItems.findIndex((item: CartItem) => item.key === key);
		if (index > -1) {
			self.cartItems.splice(index, 1);
			writeCartStorage(self);
		}
	},

	updateQuantity(key: string, quantity: number) {
		const self = this as any;
		if (self.pendingCheckout) return;
		const item = self.cartItems.find((item: CartItem) => item.key === key);
		if (item) {
			const others = self.productQtyInCart(item.id) - item.quantity;
			if (quantity > 0 && others + quantity <= item.stock_qty) {
				item.quantity = quantity;
				writeCartStorage(self);
			}
		}
	},

	incrementQuantity(key: string) {
		const self = this as any;
		if (self.pendingCheckout) return;
		const item = self.cartItems.find((item: CartItem) => item.key === key);
		if (item && self.productQtyInCart(item.id) < item.stock_qty) {
			item.quantity++;
			writeCartStorage(self);
		}
	},

	decrementQuantity(key: string) {
		const self = this as any;
		if (self.pendingCheckout) return;
		const item = self.cartItems.find((item: CartItem) => item.key === key);
		if (item) {
			if (item.quantity > 1) {
				item.quantity--;
				writeCartStorage(self);
			} else {
				this.removeFromCart(key);
			}
		}
	},

	clearCart() {
		const self = this as any;
		if (self.pendingCheckout) return;
		self.cartItems = [];
		writeCartStorage(self);
	},

	// Task 19: Auto-populate products from queue entry
	populateFromQueueEntry(queueEntry: any) {
		const self = this as any;
		if (self.pendingCheckout) return;
		// Clear existing cart
		self.cartItems = [];

		// Add products from queue entry
		if (queueEntry.products && Array.isArray(queueEntry.products)) {
			for (const product of queueEntry.products) {
				self.cartItems.push({
					key: makeLineKey(product.product_id),
					id: product.product_id,
					name: product.product_name || product.product_id,
					price: product.price || 0,
					quantity: product.qty || 1,
					stock_qty: product.stock_qty || 999,
					thumbnail: product.thumbnail || null,
					category: product.category || '',
					options: [],
				});
			}
		}
		writeCartStorage(self);
	},
};
