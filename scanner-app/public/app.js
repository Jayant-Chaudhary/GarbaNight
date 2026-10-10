let html5QrCode;

document.addEventListener("DOMContentLoaded", () => {
    // Login System
    if (localStorage.getItem('scanner_token')) {
        document.getElementById('login-overlay').classList.add('hidden');
        updateStats();
    }

    document.getElementById('login-btn').addEventListener('click', async () => {
        const password = document.getElementById('password-input').value;
        const errorEl = document.getElementById('login-error');
        errorEl.style.display = 'none';
        
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            });
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('scanner_token', data.token);
                document.getElementById('login-overlay').classList.add('hidden');
                updateStats();
            } else {
                errorEl.style.display = 'block';
                errorEl.textContent = data.message || 'Login failed';
            }
        } catch (e) {
            errorEl.style.display = 'block';
            errorEl.textContent = 'Network error';
        }
    });

    // History System
    let historyData = [];

    document.getElementById('view-history-btn').addEventListener('click', async () => {
        document.getElementById('history-overlay').classList.remove('hidden');
        const list = document.getElementById('history-list');
        document.getElementById('history-search').value = '';
        list.innerHTML = '<p>Loading...</p>';
        
        try {
            const res = await fetch('/api/history');
            const data = await res.json();
            if (data.success && data.data.length > 0) {
                historyData = data.data;
                renderHistory(historyData);
            } else {
                historyData = [];
                list.innerHTML = '<p>No scans found yet.</p>';
            }
        } catch (e) {
            list.innerHTML = '<p>Error loading history.</p>';
        }
    });

    document.getElementById('history-search').addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = historyData.filter(item => 
            item.name.toLowerCase().includes(term) || 
            item.roll.toLowerCase().includes(term)
        );
        renderHistory(filtered);
    });

    function renderHistory(dataList) {
        const list = document.getElementById('history-list');
        if (dataList.length === 0) {
            list.innerHTML = '<p style="text-align:center;">No matching scans.</p>';
            return;
        }

        let tableHTML = `
        <table style="width:100%; border-collapse: collapse; text-align: left; color: var(--white); background: rgba(0,0,0,0.2); border-radius: 8px; overflow: hidden;">
            <thead style="background: rgba(0,0,0,0.4);">
                <tr>
                    <th style="padding: 12px 10px; color: var(--gold);">Name</th>
                    <th style="padding: 12px 10px; color: var(--gold);">Roll</th>
                    <th style="padding: 12px 10px; color: var(--gold);">Time</th>
                </tr>
            </thead>
            <tbody>
        `;
        
        tableHTML += dataList.map(item => {
            const timeStr = item.scanned_at ? new Date(item.scanned_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'N/A';
            return `
                <tr style="border-top: 1px solid rgba(255,255,255,0.1);">
                    <td style="padding: 12px 10px; font-weight: bold;">${item.name}</td>
                    <td style="padding: 12px 10px; color: var(--gold);">${item.roll}</td>
                    <td style="padding: 12px 10px; font-size: 0.9em; color: #ccc;">${timeStr}</td>
                </tr>
            `;
        }).join('');
        
        tableHTML += `</tbody></table>`;
        list.innerHTML = tableHTML;
    }

    document.getElementById('close-history-btn').addEventListener('click', () => {
        document.getElementById('history-overlay').classList.add('hidden');
    });

    html5QrCode = new Html5Qrcode("reader");

    const startBtn = document.getElementById('start-scan-btn');
    const scanAgainBtn = document.getElementById('scan-again-btn');

    startBtn.addEventListener('click', () => {
        startScanner();
    });

    scanAgainBtn.addEventListener('click', () => {
        resetUI();
        startScanner();
    });
});

function startScanner() {
    const readerContainer = document.getElementById('reader-container');
    const controls = document.getElementById('scanner-controls');
    const laser = document.getElementById('scanner-laser');

    readerContainer.classList.remove('hidden');
    controls.classList.add('hidden');
    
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
        document.getElementById('scanner-controls').classList.remove('hidden');
    });
}

function stopScanner() {
    const readerContainer = document.getElementById('reader-container');
    const controls = document.getElementById('scanner-controls');
    const laser = document.getElementById('scanner-laser');

    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().then(() => {
            readerContainer.classList.add('hidden');
            controls.classList.remove('hidden');
            laser.classList.add('hidden');
            laser.classList.remove('laser-active');
        }).catch(err => {
            console.error("Failed to stop scanner", err);
        });
    } else {
        readerContainer.classList.add('hidden');
        controls.classList.remove('hidden');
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
            updateStats();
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
    readerContainer.classList.add('hidden'); // Always hide the camera feed box when showing results
    
    resultContainer.classList.remove('scan-success', 'scan-warning', 'scan-error');

    if (status === 'success') {
        statusEl.classList.add('status-success');
        resultContainer.classList.add('scan-success');
    } else if (status === 'warning') {
        statusEl.classList.add('status-warning');
        resultContainer.classList.add('scan-warning');
    } else if (status === 'error') {
        statusEl.classList.add('status-error');
        resultContainer.classList.add('scan-error');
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
    const resultContainer = document.getElementById('result-container');
    resultContainer.classList.add('hidden');
    resultContainer.classList.remove('scan-success', 'scan-warning', 'scan-error');
    
    document.getElementById('participant-details').classList.add('hidden');
    document.getElementById('scan-again-btn').classList.add('hidden');
    document.getElementById('reader-container').className = 'glass-card hidden';
}

async function updateStats() {
    try {
        const res = await fetch('/api/stats');
        const data = await res.json();
        if (data.success) {
            document.getElementById('stat-scanned').textContent = data.scanned;
            document.getElementById('stat-total').textContent = data.total;
            document.getElementById('scan-stats').style.display = 'block';
        }
    } catch (e) {
        console.error("Error fetching stats:", e);
    }
}
