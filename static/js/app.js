// State Management
let allUpdates = [];
let filteredUpdates = [];
let selectedUpdates = new Set();
let currentFilterCategory = 'all';
let searchQuery = '';

// DOM Elements
const feedContainer = document.getElementById('feed-container');
const releaseGrid = document.getElementById('release-grid');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const emptyState = document.getElementById('empty-state');
const errorMsg = document.getElementById('error-msg');

const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const retryBtn = document.getElementById('retry-btn');
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statChanges = document.getElementById('stat-changes');
const syncTime = document.getElementById('sync-time');
const feedStatusMsg = document.getElementById('feed-status-msg');

// Multi-selection Elements
const selectionStatusBar = document.getElementById('selection-status-bar');
const selectionCount = document.getElementById('selection-count');
const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
const clearSelectionBtn = document.getElementById('clear-selection-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const charWarning = document.getElementById('char-warning');
const previewTitle = document.getElementById('preview-title');
const previewDesc = document.getElementById('preview-desc');
const postTweetBtn = document.getElementById('post-tweet-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const closeModalBtn = document.getElementById('close-modal-btn');

// Fetch release notes on page load
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases(false);
    setupEventListeners();
});

// Setup DOM Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));

    // Search and Filters
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        applyFiltersAndSearch();
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilterCategory = btn.getAttribute('data-category');
            applyFiltersAndSearch();
        });
    });

    // Multi-selection actions
    clearSelectionBtn.addEventListener('click', clearSelection);
    tweetSelectedBtn.addEventListener('click', () => openTweetModal(getSelectedUpdatesList()));

    // Modal close hooks
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Character counter validation on textarea input
    tweetTextarea.addEventListener('input', () => {
        validateTweetLength();
    });

    // Share action
    postTweetBtn.addEventListener('click', triggerTweetShare);
}

// Fetch releases from Flask endpoint
async function fetchReleases(forceRefresh = false) {
    toggleLoading(true);
    clearSelection();
    
    // Spinner Animation
    refreshIcon.classList.add('spinning');
    refreshBtn.disabled = true;

    const url = forceRefresh ? '/api/releases/refresh' : '/api/releases';
    const method = forceRefresh ? 'POST' : 'GET';

    try {
        const response = await fetch(url, { method });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const result = await response.json();
        
        if (result.status === 'success') {
            processReleaseData(result.data);
            showToast('Feed synced successfully!', 'success');
            
            // Sync status message
            const source = result.from_cache ? 'cached local storage' : 'live BQ XML feed';
            feedStatusMsg.textContent = `Showing ${allUpdates.length} updates synced from ${source}.`;
            
            // Update time
            const now = new Date();
            syncTime.textContent = `Last synced: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        } else {
            throw new Error(result.message || 'Unknown error');
        }
    } catch (e) {
        console.error(e);
        toggleError(true, e.message);
        showToast('Sync failed. Please check feed connectivity.', 'error');
    } finally {
        toggleLoading(false);
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Flat-map nested JSON structure into linear list of updates
function processReleaseData(entries) {
    allUpdates = [];
    let idCounter = 0;

    entries.forEach(entry => {
        const date = entry.date;
        const link = entry.link;
        
        entry.updates.forEach(update => {
            allUpdates.push({
                id: `update-${idCounter++}`,
                date: date,
                link: link,
                category: update.category,
                content_html: update.content_html,
                content_text: update.content_text
            });
        });
    });

    // Populate Sidebar Stats
    statTotal.textContent = allUpdates.length;
    statFeatures.textContent = allUpdates.filter(u => u.category === 'Feature').length;
    statChanges.textContent = allUpdates.filter(u => u.category === 'Change').length;

    applyFiltersAndSearch();
}

// Filter and search BQ releases
function applyFiltersAndSearch() {
    filteredUpdates = allUpdates.filter(update => {
        // Filter by Category
        const categoryMatch = currentFilterCategory === 'all' || update.category === currentFilterCategory;
        
        // Search query check (search within content or date)
        const textMatch = searchQuery === '' || 
            update.content_text.toLowerCase().includes(searchQuery) ||
            update.category.toLowerCase().includes(searchQuery) ||
            update.date.toLowerCase().includes(searchQuery);
            
        return categoryMatch && textMatch;
    });

    renderCards();
}

// Render release cards in the grid
function renderCards() {
    // Clear old cards
    releaseGrid.innerHTML = '';

    if (filteredUpdates.length === 0) {
        releaseGrid.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    releaseGrid.classList.remove('hidden');

    filteredUpdates.forEach(update => {
        const card = document.createElement('div');
        card.className = `release-card ${selectedUpdates.has(update.id) ? 'selected' : ''}`;
        card.setAttribute('data-id', update.id);

        // Map category classes
        const catClass = update.category.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="badge-and-date">
                    <span class="badge ${catClass}">${update.category}</span>
                    <span class="card-date">${update.date}</span>
                </div>
                <div class="select-indicator">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                </div>
            </div>
            <div class="card-body">
                ${update.content_html}
            </div>
            <div class="card-footer">
                <a href="${update.link}" target="_blank" class="source-link" onclick="event.stopPropagation();">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                    Source Release
                </a>
                <button class="tweet-action-btn" onclick="event.stopPropagation(); shareSingleTweet('${update.id}');">
                    <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    Tweet Update
                </button>
            </div>
        `;

        // Card mouse shine glow overlay
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            card.style.setProperty('--x', `${x}px`);
            card.style.setProperty('--y', `${y}px`);
        });

        // Click to Toggle Selection
        card.addEventListener('click', () => {
            toggleCardSelection(update.id);
        });

        releaseGrid.appendChild(card);
    });
}

