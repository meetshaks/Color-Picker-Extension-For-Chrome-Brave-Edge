document.addEventListener('DOMContentLoaded', () => {
    const pickBtn = document.getElementById('pick-btn');
    const resultContainer = document.getElementById('result-container');
    const colorPreview = document.getElementById('color-preview');
    const colorNameEl = document.getElementById('color-name');
    const hexValueEl = document.getElementById('hex-value');
    const rgbValueEl = document.getElementById('rgb-value');
    const hslValueEl = document.getElementById('hsl-value');
    const historyList = document.getElementById('history-list');
    const favoritesList = document.getElementById('favorites-list');
    const paletteContainer = document.getElementById('palette-container');
    const contrastWhite = document.getElementById('contrast-white');
    const contrastBlack = document.getElementById('contrast-black');
    const contrastCustom = document.getElementById('contrast-custom');
    const customBgPicker = document.getElementById('custom-bg-picker');
    const toast = document.getElementById('toast');

    // Modal Elements
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const confirmModal = document.getElementById('confirm-modal');
    const cancelClearBtn = document.getElementById('cancel-clear');
    const confirmClearBtn = document.getElementById('confirm-clear');

    let currentHex = '#ffffff';

    // Load history on startup
    loadHistory();

    // Listen for custom background change
    customBgPicker.addEventListener('input', (e) => {
        updateContrast(currentHex);
    });

    // Clear History Logic
    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            confirmModal.classList.remove('hidden');
        });
    }

    if (cancelClearBtn) {
        cancelClearBtn.addEventListener('click', () => {
            confirmModal.classList.add('hidden');
        });
    }

    if (confirmClearBtn) {
        confirmClearBtn.addEventListener('click', () => {
            chrome.storage.local.get(['colorHistory'], (result) => {
                let history = result.colorHistory || [];
                // Keep only favorites
                const favorites = history.filter(item => item.isFavorite);

                chrome.storage.local.set({ colorHistory: favorites }, () => {
                    loadHistory();
                    showToast('History cleared');
                    confirmModal.classList.add('hidden');
                });
            });
        });
    }

    // Close modal on outside click
    if (confirmModal) {
        confirmModal.addEventListener('click', (e) => {
            if (e.target === confirmModal) {
                confirmModal.classList.add('hidden');
            }
        });
    }

    pickBtn.addEventListener('click', async () => {
        if (!window.EyeDropper) {
            alert('Your browser does not support the EyeDropper API');
            return;
        }

        const eyeDropper = new EyeDropper();

        try {
            const result = await eyeDropper.open();
            const hex = result.sRGBHex;
            processColor(hex);
        } catch (e) {
            console.log('User canceled selection');
        }
    });

    function processColor(hex) {
        const rgb = hexToRgb(hex);
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        const name = getClosestColorName(hex);

        updateUI(hex, rgb, hsl, name);
        saveToHistory(hex);
    }

    function updateUI(hex, rgb, hsl, name) {
        resultContainer.classList.remove('hidden');

        colorPreview.style.backgroundColor = hex;
        colorNameEl.textContent = name;

        hexValueEl.textContent = hex;
        rgbValueEl.textContent = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
        hslValueEl.textContent = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;

        generatePalette(hsl);
        updateContrast(hex);
        currentHex = hex;
    }

    function updateContrast(hex) {
        const whiteRatio = getContrastRatio(hex, '#ffffff');
        const blackRatio = getContrastRatio(hex, '#000000');
        const customRatio = getContrastRatio(hex, customBgPicker.value);

        contrastWhite.textContent = `${whiteRatio} (${getWCAGRating(whiteRatio)})`;
        contrastBlack.textContent = `${blackRatio} (${getWCAGRating(blackRatio)})`;
        contrastCustom.textContent = `${customRatio} (${getWCAGRating(customRatio)})`;
    }

    function getContrastRatio(hex1, hex2) {
        const lum1 = getLuminance(hex1);
        const lum2 = getLuminance(hex2);
        const brightest = Math.max(lum1, lum2);
        const darkest = Math.min(lum1, lum2);
        return ((brightest + 0.05) / (darkest + 0.05)).toFixed(2);
    }

    function getLuminance(hex) {
        const rgb = hexToRgb(hex);
        const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function getWCAGRating(ratio) {
        if (ratio >= 7) return 'Perfect';
        if (ratio >= 4.5) return 'Good';
        return 'Poor';
    }

    function generatePalette(hsl) {
        paletteContainer.innerHTML = '';

        // Harmony rules: Complementary, Analogous (+30, -30), Triadic (+120, -120)
        const harmonies = [
            { h: (hsl.h + 180) % 360, s: hsl.s, l: hsl.l }, // Complementary
            { h: (hsl.h + 30) % 360, s: hsl.s, l: hsl.l },  // Analogous 1
            { h: (hsl.h - 30 + 360) % 360, s: hsl.s, l: hsl.l }, // Analogous 2
            { h: (hsl.h + 120) % 360, s: hsl.s, l: hsl.l }, // Triadic 1
            { h: (hsl.h - 120 + 360) % 360, s: hsl.s, l: hsl.l } // Triadic 2
        ];

        harmonies.forEach(color => {
            const hex = hslToHex(color.h, color.s, color.l);
            const el = document.createElement('div');
            el.className = 'palette-item';
            el.style.backgroundColor = hex;
            el.title = `Copy ${hex}`;
            el.addEventListener('click', () => {
                navigator.clipboard.writeText(hex).then(() => showToast());
            });
            paletteContainer.appendChild(el);
        });
    }

    function hslToHex(h, s, l) {
        l /= 100;
        const a = s * Math.min(l, 1 - l) / 100;
        const f = n => {
            const k = (n + h / 30) % 12;
            const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`;
    }

    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    function rgbToHsl(r, g, b) {
        r /= 255;
        g /= 255;
        b /= 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h, s, l = (max + min) / 2;

        if (max === min) {
            h = s = 0; // achromatic
        } else {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }

        return {
            h: Math.round(h * 360),
            s: Math.round(s * 100),
            l: Math.round(l * 100)
        };
    }

    function saveToHistory(hex) {
        chrome.storage.local.get(['colorHistory'], (result) => {
            let history = result.colorHistory || [];
            const now = Date.now();

            // Migrate old format (array of strings) to new format (array of objects)
            if (history.length > 0 && typeof history[0] === 'string') {
                history = history.map(h => ({ hex: h, timestamp: now, isFavorite: false }));
            }

            // 1. Auto-Merge Duplicate: Remove existing if present
            const existingIndex = history.findIndex(item => item.hex === hex);
            let isFavorite = false;

            if (existingIndex !== -1) {
                isFavorite = history[existingIndex].isFavorite; // Preserve favorite status
                history.splice(existingIndex, 1);
            }

            // 2. Add new to top
            history.unshift({
                hex: hex,
                timestamp: now,
                isFavorite: isFavorite
            });

            // 3. Max History Limit: Keep max 100
            if (history.length > 100) {
                for (let i = history.length - 1; i >= 0; i--) {
                    if (!history[i].isFavorite) {
                        history.splice(i, 1);
                        if (history.length <= 100) break;
                    }
                }
            }

            // 6. Clean Old Entries (Older than 30 days, not favorite)
            const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
            history = history.filter(item => {
                if (item.isFavorite) return true;
                return (now - item.timestamp) < thirtyDaysMs;
            });

            chrome.storage.local.set({ colorHistory: history }, () => {
                loadHistory();
            });
        });
    }

    function loadHistory() {
        chrome.storage.local.get(['colorHistory'], (result) => {
            let history = result.colorHistory || [];

            // Migrate old format on load as well just in case
            if (history.length > 0 && typeof history[0] === 'string') {
                history = history.map(h => ({ hex: h, timestamp: Date.now(), isFavorite: false }));
            }

            // Clear lists
            historyList.innerHTML = '';
            if (favoritesList) favoritesList.innerHTML = '';

            // Separate Favorites and History
            const favorites = history.filter(item => item.isFavorite);
            const recent = history.filter(item => !item.isFavorite);

            // Render Favorites
            if (favorites.length > 0 && favoritesList) {
                favorites.forEach(item => renderColorItem(item, favoritesList));
            }

            // Render History with Grouping
            const groups = {
                'Today': [],
                'Yesterday': [],
                'Older': []
            };

            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const yesterday = today - 86400000;

            recent.forEach(item => {
                if (item.timestamp >= today) {
                    groups['Today'].push(item);
                } else if (item.timestamp >= yesterday) {
                    groups['Yesterday'].push(item);
                } else {
                    groups['Older'].push(item);
                }
            });

            // Render Groups
            for (const [label, items] of Object.entries(groups)) {
                if (items.length === 0) continue;

                const header = document.createElement('h4');
                header.className = 'group-header';
                header.textContent = label;
                historyList.appendChild(header);

                const grid = document.createElement('div');
                grid.className = 'history-grid';

                items.forEach(item => renderColorItem(item, grid));
                historyList.appendChild(grid);
            }
        });
    }

    function renderColorItem(item, container) {
        const el = document.createElement('div');
        el.className = 'history-item';
        el.style.backgroundColor = item.hex;
        el.title = item.hex;

        // Star Icon
        const star = document.createElement('span');
        star.className = `star-icon ${item.isFavorite ? 'active' : ''}`;
        star.innerHTML = '★';
        star.onclick = (e) => {
            e.stopPropagation();
            toggleFavorite(item.hex);
        };

        el.appendChild(star);
        el.addEventListener('click', () => processColor(item.hex));
        container.appendChild(el);
    }

    function toggleFavorite(hex) {
        chrome.storage.local.get(['colorHistory'], (result) => {
            let history = result.colorHistory || [];
            // Migrate if needed
            if (history.length > 0 && typeof history[0] === 'string') {
                history = history.map(h => ({ hex: h, timestamp: Date.now(), isFavorite: false }));
            }

            const index = history.findIndex(item => item.hex === hex);
            if (index !== -1) {
                history[index].isFavorite = !history[index].isFavorite;
                chrome.storage.local.set({ colorHistory: history }, () => {
                    loadHistory();
                });
            }
        });
    }

    // Copy functionality
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const text = document.getElementById(targetId).textContent;

            navigator.clipboard.writeText(text).then(() => {
                showToast();
            });
        });
    });

    function showToast(message) {
        if (message) toast.textContent = message;
        else toast.textContent = 'Copied!';

        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 2000);
    }
});
