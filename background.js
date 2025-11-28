// Background service worker
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/128.png',
            title: 'Simple Color Picker',
            message: 'Thanks for installing! Created by Shakil.'
        });
    }
});

chrome.commands.onCommand.addListener((command) => {
    if (command === "pick_color") {
        chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
            if (tabs.length === 0) return;

            const tabId = tabs[0].id;

            // Skip restricted URLs (chrome://, edge://, etc.)
            if (tabs[0].url.startsWith("chrome://") || tabs[0].url.startsWith("edge://") || tabs[0].url.startsWith("about:") || tabs[0].url.startsWith("https://chrome.google.com/webstore")) {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/128.png',
                    title: 'Color Picker',
                    message: 'Cannot pick color from this system page. Please try another website.'
                });
                return;
            }

            try {
                // Try sending message first
                await chrome.tabs.sendMessage(tabId, { action: "pick_color" });
            } catch (err) {
                // If it fails, inject the script and try again
                console.log("Content script not ready, injecting...", err);
                try {
                    await chrome.scripting.executeScript({
                        target: { tabId: tabId },
                        files: ["content.js"]
                    });
                    // Retry sending message with a slightly longer delay to ensure script is ready
                    setTimeout(() => {
                        chrome.tabs.sendMessage(tabId, { action: "pick_color" }).catch(e => console.error("Retry failed:", e));
                    }, 300);
                } catch (injectionErr) {
                    console.error("Failed to inject script:", injectionErr);
                }
            }
        });
    }
});
