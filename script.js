/* ===== STATE ===== */
let type = 'number';
let mode = 'range';
let spinning = false;
let history = JSON.parse(localStorage.getItem('lm_history') || '[]');

/* ===== DOM ===== */
const $ = id => document.getElementById(id);
const canvas = $('wheelCanvas');
const ctx = canvas.getContext('2d');

/* ===== HELPERS ===== */
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/* ===== THEME ===== */
const VALID_THEMES = ['green', 'purple', 'dark'];

function setTheme(t) {
    const theme = VALID_THEMES.includes(t) ? t : 'green';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('lm_theme', theme);
    document.querySelectorAll('.theme').forEach(el => {
        el.classList.toggle('active', el.dataset.theme === theme);
    });
    drawWheel(getPool(), 0);
}

/* ===== ÂM THANH TICK TICK ===== */
let audioCtx = null;
function playTick() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.05);
        
        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    } catch (e) { console.log("Lỗi âm thanh:", e); }
}

/* ===== WHEEL ===== */
const WHEEL_COLORS_GREEN  = ['#14532d','#166534','#15803d','#16a34a','#22c55e','#4ade80','#86efac','#0d4a22','#1a6b35','#2d9152'];
const WHEEL_COLORS_PURPLE = ['#2e1065','#3b0764','#4c1d95','#5b21b6','#6d28d9','#7c3aed','#8b5cf6','#a78bfa','#1e1060','#3b1490'];
const WHEEL_COLORS_DARK   = ['#1c1c1c','#292524','#44403c','#78716c','#a8a29e','#92400e','#78350f','#451a03','#1c1917','#57534e'];

function getThemeColors() {
    const t = localStorage.getItem('lm_theme') || 'green';
    if (t === 'purple') return WHEEL_COLORS_PURPLE;
    if (t === 'dark') return WHEEL_COLORS_DARK;
    return WHEEL_COLORS_GREEN;
}

function drawWheel(items, rotation) {
    const w = canvas.width, cx = w / 2, cy = w / 2, r = cx - 4;
    ctx.clearRect(0, 0, w, w);

    const colors = getThemeColors();
    // Giới hạn vẽ tối đa 150 ô để tránh lag và hiển thị phân vùng rõ ràng
    const displayItems = items.length === 0 ? ['?'] : items.slice(0, 150);
    const slice = (2 * Math.PI) / displayItems.length;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4ade80';

    displayItems.forEach((item, i) => {
        const start = rotation + i * slice;
        const end = start + slice;

        // Vẽ ô
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, start, end);
        ctx.closePath();
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();

        // Vẽ viền
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, start, end);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Chỉ vẽ chữ nếu số lượng ô <= 100 để tránh rối mắt
        if (displayItems.length <= 100) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(start + slice / 2);
            ctx.textAlign = 'right';
            ctx.fillStyle = '#fff';
            
            // Cỡ chữ tự co giãn theo số lượng ô
            const fontSize = Math.max(7, Math.min(14, Math.floor((r * 2 * Math.PI) / displayItems.length * 0.6)));
            ctx.font = `bold ${fontSize}px Be Vietnam Pro, Arial`;
            ctx.shadowColor = 'rgba(0,0,0,.6)';
            ctx.shadowBlur = 4;
            const label = String(item).length > 8 ? String(item).slice(0, 7) + '…' : String(item);
            ctx.fillText(label, r - 10, fontSize / 2 - 1);
            ctx.restore();
        }
    });

    // Tâm vòng quay
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, 2 * Math.PI);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Viền ngoài
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, 2 * Math.PI);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
}

