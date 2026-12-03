// The extension page and background worker share this origin. Chat content scripts use the chat's origin.
async function accessKeyStore(mode, operation) {
    const db = await new Promise((resolve, reject) => {
        const open = indexedDB.open('easyai-jev', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('connection');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
    });
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction('connection', mode);
            const request = operation(tx.objectStore('connection'));
            tx.oncomplete = () => resolve(request.result);
            tx.onabort = () => reject(tx.error || new Error('Could not update the extension key.'));
        });
    } finally {
        db.close();
    }
}

export const readKey = () => accessKeyStore('readonly', store => store.get('key'));
export const saveKey = key => accessKeyStore('readwrite', store => store.put(key, 'key'));
export const forgetKey = () => accessKeyStore('readwrite', store => store.delete('key'));
