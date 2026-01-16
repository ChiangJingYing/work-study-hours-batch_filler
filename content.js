// TCU工作表單批量填寫工具 - Content Script

(function () {
  'use strict';

  // 全局變數
  let selectedDates = new Set();
  let firstClickDate = null;
  let isRangeMode = true; // Default to range mode
  let currentYear = new Date().getFullYear();
  let currentMonth = new Date().getMonth();
  let previewData = [];

  // 初始化
  function init() {
    // 等待DOM完全載入
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', replaceButton);
    } else {
      replaceButton();
    }
  }

  // 替換既有按鈕功能
  function replaceButton() {
    try {
      const xpath = '/html/body/div/form/div/div/div[3]/input[1]';
      const button = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;

      if (button) {
        // 直接創建一個乾淨的新按鈕，避免原本的 inline onclick 造成跳轉
        const newButton = button.cloneNode(true);
        newButton.removeAttribute('onclick');
        newButton.setAttribute('type', 'button');
        newButton.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          openBatchTool();
        }, { capture: true });
        button.parentNode.replaceChild(newButton, button);
        console.log('批量工具按鈕已替換');
      } else {
        console.error('找不到目標按鈕');
      }
    } catch (error) {
      console.error('替換按鈕時發生錯誤:', error);
    }
  }

  // 開啟批量工具模態視窗
  function openBatchTool() {
    // 檢查是否已存在模態視窗
    let overlay = document.querySelector('.batch-tool-overlay');
    let modal = document.querySelector('.batch-tool-modal');

    if (!overlay) {
      createModalStructure();
      overlay = document.querySelector('.batch-tool-overlay');
      modal = document.querySelector('.batch-tool-modal');
    }

    // 重置狀態
    selectedDates.clear();
    firstClickDate = null;
    isRangeMode = true;
    previewData = [];

    // 初始化日曆
    const today = new Date();
    currentYear = today.getFullYear();
    currentMonth = today.getMonth();
    renderCalendar();

    // 隱藏預覽區域
    const previewSection = modal.querySelector('.preview-section');
    if (previewSection) {
      previewSection.classList.remove('active');
    }

    // 顯示模態視窗
    overlay.classList.add('active');
    modal.classList.add('active');
  }

  // 創建模態視窗結構
  function createModalStructure() {
    // 創建遮罩
    const overlay = document.createElement('div');
    overlay.className = 'batch-tool-overlay';
    overlay.addEventListener('click', closeModal);

    // 創建模態視窗
    const modal = document.createElement('div');
    modal.className = 'batch-tool-modal';
    modal.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    modal.innerHTML = `
      <button class="batch-tool-close" aria-label="關閉">&times;</button>
      <h2>批量填寫工作表單</h2>
      
      <div class="tabs-nav">
        <button class="tab-btn active" data-tab="manual">手動選擇</button>
        <button class="tab-btn" data-tab="auto">自動填寫</button>
      </div>
      
      <!-- 手動選擇區域 -->
      <div id="tab-manual" class="tab-content active">
        <!-- 日曆區域 -->
        <div class="calendar-section">
          <div class="calendar-header">
            <h3 id="calendar-title">選擇日期</h3>
            <div class="calendar-nav">
               <div class="range-toggle-container">
                <label style="margin-right: 5px; cursor: pointer;" for="range-toggle">範圍選取</label>
                <label class="switch">
                  <input type="checkbox" id="range-toggle" checked>
                  <span class="slider"></span>
                </label>
              </div>
              <button id="prev-month">◀ 上月</button>
              <button id="next-month">下月 ▶</button>
              <button class="calendar-clear" id="clear-dates">清除選取</button>
            </div>
          </div>
          <div class="calendar-grid" id="calendar-grid">
            <!-- 日曆將由JavaScript生成 -->
          </div>
          <div style="margin-top: 10px; font-size: 13px; color: #666;" id="calendar-hint">
            <strong>使用說明：</strong>開啟範圍選取時，點擊兩個日期以選取範圍內所有日期。
          </div>
        </div>
        
        <!-- 時間設定區域 -->
        <div class="time-section">
          <h3>時間設定（所有選取日期共用）</h3>
          <div class="time-inputs">
            <div class="time-group">
              <label>開始時間：</label>
              <select id="start-hour"></select>
              <span>：</span>
              <select id="start-minute"></select>
            </div>
            <div class="time-group">
              <label>結束時間：</label>
              <select id="end-hour"></select>
              <span>：</span>
              <select id="end-minute"></select>
            </div>
          </div>
          <div class="optional-inputs">
            <div class="input-group">
              <label>工作記錄（選填）：</label>
              <input type="text" id="work-list" placeholder="請輸入工作記錄">
            </div>
            <div class="input-group">
              <label>地點（選填）：</label>
              <input type="text" id="place" placeholder="請輸入地點">
            </div>
          </div>
        </div>
        
        <div class="button-group">
           <button class="btn btn-primary" id="generate-preview">產生預覽</button>
        </div>
      </div>

      <!-- 自動填寫區域 -->
      <div id="tab-auto" class="tab-content">
        <div class="time-section">
           <div class="auto-fill-header">
              <h3>自動排程設定</h3>
           </div>

           <div class="inline-input-group">
              <label>目標總時數：</label>
              <input type="number" id="target-total-hours" style="width: 80px;" min="1" step="0.5" value="10">
              <span style="margin-left: 10px; margin-right: 10px;">小時</span>
              
              <label>開始日期：</label>
              <input type="date" id="auto-start-date">
              <span style="color: #888; font-size: 12px;">(選填，預設為今日)</span>
           </div>
           
           <div style="margin-bottom: 10px; font-weight: bold;">每週排程規則：</div>
           <div class="schedule-list" id="schedule-list">
             <!-- Schedule Items will be here -->
           </div>
           <button class="btn btn-secondary btn-sm" id="add-schedule-row" style="margin-bottom: 15px;">+ 新增排程規則</button>
           
           <div class="optional-inputs" style="margin-top: 15px; border-top: 1px solid #eee; padding-top: 15px;">
            <div class="input-group">
              <label>工作記錄（選填）：</label>
              <input type="text" id="auto-work-list" placeholder="請輸入工作記錄">
            </div>
            <div class="input-group">
              <label>地點（選填）：</label>
              <input type="text" id="auto-place" placeholder="請輸入地點">
            </div>
          </div>
        </div>
        
        <div class="button-group">
           <button class="btn btn-primary" id="generate-auto-preview">產生預覽</button>
        </div>
      </div>

      
      <div class="preview-section">
        <h3>
            預覽待新增記錄
            <button class="btn-cal-view" id="btn-show-cal" title="以日曆預覽">
                <img src="${chrome.runtime.getURL('calendar_icon.png')}" class="icon-img" alt="Calendar">
            </button>
        </h3>
        <div style="overflow-x: auto;">
          <table class="preview-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>開始時間</th>
                <th>結束時間</th>
                <th>工作時數</th>
                <th>工作記錄</th>
                <th>地點</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="preview-tbody">
              <!-- 預覽資料將由JavaScript生成 -->
            </tbody>
          </table>
        </div>
        <div class="error-message" id="validation-error">⚠ 有記錄的結束時間早於開始時間，請修正後再提交</div>
        <div class="button-group">
          <button class="btn btn-secondary" id="confirm-submit">確認新增</button>
          <button class="btn btn-danger" id="cancel-preview">取消</button>
        </div>
      </div>
    `;

    // 添加到頁面
    document.body.appendChild(overlay);
    document.body.appendChild(modal);

    // 初始化時間選擇器
    initTimeSelectors();

    // 初始化自動填寫排程列表
    addScheduleRow(); // Default one row
    addScheduleRow(); // Default second row

    // 綁定事件
    modal.querySelector('.batch-tool-close').addEventListener('click', closeModal);
    modal.querySelector('#prev-month').addEventListener('click', () => changeMonth(-1));
    modal.querySelector('#next-month').addEventListener('click', () => changeMonth(1));
    modal.querySelector('#clear-dates').addEventListener('click', clearDates);
    modal.querySelector('#generate-preview').addEventListener('click', generatePreview);

    // Auto Fill Events
    modal.querySelector('#generate-auto-preview').addEventListener('click', generateAutoPreview);
    modal.querySelector('#add-schedule-row').addEventListener('click', () => addScheduleRow());
    modal.querySelector('#btn-show-cal').addEventListener('click', openPreviewCalendar);

    modal.querySelector('#confirm-submit').addEventListener('click', submitForm);
    modal.querySelector('#cancel-preview').addEventListener('click', () => {
      modal.querySelector('.preview-section').classList.remove('active');
    });

    // Range Toggle Event
    const rangeToggle = modal.querySelector('#range-toggle');
    const hint = modal.querySelector('#calendar-hint');
    rangeToggle.addEventListener('change', (e) => {
      isRangeMode = e.target.checked;
      // Don't clear dates, just render
      renderCalendar();
      hint.innerHTML = isRangeMode ?
        '<strong>使用說明：</strong>點擊兩個日期以選取範圍內所有日期。' :
        '<strong>使用說明：</strong>點擊日期以選取（單選模式）。';
    });

    // Tab Switching
    const tabs = modal.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        // Remove active
        modal.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        modal.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        // Add active
        tab.classList.add('active');
        modal.querySelector(`#tab-${tab.dataset.tab}`).classList.add('active');

        // Full Reset
        resetAllInputs();
      });
    });
  }

  // 初始化時間選擇器
  function initTimeSelectors() {
    const startHour = document.getElementById('start-hour');
    const startMinute = document.getElementById('start-minute');
    const endHour = document.getElementById('end-hour');
    const endMinute = document.getElementById('end-minute');

    // 填充小時選項 (00-23)
    for (let i = 0; i < 24; i++) {
      const hour = String(i).padStart(2, '0');
      startHour.innerHTML += `<option value="${hour}">${hour}</option>`;
      endHour.innerHTML += `<option value="${hour}">${hour}</option>`;
    }

    // 填充分鐘選項 (00, 10, 20, ..., 50)
    for (let i = 0; i < 60; i += 10) {
      const minute = String(i).padStart(2, '0');
      startMinute.innerHTML += `<option value="${minute}">${minute}</option>`;
      endMinute.innerHTML += `<option value="${minute}">${minute}</option>`;
    }

    // 設定預設值
    startHour.value = '08';
    startMinute.value = '00';
    endHour.value = '09';
    endMinute.value = '00';
  }

  // 渲染日曆
  function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const title = document.getElementById('calendar-title');

    if (!grid || !title) return;

    // 設定標題
    title.textContent = `選擇日期 - ${currentYear}年${currentMonth + 1}月`;

    // 清空網格
    grid.innerHTML = '';

    // 星期標題
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    weekDays.forEach(day => {
      const header = document.createElement('div');
      header.className = 'calendar-day-header';
      header.textContent = day;
      grid.appendChild(header);
    });

    // 計算月份資訊
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const startDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    // 填充空白
    for (let i = 0; i < startDayOfWeek; i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-day empty';
      grid.appendChild(empty);
    }

    // 填充日期
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let day = 1; day <= daysInMonth; day++) {
      const dayElement = document.createElement('div');
      dayElement.className = 'calendar-day';
      dayElement.textContent = day;
      const currentDate = new Date(currentYear, currentMonth, day);
      dayElement.dataset.date = BatchUtils.formatDate(currentDate);

      // 檢查是否為過去日期
      const isPastDate = currentDate < today;

      if (isPastDate) {
        dayElement.classList.add('disabled');
        dayElement.style.opacity = '0.5';
        dayElement.style.cursor = 'not-allowed';
      } else {
        // 檢查是否已選取
        if (selectedDates.has(dayElement.dataset.date)) {
          dayElement.classList.add('selected');
        }
        dayElement.addEventListener('click', () => handleDateClick(dayElement.dataset.date));
      }

      grid.appendChild(dayElement);
    }
  }

  // 處理日期點擊
  function handleDateClick(dateStr) {
    // 檢查此日期是否已選取
    if (selectedDates.has(dateStr)) {
      // 如果已選取，則取消選取
      selectedDates.delete(dateStr);
      firstClickDate = null;
      renderCalendar();
      return;
    }

    // 如果不是範圍模式，直接選取（單選）
    if (!isRangeMode) {
      selectedDates.add(dateStr);
      renderCalendar();
      return;
    }

    // 範圍模式邏輯
    if (!firstClickDate) {
      // 第一次點擊：標記起始日期
      firstClickDate = dateStr;
      selectedDates.add(dateStr);
      renderCalendar();
    } else {
      // 第二次點擊：選取範圍
      const start = new Date(firstClickDate);
      const end = new Date(dateStr);

      // 確保start小於end
      const [rangeStart, rangeEnd] = start <= end ? [start, end] : [end, start];

      // 選取範圍內所有日期
      const currentDate = new Date(rangeStart);
      while (currentDate <= rangeEnd) {
        const dateString = BatchUtils.formatDate(currentDate);
        selectedDates.add(dateString);
        currentDate.setDate(currentDate.getDate() + 1);
      }

      // 重置第一次點擊
      firstClickDate = null;

      // 重新渲染日曆
      renderCalendar();
    }
  }

  // 切換日期選取狀態
  function toggleDate(dateStr) {
    if (selectedDates.has(dateStr)) {
      selectedDates.delete(dateStr);
    } else {
      selectedDates.add(dateStr);
    }
    renderCalendar();
  }

  // 清除所有選取
  function clearDates() {
    selectedDates.clear();
    firstClickDate = null;
    renderCalendar();
  }

  // 切換月份
  function changeMonth(delta) {
    currentMonth += delta;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    } else if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    renderCalendar();
  }

  // 格式化日期和ROC日期轉換功能已移至 utils.js

  function resetAllInputs() {
    // 1. Reset Manual Mode
    selectedDates.clear();
    firstClickDate = null;
    renderCalendar();
    document.getElementById('work-list').value = '';
    document.getElementById('place').value = '';
    // Reset Time to 08:00 - 09:00
    document.getElementById('start-hour').value = '08';
    document.getElementById('start-minute').value = '00';
    document.getElementById('end-hour').value = '09';
    document.getElementById('end-minute').value = '00';

    // 2. Reset Auto Mode
    document.getElementById('target-total-hours').value = '10';
    document.getElementById('auto-start-date').value = '';
    document.getElementById('auto-work-list').value = '';
    document.getElementById('auto-place').value = '';

    // Reset Schedule List
    const list = document.getElementById('schedule-list');
    list.innerHTML = '';
    addScheduleRow(); // Default 1st Row (Mon)
    addScheduleRow(); // Default 2nd Row (Tue)

    // 3. Reset Preview
    previewData = [];
    document.querySelector('.preview-section').classList.remove('active');
    const err = document.querySelector('.error-message');
    if (err) err.classList.remove('active');
  }

  // --- Auto Fill Functions ---

  function addScheduleRow() {
    const list = document.getElementById('schedule-list');
    const existRows = list.querySelectorAll('.schedule-row').length;
    // Default day index: 
    // 0 rows -> default Mon (1)
    // 1 row -> default Tue (2)
    // 2+ rows -> default Mon (1) (as requested)
    const defaultDay = existRows < 2 ? (existRows + 1) : 1;

    const row = document.createElement('div');
    row.className = 'schedule-row';

    // Day Selector
    const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    let dayOptions = '';
    days.forEach((d, i) => {
      dayOptions += `<option value="${i}" ${i === defaultDay ? 'selected' : ''}>${d}</option>`;
    });

    // Time Selectors (Reuse generation logic or string)
    let hourOpts = '', minOpts = '';
    for (let i = 0; i < 24; i++) {
      let v = String(i).padStart(2, '0');
      // Default start 08, end 09
      hourOpts += `<option value="${v}">${v}</option>`;
    }
    for (let i = 0; i < 60; i += 10) {
      let v = String(i).padStart(2, '0');
      minOpts += `<option value="${v}">${v}</option>`;
    }

    row.innerHTML = `
      <select class="sch-day">${dayOptions}</select>
      <select class="sch-start-h">${hourOpts}</select> :
      <select class="sch-start-m">${minOpts}</select>
      <span>至</span>
      <select class="sch-end-h">${hourOpts}</select> :
      <select class="sch-end-m">${minOpts}</select>
      <button class="btn-icon btn-remove">×</button>
    `;

    // Set defaults
    row.querySelector('.sch-start-h').value = '08';
    row.querySelector('.sch-start-m').value = '00';
    row.querySelector('.sch-end-h').value = '09';
    row.querySelector('.sch-end-m').value = '00';

    // Bind remove
    row.querySelector('.btn-remove').addEventListener('click', () => row.remove());

    list.appendChild(row);
  }

  function generateAutoPreview() {
    // 1. Get Params
    const totalTarget = parseFloat(document.getElementById('target-total-hours').value) || 0;
    const startDateVal = document.getElementById('auto-start-date').value;
    const workList = document.getElementById('auto-work-list').value;
    const place = document.getElementById('auto-place').value;

    let currentDate = startDateVal ? new Date(startDateVal) : new Date();
    currentDate.setHours(0, 0, 0, 0);

    // 2. Parse Schedule
    const rows = document.querySelectorAll('.schedule-row');
    const schedules = [];
    rows.forEach(row => {
      schedules.push({
        day: parseInt(row.querySelector('.sch-day').value),
        sh: row.querySelector('.sch-start-h').value,
        sm: row.querySelector('.sch-start-m').value,
        eh: row.querySelector('.sch-end-h').value,
        em: row.querySelector('.sch-end-m').value
      });
    });

    if (schedules.length === 0) { alert('請設定排程規則'); return; }

    // Check Overlap
    if (hasScheduleOverlap(schedules)) {
      return; // Alert handled in function
    }

    // 3. Generate
    previewData = [];
    let currentTotalHours = 0;
    let iterations = 0;
    const MAX_ITERATIONS = 365; // Prevent infinite loop (max 1 year)

    while (currentTotalHours < totalTarget && iterations < MAX_ITERATIONS) {
      const dayOfWeek = currentDate.getDay();
      const dateStr = BatchUtils.formatDate(currentDate);

      // Find matching rules for this day
      const dayRules = schedules.filter(s => s.day === dayOfWeek);

      for (const rule of dayRules) {
        if (currentTotalHours >= totalTarget) break;

        // Calculate potential hours for this slot
        const { displayHours, rawHours } = BatchUtils.computeDisplayHours({
          startHour: rule.sh, startMinute: rule.sm,
          endHour: rule.eh, endMinute: rule.em
        });

        const slotHours = parseFloat(displayHours);
        const remaining = totalTarget - currentTotalHours;

        let finalSh = rule.sh, finalSm = rule.sm;
        let finalEh = rule.eh, finalEm = rule.em;

        // Check if we need to cap it
        if (slotHours > remaining) {
          // We need exactly 'remaining' hours.
          // Reverse calculate End Time.
          const newEnd = BatchUtils.reverseComputeEndTime(rule.sh, rule.sm, remaining);
          finalEh = newEnd.h;
          finalEm = newEnd.m;
        }

        // Add to preview
        previewData.push({
          date: dateStr,
          rocDate: BatchUtils.toROCDate(dateStr),
          startHour: finalSh,
          startMinute: finalSm,
          endHour: finalEh,
          endMinute: finalEm,
          workList,
          place
        });

        // Recalculate added hours (to be precise)
        const addedRec = { startHour: finalSh, startMinute: finalSm, endHour: finalEh, endMinute: finalEm };
        const addedHours = parseFloat(BatchUtils.computeDisplayHours(addedRec).displayHours);
        currentTotalHours += addedHours;
      }

      // Next day
      currentDate.setDate(currentDate.getDate() + 1);
      iterations++;
    }

    renderPreviewTable();
    document.querySelector('.preview-section').classList.add('active');
  }

  function hasScheduleOverlap(schedules) {
    // Group by Day
    const byDay = {};
    schedules.forEach(s => {
      if (!byDay[s.day]) byDay[s.day] = [];
      byDay[s.day].push({
        start: parseInt(s.sh) * 60 + parseInt(s.sm),
        end: parseInt(s.eh) * 60 + parseInt(s.em),
        orig: s
      });
    });

    const dayNames = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

    for (const day in byDay) {
      const events = byDay[day].sort((a, b) => a.start - b.start);
      for (let i = 0; i < events.length - 1; i++) {
        if (events[i + 1].start < events[i].end) {
          alert(`排程衝突錯誤：\n${dayNames[day]} 的排程有重疊時間！\n請修正後再試。`);
          return true;
        }
      }
    }
    return false;
  }

  // reverseComputeEndTime 已移至 utils.js

  // --- Visual Calendar Preview ---

  function openPreviewCalendar() {
    // Check if exist
    let overlay = document.querySelector('.preview-cal-overlay');
    if (!overlay) {
      createPreviewCalStructure();
      overlay = document.querySelector('.preview-cal-overlay');
    }

    // Determine Start Month
    if (previewData.length > 0) {
      // Parse first record date "YYYY-MM-DD"
      const firstDate = new Date(previewData[0].date);
      prevCalYear = firstDate.getFullYear();
      prevCalMonth = firstDate.getMonth();
    } else {
      const now = new Date();
      prevCalYear = now.getFullYear();
      prevCalMonth = now.getMonth();
    }

    renderPreviewCalData();

    overlay.classList.add('active');
    document.querySelector('.preview-cal-modal').classList.add('active');
  }

  function createPreviewCalStructure() {
    const overlay = document.createElement('div');
    overlay.className = 'preview-cal-overlay';
    overlay.addEventListener('click', closePreviewCal);

    const modal = document.createElement('div');
    modal.className = 'preview-cal-modal';
    modal.onclick = (e) => e.stopPropagation();

    modal.innerHTML = `
        <div class="cal-title-section">
            <h2>排程預覽日曆</h2>
            <button class="batch-tool-close" style="position:static;">&times;</button>
        </div>
        <div style="margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
             <h3 id="prev-cal-month-title" style="margin:0;">YYYY年MM月</h3>
             <div>
                <button id="prev-cal-prev" class="btn btn-secondary" style="padding: 2px 10px;">◀</button>
                <button id="prev-cal-next" class="btn btn-secondary" style="padding: 2px 10px;">▶</button>
             </div>
        </div>
        <div class="calendar-grid" id="prev-cal-grid"></div>
      `;

    document.body.appendChild(overlay);
    document.body.appendChild(modal);

    modal.querySelector('.batch-tool-close').addEventListener('click', closePreviewCal);
    modal.querySelector('#prev-cal-prev').addEventListener('click', () => changePreviewCalMonth(-1));
    modal.querySelector('#prev-cal-next').addEventListener('click', () => changePreviewCalMonth(1));
  }

  function closePreviewCal() {
    document.querySelector('.preview-cal-overlay').classList.remove('active');
    document.querySelector('.preview-cal-modal').classList.remove('active');
  }

  let prevCalYear = new Date().getFullYear();
  let prevCalMonth = new Date().getMonth();

  function changePreviewCalMonth(d) {
    prevCalMonth += d;
    if (prevCalMonth < 0) { prevCalMonth = 11; prevCalYear--; }
    else if (prevCalMonth > 11) { prevCalMonth = 0; prevCalYear++; }
    renderPreviewCalData();
  }

  function renderPreviewCalData() {
    const grid = document.getElementById('prev-cal-grid');
    const title = document.getElementById('prev-cal-month-title');
    if (!grid) return;

    title.textContent = `${prevCalYear}年${prevCalMonth + 1}月`;
    grid.innerHTML = '';

    // Headers
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    weekDays.forEach(day => {
      const h = document.createElement('div');
      h.className = 'calendar-day-header';
      h.textContent = day;
      grid.appendChild(h);
    });

    const firstDay = new Date(prevCalYear, prevCalMonth, 1);
    const lastDay = new Date(prevCalYear, prevCalMonth + 1, 0);

    for (let i = 0; i < firstDay.getDay(); i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-day empty';
      grid.appendChild(empty);
    }

    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dayEl = document.createElement('div');
      dayEl.className = 'calendar-day';
      dayEl.style.flexDirection = 'column'; // Vertical stack
      dayEl.style.justifyContent = 'flex-start';
      dayEl.style.height = '60px'; // Taller cells for preview

      const dateSpan = document.createElement('span');
      dateSpan.textContent = d;
      dayEl.appendChild(dateSpan);

      const curDateStr = BatchUtils.formatDate(new Date(prevCalYear, prevCalMonth, d));

      // Find events
      const events = previewData.filter(p => p.date === curDateStr);
      if (events.length > 0) {
        dayEl.classList.add('has-events');
      }
      events.forEach(ev => {
        const badge = document.createElement('div');
        badge.className = 'cal-event-marker';
        badge.textContent = `${ev.startHour}:${ev.startMinute}-${ev.endHour}:${ev.endMinute}`;
        badge.title = `工作時數: ${BatchUtils.computeDisplayHours(ev).displayHours}小時\n內容: ${ev.workList}`;
        dayEl.appendChild(badge);
      });

      grid.appendChild(dayEl);
    }
  }

  // 產生預覽
  function generatePreview() {
    if (selectedDates.size === 0) {
      alert('請至少選擇一個日期');
      return;
    }

    // 取得時間設定
    const startHour = document.getElementById('start-hour').value;
    const startMinute = document.getElementById('start-minute').value;
    const endHour = document.getElementById('end-hour').value;
    const endMinute = document.getElementById('end-minute').value;
    const workList = document.getElementById('work-list').value;
    const place = document.getElementById('place').value;

    // 產生預覽資料
    previewData = [];
    const sortedDates = Array.from(selectedDates).sort();

    sortedDates.forEach(dateStr => {
      previewData.push({
        date: dateStr,
        rocDate: BatchUtils.toROCDate(dateStr),
        startHour,
        startMinute,
        endHour,
        endMinute,
        workList,
        place
      });
    });

    // 渲染預覽表格
    renderPreviewTable();

    // 顯示預覽區域
    document.querySelector('.preview-section').classList.add('active');
  }

  // computeDisplayHours 已移至 utils.js

  // 渲染預覽表格
  function renderPreviewTable() {
    const tbody = document.getElementById('preview-tbody');
    if (!tbody) return;

    tbody.innerHTML = '';

    previewData.forEach((record, index) => {
      const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
      const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
      const { displayHours } = BatchUtils.computeDisplayHours(record);
      const hasError = endTime <= startTime;

      const row = document.createElement('tr');
      if (hasError) {
        row.classList.add('error');
      }

      // 生成時間選擇器的選項HTML
      let startHourOptions = '', startMinuteOptions = '', endHourOptions = '', endMinuteOptions = '';
      for (let h = 0; h < 24; h++) {
        const hStr = String(h).padStart(2, '0');
        startHourOptions += `<option value="${hStr}" ${record.startHour === hStr ? 'selected' : ''}>${hStr}</option>`;
        endHourOptions += `<option value="${hStr}" ${record.endHour === hStr ? 'selected' : ''}>${hStr}</option>`;
      }
      for (let m = 0; m < 60; m += 10) {
        const mStr = String(m).padStart(2, '0');
        startMinuteOptions += `<option value="${mStr}" ${record.startMinute === mStr ? 'selected' : ''}>${mStr}</option>`;
        endMinuteOptions += `<option value="${mStr}" ${record.endMinute === mStr ? 'selected' : ''}>${mStr}</option>`;
      }

      row.innerHTML = `
        <td>${record.date}</td>
        <td>
          <select data-index="${index}" data-field="startHour" style="width: 45px;">${startHourOptions}</select>
          :
          <select data-index="${index}" data-field="startMinute" style="width: 45px;">${startMinuteOptions}</select>
        </td>
        <td>
          <select data-index="${index}" data-field="endHour" style="width: 45px;">${endHourOptions}</select>
          :
          <select data-index="${index}" data-field="endMinute" style="width: 45px;">${endMinuteOptions}</select>
        </td>
        <td>${displayHours}</td>
        <td><input type="text" value="${record.workList}" data-index="${index}" data-field="workList"></td>
        <td><input type="text" value="${record.place}" data-index="${index}" data-field="place"></td>
        <td><button class="btn-delete" data-index="${index}">刪除</button></td>
      `;

      tbody.appendChild(row);
    });

    // 綁定編輯事件（input和select）
    tbody.querySelectorAll('input, select').forEach(element => {
      element.addEventListener('change', handlePreviewEdit);
      if (element.tagName === 'INPUT') {
        element.addEventListener('input', handlePreviewEdit);
      }
    });

    // 綁定刪除事件
    tbody.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', function () {
        const index = parseInt(this.dataset.index);
        previewData.splice(index, 1);
        renderPreviewTable();

        // 如果全部刪除，隱藏預覽區域
        if (previewData.length === 0) {
          document.querySelector('.preview-section').classList.remove('active');
        }
      });
    });

    // 檢查驗證
    validatePreview();
  }

  // 處理預覽編輯
  function handlePreviewEdit(e) {
    const index = parseInt(e.target.dataset.index);
    const field = e.target.dataset.field;
    const value = e.target.value;

    if (previewData[index]) {
      previewData[index][field] = value;

      // 重新計算工作時數
      const row = e.target.closest('tr');
      const record = previewData[index];
      const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
      const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
      const { displayHours } = BatchUtils.computeDisplayHours(record);

      row.cells[3].textContent = displayHours;

      // 檢查時間邏輯
      if (endTime <= startTime) {
        row.classList.add('error');
      } else {
        row.classList.remove('error');
      }

      validatePreview();
    }
  }

  // 驗證預覽資料
  function validatePreview() {
    let hasError = false;

    previewData.forEach(record => {
      const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
      const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;

      if (endTime <= startTime) {
        hasError = true;
      }
    });

    const errorMsg = document.getElementById('validation-error');
    const submitBtn = document.getElementById('confirm-submit');

    if (hasError) {
      errorMsg.classList.add('active');
      submitBtn.disabled = true;
      submitBtn.style.opacity = '0.5';
      submitBtn.style.cursor = 'not-allowed';
    } else {
      errorMsg.classList.remove('active');
      submitBtn.disabled = false;
      submitBtn.style.opacity = '1';
      submitBtn.style.cursor = 'pointer';
    }
  }

  // 提交表單
  function submitForm() {
    if (previewData.length === 0) {
      alert('沒有可提交的資料');
      return;
    }

    // 掃描現有資料找出最大索引
    const maxIndex = BatchUtils.findMaxIndex();
    const startIndex = maxIndex + 1;

    // 提取現有表單欄位
    const formData = BatchUtils.extractFormData();

    if (!formData) {
      alert('無法讀取表單資料，請確認頁面是否正確');
      return;
    }

    // 構造POST資料
    // Pass previewData explicitly
    const postData = BatchUtils.constructPostData(formData, startIndex, previewData);

    // 發送請求
    fetch('https://admin.tcu.edu.tw/TCUstweb/tad/TA/AstWork.php?OpType=Save', {
      method: 'POST',
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'max-age=0',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Origin': 'https://admin.tcu.edu.tw',
        'Referer': 'https://admin.tcu.edu.tw/TCUstweb/tad/TA/AstWork.php?OpType=Qry',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1'
      },
      body: postData,
      credentials: 'include'
    })
      .then(response => response.text())
      .then(html => {
        // 檢查回應內容是否為錯誤頁面（只包含<br>和文字訊息，無其他main content）
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const body = doc.body;

        // 計算body內容：只有<br>、文字節點和可能的訊息
        const hasMainContent = body.querySelector('form') ||
          body.querySelector('table') ||
          body.querySelector('.container') ||
          body.querySelector('[role="main"]') ||
          body.querySelectorAll('div').length > 3;

        // 檢查是否為錯誤回應（只有<br>和文字訊息）
        const errorText = body.innerText?.trim() || '';
        const hasBrOnly = body.querySelectorAll('br').length > 0 &&
          !hasMainContent &&
          errorText.length > 0;

        if (hasBrOnly || !hasMainContent) {
          alert('提交失敗！\n\n伺服器回應：\n' + errorText);
        } else {
          // 成功，關閉模態視窗並重新載入頁面
          closeModal();
          window.location.reload();
        }
      })
      .catch(error => {
        alert('提交錯誤：' + error.message);
      });
  }

  // findMaxIndex, extractFormData, constructPostData 已移至 utils.js

  // 關閉模態視窗
  function closeModal() {
    const overlay = document.querySelector('.batch-tool-overlay');
    const modal = document.querySelector('.batch-tool-modal');

    if (overlay) overlay.classList.remove('active');
    if (modal) modal.classList.remove('active');
  }

  // 啟動
  init();
})();
