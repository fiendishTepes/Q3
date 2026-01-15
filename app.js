/**
 * WPA Quiz Master - Main Logic
 * Version: Final (Random 100/300 + UI Upgrade + Back Home)
 */

// รายชื่อหมวดวิชา
const CATEGORIES = {
    'math': 'คณิตศาสตร์',
    'science': 'วิทยาศาสตร์',
    'english': 'ภาษาอังกฤษ',
    'thai': 'ภาษาไทย',
    'social': 'สังคมศึกษา',
    'law': 'กฎหมาย',
    'general': 'ความรู้ทั่วไป'
};

// ==========================================
// 1. SYSTEM & USER MANAGEMENT
// ==========================================

function loadUserList() {
    const users = JSON.parse(localStorage.getItem('wpa_users')) || [];
    const select = document.getElementById('existingUserSelect');
    if (!select) return;

    select.innerHTML = '<option value="">-- เลือกชื่อของคุณ --</option>';
    users.forEach(user => {
        let option = document.createElement('option');
        option.value = user.name;
        option.text = user.name;
        select.appendChild(option);
    });
}

function loginExisting() {
    const name = document.getElementById('existingUserSelect').value;
    if (name) {
        localStorage.setItem('currentUser', name);
        window.location.href = 'dashboard.html';
    } else {
        alert("กรุณาเลือกชื่อผู้เล่นครับ");
    }
}

function registerNew() {
    const name = document.getElementById('newUserInput').value.trim();
    if (name) {
        let users = JSON.parse(localStorage.getItem('wpa_users')) || [];
        if (users.find(u => u.name === name)) {
            alert("ชื่อนี้มีผู้ใช้แล้วครับ");
            return;
        }
        users.push({ name: name, history: [] });
        localStorage.setItem('wpa_users', JSON.stringify(users));
        localStorage.setItem('currentUser', name);
        window.location.href = 'dashboard.html';
    } else {
        alert("กรุณากรอกชื่อก่อนเริ่มเล่นครับ");
    }
}

function initDashboard() {
    const currentUser = localStorage.getItem('currentUser');
    if (!currentUser) { window.location.href = 'index.html'; return; }
    
    const playerNameEl = document.getElementById('playerName');
    if(playerNameEl) playerNameEl.innerText = currentUser;

    const btnContainer = document.getElementById('categoryButtons');
    const rankSelect = document.getElementById('rankCategorySelect');

    if (!btnContainer) return;

    btnContainer.innerHTML = '';
    rankSelect.innerHTML = '';

    const colors = ['bg-primary', 'bg-success', 'bg-danger', 'bg-warning', 'bg-info', 'bg-secondary', 'bg-dark'];
    let i = 0;

    for (const [key, label] of Object.entries(CATEGORIES)) {
        let col = document.createElement('div');
        col.className = 'col-6 col-md-4 col-lg-3';
        let colorClass = colors[i % colors.length]; i++;
        let textClass = colorClass === 'bg-warning' ? 'text-dark' : 'text-white';

        col.innerHTML = `
            <div class="card h-100 shadow-sm border-0" onclick="selectCategory('${key}')" style="cursor: pointer; transition: transform 0.2s;">
                <div class="card-body text-center d-flex flex-column justify-content-center align-items-center py-4 ${colorClass} rounded">
                    <h5 class="card-title fw-bold mb-0 ${textClass}">${label}</h5>
                    <small class="mt-2 opacity-75 ${textClass}">แตะเพื่อเริ่มสอบ</small>
                </div>
            </div>
        `;
        
        col.onmouseenter = function() { this.querySelector('.card').style.transform = 'scale(1.05)'; };
        col.onmouseleave = function() { this.querySelector('.card').style.transform = 'scale(1)'; };

        btnContainer.appendChild(col);

        let opt = document.createElement('option');
        opt.value = key;
        opt.text = label;
        rankSelect.appendChild(opt);
    }
    updateLeaderboard();
}

function selectCategory(key) {
    localStorage.setItem('currentCategoryKey', key);
    localStorage.setItem('currentCategoryName', CATEGORIES[key]);
    window.location.href = 'game.html';
}

function logout() {
    if(confirm("ต้องการออกจากระบบใช่ไหมครับ?")) {
        localStorage.removeItem('currentUser');
        window.location.href = 'index.html';
    }
}

function updateLeaderboard() {
    const key = document.getElementById('rankCategorySelect').value;
    const users = JSON.parse(localStorage.getItem('wpa_users')) || [];
    const list = document.getElementById('leaderboardList');
    list.innerHTML = '';

    let rankings = users.map(u => {
        let best = 0;
        if (u.history) {
            const scores = u.history.filter(h => h.categoryKey === key).map(h => h.score);
            if (scores.length > 0) best = Math.max(...scores);
        }
        return { name: u.name, score: best };
    });

    rankings.sort((a, b) => b.score - a.score);
    const top3 = rankings.slice(0, 3);

    top3.forEach((r, idx) => {
        if (r.score > 0) {
            let icon = ['🥇', '🥈', '🥉'][idx] || '';
            list.innerHTML += `
                <li class="list-group-item d-flex justify-content-between align-items-center">
                    <span>${icon} ${idx + 1}. ${r.name}</span>
                    <span class="badge bg-warning text-dark rounded-pill fs-6">${r.score}</span>
                </li>`;
        }
    });

    if (list.innerHTML === '') {
        list.innerHTML = '<li class="list-group-item text-center text-muted py-3">ยังไม่มีผู้ทำคะแนน</li>';
    }
}

// ==========================================
// 2. GAME LOGIC (Randomizer & Gameplay)
// ==========================================

