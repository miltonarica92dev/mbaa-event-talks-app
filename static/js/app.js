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
const exportCsvBtn = document.getElementById('export-csv-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const sunIcon = themeToggleBtn.querySelector('.sun-icon');
const moonIcon = themeToggleBtn.querySelector('.moon-icon');
const clearSearchBtn = document.getElementById('clear-search-btn');
const selectAllBtn = document.getElementById('select-all-btn');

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
    // Initialize Theme
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    }
    
    fetchReleases(false);
    setupEventListeners();
});

// Setup DOM Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));

    // Export to CSV
    exportCsvBtn.addEventListener('click', exportReleasesToCSV);

    // Theme Toggle
    themeToggleBtn.addEventListener('click', toggleTheme);

    // Clear Search Input
    clearSearchBtn.addEventListener('click', clearSearchInput);

    // Select All Visible Toggle
    selectAllBtn.addEventListener('click', toggleSelectAllVisible);

    // Global keyboard listeners (Escape to close modal, / to focus search)
    document.addEventListener('keydown', handleGlobalKeydowns);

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

    // Show or hide clear search button
    if (searchQuery) {
        clearSearchBtn.classList.remove('hidden');
    } else {
        clearSearchBtn.classList.add('hidden');
    }

    // Toggle select all button visibility based on filtered results
    if (filteredUpdates.length > 0) {
        selectAllBtn.classList.remove('hidden');
        const allFilteredSelected = filteredUpdates.every(u => selectedUpdates.has(u.id));
        selectAllBtn.textContent = allFilteredSelected ? 'Deselect All' : 'Select All Visible';
    } else {
        selectAllBtn.classList.add('hidden');
    }

    renderCards();
}

// Render release cards in the grid
function renderCards() {
    // Clear old cards
    releaseGrid.innerHTML = '';

    if (filteredUpdates.length === 0) {
        releaseGrid.classList.add('hidden');
        emptyState.classList.remove('hidden');
        selectAllBtn.classList.add('hidden');
        
        // Dynamic Empty State Guidance
        const catLabel = currentFilterCategory === 'all' ? 'any category' : `the "${currentFilterCategory}" category`;
        const queryLabel = searchQuery ? ` matching "${searchQuery}"` : '';
        emptyState.querySelector('p').textContent = `Try adjusting your search keywords or filter category. There are no updates in ${catLabel}${queryLabel}.`;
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
                <div class="card-actions">
                    <button class="copy-action-btn" onclick="event.stopPropagation(); copyToClipboard('${update.id}');" title="Copy text to clipboard">
                        <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 1 1 0-4h1"></path>
                            <path d="M16 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1"></path>
                        </svg>
                        Copy
                    </button>
                    <button class="tweet-action-btn" onclick="event.stopPropagation(); shareSingleTweet('${update.id}');">
                        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        Tweet Update
                    </button>
                </div>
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
        const len = tweetTextarea.value.length;
        tweetTextarea.setSelectionRange(len, len); // Put cursor at end for easier editing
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

// Copy update text to clipboard
window.copyToClipboard = async function(id) {
    const update = allUpdates.find(u => u.id === id);
    if (!update) return;

    try {
        await navigator.clipboard.writeText(update.content_text);
        showToast('Copied update text to clipboard!', 'success');
        
        // Localized feedback on Copy Button
        const card = document.querySelector(`.release-card[data-id="${id}"]`);
        if (card) {
            const copyBtn = card.querySelector('.copy-action-btn');
            if (copyBtn) {
                const originalHtml = copyBtn.innerHTML;
                copyBtn.innerHTML = `
                    <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    Copied!
                `;
                copyBtn.classList.add('copied');
                
                setTimeout(() => {
                    copyBtn.innerHTML = originalHtml;
                    copyBtn.classList.remove('copied');
                }, 1500);
            }
        }
    } catch (err) {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy to clipboard', 'error');
    }
}

// Export release notes to CSV
function exportReleasesToCSV() {
    // If there are selected updates, export only selected ones. Otherwise, export currently filtered ones.
    const itemsToExport = selectedUpdates.size > 0 ? getSelectedUpdatesList() : filteredUpdates;

    if (itemsToExport.length === 0) {
        showToast('No updates available to export.', 'error');
        return;
    }

    // Define CSV Headers
    const headers = ['Date', 'Category', 'Description (Plain Text)', 'Link'];
    
    // Convert items to CSV rows, properly escaping double quotes
    const rows = itemsToExport.map(item => {
        return [
            item.date,
            item.category,
            item.content_text,
            item.link
        ].map(val => {
            // Escape double quotes by doubling them, and wrap value in double quotes
            const cleanVal = (val || '').replace(/"/g, '""');
            return `"${cleanVal}"`;
        }).join(',');
    });

    // Combine headers and rows
    const csvContent = [headers.join(','), ...rows].join('\n');

    // Create a Blob and download it
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    // Format file name with timestamp
    const timestamp = new Date().toISOString().split('T')[0];
    const exportType = selectedUpdates.size > 0 ? 'selected' : 'filtered';
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_releases_${exportType}_${timestamp}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Successfully exported ${itemsToExport.length} updates to CSV!`, 'success');
}

// Toggle page color scheme (Dark / Light)
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    
    if (isLight) {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
        showToast('Switched to Light Mode!', 'success');
    } else {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
        showToast('Switched to Dark Mode!', 'success');
    }
}

// Clear Search Input field
function clearSearchInput() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    applyFiltersAndSearch();
    searchInput.focus();
}

// Batch toggle selected state of all currently visible updates
function toggleSelectAllVisible() {
    const allFilteredSelected = filteredUpdates.every(u => selectedUpdates.has(u.id));
    
    if (allFilteredSelected) {
        filteredUpdates.forEach(u => selectedUpdates.delete(u.id));
    } else {
        filteredUpdates.forEach(u => selectedUpdates.add(u.id));
    }
    
    renderCards();
    updateSelectionBar();
    
    selectAllBtn.textContent = allFilteredSelected ? 'Select All Visible' : 'Deselect All';
}

// Global Keydown Handler for shortcuts
function handleGlobalKeydowns(e) {
    // Focus search on "/" key (ignore if typing in fields)
    if (e.key === '/' && document.activeElement !== searchInput && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInput.focus();
    }
    
    // Close modal on Escape
    if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
        closeTweetModal();
    }
}