// Toggle selection of a single card
function toggleCardSelection(id) {
    if (selectedUpdates.has(id)) {
        selectedUpdates.delete(id);
    } else {
        selectedUpdates.add(id);
    }
    
    // Re-render card selection class
    const cardEl = document.querySelector(`.release-card[data-id="${id}"]`);
    if (cardEl) {
        cardEl.classList.toggle('selected');
    }

    updateSelectionBar();
}

// Clear all card selections
function clearSelection() {
    selectedUpdates.clear();
    const cards = document.querySelectorAll('.release-card');
    cards.forEach(c => c.classList.remove('selected'));
    updateSelectionBar();
}

// Update floating multi-selection drawer status
function updateSelectionBar() {
    const size = selectedUpdates.size;
    if (size > 0) {
        selectionCount.textContent = `${size} update${size > 1 ? 's' : ''} selected`;
        selectionStatusBar.classList.remove('hidden');
    } else {
        selectionStatusBar.classList.add('hidden');
    }
}

// Get array of selected update objects
function getSelectedUpdatesList() {
    return allUpdates.filter(update => selectedUpdates.has(update.id));
}

// Quick tweet for a single update (bypasses multi-select click requirement)
window.shareSingleTweet = function(id) {
    const update = allUpdates.find(u => u.id === id);
    if (update) {
        openTweetModal([update]);
    }
}