/* ===== POOL ===== */
function getPool() {
    const used = history.map(h => {
        const idx = h.indexOf(': ');
        return idx !== -1 ? h.slice(idx + 2).trim() : '';
    });
    // Trải phẳng lịch sử nếu có quay nhiều kết quả cùng lúc
    const usedItems = used.flatMap(u => u.split(', '));

    if (type === 'number') {
        if (mode === 'range') {
            const rawMin = parseInt($('min').value, 10);
            const rawMax = parseInt($('max').value, 10);
            const mn = Number.isNaN(rawMin) ? 1 : rawMin;
            const mx = Number.isNaN(rawMax) ? 50 : rawMax;
            if (mn > mx) return [];
            return Array.from({ length: mx - mn + 1 }, (_, i) => mn + i)
                .filter(n => !usedItems.includes(String(n)));
        }
        return $('list').value.split(',')
            .map(x => x.trim()).filter(x => x && !usedItems.includes(x));
    }
    return $('nameList').value.split(',')
        .map(x => x.trim()).filter(x => x && !usedItems.includes(x));
}

/* ===== RENDER HISTORY ===== */
function renderHistory() {
    $('history').innerHTML = history.length
        ? [...history].reverse().slice(0, 30).map(escapeHtml).join('<br>')
        : '<span style="color:var(--text-muted);font-size:12px">Chưa có lịch sử</span>';
}
renderHistory();
drawWheel(getPool(), 0);

/* ===== SPIN ===== */
function spin() {
    if (spinning) return;
    if (type === 'number' && mode === 'range') {
        const rawMin = parseInt($('min').value, 10);
        const rawMax = parseInt($('max').value, 10);
        const mn = Number.isNaN(rawMin) ? 1 : rawMin;
        const mx = Number.isNaN(rawMax) ? 50 : rawMax;
        if (mn > mx) { alert('Số bắt đầu không được lớn hơn số kết thúc!'); return; }
    }
    const pool = getPool();
    if (!pool.length) { alert('Hết kết quả! Hãy reset lịch sử để quay lại.'); return; }

    const rawCount = parseInt($('count').value, 10);
    const count = Math.max(1, Math.min(Number.isNaN(rawCount) ? 1 : rawCount, pool.length));
    const duration = parseInt($('time').value, 10) || 5000;

    // 1. Rig Mode check
    let rigTarget = null;
    if ($('rigMode').checked && $('rigValue').value.trim()) {
        const rv = $('rigValue').value.trim();
        const normPool = pool.map(x => String(x).trim());
        const idx = normPool.indexOf(rv);
        if (idx !== -1) rigTarget = pool[idx];
    }

    // 2. Chọn trước kết quả (Fisher-Yates shuffle)
    const results = [];
    const shuffled = shuffleArray(pool);
    
    if (rigTarget !== null) {
        const idx = shuffled.findIndex(x => String(x).trim() === String(rigTarget).trim());
        if (idx > -1) shuffled.splice(idx, 1);
        results.push(rigTarget);
    }
    while (results.length < count && shuffled.length > 0) {
        results.push(shuffled.pop());
    }

    // 3. Đảm bảo kết quả nằm trong giới hạn 150 ô hiển thị
    const winnerIdxInPool = pool.findIndex(x => String(x) === String(results[0]));
    if (winnerIdxInPool >= 150) {
        const temp = pool[0];
        pool[0] = pool[winnerIdxInPool];
        pool[winnerIdxInPool] = temp;
    }

    const displayItems = pool.slice(0, 150);
    const slice = (2 * Math.PI) / displayItems.length;
    const targetIdx = displayItems.findIndex(x => String(x) === String(results[0]));
    
    // 4. TÍNH TOÁN GÓC DỪNG CHÍNH XÁC
    // Tính góc chuẩn để tâm của ô trúng thưởng nằm đúng vào vị trí mũi kim (-PI / 2)
    let baseTargetRot = -Math.PI / 2 - (targetIdx + 0.5) * slice;
    
    // Chuẩn hóa góc về khoảng [0, 2PI] để dễ tính toán
    baseTargetRot = (baseTargetRot % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    
    // Thêm dao động nhỏ để kim dừng ngẫu nhiên tự nhiên (không cứng nhắc nằm chính giữa)
    const randomOffset = (Math.random() * 0.8 - 0.4) * slice;
    baseTargetRot += randomOffset;
    
    // Ép số vòng quay phải là SỐ NGUYÊN để không làm sai lệch góc
    const spins = 10 + Math.floor(Math.random() * 5); 
    const totalRotation = baseTargetRot + (Math.PI * 2) * spins; 

    spinning = true;
    $('spinBtn').disabled = true;
    $('spinBtn').textContent = '⏳ Đang quay...';

    const startTime = performance.now();
    let lastTickSlice = -1;

    // Kích hoạt âm thanh
    if(audioCtx && audioCtx.state === 'suspended') audioCtx.resume();

    function animateWheel(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 4); // Easing mượt
        const rot = totalRotation * ease; 
        
        drawWheel(pool, rot);

        // Theo dõi xem mũi kim đang chạm vào ô nào để nháy kết quả & kêu tick
        const currentAngleAtTop = (-rot - Math.PI / 2);
        const currentSliceRaw = Math.floor(currentAngleAtTop / slice);
        const normalizedSlice = ((currentSliceRaw % displayItems.length) + displayItems.length) % displayItems.length;

        if (lastTickSlice !== -1 && lastTickSlice !== normalizedSlice) {
            playTick();
            $('resultValues').innerHTML = `<span class="result-spinning">${escapeHtml(displayItems[normalizedSlice])}</span>`;
        }
        lastTickSlice = normalizedSlice;

        if (progress < 1) {
            requestAnimationFrame(animateWheel);
        } else {
            // Ép vẽ khung hình cuối cùng để căn khớp tuyệt đối
            drawWheel(pool, totalRotation);
            finalize(pool, results, totalRotation);
        }
    }
    
    requestAnimationFrame(animateWheel);
}

