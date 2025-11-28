// Listen for messages from background script
if (!window.hasColorPickerListener) {
    window.hasColorPickerListener = true;
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === "pick_color") {
            activateEyeDropper();
        }
    });
}

async function activateEyeDropper() {
    if (!window.EyeDropper) {
        showToast("EyeDropper API not supported", true);
        return;
    }

    const eyeDropper = new EyeDropper();

    try {
        const result = await eyeDropper.open();
        const hex = result.sRGBHex;

        // Copy to clipboard
        await navigator.clipboard.writeText(hex);

        // Save to history
        saveToHistory(hex);

        // Show success toast
        showToast(`Copied: ${hex}`);
    } catch (e) {
        // User canceled
    }
}

function saveToHistory(hex) {
    chrome.storage.local.get(['colorHistory'], (result) => {
        let history = result.colorHistory || [];
        const now = Date.now();

        // Migrate old format
        if (history.length > 0 && typeof history[0] === 'string') {
            history = history.map(h => ({ hex: h, timestamp: now, isFavorite: false }));
        }

        // 1. Auto-Merge Duplicate
        const existingIndex = history.findIndex(item => item.hex === hex);
        let isFavorite = false;

        if (existingIndex !== -1) {
            isFavorite = history[existingIndex].isFavorite;
            history.splice(existingIndex, 1);
        }

        // 2. Add new to top
        history.unshift({
            hex: hex,
            timestamp: now,
            isFavorite: isFavorite
        });

        // 3. Max History Limit (100)
        if (history.length > 100) {
            for (let i = history.length - 1; i >= 0; i--) {
                if (!history[i].isFavorite) {
                    history.splice(i, 1);
                    if (history.length <= 100) break;
                }
            }
        }

        // 6. Clean Old Entries
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
        history = history.filter(item => {
            if (item.isFavorite) return true;
            return (now - item.timestamp) < thirtyDaysMs;
        });

        chrome.storage.local.set({ colorHistory: history });
    });
}

function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.textContent = message;

    // Common styles
    toast.style.position = 'fixed';
    toast.style.zIndex = '999999';
    toast.style.fontFamily = 'sans-serif';
    toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.borderRadius = '8px';
    toast.style.padding = '12px 24px';
    toast.style.fontSize = '14px';

    if (isError) {
        // Modal-like style for errors
        toast.style.top = '50%';
        toast.style.left = '50%';
        toast.style.transform = 'translate(-50%, -50%) scale(0.9)';
        toast.style.backgroundColor = '#ffffff';
        toast.style.color = '#ef4444';
        toast.style.border = '1px solid #fee2e2';
        toast.style.fontWeight = '600';
        toast.style.minWidth = '250px';
        toast.style.textAlign = 'center';
    } else {
        // Standard toast for success
        toast.style.bottom = '20px';
        toast.style.left = '50%';
        toast.style.transform = 'translateX(-50%)';
        toast.style.backgroundColor = '#1f2937';
        toast.style.color = 'white';
        toast.style.borderRadius = '20px';
    }

    document.body.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        if (isError) {
            toast.style.transform = 'translate(-50%, -50%) scale(1)';
        } else {
            toast.style.transform = 'translate(-50%, -10px)';
        }
    });

    // Remove after delay
    setTimeout(() => {
        toast.style.opacity = '0';
        if (!isError) {
            toast.style.transform = 'translate(-50%, 0)';
        }
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 300);
    }, isError ? 3000 : 2000); // Show errors longer
}
