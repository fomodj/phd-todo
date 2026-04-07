/* ================= 核心状态与工具函数 ================= */
const pad = (n) => n < 10 ? '0' + n : n;
const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const getTimeStr = (dateObj = new Date()) => {
    return `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

const TODAY = getLocalTodayStr();
const CURRENT_YEAR = new Date().getFullYear();

let currentDailyDate = TODAY;
let currentHistoryPage = 1;

document.getElementById('daily-date-picker').value = currentDailyDate;
document.getElementById('history-date-filter').value = TODAY;

let isDarkMode = localStorage.getItem('github_todo_theme') === 'dark';
const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
    document.getElementById('theme-toggle').innerText = isDarkMode ? '☀️' : '🌙';
};
applyTheme();

document.getElementById('theme-toggle').addEventListener('click', () => {
    isDarkMode = !isDarkMode;
    localStorage.setItem('github_todo_theme', isDarkMode ? 'dark' : 'light');
    applyTheme();
});

// ================= 全局自定义异步弹窗引擎 (支持回车/ESC快捷键) =================
window.showSystemDialog = (type, title, message, defaultValue = '') => {
    return new Promise((resolve) => {
        const modal = document.getElementById('system-dialog');
        const titleEl = document.getElementById('dialog-title');
        const msgEl = document.getElementById('dialog-message');
        const inputContainer = document.getElementById('dialog-input-container');
        const inputEl = document.getElementById('dialog-input');
        const btnCancel = document.getElementById('dialog-btn-cancel');
        const btnConfirm = document.getElementById('dialog-btn-confirm');

        titleEl.innerText = title;
        msgEl.innerText = message;

        if (type === 'alert') {
            inputContainer.style.display = 'none';
            btnCancel.style.display = 'none';
        } else if (type === 'confirm') {
            inputContainer.style.display = 'none';
            btnCancel.style.display = 'block';
        } else if (type === 'prompt') {
            inputContainer.style.display = 'block';
            btnCancel.style.display = 'block';
            inputEl.value = defaultValue;
        }

        const newBtnCancel = btnCancel.cloneNode(true);
        btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);
        const newBtnConfirm = btnConfirm.cloneNode(true);
        btnConfirm.parentNode.replaceChild(newBtnConfirm, btnConfirm);

        // 全局键盘监听事件
        const handleKeyDown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                newBtnConfirm.click();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                newBtnCancel.click();
            }
        };

        const closeAndResolve = (val) => {
            document.removeEventListener('keydown', handleKeyDown);
            modal.style.display = 'none';
            resolve(val);
        };

        newBtnCancel.onclick = () => closeAndResolve(type === 'prompt' ? null : false);
        newBtnConfirm.onclick = () => {
            if (type === 'prompt') closeAndResolve(inputEl.value);
            else closeAndResolve(true);
        };

        // 绑定键盘事件
        document.addEventListener('keydown', handleKeyDown);

        modal.style.display = 'flex';

        // 自动聚焦处理
        if (type === 'prompt') {
            inputEl.focus();
            inputEl.select();
        } else {
            newBtnConfirm.focus();
        }
    });
};

window.customAlert = (message, title = "提示") => showSystemDialog('alert', title, message);
window.customConfirm = (message, title = "确认操作") => showSystemDialog('confirm', title, message);
window.customPrompt = (message, defaultValue = '', title = "请输入") => showSystemDialog('prompt', title, message, defaultValue);

// ================= SPA 侧边栏导航逻辑 & 自定义标题 =================
const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
const viewSections = document.querySelectorAll('.main-content .view-section');

navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        navItems.forEach(nav => nav.classList.remove('active'));
        viewSections.forEach(sec => sec.classList.remove('active'));
        item.classList.add('active');
        const targetId = item.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active');
    });
});

let appTitle = localStorage.getItem('github_todo_title') || 'Phd Tracker';
document.getElementById('app-title').innerText = appTitle;
document.title = appTitle;

window.editAppTitle = async () => {
    let newTitle = await customPrompt("修改侧边栏与网页的名称:", appTitle, "自定义名称");
    if (newTitle !== null && newTitle.trim() !== '') {
        appTitle = newTitle.trim();
        localStorage.setItem('github_todo_title', appTitle);
        document.getElementById('app-title').innerText = appTitle;
        if(!isTimerRunning) document.title = appTitle;
    }
};

// ================= 数据初始化 =================
let data = JSON.parse(localStorage.getItem('github_todo_v7')) || {
    tasks: [], projects: [], logs: [], dailyIdeas: {}, reflections: {}, papers: []
};
if (!data.dailyIdeas) data.dailyIdeas = {};
if (!data.reflections) data.reflections = {};
if (!data.papers) data.papers = [];

const saveData = () => { localStorage.setItem('github_todo_v7', JSON.stringify(data)); };

// ================= 🔊 内嵌声光提醒系统 =================
let audioCtx = null;
const initAudio = () => {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
};

const playBeep = () => {
    try {
        if (!audioCtx) initAudio();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.type = 'sine'; osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start(); gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.5);
        osc.stop(audioCtx.currentTime + 0.5);
    } catch(e) {}
};

const showToast = (title, body) => {
    playBeep();
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container'; container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div'); toast.className = 'toast';
    toast.innerHTML = `
        <h4 style="margin:0 0 8px 0; color:var(--accent); font-size:16px;">${title}</h4>
        <p style="margin:0; font-size:14px; color:var(--text-muted); line-height:1.5;">${body}</p>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'fadeOutUp 0.5s ease forwards';
        setTimeout(() => toast.remove(), 500);
    }, 8000);
};

