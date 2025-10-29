// E-commerce Application State and Core Functions
class ECommerceApp {
    constructor() {
        this.products = [];
        this.filteredProducts = [];
        this.cart = this.loadCart();
        this.wishlist = this.loadWishlist();
        this.currentPage = 1;
        this.productsPerPage = 8;
        this.searchTerm = '';
        this.currentCategory = '';
        this.currentSort = 'relevance';
        this.maxPrice = 1000;
        
        this.init();
    }

    async init() {
        await this.loadProducts();
        this.renderProductGrid();
        this.setupEventListeners();
        this.updateCartCount();
    }

    // Data Loading
    async loadProducts() {
        try {
            const response = await fetch('data/products.json');
            this.products = await response.json();
            this.filteredProducts = [...this.products];
            this.renderProductGrid();
        } catch (error) {
            console.error('Failed to load products:', error);
            // Fallback to empty array if file not found
            this.products = [];
            this.filteredProducts = [];
        }
    }

    // Cart Management
    loadCart() {
        try {
            return JSON.parse(localStorage.getItem('cart')) || [];
        } catch {
            return [];
        }
    }

    saveCart() {
        localStorage.setItem('cart', JSON.stringify(this.cart));
    }

    loadWishlist() {
        try {
            return JSON.parse(localStorage.getItem('wishlist')) || [];
        } catch {
            return [];
        }
    }

    saveWishlist() {
        localStorage.setItem('wishlist', JSON.stringify(this.wishlist));
    }

    addToCart(product, quantity = 1, variant = null) {
        const existingItem = this.cart.find(item => 
            item.id === product.id && 
            JSON.stringify(item.variant) === JSON.stringify(variant)
        );

        if (existingItem) {
            existingItem.quantity += quantity;
        } else {
            this.cart.push({
                id: product.id,
                title: product.title,
                price: product.sale_price || product.price,
                image: product.images[0],
                variant: variant,
                quantity: quantity
            });
        }

        this.saveCart();
        this.updateCartCount();
        this.showNotification('Product added to cart');
    }

    removeFromCart(itemId, variant = null) {
        this.cart = this.cart.filter(item => 
            !(item.id === itemId && JSON.stringify(item.variant) === JSON.stringify(variant))
        );
        this.saveCart();
        this.updateCartCount();
        if (document.getElementById('cart-modal') && !document.getElementById('cart-modal').hidden) {
            this.showCartModal(); // Refresh cart modal if open
        }
    }

    updateCartQuantity(itemId, quantity, variant = null) {
        const item = this.cart.find(item => 
            item.id === itemId && JSON.stringify(item.variant) === JSON.stringify(variant)
        );
        
        if (item) {
            if (quantity <= 0) {
                this.removeFromCart(itemId, variant);
            } else {
                item.quantity = quantity;
                this.saveCart();
            }
        }
    }

    updateCartCount() {
        const count = this.cart.reduce((total, item) => total + item.quantity, 0);
        document.getElementById('cart-count').textContent = count;
    }

    // Product Filtering and Sorting
    filterProducts() {
        let filtered = [...this.products];

        // Search filter
        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(product => 
                product.title.toLowerCase().includes(term) ||
                product.description.toLowerCase().includes(term) ||
                (product.tags && product.tags.some(tag => tag.toLowerCase().includes(term)))
            );
        }

        // Category filter
        if (this.currentCategory) {
            filtered = filtered.filter(product => 
                product.category === this.currentCategory
            );
        }

        // Price filter
        filtered = filtered.filter(product => {
            const price = product.sale_price || product.price;
            return price <= this.maxPrice;
        });

        // Sort products
        filtered.sort((a, b) => {
            switch (this.currentSort) {
                case 'price-low':
                    return (a.sale_price || a.price) - (b.sale_price || b.price);
                case 'price-high':
                    return (b.sale_price || b.price) - (a.sale_price || a.price);
                case 'newest':
                    return new Date(b.created_at) - new Date(a.created_at);
                case 'rating':
                    return b.rating - a.rating;
                default:
                    return 0;
            }
        });

