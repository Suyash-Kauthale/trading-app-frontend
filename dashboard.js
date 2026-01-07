

const API_URL = "https://trading-app-backend-k941.onrender.com"
let portfolio = null;
let selectedStock = "RELIANCE";
let priceInterval = null;
let priceChart = null;
let pnlChartInstance = null;
let currentTimeframe = '1d';


// ============ INITIALIZATION ============
window.onload = () => {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }

    const username = localStorage.getItem('username');
    document.getElementById('username').textContent = username;

    // Load portfolio
    updatePortfolio();

    // start live price for default symbol
    startLivePrice(selectedStock);
    
    // Update portfolio every 10 seconds
    setInterval(updatePortfolio, 30000);

    // Update prices every 5 seconds
    setInterval(updatePrice, 30000);
    

    // Initial chart load
    loadChart(selectedStock,currentTimeframe);
    updatePortfolio();
    loadPnLChart();
    
    setInterval(() => {
        updatePortfolio();
        loadPnLChart();
    }, 30000);
};

// ============ PORTFOLIO FUNCTIONS ============
async function updatePortfolio() {
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`${API_URL}/api/portfolio/balance`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) {
            logout();
            return;
        }

        const data = await response.json();
        portfolio = data;

        // Update balance display
        document.getElementById('totalBalance').textContent = '₹' + formatNumber(data.total_balance);
        document.getElementById('cashBalance').textContent = '₹' + formatNumber(data.cash_balance);
        document.getElementById('portfolioValue').textContent = '₹' + formatNumber(data.portfolio_value);

        // Update P&L
        const pnlColor = data.total_pnl >= 0 ? '#27ae60' : '#e74c3c';
        document.getElementById('totalPnL').textContent = '₹' + formatNumber(data.total_pnl);
        document.getElementById('totalPnL').style.color = pnlColor;
        document.getElementById('totalPnLPercent').textContent = data.total_pnl_percentage.toFixed(2) + '%';
        document.getElementById('totalPnLPercent').style.color = pnlColor;

        // Update holdings
        updateHoldingsDisplay(data.holdings);

        // Update trades
        document.getElementById('winningTrades').textContent = data.winning_trades;
        document.getElementById('losingTrades').textContent = data.losing_trades;

    } catch (error) {
        console.error('Error updating portfolio:', error);
    }
}

function updateHoldingsDisplay(holdings) {
    const container = document.getElementById('holdingsList');
    container.innerHTML = '';

    if (holdings.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #999;">No holdings yet</p>';
        return;
    }

    holdings.forEach(holding => {
        const pnlColor = holding.pnl >= 0 ? '#27ae60' : '#e74c3c';
        const html = `
            <div class="holding-card">
                <div class="holding-header">
                    <span class="symbol">${holding.symbol}</span>
                    <span class="qty">x${holding.quantity}</span>
                </div>
                <div class="holding-details">
                    <div class="detail-row">
                        <span>Avg Price:</span>
                        <span>₹${holding.average_price.toFixed(2)}</span>
                    </div>
                    <div class="detail-row">
                        <span>Current:</span>
                        <span>₹${holding.current_price.toFixed(2)}</span>
                    </div>
                    <div class="detail-row">
                        <span>Value:</span>
                        <span>₹${formatNumber(holding.total_value)}</span>
                    </div>
                    <div class="detail-row" style="color: ${pnlColor}; font-weight: bold;">
                        <span>P&L:</span>
                        <span>₹${holding.pnl.toFixed(2)} (${holding.pnl_percentage.toFixed(2)}%)</span>
                    </div>
                </div>
            </div>
        `;
        container.innerHTML += html;
    });
}