function finalize(pool, results, finalRot) {
    /* Hiển thị kết quả thật */
    $('resultValues').innerHTML = results.map((r, i) =>
        `<span class="result-value" style="animation-delay:${i * 80}ms">${escapeHtml(r)}</span>`
    ).join('');

    /* Ghi lịch sử */
    const ts = new Date().toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const prefix = type === 'number' ? '🎉' : '👤';
    const rec = `${ts} ${prefix}: ${results.join(', ')}`;
    history.push(rec);
    localStorage.setItem('lm_history', JSON.stringify(history));
    renderHistory();

    /* Giữ nguyên bánh xe cũ lúc đang có đủ kết quả.
       Đến lần ấn QUAY tiếp theo, hàm getPool() tự động loại bỏ người trúng cũ. */
    drawWheel(pool, finalRot);

    /* Bắn pháo hoa */
    firework(results.length);

    spinning = false;
    $('spinBtn').disabled = false;
    $('spinBtn').textContent = '⚡ QUAY NGAY';
}

/* ===== FIREWORK ===== */
function firework(count = 1) {
    const total = Math.min(20 + count * 8, 60);
    for (let i = 0; i < total; i++) {
        const f = document.createElement('div');
        f.className = 'firework';
        f.style.left = (30 + Math.random() * 40) + 'vw';
        f.style.top = (20 + Math.random() * 40) + 'vh';
        f.style.background = `hsl(${Math.random() * 360},100%,60%)`;
        f.style.setProperty('--x', `${Math.random() * 300 - 150}px`);
        f.style.setProperty('--y', `${Math.random() * 300 - 150}px`);
        document.body.appendChild(f);
        setTimeout(() => f.remove(), 900);
    }
}

/* ===== EXPORT ===== */
function exportHistory() {
    if (!history.length) { alert('Chưa có lịch sử để xuất!'); return; }
    const content = '=== QUAY MAY MẮN — LỊCH SỬ ===\n\n' + history.join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lich-su-quay-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
}

/* ===== RESET ===== */
function resetHistory() {
    if (!confirm('Xóa toàn bộ lịch sử?')) return;
    history = [];
    localStorage.removeItem('lm_history');
    renderHistory();
    $('resultValues').innerHTML = '<span style="color:var(--text-muted);font-size:14px">Nhấn QUAY để bắt đầu</span>';
    drawWheel(getPool(), 0);
}