        this.filteredProducts = filtered;
        this.currentPage = 1;
        this.renderProductGrid();
    }

    // Rendering
    renderProductGrid() {
        const grid = document.getElementById('product-grid');
        if (!grid) return;

        const startIndex = (this.currentPage - 1) * this.productsPerPage;
        const endIndex = startIndex + this.productsPerPage;
        const productsToShow = this.filteredProducts.slice(startIndex, endIndex);

        grid.innerHTML = productsToShow.map(product => this.renderProductCard(product)).join('');

        // Update load more button visibility
        const loadMoreBtn = document.getElementById('load-more');
        if (loadMoreBtn) {
            loadMoreBtn.style.display = endIndex < this.filteredProducts.length ? 'block' : 'none';
        }
    }

    renderProductCard(product) {
        const isInWishlist = this.wishlist.includes(product.id);
        const hasSale = product.sale_price && product.sale_price < product.price;
        
        return `
            <div class="product-card" role="listitem">
                <div class="product-image">
                    <img 
                        src="${product.images[0]}" 
                        alt="${product.title}"
                        loading="lazy"
                    >
                    <button 
                        class="wishlist-btn ${isInWishlist ? 'active' : ''}" 
                        onclick="app.toggleWishlist(${product.id})"
                        aria-label="${isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}"
                    >
                        <svg width="20" height="20" fill="currentColor">
                            <path d="M10 18l-1.45-1.32C5.4 13.36 2 10.28 2 6.5 2 3.42 4.42 1 7.5 1c1.74 0 3.41.81 4.5 2.09C13.09 1.81 14.76 1 16.5 1 19.58 1 22 3.42 22 6.5c0 3.78-3.4 6.86-6.55 10.18L10 18z"/>
                        </svg>
                    </button>
                </div>
                <div class="product-info">
                    <h3 class="product-title">${product.title}</h3>
                    <div class="product-price">
                        <span class="current-price">$${product.sale_price || product.price}</span>
                        ${hasSale ? `<span class="original-price">$${product.price}</span>` : ''}
                        ${hasSale ? '<span class="sale-badge">Sale</span>' : ''}
                    </div>
                    <div class="product-rating">
                        <div class="stars">
                            ${this.renderStars(product.rating)}
                        </div>
                        <span class="rating-count">(${product.review_count})</span>
                    </div>
                    <p class="product-description">${product.description}</p>
                    <button 
                        class="btn btn-primary add-to-cart-btn" 
                        onclick="app.showProductModal(${product.id})"
                    >
                        View Details
                    </button>
                </div>
            </div>
        `;
    }

    renderStars(rating) {
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 >= 0.5;
        const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

        return [
            ...Array(fullStars).fill('<span class="star">★</span>'),
            ...(hasHalfStar ? ['<span class="star">★</span>'] : []),
            ...Array(emptyStars).fill('<span class="star">☆</span>')
        ].join('');
    }

    // Modal Management
    showProductModal(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;

        const modal = document.getElementById('product-modal');
        const body = document.getElementById('product-modal-body');
        
        body.innerHTML = this.renderProductModal(product);
        modal.hidden = false;
        document.body.style.overflow = 'hidden';

        // Add event listeners for modal interactions
        this.setupProductModalEvents(product);
    }

    renderProductModal(product) {
        const hasSale = product.sale_price && product.sale_price < product.price;
        const isInWishlist = this.wishlist.includes(product.id);
        
        return `
            <div class="product-modal-body">
                <div class="product-gallery">
                    <div class="main-image">
                        <img src="${product.images[0]}" alt="${product.title}" id="main-product-image">
                    </div>
                    <div class="thumbnail-grid">
                        ${product.images.map((image, index) => `
                            <div class="thumbnail ${index === 0 ? 'active' : ''}">
                                <img 
                                    src="${image}" 
                                    alt="${product.title} view ${index + 1}"
                                    onclick="app.changeProductImage(event, '${image}')"
                                >
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="product-details">
                    <h1>${product.title}</h1>
                    
                    <div class="product-meta">
                        <div class="price-container">
                            <span class="modal-price">$${product.sale_price || product.price}</span>
                            ${hasSale ? `<span class="modal-original-price">$${product.price}</span>` : ''}
                        </div>
                        <div class="rating-large">
                            ${this.renderStars(product.rating)}
                            <span>(${product.review_count} reviews)</span>
                        </div>
                    </div>
                    
                    <div class="stock-status ${this.getStockStatusClass(product.stock)}">
                        ${this.getStockStatusText(product.stock)}
                    </div>
                    
                    <p class="product-description">${product.description}</p>
                    
                    ${product.variants ? this.renderVariantOptions(product.variants) : ''}
                    
                    <div class="quantity-selector">
                        <label for="product-quantity">Quantity:</label>
                        <div class="quantity-controls">
                            <button class="quantity-btn" onclick="app.adjustQuantity(-1)">-</button>
                            <input type="number" id="product-quantity" class="quantity-input" value="1" min="1" max="${product.stock}">
                            <button class="quantity-btn" onclick="app.adjustQuantity(1)">+</button>
                        </div>
                    </div>
                    
                    <div class="product-actions">
                        <button class="btn btn-primary" onclick="app.addToCartFromModal(${product.id})">
                            Add to Cart
                        </button>
                        <button class="btn btn-outline ${isInWishlist ? 'active' : ''}" 
                                onclick="app.toggleWishlist(${product.id})">
                            ${isInWishlist ? 'In Wishlist' : 'Add to Wishlist'}
                        </button>
                    </div>
                    
                    <div class="product-tabs">
                        <div class="tabs">
                            <button class="tab active" onclick="app.switchTab(event, 'description')">Description</button>
                            <button class="tab" onclick="app.switchTab(event, 'specs')">Specifications</button>
                            <button class="tab" onclick="app.switchTab(event, 'reviews')">Reviews</button>
                            <button class="tab" onclick="app.switchTab(event, 'shipping')">Shipping</button>
                        </div>
                        
                        <div class="tab-content active" id="tab-description">
                            <p>${product.full_description || product.description}</p>
                        </div>
                        
                        <div class="tab-content" id="tab-specs">
                            ${this.renderSpecifications(product.specs)}
                        </div>
                        
                        <div class="tab-content" id="tab-reviews">
                            ${this.renderReviews(product.reviews)}
                            <div class="review-form">
                                <h4>Add Your Review</h4>
                                <form onsubmit="app.submitReview(event, ${product.id})">
                                    <div class="form-group">
                                        <label>Your Rating</label>
                                        <select required>
                                            <option value="">Select Rating</option>
                                            <option value="5">5 Stars</option>
                                            <option value="4">4 Stars</option>
                                            <option value="3">3 Stars</option>
                                            <option value="2">2 Stars</option>
                                            <option value="1">1 Star</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label>Your Name</label>
                                        <input type="text" required>
                                    </div>
                                    <div class="form-group">
                                        <label>Your Review</label>
                                        <textarea rows="4" required></textarea>
                                    </div>
                                    <button type="submit" class="btn btn-primary">Submit Review</button>
                                </form>
                            </div>
                        </div>
                        
                        <div class="tab-content" id="tab-shipping">
                            <p><strong>Free shipping</strong> on orders over $50</p>
                            <p><strong>Standard shipping:</strong> 3-5 business days</p>
                            <p><strong>Express shipping:</strong> 1-2 business days</p>
                            <p><strong>Returns:</strong> 30-day money-back guarantee</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderVariantOptions(variants) {
        return Object.entries(variants).map(([variantType, options]) => `
            <div class="variant-group">
                <label>${variantType.charAt(0).toUpperCase() + variantType.slice(1)}:</label>
                <div class="variant-options">
                    ${options.map(option => `
                        <button type="button" 
                                class="variant-option" 
                                onclick="app.selectVariant(event, '${variantType}', '${option.value}')"
                                data-variant-type="${variantType}"
                                data-variant-value="${option.value}">
                            ${option.name}
                        </button>
                    `).join('')}
                </div>
            </div>
        `).join('');
    }

    renderSpecifications(specs) {
        if (!specs) return '<p>No specifications available.</p>';
        
        return Object.entries(specs).map(([key, value]) => `
            <div class="spec-row">
                <strong>${key}:</strong> <span>${value}</span>
            </div>
        `).join('');
    }

    renderReviews(reviews) {
        if (!reviews || reviews.length === 0) {
            return '<p>No reviews yet. Be the first to review this product!</p>';
        }

        return `
            <div class="reviews-list">
                ${reviews.map(review => `
                    <div class="review">
                        <div class="review-header">
                            <span class="review-author">${review.author}</span>
                            <span class="review-date">${new Date(review.date).toLocaleDateString()}</span>
                        </div>
                        <div class="review-rating">
                            ${this.renderStars(review.rating)}
                        </div>
                        <p>${review.comment}</p>
                    </div>
                `).join('')}
            </div>
        `;
    }

    // Event Handlers
    setupEventListeners() {
        // Search
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchTerm = e.target.value;
                this.debounce(() => this.filterProducts(), 300);
            });
        }

        // Filters
        const categoryFilter = document.getElementById('category-filter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => {
                this.currentCategory = e.target.value;
                this.filterProducts();
            });
        }

        const priceRange = document.getElementById('price-range');
        if (priceRange) {
            priceRange.addEventListener('input', (e) => {
                this.maxPrice = parseInt(e.target.value);
                const priceValue = document.getElementById('price-value');
                if (priceValue) {
                    priceValue.textContent = `0 - ${this.maxPrice}`;
                }
                this.debounce(() => this.filterProducts(), 300);
            });
        }

        // Sort
        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.currentSort = e.target.value;
                this.filterProducts();
            });
        }

        // Load More
        const loadMoreBtn = document.getElementById('load-more');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.currentPage++;
                this.renderProductGrid();
            });
        }

        // Modal close buttons
        this.setupModalCloseListeners();

        // Account modal
        const accountBtn = document.getElementById('account-btn');
        if (accountBtn) {
            accountBtn.addEventListener('click', () => {
                this.showAccountModal();
            });
        }

        // Cart modal
        const cartBtn = document.getElementById('cart-btn');
        if (cartBtn) {
            cartBtn.addEventListener('click', () => {
                this.showCartModal();
            });
        }

        // Newsletter form
        const newsletterForm = document.getElementById('newsletter-form');
        if (newsletterForm) {
            newsletterForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleNewsletterSignup(e.target);
            });
        }

        // Account forms
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleLogin(e.target);
            });
        }

        const registerForm = document.getElementById('register-form');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleRegister(e.target);
            });
        }

        // Tab switching in account modal
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => { // 'e' is the event
                const tab = e.target.dataset.tab;
                this.switchAccountTab(tab, e); // FIXED: Pass 'e' (the event)
            });
        });

        // Close modals on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    setupModalCloseListeners() {
        const modals = ['product', 'cart', 'account', 'checkout'];
        
        modals.forEach(modalType => {
            const modal = document.getElementById(`${modalType}-modal`);
            const closeBtn = document.getElementById(`${modalType}-modal-close`);
            
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.closeModal(modalType));
            }
            
            if (modal) {
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) {
                        this.closeModal(modalType);
                    }
                });
            }
        });
    }

    setupProductModalEvents(product) {
        // Variant selection will be handled by onclick events in the HTML
    }

    // Utility Methods
    debounce(func, wait) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(func, wait);
    }

    getStockStatusClass(stock) {
        if (stock > 10) return 'in-stock';
        if (stock > 0) return 'low-stock';
        return 'out-of-stock';
    }

    getStockStatusText(stock) {
        if (stock > 10) return 'In Stock';
        if (stock > 0) return `Only ${stock} left!`;
        return 'Out of Stock';
    }

    showNotification(message, type = 'success') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? 'var(--success)' : 'var(--error)'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: var(--radius);
            box-shadow: var(--shadow-lg);
            z-index: 1001;
            transform: translateX(100%);
            transition: transform 0.3s ease;
        `;

        document.body.appendChild(notification);

        // Animate in
        setTimeout(() => notification.style.transform = 'translateX(0)', 100);

        // Remove after delay
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // Public Methods for HTML event handlers
    toggleWishlist(productId) {
        const index = this.wishlist.indexOf(productId);
        
        if (index > -1) {
            this.wishlist.splice(index, 1);
        } else {
            this.wishlist.push(productId);
        }
        
        this.saveWishlist();
        this.renderProductGrid(); // Re-render to update wishlist buttons
        
        const message = index > -1 ? 'Removed from wishlist' : 'Added to wishlist';
        this.showNotification(message);
    }

    // FIXED: Added 'event' parameter
    changeProductImage(event, imageUrl) {
        const mainImage = document.getElementById('main-product-image');
        if (mainImage) {
            mainImage.src = imageUrl;
        }
        
        // Update active thumbnail
        document.querySelectorAll('.thumbnail').forEach(thumb => {
            thumb.classList.remove('active');
        });
        // FIXED: Use event.target to find the correct thumbnail
        event.target.closest('.thumbnail').classList.add('active');
    }

    // FIXED: Added 'event' parameter
    selectVariant(event, type, value) {
        // Update UI to show selected variant
        document.querySelectorAll(`[data-variant-type="${type}"]`).forEach(option => {
            option.classList.remove('selected');
        });
        // FIXED: Use event.target
        event.target.classList.add('selected');
    }

    adjustQuantity(change) {
        const input = document.getElementById('product-quantity');
        if (input) {
            const currentValue = parseInt(input.value);
            const newValue = Math.max(1, currentValue + change);
            input.value = newValue;
        }
    }

    // FIXED: Added 'event' parameter
    switchTab(event, tabName) {
        // Hide all tabs
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });

        // Show selected tab
        const targetTab = document.getElementById(`tab-${tabName}`);
        if (targetTab) {
            targetTab.classList.add('active');
        }
        // FIXED: Use event.target
        event.target.classList.add('active');
    }

    addToCartFromModal(productId) {
        const product = this.products.find(p => p.id === productId);
        const quantityInput = document.getElementById('product-quantity');
        
        if (!product || !quantityInput) return;
        
        const quantity = parseInt(quantityInput.value);
        
        // Get selected variants
        const selectedVariants = {};
        document.querySelectorAll('.variant-option.selected').forEach(option => {
            const type = option.dataset.variantType;
            const value = option.dataset.variantValue;
            selectedVariants[type] = value;
        });

        this.addToCart(product, quantity, Object.keys(selectedVariants).length > 0 ? selectedVariants : null);
        this.closeModal('product');
    }

    // Modal Management
    closeModal(modalType) {
        const modal = document.getElementById(`${modalType}-modal`);
        if (modal) {
            modal.hidden = true;
            document.body.style.overflow = '';
        }
    }

    closeAllModals() {
        const modals = ['product', 'cart', 'account', 'checkout'];
        modals.forEach(modalType => this.closeModal(modalType));
    }

    showCartModal() {
        const modal = document.getElementById('cart-modal');
        const content = document.getElementById('cart-content');
        
        if (!modal || !content) return;
        
        content.innerHTML = this.renderCart();
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    renderCart() {
        if (this.cart.length === 0) {
            return `
                <div class="empty-cart">
                    <h3>Your cart is empty</h3>
                    <p>Add some products to get started!</p>
                    <button class="btn btn-primary" onclick="app.closeModal('cart')">
                        Continue Shopping
                    </button>
                </div>
            `;
        }

        const subtotal = this.cart.reduce((total, item) => total + (item.price * item.quantity), 0);
        const shipping = subtotal > 50 ? 0 : 9.99;
        const tax = subtotal * 0.08;
        const total = subtotal + shipping + tax;

        return `
            <div class="cart-items">
                ${this.cart.map(item => `
                    <div class="cart-item">
                        <div class="cart-item-image">
                            <img src="${item.image}" alt="${item.title}">
                        </div>
                        <div class="cart-item-details">
                            <h4 class="cart-item-title">${item.title}</h4>
                            ${item.variant ? `
                                <div class="cart-item-variant">
                                    ${Object.entries(item.variant).map(([key, value]) => 
                                        `${key}: ${value}`
                                    ).join(', ')}
                                </div>
                            ` : ''}
                            <div class="cart-item-price">$${item.price}</div>
                        </div>
                        <div class="cart-item-actions">
                            <div class="quantity-controls">
                                <button class="quantity-btn" 
                                        onclick="app.updateCartItemQuantity(${item.id}, ${item.quantity - 1}, ${JSON.stringify(item.variant).replace(/"/g, '&quot;')})">-</button>
                                <input type="number" 
                                       class="quantity-input" 
                                       value="${item.quantity}" 
                                       min="1"
                                       onchange="app.updateCartItemQuantity(${item.id}, parseInt(this.value), ${JSON.stringify(item.variant).replace(/"/g, '&quot;')})">
                                <button class="quantity-btn" 
                                        onclick="app.updateCartItemQuantity(${item.id}, ${item.quantity + 1}, ${JSON.stringify(item.variant).replace(/"/g, '&quot;')})">+</button>
                            </div>
                            <button class="btn btn-secondary" 
                                    onclick="app.removeFromCart(${item.id}, ${JSON.stringify(item.variant).replace(/"/g, '&quot;')})">
                                Remove
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <div class="cart-summary">
                <div class="promo-code">
                    <input type="text" placeholder="Enter promo code" id="promo-code">
                    <button class="btn btn-outline" onclick="app.applyPromoCode()">Apply</button>
                </div>
                
                <div class="summary-row">
                    <span>Subtotal:</span>
                    <span>$${subtotal.toFixed(2)}</span>
                </div>
                <div class="summary-row">
                    <span>Shipping:</span>
                    <span>${shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}</span>
                </div>
                <div class="summary-row">
                    <span>Tax:</span>
                    <span>$${tax.toFixed(2)}</span>
                </div>
                <div class="summary-row total">
                    <span>Total:</span>
                    <span>$${total.toFixed(2)}</span>
                </div>
                
                <div class="cart-actions">
                    <button class="btn btn-outline" onclick="app.closeModal('cart')">
                        Continue Shopping
                    </button>
                    <button class="btn btn-primary" onclick="app.showCheckoutModal()">
                        Checkout
                    </button>
                </div>
            </div>
        `;
    }

    showAccountModal() {
        const modal = document.getElementById('account-modal');
        if (modal) {
            modal.hidden = false;
            document.body.style.overflow = 'hidden';
        }
    }

    showCheckoutModal() {
        const modal = document.getElementById('checkout-modal');
        const content = document.getElementById('checkout-content');
        
        if (!modal || !content) return;
        
        content.innerHTML = this.renderCheckout();
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        this.closeModal('cart');
    }

    renderCheckout() {
        const subtotal = this.cart.reduce((total, item) => total + (item.price * item.quantity), 0);
        const shipping = subtotal > 50 ? 0 : 9.99;
        const tax = subtotal * 0.08;
        const total = subtotal + shipping + tax;

        return `
            <div class="checkout-steps">
                <div class="checkout-step active">Shipping</div>
                <div class="checkout-step">Payment</div>
                <div class="checkout-step">Confirmation</div>
            </div>
            
            <form class="checkout-form" onsubmit="app.handleCheckout(event)">
                <div class="form-column">
                    <div class="checkout-section">
                        <h3>Shipping Address</h3>
                        <div class="form-group">
                            <label>Full Name</label>
                            <input type="text" required>
                        </div>
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" required>
                        </div>
                        <div class="form-group">
                            <label>Address</label>
                            <input type="text" required>
                        </div>
                        <div class="form-group">
                            <label>City</label>
                            <input type="text" required>
                        </div>
                        <div class="form-group">
                            <label>Country</label>
                            <select required>
                                <option value="">Select Country</option>
                                <option value="US">United States</option>
                                <option value="CA">Canada</option>
                                <option value="UK">United Kingdom</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>ZIP/Postal Code</label>
                            <input type="text" required>
                        </div>
                    </div>
                    
                    <div class="checkout-section">
                        <h3>Shipping Method</h3>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="radio" name="shipping" value="standard" checked>
                                Standard Shipping (3-5 days) - ${shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}
                            </label>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="radio" name="shipping" value="express">
                                Express Shipping (1-2 days) - $14.99
                            </label>
                        </div>
                    </div>
                </div>
                
                <div class="form-column">
                    <div class="checkout-section order-summary">
                        <h3>Order Summary</h3>
                        <div class="order-items">
                            ${this.cart.map(item => `
                                <div class="order-item">
                                    <div class="order-item-details">
                                        <div class="order-item-image">
                                            <img src="${item.image}" alt="${item.title}">
                                        </div>
                                        <div>
                                            <div class="order-item-name">${item.title}</div>
                                            <div>Qty: ${item.quantity}</div>
                                        </div>
                                    </div>
                                    <div>$${(item.price * item.quantity).toFixed(2)}</div>
                                </div>
                            `).join('')}
                        </div>
                        
                        <div class="order-summary-totals">
                            <div class="summary-row">
                                <span>Subtotal:</span>
                                <span>$${subtotal.toFixed(2)}</span>
                            </div>
                            <div class="summary-row">
                                <span>Shipping:</span>
                                <span>${shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}</span>
                            </div>
                            <div class="summary-row">
                                <span>Tax:</span>
                                <span>$${tax.toFixed(2)}</span>
                            </div>
                            <div class="summary-row total">
                                <span>Total:</span>
                                <span>$${total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="checkout-section">
                        <h3>Payment Information</h3>
                        <div class="form-group">
                            <label>Card Number</label>
                            <input type="text" placeholder="4242 4242 4242 4242" required>
                        </div>
                        <div class="form-group">
                            <label>Expiration Date</label>
                            <input type="text" placeholder="MM/YY" required>
                        </div>
                        <div class="form-group">
                            <label>CVV</label>
                            <input type="text" placeholder="123" required>
                        </div>
                        <div class="form-group">
                            <label>Name on Card</label>
                            <input type="text" required>
                        </div>
                        
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" required>
                                I agree to the Terms of Service and Privacy Policy
                            </label>
                        </div>
                        
                        <button type="submit" class="btn btn-primary" style="width: 100%">
                            Complete Order - $${total.toFixed(2)}
                        </button>
                        
                        <p style="text-align: center; margin-top: 1rem; color: var(--text-muted); font-size: 0.875rem;">
                            Demo: Use test card 4242 4242 4242 4242
                        </p>
                    </div>
                </div>
            </form>
        `;
    }

    // Form Handlers
    handleNewsletterSignup(form) {
        const email = form.querySelector('input[type="email"]').value;
        console.log('Newsletter signup:', email);
        this.showNotification('Thanks for subscribing!');
        form.reset();
    }

    handleLogin(form) {
        const formData = new FormData(form);
        console.log('Login attempt:', Object.fromEntries(formData));
        this.showNotification('Demo: Login successful (simulated)');
        this.closeModal('account');
    }

    handleRegister(form) {
        const formData = new FormData(form);
        console.log('Registration attempt:', Object.fromEntries(formData));
        this.showNotification('Demo: Account created (simulated)');
        this.closeModal('account');
    }

    handleCheckout(event) {
        event.preventDefault();
        
        // Simulate payment processing
        this.showNotification('Processing your order...', 'success');
        
        setTimeout(() => {
            this.showOrderConfirmation();
        }, 2000);
    }

    showOrderConfirmation() {
        const content = document.getElementById('checkout-content');
        if (!content) return;
        
        const orderId = 'ORD-' + Math.random().toString(36).substr(2, 9).toUpperCase();
        
        content.innerHTML = `
            <div class="success-message">
                <div class="success-icon">✓</div>
                <h2>Order Confirmed!</h2>
                <p>Thank you for your purchase. Your order has been received.</p>
                <p><strong>Order ID:</strong> ${orderId}</p>
                <p>You will receive a confirmation email shortly.</p>
                <div class="cart-actions" style="margin-top: 2rem;">
                    <button class="btn btn-primary" onclick="app.completeCheckout()">
                        Continue Shopping
                    </button>
                </div>
            </div>
        `;
        
        // Clear cart after successful order
        this.cart = [];
        this.saveCart();
        this.updateCartCount();
    }

    completeCheckout() {
        this.closeModal('checkout');
    }

    // FIXED: Added 'event' parameter
    switchAccountTab(tab, event) {
        // Hide all forms
        document.querySelectorAll('.account-form').forEach(form => {
            form.classList.remove('active');
        });
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Show selected form
        const targetForm = document.getElementById(`${tab}-form`);
        if (targetForm) {
            targetForm.classList.add('active');
        }
        // FIXED: Use event.target
        event.target.classList.add('active');
    }

    // FIXED: This function had a major bug.
    updateCartItemQuantity(productId, quantity, variant) {
        // 'variant' is already a JavaScript object parsed by the browser from the onclick attribute.
        // No parsing is needed.
        this.updateCartQuantity(productId, quantity, variant);
        this.showCartModal(); // Refresh cart modal
    }

    applyPromoCode() {
        const codeInput = document.getElementById('promo-code');
        if (!codeInput) return;
        
        const code = codeInput.value;
        if (code.toUpperCase() === 'SAVE10') {
            this.showNotification('Promo code applied: 10% discount!');
        } else {
            this.showNotification('Invalid promo code', 'error');
        }
    }

    submitReview(event, productId) {
        event.preventDefault();
        const formData = new FormData(event.target);
        console.log('Review submitted for product', productId, ':', Object.fromEntries(formData));
        this.showNotification('Review submitted successfully!');
        event.target.reset();
    }
}

// Initialize the application when DOM is loaded
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new ECommerceApp();
    // FIXED: 'app' must be assigned to 'window.app' *after* it is created.
    window.app = app;
});