// ============ TRADING FUNCTIONS ============
async function buyStock() {
    const token = localStorage.getItem('token');
    const symbol = document.getElementById('buySymbol').value.toUpperCase();
    const quantity = parseInt(document.getElementById('buyQuantity').value);
    const price = parseFloat(document.getElementById('buyPrice').value);

    if (!symbol || !quantity || !price) {
        showMessage('buyMessage', 'Please fill all fields', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/trading/buy`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ symbol, quantity, price })
        });

        const data = await response.json();

        if (response.ok) {
            showMessage('buyMessage', `✅ Bought ${quantity} ${symbol} @ ₹${price}`, 'success');
            document.getElementById('buyForm').reset();
            updatePortfolio();
        } else {
            showMessage('buyMessage', data.detail || 'Buy failed', 'error');
        }
    } catch (error) {
        showMessage('buyMessage', 'Error: ' + error.message, 'error');
    }
}

async function sellStock() {
    const token = localStorage.getItem('token');
    const symbol = document.getElementById('sellSymbol').value.toUpperCase();
    const quantity = parseInt(document.getElementById('sellQuantity').value);
    const price = parseFloat(document.getElementById('sellPrice').value);

    if (!symbol || !quantity || !price) {
        showMessage('sellMessage', 'Please fill all fields', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/trading/sell`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ symbol, quantity, price })
        });

        const data = await response.json();

        if (response.ok) {
            showMessage('sellMessage', `✅ Sold ${quantity} ${symbol} @ ₹${price}`, 'success');
            document.getElementById('sellForm').reset();
            updatePortfolio();
        } else {
            showMessage('sellMessage', data.detail || 'Sell failed', 'error');
        }
    } catch (error) {
        showMessage('sellMessage', 'Error: ' + error.message, 'error');
    }
}

// ============ MARKET DATA FUNCTIONS ============
async function updatePrice() {
    const symbol = selectedStock;

    try {
        const response = await fetch(`${API_URL}/api/market/price/${symbol}`);
        const data = await response.json();

        if (response.ok) {
            document.getElementById('currentPrice').textContent = '₹' + data.current_price.toFixed(2);
            const changeColor = data.change >= 0 ? '#27ae60' : '#e74c3c';
            document.getElementById('priceChange').textContent = 
                (data.change >= 0 ? '+' : '') + data.change.toFixed(2) + ' (' + 
                (data.change_percentage >= 0 ? '+' : '') + data.change_percentage.toFixed(2) + '%)';
            document.getElementById('priceChange').style.color = changeColor;
        }
    } catch (error) {
        console.error('Error updating price:', error);
    }
}

function startLivePrice(symbol) {
    selectedStock = symbol;
    document.getElementById('chartSymbol').textContent = symbol;

    if (priceInterval) {
        clearInterval(priceInterval);
    }

    updatePrice();                 // immediate
    priceInterval = setInterval(updatePrice, 30000);  // every 30s
}


async function loadChart(symbol,timeframe = currentTimeframe) {
    selectedStock = symbol;
    currentTimeframe = timeframe;
    document.getElementById('chartSymbol').textContent = symbol;

    // Initial load
    await refreshChart(symbol,timeframe);

    loadAIAnalysis(symbol);
    
    // Update chart every 30 seconds
    clearInterval(window.chartInterval);  // clear old interval if exists
    window.chartInterval = setInterval(() => refreshChart(symbol), 30000);
}

async function refreshChart(symbol, timeframe = currentTimeframe) {
    try {
        let url;
        if (timeframe === '1d') {
            // intraday endpoint, e.g. 15-minute candles
            url = `${API_URL}/api/market/intraday/${symbol}?interval=15m`;
        } else {
            // historical endpoint for 5d, 1mo, 6mo, 1y, 5y
            url = `${API_URL}/api/market/chart/${symbol}?period=${timeframe}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
            console.error('Chart API error:', data.detail || data);
            return;
        }

        // Backend returns { data: [...] } in both cases
        displayChart(data.data);
    } catch (error) {
        console.error('Error loading chart:', error);
    }
}


async function loadPnLChart() {
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`${API_URL}/api/portfolio/pnl-history`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (response.ok) {
            displayPnLChart(data.pnl_history);
        }
    } catch (error) {
        console.error('P&L chart error:', error);
    }
}

function displayPnLChart(pnlHistory) {
    const ctx = document.getElementById('pnlChart').getContext('2d');

    // 1. Prepare Data
    // pnlHistory has 'date' or 'timestamp'. If not, Use 'Trade 1, 2, 3...'
    const labels = pnlHistory.map((h, index) => {
        if (h.date) return new Date(h.date).toLocaleDateString();
        if (h.timestamp) return new Date(h.timestamp).toLocaleTimeString();
        return `Trade ${index + 1}`;
    });

    const dataPoints = pnlHistory.map(h => h.pnl);

    // 2. Destroy old chart if it exists to prevent overlap
    if (pnlChartInstance) {
        pnlChartInstance.destroy();
    }

    // 3. Create new Chart.js instance (Same style as Price Chart)
    pnlChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Total P&L',
                data: dataPoints,
                // Match the Trading Chart Green Style
                borderColor: '#34c759', 
                backgroundColor: 'rgba(52, 199, 89, 0.15)',
                borderWidth: 2,
                fill: true,
                tension: 0.3, // Smooth curve
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: '#34c759'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false, // Fits the container height
            animation: {
                duration: 1000 // Add a nice load animation
            },
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0,0,0,0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#333',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            let value = context.parsed.y;
                            return ` P&L: ₹${value.toFixed(2)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false // Hide X grid like trading chart
                    },
                    ticks: {
                        color: '#666', // Subtle text color
                        maxTicksLimit: 6
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255,255,255,0.1)' // Faint grid lines
                    },
                    ticks: {
                        color: '#888',
                        callback: function(value) {
                            return '₹' + value;
                        }
                    }
                }
            }
        }
    });
}