/* ===== EVENTS ===== */
// Theme
document.querySelectorAll('.theme').forEach(el => {
    el.onclick = () => setTheme(el.dataset.theme);
});

// Type tabs
document.querySelectorAll('.type-tab').forEach((tab, i) => {
    tab.onclick = () => {
        type = tab.dataset.type;
        document.querySelectorAll('.type-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        $('numberMode').classList.toggle('hidden', type !== 'number');
        $('nameMode').classList.toggle('hidden', type !== 'name');
        drawWheel(getPool(), 0);
    };
});

// Mode buttons
document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.onclick = () => {
        mode = btn.dataset.mode;
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        $('rangeMode').classList.toggle('hidden', mode !== 'range');
        $('listMode').classList.toggle('hidden', mode !== 'list');
        drawWheel(getPool(), 0);
    };
});

// Live wheel redraw on input change
['min', 'max', 'list', 'nameList'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('input', () => drawWheel(getPool(), 0));
});

// Buttons
$('spinBtn').onclick = spin;
$('resetBtn').onclick = resetHistory;
$('exportBtn').onclick = exportHistory;

// RIG: Ctrl+Alt+R
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        $('rigPanel').classList.toggle('hidden');
    }
});

/* ===== INIT THEME ===== */
setTheme(localStorage.getItem('lm_theme') || 'green');