let timerInterval;
let questions = []; // เก็บ 100 ข้อที่สุ่มมาเล่นรอบนี้

// ฟังก์ชันสุ่มและตัดอาเรย์ (Fisher-Yates Shuffle)
function getRandomSubset(arr, count) {
    if (!arr || arr.length === 0) return [];
    if (arr.length <= count) return arr; // ถ้ามีน้อยกว่าที่ขอ ก็เอามาหมดเลย

    let shuffled = [...arr]; // Copy array
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // Swap
    }
    return shuffled.slice(0, count);
}

function startGame() {
    // 1. ดึงคลังข้อสอบทั้งหมด (เช่น 300 ข้อ)
    const allQuestionsPool = window.loadedQuestions || [];
    
    // 2. สุ่มมาแค่ 100 ข้อ
    questions = getRandomSubset(allQuestionsPool, 100);

    const catName = localStorage.getItem('currentCategoryName');
    const titleEl = document.getElementById('categoryTitle');
    if(titleEl) titleEl.innerText = catName;

    if (questions.length === 0) {
        alert("ไม่พบข้อมูลคำถาม! กรุณาตรวจสอบไฟล์คำถาม");
        window.location.href = 'dashboard.html';
        return;
    }

    renderQuestions();
    startTimer(30 * 60); // 30 นาที
}

function renderQuestions() {
    const container = document.getElementById('questionsContainer');
    container.innerHTML = '';

    questions.forEach((q, idx) => {
        // idx+1 คือเลขข้อที่โชว์ผู้เล่น (1-100)
        // เราจะไม่โชว์ q.id จริง เพื่อไม่ให้ผู้เล่นงงเวลามันกระโดด
        
        let html = `
        <div class="card mb-4 question-card" id="card_${idx}">
            <div class="card-body p-4">
                <span class="badge bg-light text-dark mb-2 border">ข้อที่ ${idx + 1} / ${questions.length}</span>
                <h5 class="card-title mb-4 lh-base" style="font-size: 1.1rem;">${q.text}</h5>
                <div class="options-grid">
                    ${q.options.map((opt, optIdx) => `
                        <input class="form-check-input" type="radio" name="q_${idx}" id="q_${idx}_opt_${optIdx}" value="${optIdx}">
                        <label class="option-label" for="q_${idx}_opt_${optIdx}" id="label_${idx}_${optIdx}">
                            ${opt}
                        </label>
                    `).join('')}
                </div>
            </div>
        </div>`;
        container.innerHTML += html;
    });
    
    // อัปเดตจำนวนข้อใน Modal
    document.getElementById('totalQuestionsCount').innerText = questions.length;
}

function startTimer(duration) {
    let timer = duration;
    const display = document.getElementById('timer');
    
    timerInterval = setInterval(() => {
        let m = parseInt(timer / 60, 10);
        let s = parseInt(timer % 60, 10);

        m = m < 10 ? "0" + m : m;
        s = s < 10 ? "0" + s : s;

        display.textContent = m + ":" + s;

        if (timer < 60) display.classList.replace('text-dark', 'text-danger');

        if (--timer < 0) {
            finishGame();
        }
    }, 1000);
}

function finishGame() {
    clearInterval(timerInterval);
    let score = 0;

    questions.forEach((q, idx) => {
        const selected = document.querySelector(`input[name="q_${idx}"]:checked`);
        const userAns = selected ? parseInt(selected.value) : -1;
        
        q.userAnswer = userAns;

        if (userAns === q.correct) {
            score++;
        }
    });

    saveScore(score);

    document.getElementById('finalScore').innerText = score;
    new bootstrap.Modal(document.getElementById('scoreModal')).show();

    // Disable inputs
    document.querySelectorAll('input[type="radio"]').forEach(i => i.disabled = true);
    document.getElementById('submitBtn').style.display = 'none';
}

function saveScore(score) {
    const currentUser = localStorage.getItem('currentUser');
    const catKey = localStorage.getItem('currentCategoryKey');
    let users = JSON.parse(localStorage.getItem('wpa_users')) || [];

    let uIdx = users.findIndex(u => u.name === currentUser);
    if (uIdx !== -1) {
        if (!users[uIdx].history) users[uIdx].history = [];
        
        users[uIdx].history.push({
            categoryKey: catKey,
            score: score,
            date: new Date().toISOString()
        });

        localStorage.setItem('wpa_users', JSON.stringify(users));
    }
}

function showSolutions() {
    questions.forEach((q, idx) => {
        q.options.forEach((opt, optIdx) => {
            const label = document.getElementById(`label_${idx}_${optIdx}`);
            
            label.classList.remove('correct-answer-style', 'wrong-answer-style', 'solution-highlight');

            // 1. ตรวจสอบคำตอบผู้เล่น
            if (q.userAnswer === optIdx) {
                if (q.userAnswer === q.correct) {
                    label.classList.add('correct-answer-style'); 
                } else {
                    label.classList.add('wrong-answer-style'); 
                }
            }

            // 2. เฉลยข้อที่ถูก (ถ้าผู้เล่นตอบผิด หรือไม่ได้ตอบ)
            if (optIdx === q.correct && q.userAnswer !== q.correct) {
                label.classList.add('solution-highlight');
            }
        });
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // แสดงปุ่มกลับหน้าแรก
    const backBtnArea = document.getElementById('backHomeArea');
    if (backBtnArea) {
        backBtnArea.classList.remove('d-none');
        backBtnArea.style.opacity = 0;
        setTimeout(() => {
            backBtnArea.style.transition = 'opacity 1s';
            backBtnArea.style.opacity = 1;
        }, 100);
    }
}