function displayChart(chartData) {
    const ctx = document.getElementById('priceChart').getContext('2d');

    const labels = chartData.map(c => c.timestamp || c.date);          // backend should return ISO time or date string
    const prices = chartData.map(c => c.close);         // use close price for line chart

    if (priceChart) {
        priceChart.destroy();
    }

    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Price',
                data: prices,
                borderColor: '#34c759',
                backgroundColor: 'rgba(52, 199, 89, 0.15)',
                fill: true,
                tension: 0.3,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    animation: false,
                    callbacks: {
                        label: ctx => `₹${ctx.parsed.y.toFixed(2)}`
                    }
                }
            },
            scales: {
                x: {
                    ticks: { maxTicksLimit: 6 },
                    grid: { display: false }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.1)' },
                    ticks: {
                        callback: value => `₹${value}`
                    }
                }
            }
        }
    });
}


// ============ SIGNALS FUNCTION ============
async function getSignals() {
    const symbol = document.getElementById('signalSymbol').value.toUpperCase() || selectedStock;
    selectedStock = symbol;
    startLivePrice(symbol);

    document.getElementById('chartSymbol').textContent = symbol;
    document.getElementById('signalsLoading').style.display = 'block';
    document.getElementById('signalsContent').style.display = 'none';

    try {
        const response = await fetch(`${API_URL}/api/trading/signals/${symbol}`, {
            method: 'POST'
        });

        const data = await response.json();

        if (response.ok) {
            displaySignals(data);
            loadChart(symbol);
            loadAIAnalysis(symbol);
        } else {
            showMessage('signalMessage', data.detail || 'Error getting signals', 'error');
        }
    } catch (error) {
        showMessage('signalMessage', 'Error: ' + error.message, 'error');
    } finally {
        document.getElementById('signalsLoading').style.display = 'none';
        document.getElementById('signalsContent').style.display = 'block';
    }
}