/* ===== HIỆU ỨNG NOEL (TUYẾT + ÔNG GIÀ NOEL MINI) & TẾT (HOA MAI/ĐÀO + MÚA LÂN MINI) ===== */
(function () {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const TET_DATES = {
        2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26',
        2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23', 2032: '2032-02-11'
    };

    function detectSeason() {
        const params = new URLSearchParams(window.location.search);
        const h = (params.get('holiday') || params.get('effect') || '').toLowerCase();
        if (h === 'none') return null;
        if (h === 'noel' || h === 'snow') return 'noel';
        if (h === 'tet' || h === 'petal') return 'tet';

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        const day = now.getDate();

        const tetIso = TET_DATES[year];
        if (tetIso) {
            const [y, mo, da] = tetIso.split('-').map(Number);
            const today = new Date(year, now.getMonth(), day);
            const tetDay = new Date(y, mo - 1, da);
            const diff = Math.round((today - tetDay) / 86400000);
            if (diff >= -7 && diff <= 9) return 'tet';
        }
        if (month === 12 && day >= 1 && day <= 26) return 'noel';
        return null;
    }

    const season = detectSeason();
    if (!season) return;
    const isMobile = window.innerWidth <= 600;

    // 1. Ông già Noel & tuần lộc (Noel) / Múa lân mini & Ông Địa (Tết) chạy sát mép trên
    (function initParade(mode) {
        if (!document.getElementById('rcd-seasonal-style')) {
            const style = document.createElement('style');
            style.id = 'rcd-seasonal-style';
            style.textContent = `
                .rcd-parade-track{position:fixed;top:8px;left:0;width:100%;height:96px;pointer-events:none;z-index:9998;overflow:hidden}
                .rcd-santa-runner,.rcd-lion-runner{position:absolute;top:6px;left:-190px;opacity:0;will-change:transform}
                .rcd-santa-runner{width:136px;filter:drop-shadow(0 4px 8px rgba(10,25,18,.28))}
                .rcd-lion-runner{width:134px;filter:drop-shadow(0 4px 8px rgba(130,35,10,.28))}
                .rcd-santa-runner img,.rcd-lion-runner img{width:100%;height:auto;display:block;user-select:none}
                .rcd-santa-runner.flying{animation:rcdSubSantaGlide 12.5s linear forwards}
                .rcd-lion-runner.running{animation:rcdSubLionParade 13.5s linear forwards}
                .rcd-santa-bob{animation:rcdSubSantaBob 1.4s ease-in-out infinite}
                .rcd-lion-hop{animation:rcdSubLionHop .72s ease-in-out infinite}
                @keyframes rcdSubSantaGlide{0%{transform:translateX(0);opacity:0}4%{opacity:1}94%{opacity:1}100%{transform:translateX(calc(100vw + 240px));opacity:0}}
                @keyframes rcdSubSantaBob{0%,100%{transform:translateY(0) rotate(-1.2deg)}50%{transform:translateY(-5px) rotate(1.3deg)}}
                @keyframes rcdSubLionParade{0%{transform:translateX(0);opacity:0}4%{opacity:1}94%{opacity:1}100%{transform:translateX(calc(100vw + 240px));opacity:0}}
                @keyframes rcdSubLionHop{0%,100%{transform:translateY(0) rotate(-1.4deg)}45%{transform:translateY(-6px) rotate(1.7deg)}70%{transform:translateY(-1px) rotate(-.4deg)}}
                .rcd-parade-dot{position:absolute;width:4.5px;height:4.5px;border-radius:50%;pointer-events:none;animation:rcdSubDotFade .92s ease-out forwards}
                @keyframes rcdSubDotFade{0%{opacity:.95;transform:scale(1) translate(0,0)}100%{opacity:0;transform:scale(.2) translate(-14px,6px)}}
                @media (max-width:600px){
                    .rcd-parade-track{top:4px;height:78px}
                    .rcd-santa-runner{width:106px;left:-150px}
                    .rcd-lion-runner{width:104px;left:-150px}
                }
            `;
            document.head.appendChild(style);
        }

        const isNoel = mode === 'noel';
        const track = document.createElement('div');
        track.id = isNoel ? 'noelSantaTrack' : 'tetLionTrack';
        track.className = 'rcd-parade-track';
        track.setAttribute('aria-hidden', 'true');
        track.innerHTML = isNoel
            ? '<div class="rcd-santa-runner" id="rcdParadeRunner"><div class="rcd-santa-bob"><img src="assets/santa-sleigh.webp" alt="" width="640" height="268" decoding="async" draggable="false"></div></div>'
            : '<div class="rcd-lion-runner" id="rcdParadeRunner"><div class="rcd-lion-hop"><img src="assets/tet-lion-dance.webp" alt="" width="640" height="346" decoding="async" draggable="false"></div></div>';
        document.body.appendChild(track);

        const runner = document.getElementById('rcdParadeRunner');
        if (!runner) return;
        const activeCls = isNoel ? 'flying' : 'running';
        let dotTimer = null;
        let nextTimer = null;

        const stopDots = () => { if (dotTimer) { clearInterval(dotTimer); dotTimer = null; } };
        const launch = () => {
            if (document.hidden) { nextTimer = setTimeout(launch, 6000); return; }
            runner.classList.remove(activeCls);
            void runner.offsetWidth;
            runner.classList.add(activeCls);
            stopDots();
            dotTimer = setInterval(() => {
                if (document.hidden) return;
                const rect = runner.getBoundingClientRect();
                const trackRect = track.getBoundingClientRect();
                if (rect.left > window.innerWidth + 40) { stopDots(); return; }
                if (rect.right < 0) return;
                const dot = document.createElement('span');
                dot.className = 'rcd-parade-dot';
                dot.style.background = isNoel
                    ? 'radial-gradient(circle, #fff8d6 0%, #f5b942 60%, transparent 100%)'
                    : (Math.random() < 0.6 ? 'radial-gradient(circle, #fff3b0, #f5b942)' : 'radial-gradient(circle, #ff8a80, #e53935)');
                dot.style.left = Math.max(0, rect.left + 8) + 'px';
                dot.style.top = (rect.top - trackRect.top + rect.height * 0.58 + (Math.random() - 0.5) * 14) + 'px';
                track.appendChild(dot);
                setTimeout(() => dot.remove(), 940);
            }, isMobile ? 220 : 165);
        };

        runner.addEventListener('animationend', () => {
            stopDots();
            runner.classList.remove(activeCls);
            clearTimeout(nextTimer);
            nextTimer = setTimeout(launch, 22000);
        });
        document.addEventListener('visibilitychange', () => { if (document.hidden) stopDots(); });
        nextTimer = setTimeout(launch, 2000);
    })(season);

    // 2. Tuyết tinh thể 6 cánh (Noel) / Hoa mai & hoa đào 5 cánh (Tết) trên Canvas
    const canvas = document.createElement('canvas');
    canvas.id = season === 'noel' ? 'snow-canvas' : 'holiday-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:9999;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const makeOffscreen = (drawFn) => {
        const size = 64;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        drawFn(off.getContext('2d'), size / 2, size / 2);
        return off;
    };

    const createSnowSprite = (variant) => makeOffscreen((c, cx, cy) => {
        if (variant === 2) {
            const grad = c.createRadialGradient(cx, cy, 1, cx, cy, 20);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            grad.addColorStop(0.5, 'rgba(205, 236, 255, 0.45)');
            grad.addColorStop(1, 'rgba(205, 236, 255, 0)');
            c.fillStyle = grad;
            c.beginPath();
            c.arc(cx, cy, 20, 0, Math.PI * 2);
            c.fill();
            return;
        }

        c.translate(cx, cy);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = '#eef7ff';
        c.shadowColor = 'rgba(180, 228, 255, 0.55)';
        c.shadowBlur = 6;

        const armLen = variant === 0 ? 23 : 24;
        c.lineWidth = variant === 0 ? 2.1 : 1.7;

        for (let i = 0; i < 6; i++) {
            c.save();
            c.rotate((i * Math.PI) / 3);
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(0, -armLen);
            c.stroke();

            if (variant === 0) {
                [{ y: -9, len: 6.5, angle: 0.72 }, { y: -16, len: 5.2, angle: 0.68 }].forEach(b => {
                    c.beginPath();
                    c.moveTo(0, b.y);
                    c.lineTo(-Math.sin(b.angle) * b.len, b.y - Math.cos(b.angle) * b.len);
                    c.moveTo(0, b.y);
                    c.lineTo(Math.sin(b.angle) * b.len, b.y - Math.cos(b.angle) * b.len);
                    c.stroke();
                });
            } else {
                c.beginPath();
                c.moveTo(0, -14); c.lineTo(-5.5, -19.5);
                c.moveTo(0, -14); c.lineTo(5.5, -19.5);
                c.stroke();
                c.beginPath();
                c.moveTo(0, -7); c.lineTo(-3.2, -10.2); c.lineTo(0, -13.4); c.lineTo(3.2, -10.2);
                c.closePath();
                c.stroke();
            }
            c.restore();
        }
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(0, 0, 2.8, 0, Math.PI * 2);
        c.fill();
    });

    const createFlowerSprite = (isMai) => makeOffscreen((c, cx, cy) => {
        c.translate(cx, cy);
        c.shadowColor = 'rgba(0, 0, 0, 0.16)';
        c.shadowBlur = 3;
        for (let i = 0; i < 5; i++) {
            c.save();
            c.rotate((i * Math.PI * 2) / 5);
            const grad = c.createRadialGradient(0, -4, 1, 0, -13, 16);
            if (isMai) {
                grad.addColorStop(0, '#d97706');
                grad.addColorStop(0.28, '#facc15');
                grad.addColorStop(0.85, '#fde047');
                grad.addColorStop(1, '#fef08a');
            } else {
                grad.addColorStop(0, '#be185d');
                grad.addColorStop(0.25, '#f472b6');
                grad.addColorStop(0.75, '#fbcfe8');
                grad.addColorStop(1, '#fff1f2');
            }
            c.fillStyle = grad;
            c.beginPath();
            c.moveTo(0, -2);
            c.bezierCurveTo(9, -6, 11, -20, 3, -24);
            c.quadraticCurveTo(0, -21, -3, -24);
            c.bezierCurveTo(-11, -20, -9, -6, 0, -2);
            c.fill();
            c.restore();
        }
        c.shadowBlur = 0;
        c.strokeStyle = isMai ? '#b45309' : '#f59e0b';
        c.lineWidth = 1.1;
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI * 2) / 10;
            const r = i % 2 === 0 ? 8.5 : 6.2;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            c.stroke();
            c.fillStyle = isMai ? '#fef08a' : '#fde047';
            c.beginPath();
            c.arc(Math.cos(a) * r, Math.sin(a) * r, 1.4, 0, Math.PI * 2);
            c.fill();
        }
        c.fillStyle = isMai ? '#92400e' : '#9d174d';
        c.beginPath();
        c.arc(0, 0, 2.3, 0, Math.PI * 2);
        c.fill();
    });

    const sprites = season === 'noel'
        ? [createSnowSprite(0), createSnowSprite(1), createSnowSprite(2)]
        : [createFlowerSprite(true), createFlowerSprite(false)];

    const count = season === 'noel' ? (isMobile ? 22 : 42) : (isMobile ? 16 : 28);
    const items = [];
    const createItem = (randomY) => {
        const depth = 0.35 + Math.random() * 0.65;
        if (season === 'noel') {
            const isSoft = depth < 0.52;
            const variant = isSoft ? 2 : (Math.random() < 0.55 ? 0 : 1);
            const size = isSoft ? (6 + depth * 10) : (11 + depth * 12);
            return {
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -size - Math.random() * 60,
                depth, variant, size,
                vy: 24 + depth * 44,
                vxBase: (Math.random() - 0.5) * 14,
                swayAmp: 12 + depth * 20,
                swaySpeed: 0.7 + Math.random() * 1.1,
                phase: Math.random() * Math.PI * 2,
                rotation: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.85,
                opacity: isSoft ? (0.35 + depth * 0.45) : (0.5 + depth * 0.42),
                noRotate: variant === 2
            };
        }
        const size = 15 + depth * 13;
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -size - Math.random() * 60,
            depth,
            variant: Math.random() < 0.5 ? 0 : 1,
            size,
            vy: 20 + depth * 32,
            vxBase: (Math.random() - 0.5) * 12,
            swayAmp: 16 + depth * 22,
            swaySpeed: 0.6 + Math.random() * 0.9,
            phase: Math.random() * Math.PI * 2,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 1.1,
            opacity: 0.72 + depth * 0.25,
            noRotate: false
        };
    };
    for (let i = 0; i < count; i++) items.push(createItem(true));

    let targetWind = 0;
    let currentWind = 0;
    if (!isMobile) {
        window.addEventListener('mousemove', (e) => {
            targetWind = ((e.clientX / Math.max(width, 1)) - 0.5) * 26;
        }, { passive: true });
    }

    let rafId = null;
    let lastTime = performance.now();
    const tick = (now) => {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        currentWind += (targetWind - currentWind) * Math.min(dt * 2, 1);
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < items.length; i++) {
            const f = items[i];
            f.phase += f.swaySpeed * dt;
            f.rotation += f.rotSpeed * dt;
            f.y += f.vy * dt;
            f.x += (f.vxBase + Math.sin(f.phase) * f.swayAmp + currentWind * f.depth) * dt;
            if (f.y > height + f.size) { items[i] = createItem(false); continue; }
            if (f.x < -f.size) f.x = width + f.size;
            else if (f.x > width + f.size) f.x = -f.size;

            ctx.save();
            ctx.globalAlpha = f.opacity;
            ctx.translate(f.x, f.y);
            if (!f.noRotate) ctx.rotate(f.rotation);
            ctx.drawImage(sprites[f.variant], -f.size / 2, -f.size / 2, f.size, f.size);
            ctx.restore();
        }
        rafId = requestAnimationFrame(tick);
    };

    const start = () => { if (rafId === null) { lastTime = performance.now(); rafId = requestAnimationFrame(tick); } };
    const stop = () => { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } };
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
    window.addEventListener('resize', resize, { passive: true });
    start();
})();

(() => {
    const yearEl = document.getElementById('footerYear');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
