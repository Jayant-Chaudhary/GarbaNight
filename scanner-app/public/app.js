let html5QrCode;

document.addEventListener("DOMContentLoaded", () => {
    html5QrCode = new Html5Qrcode("reader");

    const startBtn = document.getElementById('start-scan-btn');
    const stopBtn = document.getElementById('stop-scan-btn');
    const scanAgainBtn = document.getElementById('scan-again-btn');

    startBtn.addEventListener('click', () => {
        startScanner();
    });

    stopBtn.addEventListener('click', () => {
        stopScanner();
    });

    scanAgainBtn.addEventListener('click', () => {
        resetUI();
        startScanner();
    });
});

function startScanner() {
    const readerContainer = document.getElementById('reader-container');
    const startBtn = document.getElementById('start-scan-btn');
    const stopBtn = document.getElementById('stop-scan-btn');
    const laser = document.getElementById('scanner-laser');

    readerContainer.classList.remove('hidden');
    startBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');
    
    // Show laser
    laser.classList.remove('hidden');
    laser.classList.add('laser-active');

    html5QrCode.start(
        { facingMode: "environment" },
        { 
            fps: 10, 
            qrbox: (viewfinderWidth, viewfinderHeight) => {
                const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
                return { width: minEdge * 0.8, height: minEdge * 0.8 };
            }
        },
        onScanSuccess,
        onScanFailure
    ).catch(err => {
        console.error("Error starting scanner", err);
        alert("Could not start camera. Please ensure permissions are granted.");
        stopScanner();
    });
}

function stopScanner() {
    const readerContainer = document.getElementById('reader-container');
    const startBtn = document.getElementById('start-scan-btn');
    const stopBtn = document.getElementById('stop-scan-btn');
    const laser = document.getElementById('scanner-laser');

    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().then(() => {
            readerContainer.classList.add('hidden');
            stopBtn.classList.add('hidden');
            startBtn.classList.remove('hidden');
            laser.classList.add('hidden');
            laser.classList.remove('laser-active');
        }).catch(err => {
            console.error("Failed to stop scanner", err);
        });
    } else {
        readerContainer.classList.add('hidden');
        stopBtn.classList.add('hidden');
        startBtn.classList.remove('hidden');
        laser.classList.add('hidden');
        laser.classList.remove('laser-active');
    }
}

function onScanFailure(error) {
    // Ignore frequent failures while searching for QR code
}

async function onScanSuccess(decodedText, decodedResult) {
    // Stop scanning once we get a result to prevent duplicate requests
    if (html5QrCode && html5QrCode.isScanning) {
        await html5QrCode.stop().catch(e => console.error("Error stopping", e));
        document.getElementById('stop-scan-btn').classList.add('hidden');
        document.getElementById('start-scan-btn').classList.remove('hidden');
        const laser = document.getElementById('scanner-laser');
        laser.classList.add('hidden');
        laser.classList.remove('laser-active');
    }

    let ticketId = decodedText;
    try {
        const url = new URL(decodedText);
        if (url.searchParams.has('id')) {
            ticketId = url.searchParams.get('id');
        }
    } catch (e) {
        if (decodedText.includes('ID: ')) {
            const lines = decodedText.split('\n');
            const idLine = lines.find(l => l.startsWith('ID: '));
            if (idLine) {
                ticketId = idLine.replace('ID: ', '').trim();
            }
        }
    }

    showResultState('Verifying ticket...', 'loading');
    
    try {
        const response = await fetch(`/api/verify-ticket/${ticketId}`);
        const data = await response.json();

        if (data.success) {
            showResultState('Ticket Valid!', 'success', data.data);
        } else {
            if (data.message && data.message.includes('already been scanned')) {
                showResultState(data.message, 'warning', data.data);
            } else {
                showResultState(data.message, 'error', data.data);
            }
        }
    } catch (error) {
        console.error("Error verifying ticket:", error);
        showResultState('Network error verifying ticket.', 'error');
    }
}

function showResultState(message, status, data = null) {
    const resultContainer = document.getElementById('result-container');
    const statusEl = document.getElementById('result-status');
    const detailsCard = document.getElementById('participant-details');
    const scanAgainBtn = document.getElementById('scan-again-btn');

    resultContainer.classList.remove('hidden');
    
    statusEl.textContent = message;
    statusEl.className = ''; 
    
    const readerContainer = document.getElementById('reader-container');
    readerContainer.className = 'glass-card hidden'; 

    if (status === 'success') {
        statusEl.classList.add('status-success');
        readerContainer.classList.add('scan-success');
        readerContainer.classList.remove('hidden'); // Show border animation
    } else if (status === 'warning') {
        statusEl.classList.add('status-warning');
        readerContainer.classList.add('scan-warning');
        readerContainer.classList.remove('hidden');
    } else if (status === 'error') {
        statusEl.classList.add('status-error');
        readerContainer.classList.add('scan-error');
        readerContainer.classList.remove('hidden');
    }
    
    if (data) {
        document.getElementById('p-name').textContent = data.name || '-';
        document.getElementById('p-roll').textContent = data.roll || '-';
        document.getElementById('p-email').textContent = data.email || '-';
        detailsCard.classList.remove('hidden');
    } else {
        detailsCard.classList.add('hidden');
    }

    if (status === 'success' || status === 'error' || status === 'warning') {
        scanAgainBtn.classList.remove('hidden');
    } else {
        scanAgainBtn.classList.add('hidden');
    }
}

function resetUI() {
    document.getElementById('result-container').classList.add('hidden');
    document.getElementById('participant-details').classList.add('hidden');
    document.getElementById('scan-again-btn').classList.add('hidden');
    document.getElementById('reader-container').className = 'glass-card hidden';
}
