// Language switching functionality

function switchLanguage(lang) {
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('lang', lang);

    // Store preference
    try { localStorage.setItem('preferredLanguage', lang); } catch { /* URL language still works without storage. */ }

    // Reload page with new language parameter
    window.location.href = currentUrl.toString();
}

// Get current language from URL or localStorage
function getCurrentLanguage() {
    const urlParams = new URLSearchParams(window.location.search);
    const urlLang = urlParams.get('lang');
    if (urlLang) return urlLang;
    try { return localStorage.getItem('preferredLanguage') || 'en'; } catch { return 'en'; }
}

// Update all navigation links to preserve language parameter
function updateNavigationLinks() {
    const lang = getCurrentLanguage();

    // Update all internal links to include/update lang parameter
    document.querySelectorAll('a[href^="/"], a[href^="./"], a[href^="../"]').forEach(link => {
        let href = link.getAttribute('href');
        if (href) {
            const linkLang = link.getAttribute('data-fixed-lang') || lang;
            const fragmentStart = href.indexOf('#');
            const fragment = fragmentStart < 0 ? '' : href.slice(fragmentStart);
            if (fragmentStart >= 0) href = href.slice(0, fragmentStart);
            const queryStart = href.indexOf('?');
            const path = queryStart < 0 ? href : href.slice(0, queryStart);
            const params = new URLSearchParams(queryStart < 0 ? '' : href.slice(queryStart + 1));
            params.set('lang', linkLang);
            link.setAttribute('href', path + '?' + params.toString() + fragment);
        }
    });
}

// Show content in the selected language
function displayLanguageContent() {
    const lang = getCurrentLanguage();

    // Update language selector
    const select = document.getElementById('languageSelect');
    if (select) {
        select.value = lang;
    }

    // Update theme selector options to show current language
    const themeSelect = document.getElementById('themeSelect');
    if (themeSelect) {
        themeSelect.querySelectorAll('option').forEach(option => {
            const nameKey = lang === 'hi' ? 'data-name-hi' : 'data-name-en';
            const name = option.getAttribute(nameKey);
            if (name) {
                option.textContent = name;
            }
        });
    }

    // Show/hide language-specific content
    document.querySelectorAll('[data-lang]').forEach(el => {
        if (el.getAttribute('data-lang') === lang) {
            el.style.display = '';
        } else {
            el.style.display = 'none';
        }
    });
}

// Initialize on page load
function initLanguage() {
    displayLanguageContent();
    updateNavigationLinks();
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', initLanguage);