function displaySignals(signals) {
    const inputSymbol = document.getElementById('signalSymbol').value.toUpperCase();
    const finalSymbol = inputSymbol || signals.symbol;
    const html = `
        <div class="signal-card">
            <h3>${signals.symbol}</h3>
            <p>Current Price: ₹${signals.current_price.toFixed(2)}</p>

            <div class="signal-section intraday">
                <h4>⚡ Intraday (0-24h)</h4>
                <div class="signal-details">
                    <div class="signal-row">
                        <span>Signal:</span>
                        <strong style="color: ${signals.intraday.signal === 'BUY' ? '#27ae60' : '#e74c3c'}">${signals.intraday.signal}</strong>
                    </div>
                    <div class="signal-row"><span>Entry:</span> <span>₹${signals.intraday.entry}</span></div>
                    <div class="signal-row"><span>SL:</span> <span>₹${signals.intraday.stop_loss}</span></div>
                    <div class="signal-row"><span>Target:</span> <span>₹${signals.intraday.target}</span></div>
                    <div class="signal-row"><span>Confidence:</span> <span>${signals.intraday.confidence}%</span></div>
                    <div class="signal-row"><span>R:R:</span> <span>1:${signals.intraday.risk_reward}</span></div>
                </div>
            </div>

            <div class="signal-section shortterm">
                <h4>📊 Short-term (1-4 weeks)</h4>
                <div class="signal-details">
                    <div class="signal-row">
                        <span>Signal:</span>
                        <strong style="color: ${signals.shortterm.signal === 'BUY' ? '#27ae60' : '#e74c3c'}">${signals.shortterm.signal}</strong>
                    </div>
                    <div class="signal-row"><span>Entry:</span> <span>₹${signals.shortterm.entry}</span></div>
                    <div class="signal-row"><span>SL:</span> <span>₹${signals.shortterm.stop_loss}</span></div>
                    <div class="signal-row"><span>Target:</span> <span>₹${signals.shortterm.target}</span></div>
                    <div class="signal-row"><span>Confidence:</span> <span>${signals.shortterm.confidence}%</span></div>
                    <div class="signal-row"><span>R:R:</span> <span>1:${signals.shortterm.risk_reward}</span></div>
                </div>
            </div>

            <div class="signal-section longterm">
                <h4>🎯 Long-term (Months-Years)</h4>
                <div class="signal-details">
                    <div class="signal-row">
                        <span>Signal:</span>
                        <strong style="color: ${signals.longterm.signal === 'BUY' ? '#27ae60' : '#e74c3c'}">${signals.longterm.signal}</strong>
                    </div>
                    <div class="signal-row"><span>Entry:</span> <span>₹${signals.longterm.entry}</span></div>
                    <div class="signal-row"><span>SL:</span> <span>₹${signals.longterm.stop_loss}</span></div>
                    <div class="signal-row"><span>Target:</span> <span>₹${signals.longterm.target}</span></div>
                    <div class="signal-row"><span>Confidence:</span> <span>${signals.longterm.confidence}%</span></div>
                    <div class="signal-row"><span>R:R:</span> <span>1:${signals.longterm.risk_reward}</span></div>
                </div>
            </div>

            <div class="signal-section consolidated">
                <h4>🔄 Consolidated Signal (Conflict Resolution)</h4>
                <div class="signal-details">
                    <div class="signal-row">
                        <span>Final Signal:</span>
                        <strong style="color: ${signals.consolidated.signal === 'BUY' ? '#27ae60' : '#e74c3c'}; font-size: 18px;">${signals.consolidated.signal}</strong>
                    </div>
                    <div class="signal-row"><span>Entry:</span> <span>₹${signals.consolidated.entry}</span></div>
                    <div class="signal-row"><span>SL:</span> <span>₹${signals.consolidated.stop_loss}</span></div>
                    <div class="signal-row"><span>Target:</span> <span>₹${signals.consolidated.target}</span></div>
                    <div class="signal-row"><span>Confidence:</span> <span>${signals.consolidated.confidence}%</span></div>
                    <div class="signal-row"><span>R:R:</span> <span>1:${signals.consolidated.risk_reward}</span></div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('signalsContent').innerHTML = html;
}

// ============ UTILITY FUNCTIONS ============
function showMessage(elementId, message, type) {
    const elem = document.getElementById(elementId);
    elem.textContent = message;
    elem.className = 'message ' + type;
    elem.style.display = 'block';
    setTimeout(() => elem.style.display = 'none', 4000);
}

function formatNumber(num) {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('username');
    window.location.href = 'index.html';
}

// ============ CHART PERIOD CHANGE ============


function changeTimeframe(period, event) {
    currentTimeframe = period;

    // Update active button UI
    document.querySelectorAll('.tf-btn').forEach(btn => btn.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }

    loadChart(selectedStock, currentTimeframe);
}


// ============ AUTOFILL PRICE ============
async function autoFillPrice(side) {
    // side is 'buy' or 'sell'
    const symbolInputId = side === 'buy' ? 'buySymbol' : 'sellSymbol';
    const priceInputId  = side === 'buy' ? 'buyPrice'  : 'sellPrice';

    const rawSymbol = document.getElementById(symbolInputId).value.trim();
    if (!rawSymbol) return;

    const symbol = rawSymbol.toUpperCase();

    try {
        const response = await fetch(`${API_URL}/api/market/price/${symbol}`);
        const data = await response.json();

        if (response.ok && data.current_price) {
            document.getElementById(priceInputId).value = data.current_price.toFixed(2);
        } else {
            showMessage(
                side === 'buy' ? 'buyMessage' : 'sellMessage',
                data.detail || 'Could not fetch price for ' + symbol,
                'error'
            );
        }
    } catch (error) {
        showMessage(
            side === 'buy' ? 'buyMessage' : 'sellMessage',
            'Error fetching price: ' + error.message,
            'error'
        );
    }
}


// Current AI analysis mode
let aiMode = 'long';

function switchAIMode(mode) {
    aiMode = mode;
    
    // Update button UI
    document.getElementById('aiModeLong').classList.remove('active');
    document.getElementById('aiModeIntraday').classList.remove('active');
    
    if (mode === 'long') {
        document.getElementById('aiModeLong').classList.add('active');
    } else {
        document.getElementById('aiModeIntraday').classList.add('active');
    }
    
    // Re-run analysis with new mode
    loadAIAnalysis(selectedStock);
}


async function loadAIAnalysis(symbol) {
    const token = localStorage.getItem('token');

    const loadingEl = document.getElementById('aiLoading');
    const answerEl = document.getElementById('aiAnalysis');

    loadingEl.style.display = 'block';
    answerEl.innerHTML = '';

    try {
        const resp = await fetch(`${API_URL}/api/ai/analyze`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ 
                symbol: symbol,
                mode: aiMode  // ✅ Send current mode
            })
        });

        const data = await resp.json();

        if (resp.ok) {
            displayAIAnalysis(data);
        } else {
            answerEl.innerHTML = `<p style="color: red;">❌ ${data.detail || 'AI analysis failed'}</p>`;
        }
    } catch (err) {
        answerEl.innerHTML = `<p style="color: red;">❌ Network error: ${err.message}</p>`;
    } finally {
        loadingEl.style.display = 'none';
    }
}


function displayAIAnalysis(data) {
    const answerEl = document.getElementById('aiAnalysis');
    
    const signalColor = data.signal === 'UP' ? '#27ae60' : '#e74c3c';
    const signalText = data.signal === 'UP' ? '📈 BUY' : '📉 SELL';
    const modeLabel = data.mode === 'long' ? 'Long-term (2 Years)' : 'Intraday (5 Days)';
    
    const html = `
        <div class="ai-analysis-card">
            <!-- Mode Display & Signal -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 1px solid #ddd;">
                <span style="font-size: 12px; color: #999;">Mode: <strong>${modeLabel}</strong></span>
                <span style="background: ${signalColor}; color: white; padding: 5px 12px; border-radius: 20px; font-weight: bold;">
                    ${data.confidence}% Confidence
                </span>
            </div>

            <!-- Signal & Current Price -->
            <div class="ai-signal-box" style="border-left: 5px solid ${signalColor}; margin-bottom: 15px;">
                <h3 style="color: ${signalColor}; margin: 0 0 8px 0; font-size: 24px;">${signalText}</h3>
                <p style="color: #666; margin: 0;">Current Price: <strong>₹${data.current_price.toFixed(2)}</strong></p>
            </div>

            <!-- Reason: Why Buy/Sell? -->
            <div class="ai-section">
                <h4 style="color: #667eea; margin-top: 0; margin-bottom: 8px;">💡 Why ${data.signal === 'UP' ? 'BUY' : 'SELL'}?</h4>
                <p style="background: #f9f9f9; padding: 10px; border-radius: 6px; line-height: 1.6; margin: 0; font-size: 13px;">
                    ${data.reason}
                </p>
            </div>

            <!-- Position Sizing: How Many to Buy? -->
            <div class="ai-section">
                <h4 style="color: #667eea; margin-top: 15px; margin-bottom: 8px;">📊 Position Sizing</h4>
                <div style="background: #f9f9f9; padding: 10px; border-radius: 6px; font-size: 13px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span>Suggested Qty:</span>
                        <strong style="color: ${signalColor};">${data.position_recommendation.suggested_quantity} shares</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span>Entry Price:</span>
                        <strong>₹${data.position_recommendation.current_price.toFixed(2)}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span>Max Risk (1%):</span>
                        <strong>₹${data.position_recommendation.max_risk_rupees}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-top: 8px; padding-top: 8px; border-top: 1px solid #ddd;">
                        <span>Stop Loss:</span>
                        <strong style="color: #e74c3c;">${data.position_recommendation.stop_loss_pct}% below</strong>
                    </div>
                </div>
            </div>

            <!-- Strategy: When & How to Trade? -->
            <div class="ai-section">
                <h4 style="color: #667eea; margin-top: 15px; margin-bottom: 8px;">🎯 Strategy</h4>
                <p style="background: #f9f9f9; padding: 10px; border-radius: 6px; line-height: 1.6; margin: 0; font-size: 13px;">
                    ${data.strategy}
                </p>
            </div>

            <!-- Indicators -->
            <div class="ai-section">
                <h4 style="color: #667eea; margin-top: 15px; margin-bottom: 8px;">📈 Indicators</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;">
                    <div style="background: #f9f9f9; padding: 8px; border-radius: 6px; text-align: center; font-size: 12px;">
                        <div style="color: #666; margin-bottom: 4px;">RSI</div>
                        <div style="font-size: 16px; font-weight: bold;">${data.indicators.rsi}</div>
                    </div>
                    <div style="background: #f9f9f9; padding: 8px; border-radius: 6px; text-align: center; font-size: 12px;">
                        <div style="color: #666; margin-bottom: 4px;">SMA 10</div>
                        <div style="font-size: 16px; font-weight: bold;">₹${data.indicators.sma_10.toFixed(2)}</div>
                    </div>
                    <div style="background: #f9f9f9; padding: 8px; border-radius: 6px; text-align: center; font-size: 12px;">
                        <div style="color: #666; margin-bottom: 4px;">Vol.</div>
                        <div style="font-size: 16px; font-weight: bold;">${(data.indicators.volatility * 100).toFixed(2)}%</div>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('aiAnalysis').innerHTML = html;
}