// Build pre-filled tweet drafts and open composer modal
function openTweetModal(updates) {
    if (!updates || updates.length === 0) return;

    let tweetText = '';
    let linkUrl = updates[0].link; // Fallback to first link

    if (updates.length === 1) {
        // Single update compose
        const update = updates[0];
        const date = update.date.split(',')[0]; // Extract Month & Day
        
        let header = `📢 BQ ${update.category} (${date}): `;
        let footer = `\n\n#BigQuery #GoogleCloud`;
        
        // Calculate maximum space available for the body content
        // Twitter character limit = 280.
        // A link counts as exactly 23 characters in Twitter's wrapping format, regardless of length.
        // Let's allocate 23 characters for the link, plus text lengths.
        const baseLength = header.length + footer.length + 24; // 24 = newline + 23 char link
        const maxContentLength = 280 - baseLength;
        
        let bodyContent = update.content_text;
        if (bodyContent.length > maxContentLength) {
            bodyContent = bodyContent.substring(0, maxContentLength - 3) + '...';
        }
        
        tweetText = `${header}${bodyContent}${footer}`;
        
        // Modal Preview Attachment Setup
        previewTitle.textContent = `BigQuery ${update.category} - ${update.date}`;
        previewDesc.textContent = update.content_text;
    } else {
        // Multiple updates summary compose
        let header = `📢 BigQuery Release Updates Summary:\n\n`;
        let footer = `\n#BigQuery #GoogleCloud #Data`;
        
        let listContent = '';
        updates.forEach((update, idx) => {
            const date = update.date.split(',')[0];
            const bullet = `${idx + 1}. [${update.category}] (${date}): ${update.content_text}\n`;
            listContent += bullet;
        });

        // Safe truncate multiple updates
        // URL counts as 23.
        const baseLength = header.length + footer.length + 24;
        const maxContentLength = 280 - baseLength;

        if (listContent.length > maxContentLength) {
            listContent = listContent.substring(0, maxContentLength - 3) + '...';
        }

        tweetText = `${header}${listContent}${footer}`;
        
        // Modal Preview Attachment Setup
        previewTitle.textContent = `${updates.length} BigQuery Updates Selected`;
        previewDesc.textContent = `Summary of features and changes across multiple releases.`;
        
        // Link to release notes index page
        linkUrl = 'https://docs.cloud.google.com/bigquery/docs/release-notes';
    }

    // Populate Modal
    tweetTextarea.value = tweetText;
    document.getElementById('tweet-link-preview').setAttribute('data-url', linkUrl);
    
    validateTweetLength();
    tweetModal.classList.remove('hidden');
    
    // Focus composer area
    setTimeout(() => {
        tweetTextarea.focus();
        tweetTextarea.setSelectionRange(0, 0); // Put cursor at start
    }, 100);
}

// Close tweet modal
function closeTweetModal() {
    tweetModal.classList.add('hidden');
}

// Perform character count length validation
function validateTweetLength() {
    const text = tweetTextarea.value;
    const url = document.getElementById('tweet-link-preview').getAttribute('data-url') || '';
    
    // Twitter counts any link as exactly 23 characters
    // We compute character count: Text length + 1 (for space/newline) + 23 (for link url)
    const rawLen = text.length;
    const computedLen = rawLen + (rawLen > 0 ? 1 : 0) + 23;
    
    charCounter.textContent = `${computedLen} / 280`;

    if (computedLen > 280) {
        charCounter.className = 'char-counter invalid';
        charWarning.classList.remove('hidden');
        postTweetBtn.disabled = true;
    } else if (computedLen > 240) {
        charCounter.className = 'char-counter warning';
        charWarning.classList.add('hidden');
        postTweetBtn.disabled = false;
    } else {
        charCounter.className = 'char-counter';
        charWarning.classList.add('hidden');
        postTweetBtn.disabled = false;
    }
}

// Open Tweet Composer window with compiled text
function triggerTweetShare() {
    const text = tweetTextarea.value;
    const url = document.getElementById('tweet-link-preview').getAttribute('data-url') || '';
    
    // Build share intent URL
    // Format: https://twitter.com/intent/tweet?text=TEXT&url=URL
    const encodedText = encodeURIComponent(text);
    const encodedUrl = encodeURIComponent(url);
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`;

    // Open in a new tab
    window.open(intentUrl, '_blank', 'width=550,height=420,menubar=no,toolbar=no,scrollbars=yes');
    
    // Close modal
    closeTweetModal();
    showToast('Redirected to Twitter/X composer!', 'success');
}

// UI State Toggles
function toggleLoading(isLoading) {
    if (isLoading) {
        loadingState.classList.remove('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        releaseGrid.classList.add('hidden');
    } else {
        loadingState.classList.add('hidden');
    }
}

function toggleError(isError, message = '') {
    if (isError) {
        errorMsg.textContent = message;
        errorState.classList.remove('hidden');
        loadingState.classList.add('hidden');
        emptyState.classList.add('hidden');
        releaseGrid.classList.add('hidden');
    } else {
        errorState.classList.add('hidden');
    }
}

// Self-closing Toast Notification System
function showToast(message, type = 'success') {
    const toastContainer = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? '✓' : '⚠️';
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-text">${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Remove toast after animation completes (5s total: 4.7s static + 0.3s fade)
    setTimeout(() => {
        toast.remove();
    }, 5000);
}