const sendNotification = (title, body) => {
    showToast(title, body);
    if ("Notification" in window && Notification.permission === "granted") {
        try { new Notification(title, { body: body, icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%234f46e5' d='M8 1.5l-8 4 8 4 8-4-8-4zm0 9.5l-6-3v2.5c0 1.5 2.5 3 6 3s6-1.5 6-3v-2.5l-6 3z'/%3E%3C/svg%3E" }); } catch (e) {}
    }
};

// ================= 数据预处理与计算 =================
const migrateData = () => {
    let needSave = false;
    data.tasks.forEach(t => {
        if (t.completed && !t.completedDate) {
            const log = data.logs.find(l => l.refId === t.id && l.type === 'task');
            t.completedDate = log ? log.date : t.date; needSave = true;
        }
    });
    if (needSave) saveData();
};

const getDailyScores = () => {
    const scores = {};
    data.logs.forEach(log => { scores[log.date] = (scores[log.date] || 0) + log.points; });
    return scores;
};

const calculateDashboardStats = () => {
    const dailyScores = getDailyScores();
    const activeDates = Object.keys(dailyScores).filter(date => dailyScores[date] > 0).sort();
    let totalPoints = 0; let totalTasks = data.logs.filter(l => l.type === 'task').length;
    data.logs.forEach(log => totalPoints += log.points);
    if (activeDates.length === 0) return { currentStreak: 0, maxStreak: 0, totalPoints, totalTasks };

    let maxStreak = 0; let tempStreak = 0; let prevDate = null;
    activeDates.forEach(dateStr => {
        if (!prevDate) tempStreak = 1;
        else {
            const diff = Math.round((Date.parse(dateStr + "T00:00:00") - Date.parse(prevDate + "T00:00:00")) / (1000 * 60 * 60 * 24));
            if (diff === 1) tempStreak++; else tempStreak = 1;
        }
        if (tempStreak > maxStreak) maxStreak = tempStreak;
        prevDate = dateStr;
    });

    let currentStreak = 0; let d = new Date(TODAY + "T00:00:00");
    let checkDateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

    if (!activeDates.includes(checkDateStr)) {
        d.setDate(d.getDate() - 1);
        checkDateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    }
    if (activeDates.includes(checkDateStr)) {
        currentStreak = 1;
        while (true) {
            d.setDate(d.getDate() - 1);
            checkDateStr = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
            if (activeDates.includes(checkDateStr)) currentStreak++; else break;
        }
    }
    return { currentStreak, maxStreak, totalPoints, totalTasks };
};

const getLevelClass = (score) => {
    if (!score || score <= 0) return 'level-0';
    if (score <= 3) return 'level-1';
    if (score <= 6) return 'level-2';
    if (score <= 9) return 'level-3'; return 'level-4';
};

// ================= 视图渲染 =================
const renderDashboard = () => {
    const stats = calculateDashboardStats();
    document.getElementById('stat-current-streak').innerHTML = `${stats.currentStreak} <span style="font-size: 14px; font-weight: normal; color: var(--text-muted)">天</span>`;
    document.getElementById('stat-max-streak').innerHTML = `${stats.maxStreak} <span style="font-size: 14px; font-weight: normal; color: var(--text-muted)">天</span>`;
    document.getElementById('stat-total-points').innerText = stats.totalPoints;
    document.getElementById('stat-total-tasks').innerText = stats.totalTasks;
};

const renderPomodoroStats = () => {
    let todayMins = 0, weekMins = 0, monthMins = 0, yearMins = 0;
    const currDate = new Date(TODAY + "T00:00:00"); const dayOfWeek = currDate.getDay() || 7;
    currDate.setDate(currDate.getDate() - dayOfWeek + 1);
    const mondayStr = `${currDate.getFullYear()}-${pad(currDate.getMonth()+1)}-${pad(currDate.getDate())}`;
    const monthStr = TODAY.substring(0, 7); const yearStr = TODAY.substring(0, 4);

    data.logs.forEach(log => {
        if (log.type === 'pomodoro' && log.duration) {
            if (log.date === TODAY) todayMins += log.duration;
            if (log.date >= mondayStr && log.date <= TODAY) weekMins += log.duration;
            if (log.date.startsWith(monthStr)) monthMins += log.duration;
            if (log.date.startsWith(yearStr)) yearMins += log.duration;
        }
    });

    const formatMins = (m) => m >= 60 ? `${(m/60).toFixed(1)} 小时` : `${m} 分钟`;
    document.getElementById('pomo-stat-today').innerText = formatMins(todayMins);
    document.getElementById('pomo-stat-week').innerText = formatMins(weekMins);
    document.getElementById('pomo-stat-month').innerText = formatMins(monthMins);
    document.getElementById('pomo-stat-year').innerText = formatMins(yearMins);
};

const renderPomodoroTimeline = () => {
    const timelineContainer = document.getElementById('pomo-timeline');
    timelineContainer.innerHTML = '';
    const todayPomos = data.logs.filter(log => log.type === 'pomodoro' && log.date === TODAY);
    if (todayPomos.length === 0) {
        timelineContainer.innerHTML = '<div class="empty-text">今天还没有专注记录哦</div>'; return;
    }
    todayPomos.sort((a, b) => a.id - b.id).forEach(log => {
        const timeStr = new Date(log.id).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        const moodEmoji = log.mood ? ` <span style="margin-right: 5px;">${log.mood.split(' ')[0]}</span>` : '';
        const li = document.createElement('li'); li.className = 'timeline-item';
        li.innerHTML = `<div class="timeline-marker"></div><div class="timeline-time">${timeStr}</div><div class="timeline-content">${moodEmoji}${log.title}</div>`;
        timelineContainer.appendChild(li);
    });
};

const populateYearSelector = () => {
    const selector = document.getElementById('year-selector');
    const years = new Set([CURRENT_YEAR]);
    data.logs.forEach(log => years.add(parseInt(log.date.substring(0, 4))));
    const sortedYears = Array.from(years).sort((a, b) => b - a);
    selector.innerHTML = '';
    sortedYears.forEach(year => {
        const option = document.createElement('option'); option.value = year; option.text = `${year} 年`;
        selector.appendChild(option);
    });
    selector.value = CURRENT_YEAR;
};

const renderHeatmap = () => {
    const container = document.getElementById('heatmap-container');
    const monthsContainer = document.getElementById('months-labels');
    container.innerHTML = ''; monthsContainer.innerHTML = '';

    const targetYear = parseInt(document.getElementById('year-selector').value) || CURRENT_YEAR;
    const dailyScores = getDailyScores();
    const startDate = new Date(targetYear, 0, 1); const endDate = new Date(targetYear, 11, 31);
    const firstDayOfWeek = startDate.getDay();

    for(let i = 0; i < firstDayOfWeek; i++) {
        const emptyCell = document.createElement('div'); emptyCell.className = 'heatmap-cell hidden'; container.appendChild(emptyCell);
    }

    let dayCount = 0;
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        if (d.getDate() === 1) {
            const colIndex = Math.floor((firstDayOfWeek + dayCount) / 7);
            const monthLabel = document.createElement('div'); monthLabel.className = 'month-label';
            monthLabel.innerText = `${d.getMonth() + 1}月`; monthLabel.style.left = `${colIndex * 19}px`;
            monthsContainer.appendChild(monthLabel);
        }

        const dateStr = `${targetYear}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const score = dailyScores[dateStr] || 0;
        const cell = document.createElement('div'); cell.className = `heatmap-cell ${getLevelClass(score)}`;

        if (dateStr > TODAY && targetYear === CURRENT_YEAR) cell.title = `${dateStr}: 尚未来临`;
        else cell.title = score === 0 ? `${dateStr}: 无记录` : `${dateStr}: 获得 ${score} 分`;

        cell.onclick = () => {
            document.querySelector('[data-target="view-data"]').click();
            document.getElementById('history-date-filter').value = dateStr;
            currentHistoryPage = 1; renderHistory();
        };
        container.appendChild(cell); dayCount++;
    }
};

const renderDailyTasks = () => {
    const list = document.getElementById('daily-list'); list.innerHTML = '';
    const currentTasks = data.tasks.filter(t => {
        if (t.date === currentDailyDate) return true;
        if (t.completed && t.completedDate === currentDailyDate) return true;
        if (!t.completed && t.date < currentDailyDate && currentDailyDate >= TODAY) return true;
        return false;
    });

    if (currentTasks.length === 0) {
        list.innerHTML = `<p class="empty-text">${currentDailyDate === TODAY ? '今天还没有安排任务' : '这一天没有安排任务'}</p>`; return;
    }

    currentTasks.forEach(task => {
        const li = document.createElement('li'); li.className = `item-row ${task.completed ? 'completed' : ''}`;
        let inheritedBadge = '';
        if (task.date < currentDailyDate) {
            const diffTime = Date.parse(currentDailyDate + "T00:00:00") - Date.parse(task.date + "T00:00:00");
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
            const dayStr = diffDays === 1 ? '昨天' : `${diffDays} 天前`;
            inheritedBadge = !task.completed ? `<span class="badge badge-warning">🔄 继承自${dayStr}</span>` : `<span class="badge" style="background:transparent; border: 1px solid var(--border); color:var(--text-muted); opacity:0.8;">补做自${dayStr}安排</span>`;
        }

        li.innerHTML = `
            <label class="task-label">
                <input type="checkbox" onchange="toggleTask(${task.id})" ${task.completed ? 'checked' : ''}>
                <span class="task-title" onclick="editTaskTitle(${task.id})" title="点击修改任务名称">${task.title}</span>
                <span class="badge" style="cursor:pointer;" onclick="editTaskPoints(${task.id})" title="点击修改分值">+${task.points} 分 ✏️</span>
                ${inheritedBadge}
            </label>
            <button class="btn-text-danger" onclick="deleteTask(${task.id})" title="删除任务">✕</button>
        `;
        list.appendChild(li);
    });
};

const renderProjects = () => {
    const list = document.getElementById('project-list'); list.innerHTML = '';
    if (data.projects.length === 0) { list.innerHTML = '<p class="empty-text">没有正在进行的长期项目</p>'; return; }

    data.projects.forEach(proj => {
        const li = document.createElement('li'); li.className = 'item-row'; const pts = proj.points || 1;
        let metaHtml = '';
        if (proj.deadline) {
            const daysRemaining = Math.ceil((new Date(proj.deadline) - new Date(TODAY)) / (1000 * 60 * 60 * 24));
            let status = daysRemaining < 0 ? '已逾期' : (daysRemaining === 0 ? '今天截止' : `剩 ${daysRemaining} 天`);
            metaHtml = `<span class="badge ${daysRemaining <= 3 ? 'badge-warning' : ''}">🎯 ${status}</span>`;
        } else {
            const hits = data.logs.filter(l => l.type === 'project' && l.refId === proj.id).length;
            metaHtml = `<span class="badge">🔄 已打卡 ${hits} 次</span>`;
        }

        const hasLoggedToday = data.logs.some(l => l.type === 'project' && l.refId === proj.id && l.date === TODAY);
        const btnHtml = hasLoggedToday ? `<button class="btn" style="margin-right:10px; opacity:0.5; cursor: not-allowed;" disabled>今日已打卡 ✓</button>` : `<button class="btn btn-primary" style="margin-right:10px" onclick="logProject(${proj.id})">今日打卡</button>`;

        li.innerHTML = `
            <div style="flex:1; font-weight:500;">
                <span style="cursor:pointer; border-bottom: 1px dashed var(--text-muted);" onclick="editProjectTitle(${proj.id})" title="点击修改项目名称">${proj.title}</span>
                <span class="badge" style="background:var(--badge-bg); color:var(--accent); cursor:pointer;" onclick="editProjectPoints(${proj.id})" title="点击修改每次获得的分数">每次 +${pts} 分 ✏️</span>
                ${metaHtml}
            </div>
            <div>${btnHtml}<button class="btn-text-danger" onclick="deleteProject(${proj.id})" title="结项/删除">✕</button></div>
        `;
        list.appendChild(li);
    });
};

const renderHistory = () => {
    const tbody = document.getElementById('history-list'); tbody.innerHTML = '';
    const filterDate = document.getElementById('history-date-filter').value;
    let displayLogs = [...data.logs].reverse();
    if (filterDate) displayLogs = displayLogs.filter(log => log.date === filterDate);

    const itemsPerPage = 20; const totalItems = displayLogs.length; const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    if (currentHistoryPage > totalPages) currentHistoryPage = totalPages; if (currentHistoryPage < 1) currentHistoryPage = 1;

    const startIndex = (currentHistoryPage - 1) * itemsPerPage;
    const paginatedLogs = displayLogs.slice(startIndex, startIndex + itemsPerPage);
    const infoSpan = document.getElementById('pagination-info');
    const prevBtn = document.getElementById('btn-prev-page'); const nextBtn = document.getElementById('btn-next-page');

    if (paginatedLogs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty-text">该条件下没有任何记录。</td></tr>`;
        infoSpan.innerText = ''; prevBtn.style.display = 'none'; nextBtn.style.display = 'none'; return;
    }

    paginatedLogs.forEach(log => {
        let typeStr = '流水账';
        if (log.type === 'task') typeStr = '日常任务';
        if (log.type === 'project') typeStr = '项目推进';
        if (log.type === 'pomodoro') typeStr = '番茄专注';

        let bgClass = log.type === 'pomodoro' ? 'var(--warning-bg)' : 'var(--input-bg)';
        let borderClass = log.type === 'pomodoro' ? 'rgba(191,135,0,0.3)' : 'var(--border)';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${log.date}</td>
            <td><span style="background:${bgClass}; padding: 2px 6px; border-radius: 4px; border: 1px solid ${borderClass}; font-size: 12px;">${typeStr}</span></td>
            <td><span style="cursor:pointer; border-bottom: 1px dashed var(--text-muted);" onclick="editLogTitle(${log.id})" title="点击修改记录内容">${log.title}</span></td>
            <td class="points-cell">+${log.points}</td>
            <td><button class="btn-text-danger" style="font-size:12px; font-weight:normal;" onclick="deleteLog(${log.id})">撤销</button></td>
        `;
        tbody.appendChild(tr);
    });

    infoSpan.innerText = `共 ${totalItems} 条记录，当前第 ${currentHistoryPage} / ${totalPages} 页`;
    prevBtn.style.display = currentHistoryPage > 1 ? 'inline-block' : 'none';
    nextBtn.style.display = currentHistoryPage < totalPages ? 'inline-block' : 'none';
};

window.renderTodayInputs = () => {
    document.getElementById('idea-input').value = '';
    document.getElementById('reflection-input').value = '';
};

window.changePage = (direction) => { currentHistoryPage += direction; renderHistory(); };

// ================= 📝 投稿追踪核心逻辑 =================
const getStatusBadge = (status) => {
    if (['投稿', '初审', '外审', '二审'].includes(status)) return 'badge-info';
    if (status === '退修') return 'badge-warning';
    if (['录用', '已发表'].includes(status)) return 'badge-success';
    if (status === '退稿') return 'badge-danger';
    return 'badge-info';
};

const calcDuration = (start, end) => {
    if (!start) return 0;
    const e = end ? new Date(end) : new Date(TODAY);
    const s = new Date(start);
    return Math.max(0, Math.floor((e - s) / (1000 * 60 * 60 * 24)));
};

const renderPapers = () => {
    const container = document.getElementById('papers-container');
    container.innerHTML = '';

    if (!data.papers || data.papers.length === 0) {
        container.innerHTML = '<p class="empty-text">当前没有任何论文记录，快去开启你的第一篇大作吧！</p>';
        return;
    }

    const statusOptions = ['投稿', '初审', '外审', '二审', '退修', '录用', '已发表', '退稿'];

    [...data.papers].reverse().forEach(paper => {
        const card = document.createElement('div');
        card.className = 'paper-card';

        let subsHtml = '';
        if (paper.submissions && paper.submissions.length > 0) {
            subsHtml += `
                <table class="sub-table">
                    <thead>
                        <tr>
                            <th width="25%">投稿期刊</th>
                            <th width="15%">投稿日</th>
                            <th width="15%">当前状态</th>
                            <th width="15%">历时</th>
                            <th width="20%">意见/备注</th>
                            <th width="10%">操作</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            paper.submissions.forEach(sub => {
                const badgeClass = getStatusBadge(sub.status);
                const duration = calcDuration(sub.dateSubmitted, sub.resolveDate);

                const optionsHtml = statusOptions.map(opt => `<option value="${opt}" ${sub.status === opt ? 'selected' : ''}>${opt}</option>`).join('');
                const statusSelectHtml = `<select class="badge badge-select ${badgeClass}" onchange="quickUpdateStatus(${paper.id}, ${sub.subId}, this.value)">${optionsHtml}</select>`;

                const hasNotes = sub.notes
                    ? `<span title="点击查看/追加记录" style="cursor:pointer; color:var(--accent); font-weight:bold; border-bottom:1px dashed var(--accent);" onclick="openNotesQuickModal(${paper.id}, ${sub.subId})">📝 已记录</span>`
                    : `<span title="点击添加记录" style="cursor:pointer; color:var(--text-muted); font-size:12px; border-bottom:1px dashed var(--text-muted);" onclick="openNotesQuickModal(${paper.id}, ${sub.subId})">暂无记录 (点击添加)</span>`;

                subsHtml += `
                    <tr>
                        <td style="font-weight: 600;">${sub.journal}</td>
                        <td style="color: var(--text-muted); font-family: monospace;">${sub.dateSubmitted}</td>
                        <td>${statusSelectHtml}</td>
                        <td><span style="font-family: monospace; font-weight: bold;">${duration} 天</span></td>
                        <td>${hasNotes}</td>
                        <td>
                            <button class="sub-action-btn" title="编辑期刊与投递日" onclick="openSubmissionModal(${paper.id}, ${sub.subId})">✏️</button>
                            <button class="sub-action-btn" title="删除此记录" style="color: var(--danger);" onclick="deleteSubmission(${paper.id}, ${sub.subId})">✕</button>
                        </td>
                    </tr>
                `;
            });
            subsHtml += `</tbody></table>`;
        } else {
            subsHtml = `<p style="font-size: 13px; color: var(--text-muted); margin-top: 15px;">尚无投稿记录。准备好初稿后，点击下方按钮投出吧！</p>`;
        }

        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div class="paper-title" onclick="editPaperTitle(${paper.id})" title="点击修改论文题目">📄 ${paper.title}</div>
                <button class="btn-text-danger" style="font-size: 13px;" onclick="deletePaper(${paper.id})">删除这篇论文</button>
            </div>
            ${subsHtml}
            <div style="margin-top: 15px;">
                <button class="btn btn-sm" onclick="openSubmissionModal(${paper.id}, null)" style="border-style: dashed;">+ 投递至新期刊</button>
            </div>
        `;
        container.appendChild(card);
    });
};

window.addPaper = async () => {
    const input = document.getElementById('paper-title-input');
    const title = input.value.trim();
    if (title) {
        data.papers.push({ id: Date.now(), title: title, submissions: [] });
        input.value = ''; saveData(); renderPapers();
    } else {
        await customAlert("请输入论文题目！", "提示");
    }
};

document.getElementById('paper-title-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addPaper(); }
});

window.editPaperTitle = async (id) => {
    const paper = data.papers.find(p => p.id === id);
    if (!paper) return;
    const newTitle = await customPrompt("修改论文题目:", paper.title, "编辑论文信息");
    if (newTitle !== null && newTitle.trim() !== '') {
        paper.title = newTitle.trim(); saveData(); renderPapers();
    }
};

window.deletePaper = async (id) => {
    if(await customConfirm("确定要删除这篇论文及它所有的投稿记录吗？不可恢复！", "高危操作确认")) {
        data.papers = data.papers.filter(p => p.id !== id); saveData(); renderPapers();
    }
};

window.quickUpdateStatus = (paperId, subId, newStatus) => {
    const paper = data.papers.find(p => p.id === paperId);
    const sub = paper.submissions.find(s => s.subId === subId);
    sub.status = newStatus;
    if (['录用', '已发表', '退稿'].includes(newStatus) && !sub.resolveDate) {
        sub.resolveDate = TODAY;
    } else if (!['录用', '已发表', '退稿'].includes(newStatus)) {
        sub.resolveDate = '';
    }
    saveData(); renderPapers();
};

// ==== 审稿意见/备注 快捷查看追加弹窗逻辑 ====
let activeNotesPaperId = null;
let activeNotesSubId = null;

window.openNotesQuickModal = (paperId, subId) => {
    activeNotesPaperId = paperId;
    activeNotesSubId = subId;
    const paper = data.papers.find(p => p.id === paperId);
    const sub = paper.submissions.find(s => s.subId === subId);

    const historyContainer = document.getElementById('notes-history');
    if (sub.notes) {
        historyContainer.innerText = sub.notes;
        historyContainer.style.display = 'block';
    } else {
        historyContainer.innerText = '';
        historyContainer.style.display = 'none';
    }

    document.getElementById('new-note-input').value = '';
    document.getElementById('notes-modal').style.display = 'flex';
    document.getElementById('new-note-input').focus();
};

window.closeNotesModal = () => { document.getElementById('notes-modal').style.display = 'none'; };

window.saveNotesModal = () => {
    const newNote = document.getElementById('new-note-input').value.trim();
    const paper = data.papers.find(p => p.id === activeNotesPaperId);
    const sub = paper.submissions.find(s => s.subId === activeNotesSubId);

    if (newNote) {
        const timeStr = getTimeStr();
        const entry = `[${TODAY} ${timeStr}] ${newNote}`;
        if (sub.notes) sub.notes += `\n\n${entry}`;
        else sub.notes = entry;

        saveData(); renderPapers();
    }
    closeNotesModal();
};

document.getElementById('new-note-input').addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); saveNotesModal(); }
});

// ==== 投稿明细常规编辑弹窗逻辑 ====
let activePaperId = null;
let activeSubId = null;

window.openSubmissionModal = (paperId, subId) => {
    activePaperId = paperId;
    activeSubId = subId;
    const paper = data.papers.find(p => p.id === paperId);

    document.getElementById('sub-modal-title').innerText = subId ? `编辑投稿设置 - ${paper.title}` : `新投递 - ${paper.title}`;

    if (subId) {
        const sub = paper.submissions.find(s => s.subId === subId);
        document.getElementById('sub-journal').value = sub.journal;
        document.getElementById('sub-date').value = sub.dateSubmitted;
        document.getElementById('sub-status').value = sub.status;
        document.getElementById('sub-resolve-date').value = sub.resolveDate || '';
        toggleResolveDate();
    } else {
        document.getElementById('sub-journal').value = '';
        document.getElementById('sub-date').value = TODAY;
        document.getElementById('sub-status').value = '投稿';
        document.getElementById('sub-resolve-date').value = '';
        toggleResolveDate();
    }

    const btn = document.getElementById('btn-save-sub');
    btn.classList.remove('shake-error');
    btn.innerText = '保存记录';
    btn.style.backgroundColor = '';
    btn.style.color = '';
    btn.style.border = '';

    document.getElementById('submission-modal').style.display = 'flex';
};

window.closeSubmissionModal = () => { document.getElementById('submission-modal').style.display = 'none'; };

window.toggleResolveDate = () => {
    const status = document.getElementById('sub-status').value;
    const container = document.getElementById('sub-resolve-container');
    if (['录用', '已发表', '退稿'].includes(status)) {
        container.style.display = 'block';
        if (!document.getElementById('sub-resolve-date').value) document.getElementById('sub-resolve-date').value = TODAY;
    } else {
        container.style.display = 'none';
        document.getElementById('sub-resolve-date').value = '';
    }
};

window.saveSubmissionModal = async () => {
    const journal = document.getElementById('sub-journal').value.trim();
    if (!journal) {
        const btn = document.getElementById('btn-save-sub');
        const origText = btn.innerText;
        btn.classList.add('shake-error');
        btn.innerText = '⚠️ 请填写期刊名！';
        btn.style.backgroundColor = 'var(--input-bg)';
        btn.style.color = 'var(--danger)';
        btn.style.border = '1px solid var(--danger)';
        setTimeout(() => {
            btn.classList.remove('shake-error');
            btn.innerText = origText;
            btn.style.backgroundColor = '';
            btn.style.color = '';
            btn.style.border = '';
        }, 1500);
        return;
    }

    const dateSubmitted = document.getElementById('sub-date').value;
    const status = document.getElementById('sub-status').value;
    const resolveDate = document.getElementById('sub-resolve-date').value;

    const paper = data.papers.find(p => p.id === activePaperId);

    if (activeSubId) {
        const sub = paper.submissions.find(s => s.subId === activeSubId);
        sub.journal = journal; sub.dateSubmitted = dateSubmitted;
        sub.status = status; sub.resolveDate = resolveDate;
    } else {
        paper.submissions.push({
            subId: Date.now(), journal: journal, dateSubmitted: dateSubmitted,
            status: status, resolveDate: resolveDate, notes: ''
        });
    }

    saveData(); renderPapers(); closeSubmissionModal();
};

window.deleteSubmission = async (paperId, subId) => {
    if(await customConfirm("确定要删除这条投稿记录吗？", "删除确认")) {
        const paper = data.papers.find(p => p.id === paperId);
        paper.submissions = paper.submissions.filter(s => s.subId !== subId);
        saveData(); renderPapers();
    }
};

const renderAll = () => {
    renderDashboard(); renderPomodoroStats(); renderPomodoroTimeline();
    renderHeatmap(); renderDailyTasks(); renderProjects(); renderHistory();
    renderTodayInputs(); renderPapers();
};

// ================= 事件与表单交互 =================
document.getElementById('daily-date-picker').addEventListener('change', (e) => {
    if (e.target.value) { currentDailyDate = e.target.value; renderDailyTasks(); }
});

const handleAddDailyTask = () => {
    const title = document.getElementById('daily-input').value.trim();
    const points = parseInt(document.getElementById('daily-points').value) || 1;
    if (title) {
        data.tasks.push({ id: Date.now(), title, points, completed: false, date: currentDailyDate, createDate: currentDailyDate, isInherited: false });
        document.getElementById('daily-input').value = ''; saveData(); renderAll();
    }
};
document.getElementById('btn-add-daily').addEventListener('click', handleAddDailyTask);
document.getElementById('daily-input').addEventListener('keypress', (e) => { if (e.key === 'Enter') handleAddDailyTask(); });

const handleAddProject = () => {
    const title = document.getElementById('project-name').value.trim();
    const points = parseInt(document.getElementById('project-points').value) || 1;
    const deadline = document.getElementById('project-deadline').value;
    if (title) {
        data.projects.push({ id: Date.now(), title, points, deadline: deadline || null });
        document.getElementById('project-name').value = ''; document.getElementById('project-deadline').value = ''; saveData(); renderProjects();
    }
};
document.getElementById('btn-add-project').addEventListener('click', handleAddProject);
document.getElementById('project-name').addEventListener('keypress', (e) => { if (e.key === 'Enter') handleAddProject(); });

// ==== 两个面板的追加存储逻辑 ====
window.saveIdea = () => {
    const val = document.getElementById('idea-input').value.trim();
    if (val) {
        const timeStr = getTimeStr();
        const newEntry = `[${timeStr}] ${val}`;
        if (data.dailyIdeas[TODAY]) data.dailyIdeas[TODAY] += `\n\n${newEntry}`;
        else data.dailyIdeas[TODAY] = newEntry;

        saveData(); document.getElementById('idea-input').value = ''; showSaveStatus('idea-saved-status');
    }
};

window.saveReflection = () => {
    const val = document.getElementById('reflection-input').value.trim();
    if (val) {
        const timeStr = getTimeStr();
        const newEntry = `[${timeStr}] ${val}`;
        if (data.reflections[TODAY]) data.reflections[TODAY] += `\n\n${newEntry}`;
        else data.reflections[TODAY] = newEntry;

        saveData(); document.getElementById('reflection-input').value = ''; showSaveStatus('reflection-saved-status');
    }
};

const showSaveStatus = (id) => {
    const status = document.getElementById(id); status.style.display = 'block';
    setTimeout(() => { status.style.display = 'none'; }, 2000);
};

// ==== 快捷键：Ctrl + Enter 保存 ====
document.getElementById('idea-input').addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); saveIdea(); }
});

document.getElementById('reflection-input').addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); saveReflection(); }
});

// ==== 统一的动态历史弹窗 ====
let currentHistType = null; let currentHistPage = 1; const HIST_PER_PAGE = 7;

window.openHistoryModal = (type) => {
    currentHistType = type; currentHistPage = 1;
    document.getElementById('history-modal-title').innerText = type === 'ideas' ? '💡 历史思路池' : '📖 历史状态与反思';
    window.renderHistoryModalList(); document.getElementById('history-modal').style.display = 'flex';
};
window.closeHistoryModal = () => { document.getElementById('history-modal').style.display = 'none'; };
window.changeHistPage = (dir) => { currentHistPage += dir; window.renderHistoryModalList(); };

window.renderHistoryModalList = () => {
    const container = document.getElementById('history-modal-list'); container.innerHTML = '';
    const targetData = currentHistType === 'ideas' ? data.dailyIdeas : data.reflections;
    const dates = Object.keys(targetData).sort().reverse();

    if (dates.length === 0) {
        container.innerHTML = '<div class="empty-text" style="margin-top: 40px;">暂无任何历史记录哦。</div>';
        document.getElementById('btn-hist-prev').style.display = 'none'; document.getElementById('btn-hist-next').style.display = 'none';
        document.getElementById('hist-pagination-info').innerText = ''; return;
    }

    const totalPages = Math.ceil(dates.length / HIST_PER_PAGE) || 1;
    if(currentHistPage > totalPages) currentHistPage = totalPages; if(currentHistPage < 1) currentHistPage = 1;

    const startIdx = (currentHistPage - 1) * HIST_PER_PAGE;
    const paginatedDates = dates.slice(startIdx, startIdx + HIST_PER_PAGE);

    paginatedDates.forEach(date => {
        const content = targetData[date]; const div = document.createElement('div');
        div.style.marginBottom = '25px'; div.style.paddingBottom = '25px'; div.style.borderBottom = '1px dashed var(--border)';
        div.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <strong style="color: var(--accent); font-family: monospace; font-size: 16px;">${date}</strong>
                <div id="hist-actions-${date}">
                    <button class="btn btn-sm" onclick="toggleHistEdit('${date}', true)">✏️ 修改</button>
                    <button class="btn-text-danger" style="margin-left: 10px; font-size: 13px;" onclick="deleteHistEntry('${date}')">✕ 删除</button>
                </div>
            </div>
            <div id="hist-display-${date}" style="font-size: 14.5px; white-space: pre-wrap; word-break: break-word; color: var(--text-main); line-height: 1.6;">${content}</div>
            <div id="hist-edit-${date}" style="display: none; margin-top: 15px;">
                <textarea id="hist-input-${date}" class="text-area-custom" style="height: 150px;">${content}</textarea>
                <div style="display:flex; justify-content:flex-end; gap: 10px; margin-top: 10px;">
                    <button class="btn" onclick="toggleHistEdit('${date}', false)">取消</button>
                    <button class="btn btn-primary" onclick="saveHistEdit('${date}')">保存更改</button>
                </div>
            </div>`;
        container.appendChild(div);
    });

    document.getElementById('hist-pagination-info').innerText = `共 ${dates.length} 天记录，第 ${currentHistPage} / ${totalPages} 页`;
    document.getElementById('btn-hist-prev').style.display = currentHistPage > 1 ? 'inline-block' : 'none';
    document.getElementById('btn-hist-next').style.display = currentHistPage < totalPages ? 'inline-block' : 'none';
};

window.toggleHistEdit = (date, isEditing) => {
    document.getElementById(`hist-display-${date}`).style.display = isEditing ? 'none' : 'block';
    document.getElementById(`hist-actions-${date}`).style.display = isEditing ? 'none' : 'block';
    document.getElementById(`hist-edit-${date}`).style.display = isEditing ? 'block' : 'none';
};

window.saveHistEdit = (date) => {
    const val = document.getElementById(`hist-input-${date}`).value.trim();
    const targetData = currentHistType === 'ideas' ? data.dailyIdeas : data.reflections;
    if (val === '') delete targetData[date]; else targetData[date] = val;
    saveData(); renderHistoryModalList();
};

window.deleteHistEntry = async (date) => {
    if (await customConfirm(`确定要彻底删除 ${date} 的这条记录吗？不可恢复！`, "删除确认")) {
        const targetData = currentHistType === 'ideas' ? data.dailyIdeas : data.reflections;
        delete targetData[date]; saveData(); renderHistoryModalList();
    }
};

// ================= 行内基础编辑功能 (全部重构为异步弹窗) =================
window.editTaskTitle = async (taskId) => {
    const task = data.tasks.find(t => t.id === taskId); if (!task) return;
    const newTitle = await customPrompt(`修改任务名称:`, task.title, "编辑任务");
    if (newTitle !== null && newTitle.trim() !== '') {
        const oldTitle = task.title; task.title = newTitle.trim();
        if (task.completed) {
            const log = data.logs.find(l => l.refId === taskId && l.type === 'task');
            if (log && log.title === oldTitle) log.title = task.title;
        }
        saveData(); renderAll();
    }
};

window.editProjectTitle = async (projId) => {
    const proj = data.projects.find(p => p.id === projId); if (!proj) return;
    const newTitle = await customPrompt(`修改项目名称:`, proj.title, "编辑项目");
    if (newTitle !== null && newTitle.trim() !== '') { proj.title = newTitle.trim(); saveData(); renderProjects(); }
};

window.editLogTitle = async (logId) => {
    const log = data.logs.find(l => l.id === logId); if (!log) return;
    const newTitle = await customPrompt(`修改记录内容:`, log.title, "编辑打卡记录");
    if (newTitle !== null && newTitle.trim() !== '') {
        const oldTitle = log.title; log.title = newTitle.trim();
        if (log.type === 'task') {
            const activeTask = data.tasks.find(t => t.id === log.refId);
            if (activeTask && activeTask.title === oldTitle) activeTask.title = log.title;
        }
        saveData(); renderAll();
    }
};

window.editTaskPoints = async (taskId) => {
    const task = data.tasks.find(t => t.id === taskId); if (!task) return;
    const newPtsStr = await customPrompt(`修改 "${task.title}" 的分值:`, task.points, "修改任务积分");
    if (newPtsStr === null) return;
    const newPts = parseInt(newPtsStr);
    if (!isNaN(newPts) && newPts > 0) {
        task.points = newPts;
        if (task.completed) {
            const log = data.logs.find(l => l.refId === taskId && l.type === 'task');
            if (log) log.points = newPts;
        }
        saveData(); renderAll();
    }
};

window.toggleTask = (taskId) => {
    const task = data.tasks.find(t => t.id === taskId);
    task.completed = !task.completed;
    if (task.completed) {
        task.completedDate = currentDailyDate;
        data.logs.push({ id: Date.now(), date: currentDailyDate, type: 'task', title: task.title, points: task.points, refId: task.id });
    } else {
        const logDate = task.completedDate || task.date; delete task.completedDate;
        data.logs = data.logs.filter(log => !(log.refId === task.id && log.date === logDate));
    }
    saveData(); renderAll();
};

window.deleteTask = async (taskId) => {
    if(await customConfirm("确定要删除这个任务吗？", "删除确认")) {
        data.tasks = data.tasks.filter(t => t.id !== Number(taskId));
        saveData(); renderAll();
    }
};

window.editProjectPoints = async (projId) => {
    const proj = data.projects.find(p => p.id === projId); if (!proj) return;
    const newPtsStr = await customPrompt(`修改长期项目 "${proj.title}" 的每次打卡分值:`, proj.points || 1, "修改项目积分");
    if (newPtsStr === null) return;
    const newPts = parseInt(newPtsStr);
    if (!isNaN(newPts) && newPts > 0) { proj.points = newPts; saveData(); renderProjects(); }
};

window.logProject = (projId) => {
    const hasLoggedToday = data.logs.some(l => l.type === 'project' && l.refId === projId && l.date === TODAY);
    if (hasLoggedToday) { customAlert("该项目今天已经打过卡了！", "操作提示"); return; }
    const proj = data.projects.find(p => p.id === projId);
    data.logs.push({ id: Date.now(), date: TODAY, type: 'project', title: `[打卡] ${proj.title}`, points: proj.points, refId: proj.id });
    saveData(); renderAll();
};

window.deleteProject = async (projId) => {
    if(await customConfirm("确定要移除这个长期项目吗？历史流水账将被保留。", "移除确认")) {
        data.projects = data.projects.filter(p => p.id !== Number(projId)); saveData(); renderProjects();
    }
};

window.deleteLog = async (logId) => {
    if(await customConfirm("确定撤销这条记录吗？这天热力图的积分会对应扣除！", "撤销确认")) {
        const logToDelete = data.logs.find(l => l.id === Number(logId));
        data.logs = data.logs.filter(l => l.id !== Number(logId));
        if (logToDelete && logToDelete.type === 'task') {
            const activeTask = data.tasks.find(t => t.id === logToDelete.refId);
            if (activeTask) { activeTask.completed = false; delete activeTask.completedDate; }
        }
        populateYearSelector(); saveData(); renderAll();
    }
};

// ================= 🍅 番茄钟核心逻辑引擎 =================
let timerInterval = null; let timeRemaining = 25 * 60; let timeElapsed = 0;
let isTimerRunning = false; let timerMode = 'countdown'; let pendingTimerMode = null;
let currentPomodoroMood = ''; let currentPomodoroTask = '';

window.setDuration = (mins) => {
    if (!isTimerRunning) {
        document.getElementById('pomo-duration').value = mins; timeRemaining = mins * 60; updateTimerDisplay();
    } else customAlert("请先暂停或重置当前计时，再修改时间！", "操作无效");
};

window.updateDuration = () => {
    if (!isTimerRunning && timerMode === 'countdown') {
        let mins = parseInt(document.getElementById('pomo-duration').value) || 25;
        timeRemaining = mins * 60; updateTimerDisplay();
    }
};

const updateDisplayUI = (totalSeconds) => {
    let m = Math.floor(totalSeconds / 60); let s = totalSeconds % 60;
    const displayStr = `${pad(m)}:${pad(s)}`;
    document.getElementById('timer-display').innerText = displayStr;
    document.title = isTimerRunning ? `[${displayStr}] 专注中...` : appTitle;
};

const updateTimerDisplay = () => {
    if (timerMode === 'countdown') updateDisplayUI(timeRemaining);
    else updateDisplayUI(timeElapsed);
};

window.prepareTimer = (mode) => {
    initAudio();
    if (isTimerRunning) {
        if (mode === 'countdown' && timerMode === 'countdown') toggleTimerExecution();
        else if (mode === 'stopwatch' && timerMode === 'stopwatch') toggleStopwatchExecution();
        return;
    }
    pendingTimerMode = mode;
    document.getElementById('mood-modal').style.display = 'flex';
    document.getElementById('pomo-task-input').focus();
};

window.closeMoodModal = () => { document.getElementById('mood-modal').style.display = 'none'; pendingTimerMode = null; };

window.startTimerWithMood = (mood) => {
    currentPomodoroMood = mood;
    currentPomodoroTask = document.getElementById('pomo-task-input').value.trim() || '沉浸专注';
    document.getElementById('mood-modal').style.display = 'none';
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    if (pendingTimerMode === 'countdown') toggleTimerExecution();
    else if (pendingTimerMode === 'stopwatch') toggleStopwatchExecution();
    pendingTimerMode = null;
};

const toggleTimerExecution = () => {
    const btnPomo = document.getElementById('btn-pomo-start'); const btnStopwatch = document.getElementById('btn-stopwatch-start');
    const timerDisplay = document.getElementById('timer-display'); const totalSecs = (parseInt(document.getElementById('pomo-duration').value) || 25) * 60;

    if (isTimerRunning) {
        clearInterval(timerInterval); isTimerRunning = false;
        btnPomo.innerText = "▶ 继续倒计时"; btnPomo.style.backgroundColor = "var(--success)";
        timerDisplay.style.color = "var(--text-muted)"; document.title = `(暂停) ${appTitle}`;
    } else {
        if (timeRemaining <= 0) timeRemaining = totalSecs;
        timerMode = 'countdown'; isTimerRunning = true;
        btnPomo.innerText = "⏸ 暂停"; btnPomo.style.backgroundColor = "var(--warning)";
        btnStopwatch.disabled = true; timerDisplay.style.color = "var(--danger)";

        timerInterval = setInterval(() => {
            timeRemaining--; updateTimerDisplay();
            if (timeRemaining % 1800 === 0 && timeRemaining !== totalSecs && timeRemaining > 0) {
                sendNotification("⏰ 活动提醒", "已经连续专注半小时啦，保护颈椎，离开屏幕活动一下吧！");
            }
            if (timeRemaining <= 0) {
                clearInterval(timerInterval); isTimerRunning = false;
                let mins = parseInt(document.getElementById('pomo-duration').value) || 25;
                let pts = parseInt(document.getElementById('pomo-points').value) || 1;
                sendNotification("🎉 专注完成！", `恭喜完成 ${mins} 分钟的任务：【${currentPomodoroTask}】！`);
                setTimeout(async () => {
                    await customAlert(`⏰ 倒计时结束！恭喜完成 ${mins} 分钟的任务：\n【${currentPomodoroTask}】！\n\n积分已自动入账！`, "🎉 目标达成！");
                    logPomodoroData(mins, pts); resetTimer();
                }, 800);
            }
        }, 1000);
    }
    updateTimerDisplay();
};

const toggleStopwatchExecution = () => {
    const btnPomo = document.getElementById('btn-pomo-start'); const btnStopwatch = document.getElementById('btn-stopwatch-start');
    const timerDisplay = document.getElementById('timer-display');

    if (isTimerRunning) {
        clearInterval(timerInterval); isTimerRunning = false;
        btnStopwatch.innerText = "⏱ 继续计时"; btnStopwatch.style.backgroundColor = "var(--success)";
        btnStopwatch.style.borderColor = "var(--success)"; btnStopwatch.style.color = "white";
        timerDisplay.style.color = "var(--text-muted)"; document.title = `(暂停) ${appTitle}`;
    } else {
        timerMode = 'stopwatch'; isTimerRunning = true;
        btnStopwatch.innerText = "⏸ 暂停计时"; btnStopwatch.style.backgroundColor = "var(--warning)";
        btnStopwatch.style.borderColor = "var(--warning)"; btnStopwatch.style.color = "white";
        btnPomo.disabled = true; timerDisplay.style.color = "var(--accent)";
        timerInterval = setInterval(() => {
            timeElapsed++; updateTimerDisplay();
            if (timeElapsed > 0 && timeElapsed % 1800 === 0) sendNotification("⏰ 活动提醒", "已经连续专注半小时啦，起来拉伸一下远离久坐debuff！");
        }, 1000);
    }
};

window.resetTimer = () => {
    clearInterval(timerInterval); isTimerRunning = false; timerMode = 'countdown'; timeElapsed = 0;
    currentPomodoroMood = ''; currentPomodoroTask = ''; document.getElementById('pomo-task-input').value = '';
    let mins = parseInt(document.getElementById('pomo-duration').value) || 25; timeRemaining = mins * 60;
    const btnPomo = document.getElementById('btn-pomo-start');
    btnPomo.innerText = "▶ 倒计时专注"; btnPomo.style.backgroundColor = "var(--success)"; btnPomo.disabled = false;
    const btnStopwatch = document.getElementById('btn-stopwatch-start');
    btnStopwatch.innerText = "⏱ 正向计时"; btnStopwatch.style.backgroundColor = "transparent";
    btnStopwatch.style.borderColor = "var(--accent)"; btnStopwatch.style.color = "var(--accent)"; btnStopwatch.disabled = false;
    document.getElementById('timer-display').style.color = "var(--accent)"; document.title = appTitle;
    updateTimerDisplay();
};

window.logPomodoroManual = async () => {
    let defaultMins = 0;
    if (timerMode === 'countdown') {
        const totalSecs = (parseInt(document.getElementById('pomo-duration').value) || 25) * 60;
        defaultMins = Math.floor((totalSecs - timeRemaining) / 60);
        if (defaultMins === 0 && timeRemaining === totalSecs) defaultMins = parseInt(document.getElementById('pomo-duration').value);
    } else defaultMins = Math.floor(timeElapsed / 60);

    if (defaultMins === 0) defaultMins = 1;

    const finalMinsStr = await customPrompt("请输入实际专注时长（分钟）:", defaultMins, "结算时长");
    if (finalMinsStr === null) return;
    const finalMins = parseInt(finalMinsStr);
    if (isNaN(finalMins) || finalMins <= 0) return;

    const baseMins = parseInt(document.getElementById('pomo-duration').value) || 25;
    const basePts = parseInt(document.getElementById('pomo-points').value) || 1;
    const defaultPts = Math.max(1, Math.round((finalMins / baseMins) * basePts)) || 1;

    const finalPtsStr = await customPrompt(`本次完成：${currentPomodoroTask || '沉浸专注'}\n共专注 ${finalMins} 分钟。\n\n请输入本次应得的积分:`, defaultPts, "结算积分");
    if (finalPtsStr === null) return;
    const finalPts = parseInt(finalPtsStr);
    if (isNaN(finalPts) || finalPts <= 0) return;

    logPomodoroData(finalMins, finalPts); resetTimer();
};

const logPomodoroData = (mins, pts) => {
    let taskTitle = currentPomodoroTask || '沉浸专注';
    data.logs.push({
        id: Date.now(), date: TODAY, type: 'pomodoro',
        title: `[${taskTitle}] ${mins} 分钟`, points: pts, refId: null, duration: mins, mood: currentPomodoroMood
    });
    saveData(); renderAll();
};

// ================= 数据导出/导入 =================
window.exportCSV = () => {
    let csv = "\uFEFF";
    csv += "[LOGS]\nID,Date,Type,Title,Points,RefId,Duration,Mood\n";
    data.logs.forEach(log => {
        let safeTitle = `"${log.title.replace(/"/g, '""')}"`;
        csv += `${log.id},${log.date},${log.type},${safeTitle},${log.points},${log.refId || ''},${log.duration || ''},${log.mood || ''}\n`;
    });
    csv += "\n[TASKS]\nID,Title,Points,Completed,Date,CreateDate,CompletedDate\n";
    data.tasks.forEach(task => {
        let safeTitle = `"${task.title.replace(/"/g, '""')}"`;
        csv += `${task.id},${safeTitle},${task.points},${task.completed},${task.date},${task.createDate || ''},${task.completedDate || ''}\n`;
    });
    csv += "\n[PROJECTS]\nID,Title,Points,Deadline\n";
    data.projects.forEach(proj => {
        let safeTitle = `"${proj.title.replace(/"/g, '""')}"`;
        csv += `${proj.id},${safeTitle},${proj.points},${proj.deadline || ''}\n`;
    });
    csv += "\n[DAILY_IDEAS]\nDate,Content\n";
    Object.keys(data.dailyIdeas).forEach(date => {
        let safeContent = `"${data.dailyIdeas[date].replace(/"/g, '""')}"`;
        csv += `${date},${safeContent}\n`;
    });
    csv += "\n[REFLECTIONS]\nDate,Content\n";
    Object.keys(data.reflections).forEach(date => {
        let safeContent = `"${data.reflections[date].replace(/"/g, '""')}"`;
        csv += `${date},${safeContent}\n`;
    });
    csv += "\n[PAPERS]\nID,Title,SubmissionsJSON\n";
    data.papers.forEach(p => {
        let safeTitle = `"${p.title.replace(/"/g, '""')}"`;
        let safeJson = `"${JSON.stringify(p.submissions).replace(/"/g, '""')}"`;
        csv += `${p.id},${safeTitle},${safeJson}\n`;
    });

    const blob = new Blob([csv], {type: "text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url;
    a.download = `Phd_Tracker_Full_Backup_${TODAY}.csv`; a.click(); URL.revokeObjectURL(url);
};

window.importCSV = (event) => {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        const lines = e.target.result.split(/\r?\n/); let section = 'logs';
        for(let i = 0; i < lines.length; i++) {
            const line = lines[i].trim(); if (!line) continue;
            if (line === '[LOGS]') { section = 'logs'; continue; }
            if (line === '[TASKS]') { section = 'tasks'; continue; }
            if (line === '[PROJECTS]') { section = 'projects'; continue; }
            if (line === '[IDEAS]') { section = 'ideas_old'; continue; }
            if (line === '[DAILY_IDEAS]') { section = 'daily_ideas'; continue; }
            if (line === '[REFLECTIONS]') { section = 'reflections'; continue; }
            if (line === '[PAPERS]') { section = 'papers'; continue; }
            if (line.startsWith('ID,') || line.startsWith('Date,')) continue;

            let p = [], val = '', inQ = false;
            for(let j=0; j<line.length; j++){
                let c = line[j];
                if(c==='"'){ if(inQ && line[j+1]==='"'){ val+='"'; j++; } else { inQ=!inQ; } }
                else if(c===',' && !inQ){ p.push(val); val=''; }
                else{ val+=c; }
            }
            p.push(val);

            if (section === 'logs' && p.length >= 5) {
                const id = parseInt(p[0]);
                if (!data.logs.find(l => l.id === id)) data.logs.push({ id: id, date: p[1], type: p[2], title: p[3], points: parseInt(p[4]), refId: p[5] ? parseInt(p[5]) : null, duration: p[6] ? parseInt(p[6]) : null, mood: p[7] || '' });
            } else if (section === 'tasks' && p.length >= 5) {
                const id = parseInt(p[0]);
                if (!data.tasks.find(t => t.id === id)) data.tasks.push({ id: id, title: p[1], points: parseInt(p[2]), completed: p[3] === 'true', date: p[4], createDate: p[5] || p[4], completedDate: p[6] || null });
            } else if (section === 'projects' && p.length >= 3) {
                const id = parseInt(p[0]);
                if (!data.projects.find(pj => pj.id === id)) data.projects.push({ id: id, title: p[1], points: parseInt(p[2]), deadline: p[3] || null });
            } else if (section === 'ideas_old' && p.length >= 4) {
                let date = p[2]; let content = p[1]; let time = p[3];
                if(data.dailyIdeas[date]) data.dailyIdeas[date] += `\n\n[${time}] ${content}`; else data.dailyIdeas[date] = `[${time}] ${content}`;
            } else if (section === 'daily_ideas' && p.length >= 2) {
                data.dailyIdeas[p[0]] = p[1];
            } else if (section === 'reflections' && p.length >= 2) {
                data.reflections[p[0]] = p[1];
            } else if (section === 'papers' && p.length >= 3) {
                const id = parseInt(p[0]);
                if (!data.papers.find(pa => pa.id === id)) {
                    let subs = [];
                    try { subs = JSON.parse(p[2].replace(/""/g, '"')); } catch(e){}
                    data.papers.push({ id: id, title: p[1], submissions: subs });
                }
            }
        }
        await customAlert(`✅ 成功读取文件并导入系统！`, "导入完成");
        populateYearSelector(); saveData(); renderAll(); event.target.value = '';
    };
    reader.readAsText(file);
};

// ================= ☁️ 云同步及其他杂项 =================
const SYNC_GIST_DESC = "GitHub_Todo_V7_Backup_Data";
let githubToken = localStorage.getItem('github_todo_sync_token');

const checkSyncUI = () => {
    const setupPanel = document.getElementById('sync-setup-panel'); const actionPanel = document.getElementById('sync-action-panel'); const statusBadge = document.getElementById('sync-status');
    if(!setupPanel) return;
    if (githubToken) { setupPanel.style.display = 'none'; actionPanel.style.display = 'flex'; statusBadge.innerText = '就绪'; statusBadge.style.color = 'var(--success)'; statusBadge.style.borderColor = 'var(--success)'; }
    else { setupPanel.style.display = 'flex'; actionPanel.style.display = 'none'; statusBadge.innerText = '未配置密钥'; statusBadge.style.color = 'var(--text-muted)'; statusBadge.style.borderColor = 'var(--border)'; }
};

window.saveSyncToken = () => {
    const input = document.getElementById('github-token-input').value.trim();
    if (!input.startsWith('ghp_')) { customAlert("格式错误！Token 应该以 'ghp_' 开头。", "验证失败"); return; }
    localStorage.setItem('github_todo_sync_token', input); githubToken = input;
    document.getElementById('github-token-input').value = ''; checkSyncUI();
};

window.clearSyncToken = async () => {
    if(await customConfirm("确定要清除本地保存的同步密钥吗？（不影响云端数据）", "清除密钥")) {
        localStorage.removeItem('github_todo_sync_token'); githubToken = null; checkSyncUI();
    }
};

const githubApi = async (method, endpoint, body = null) => {
    const headers = { 'Accept': 'application/vnd.github.v3+json', 'Authorization': `token ${githubToken}` };
    const options = { method, headers }; if (body) options.body = JSON.stringify(body);
    const res = await fetch(`https://api.github.com${endpoint}`, options);
    if (!res.ok) throw new Error(res.status); return res.json();
};

const findBackupGist = async () => { const gists = await githubApi('GET', '/gists'); return gists.find(g => g.description === SYNC_GIST_DESC); };

window.uploadToCloud = async () => {
    const btn = document.getElementById('btn-sync-up'); btn.innerText = "⬆️ 上传中..."; btn.disabled = true;
    try {
        const payload = { description: SYNC_GIST_DESC, public: false, files: { "github_todo_data.json": { content: JSON.stringify(data, null, 2) } } };
        const existingGist = await findBackupGist();
        if (existingGist) await githubApi('PATCH', `/gists/${existingGist.id}`, payload);
        else await githubApi('POST', '/gists', payload);
        await customAlert("✅ 数据已成功备份到 GitHub 云端！", "备份成功");
    } catch (e) {
        if(e.message === '401') await customAlert("❌ 密钥已失效或错误，请重新配置。", "验证失败");
        else await customAlert("❌ 上传失败，网络异常或 GitHub API 限制，详见控制台。", "网络异常");
    } finally { btn.innerText = "⬆️ 备份本地到云端"; btn.disabled = false; }
};

window.downloadFromCloud = async () => {
    const btn = document.getElementById('btn-sync-down');
    if(!await customConfirm("⚠️ 警告：这将会用云端的数据【覆盖】当前电脑上的所有打卡记录！\n确定要从云端拉取吗？", "高危操作确认")) return;

    btn.innerText = "⬇️ 下载中..."; btn.disabled = true;
    try {
        const existingGist = await findBackupGist();
        if (!existingGist) { await customAlert("❌ 在你的 GitHub 中没有找到备份文件，请先上传一次！", "未找到备份"); return; }
        const rawUrl = existingGist.files["github_todo_data.json"].raw_url;
        const res = await fetch(rawUrl); const cloudData = await res.json();

        if(cloudData && cloudData.logs && cloudData.tasks) {
            data = cloudData;
            if (!data.dailyIdeas) data.dailyIdeas = {}; if (!data.reflections) data.reflections = {}; if (!data.papers) data.papers = [];
            saveData(); migrateData(); populateYearSelector(); renderAll();
            await customAlert("✅ 云端数据拉取成功！页面已刷新。", "同步成功");
        } else await customAlert("❌ 云端数据格式异常，拉取失败。", "数据损坏");
    } catch (e) {
        if(e.message === '401') await customAlert("❌ 密钥已失效或错误，请重新配置。", "验证失败");
        else await customAlert("❌ 下载失败，请检查网络。", "网络异常");
    } finally { btn.innerText = "⬇️ 从云端覆盖本地"; btn.disabled = false; }
};

const fetchHitokoto = () => {
    fetch('https://v1.hitokoto.cn/?c=d&c=k&c=i')
        .then(response => response.json())
        .then(data => {
            document.getElementById('hitokoto-text').innerText = `「 ${data.hitokoto} 」`;
            const author = data.from_who || data.from;
            document.getElementById('hitokoto-author').innerText = author ? `—— ${author}` : '';
        }).catch(err => { document.getElementById('hitokoto-text').innerText = "「 所有的伟大，都源于一个勇敢的开始。」"; });
};

// ================= 启动应用 =================
migrateData(); populateYearSelector(); renderAll(); checkSyncUI(); updateTimerDisplay(); fetchHitokoto();