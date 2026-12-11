const form = document.querySelector('.contact-form');
const button = form.querySelector('button');
const status = form.querySelector('.contact-status');
const [germanStatus, englishStatus] = status.querySelectorAll('span');

function showStatus(german, english) {
    germanStatus.textContent = german;
    englishStatus.textContent = english;
}

form.addEventListener('submit', async event => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    button.disabled = true;
    status.hidden = false;
    showStatus('Nachricht wird gesendet …', 'Sending your message …');
    try {
        const response = await fetch(form.action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        if (response.status === 204) {
            form.reset();
            showStatus('Nachricht gesendet.', 'Message sent.');
        } else if (response.status === 422) {
            showStatus('Prüfe deine E-Mail-Adresse und Nachricht.', 'Check your email address and message.');
        } else if (response.status === 429) {
            showStatus('Warte kurz, bevor du es erneut versuchst.', 'Wait a moment before trying again.');
        } else {
            throw new Error('Contact delivery failed');
        }
    } catch {
        showStatus('Senden fehlgeschlagen. Versuch es später erneut.', 'Sending failed. Try again later.');
    } finally {
        button.disabled = false;
    }
});

form.hidden = false;