// ============================================
// ADD THESE FUNCTIONS TO dashboard.js
// ============================================

// ============ LLM CHAT ASSISTANT ============

let selectedLLMProvider = 'openai'; // Default provider

const providerInfo = {
    openai: {
        name: '🧠 ChatGPT',
        description: 'Best for general Q&A and analysis'
    },
    gemini: {
        name: '✨ Gemini',
        description: 'Best for creative tasks and multimodal analysis'
    },
    perplexity: {
        name: '🔍 Perplexity',
        description: 'Best for real-time info and current events'
    }
};

/**
 * Select LLM provider
 */
function selectLLMProvider(provider) {
    selectedLLMProvider = provider;
    
    // Update UI
    document.querySelectorAll('.llm-provider-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const selectedBtn = document.querySelector(`[data-provider="${provider}"]`);
    if (selectedBtn) {
        selectedBtn.classList.add('active');
    }
    
    // Update description
    const descEl = document.getElementById('providerDescription');
    if (descEl && providerInfo[provider]) {
        descEl.textContent = providerInfo[provider].description;
    }
}

/**
 * Ask general AI question
 */
async function askGeneralAI() {
    const token = localStorage.getItem('token');
    const questionEl = document.getElementById('llmQuestion');
    const question = questionEl.value.trim();
    
    if (!question) {
        showLLMError('Please enter a question');
        return;
    }
    
    // UI State: Loading
    const loadingEl = document.getElementById('llmLoading');
    const responseEl = document.getElementById('llmResponse');
    const errorEl = document.getElementById('llmError');
    const askBtn = document.getElementById('llmAskBtn');
    
    loadingEl.style.display = 'block';
    responseEl.style.display = 'none';
    errorEl.style.display = 'none';
    askBtn.disabled = true;
    askBtn.textContent = 'Thinking...';
    
    try {
        const response = await fetch(`${API_URL}/api/llm/chat`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                provider: selectedLLMProvider,
                question: question
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displayLLMResponse(data);
        } else {
            // Handle specific error cases
            if (response.status === 429) {
                showLLMError('⏰ Rate limit exceeded. Please wait a moment and try again.');
            } else if (response.status === 401) {
                showLLMError('🔒 Session expired. Please log in again.');
                setTimeout(() => logout(), 2000);
            } else {
                showLLMError(data.detail || 'Failed to get response from AI');
            }
        }
    } catch (error) {
        console.error('LLM Chat error:', error);
        showLLMError('❌ Network error. Please check your connection and try again.');
    } finally {
        loadingEl.style.display = 'none';
        askBtn.disabled = false;
        askBtn.textContent = 'Ask AI Assistant';
    }
}

/**
 * Display LLM response
 */
function displayLLMResponse(data) {
    const responseEl = document.getElementById('llmResponse');
    const answerEl = document.getElementById('llmAnswer');
    const providerLabelEl = document.getElementById('llmProviderLabel');
    const timestampEl = document.getElementById('llmTimestamp');
    const tokensEl = document.getElementById('llmTokens');
    
    // Show response container
    responseEl.style.display = 'block';
    
    // Set provider label
    if (providerLabelEl && providerInfo[data.provider]) {
        providerLabelEl.textContent = providerInfo[data.provider].name;
    }
    
    // Set timestamp
    if (timestampEl) {
        const timestamp = new Date(data.timestamp);
        timestampEl.textContent = timestamp.toLocaleTimeString();
    }
    
    // Set answer with typing effect (optional)
    if (answerEl) {
        // Simple display (no typing effect for performance)
        answerEl.textContent = data.answer;
        
        // Optional: Add typing effect
        // typeText(answerEl, data.answer, 20);
    }
    
    // Show token usage if available
    if (tokensEl && data.tokens_used > 0) {
        tokensEl.textContent = `📊 Tokens used: ${data.tokens_used}`;
        tokensEl.style.display = 'block';
    } else if (tokensEl) {
        tokensEl.style.display = 'none';
    }
    
    // Scroll to response
    responseEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * Show LLM error message
 */
function showLLMError(message) {
    const errorEl = document.getElementById('llmError');
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.style.display = 'block';
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            errorEl.style.display = 'none';
        }, 5000);
    }
}

/**
 * Optional: Typing effect for response
 */
function typeText(element, text, speed = 30) {
    element.textContent = '';
    let i = 0;
    
    function type() {
        if (i < text.length) {
            element.textContent += text.charAt(i);
            i++;
            setTimeout(type, speed);
        }
    }
    
    type();
}

/**
 * Allow Enter key to submit (Shift+Enter for new line)
 */
document.addEventListener('DOMContentLoaded', () => {
    const questionEl = document.getElementById('llmQuestion');
    
    if (questionEl) {
        questionEl.addEventListener('keydown', (e) => {
            // Submit on Enter (without Shift)
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                askGeneralAI();
            }
        });
    }
});

/**
 * Check LLM provider status on load
 */
async function checkLLMStatus() {
    try {
        const response = await fetch(`${API_URL}/api/llm/status`);
        const data = await response.json();
        
        console.log('LLM Providers configured:', data);
        
        // Optionally disable buttons for unconfigured providers
        if (!data.openai) {
            const btn = document.querySelector('[data-provider="openai"]');
            if (btn) {
                btn.disabled = true;
                btn.style.opacity = '0.5';
                btn.title = 'OpenAI not configured';
            }
        }
        
        if (!data.gemini) {
            const btn = document.querySelector('[data-provider="gemini"]');
            if (btn) {
                btn.disabled = true;
                btn.style.opacity = '0.5';
                btn.title = 'Gemini not configured';
            }
        }
        
        if (!data.perplexity) {
            const btn = document.querySelector('[data-provider="perplexity"]');
            if (btn) {
                btn.disabled = true;
                btn.style.opacity = '0.5';
                btn.title = 'Perplexity not configured';
            }
        }
    } catch (error) {
        console.warn('Could not check LLM status:', error);
    }
}

// Check status when page loads
window.addEventListener('load', () => {
    // Small delay to ensure dashboard is fully loaded
    setTimeout(checkLLMStatus, 500);
});
