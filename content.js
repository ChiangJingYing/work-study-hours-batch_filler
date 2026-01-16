// TCU工作表單批量填寫工具 - Content Script

(function() {
  'use strict';

  // 全局變數
  let selectedDates = new Set();
  let firstClickDate = null;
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
        newButton.addEventListener('click', function(e) {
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
    modal.addEventListener('click', function(e) {
      e.stopPropagation();
    });
    
    modal.innerHTML = `
      <button class="batch-tool-close" aria-label="關閉">&times;</button>
      <h2>批量填寫工作表單</h2>
      
      <!-- 日曆區域 -->
      <div class="calendar-section">
        <div class="calendar-header">
          <h3 id="calendar-title">選擇日期</h3>
          <div class="calendar-nav">
            <button id="prev-month">◀ 上月</button>
            <button id="next-month">下月 ▶</button>
            <button class="calendar-clear" id="clear-dates">清除選取</button>
          </div>
        </div>
        <div class="calendar-grid" id="calendar-grid">
          <!-- 日曆將由JavaScript生成 -->
        </div>
        <div style="margin-top: 10px; font-size: 13px; color: #666;">
          <strong>使用說明：</strong>點擊兩個日期以選取範圍內所有日期，可重複操作選取多個不連續範圍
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
      
      <!-- 預覽表格區域 -->
      <div class="preview-section">
        <h3>預覽待新增記錄</h3>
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
    
    // 綁定事件
    modal.querySelector('.batch-tool-close').addEventListener('click', closeModal);
    modal.querySelector('#prev-month').addEventListener('click', () => changeMonth(-1));
    modal.querySelector('#next-month').addEventListener('click', () => changeMonth(1));
    modal.querySelector('#clear-dates').addEventListener('click', clearDates);
    modal.querySelector('#generate-preview').addEventListener('click', generatePreview);
    modal.querySelector('#confirm-submit').addEventListener('click', submitForm);
    modal.querySelector('#cancel-preview').addEventListener('click', () => {
      modal.querySelector('.preview-section').classList.remove('active');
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
      dayElement.dataset.date = formatDate(currentDate);
      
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
        const dateString = formatDate(currentDate);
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

  // 格式化日期為YYYY-MM-DD
  function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // 轉換為民國年格式YYYMMDD
  function toROCDate(dateStr) {
    const date = new Date(dateStr);
    const rocYear = date.getFullYear() - 1911;
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${rocYear}${month}${day}`;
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
        rocDate: toROCDate(dateStr),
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

  // 計算顯示用工作時數：先取原始時數，超過8小時以8計算，若原始時數大於4小時扣0.5小時（休息），僅影響顯示
  function computeDisplayHours(record) {
    const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
    const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
    const rawHours = endTime - startTime;
    const capped = rawHours > 8 ? 8 : rawHours;
    const withBreak = rawHours > 4 ? capped - 0.5 : capped;
    const finalHours = withBreak < 0 ? 0 : withBreak;
    return { rawHours, displayHours: finalHours.toFixed(2) };
  }

  // 渲染預覽表格
  function renderPreviewTable() {
    const tbody = document.getElementById('preview-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    previewData.forEach((record, index) => {
      const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
      const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
      const { displayHours } = computeDisplayHours(record);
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
      btn.addEventListener('click', function() {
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
      const { displayHours } = computeDisplayHours(record);
      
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
    const maxIndex = findMaxIndex();
    const startIndex = maxIndex + 1;
    
    // 提取現有表單欄位
    const formData = extractFormData();
    
    if (!formData) {
      alert('無法讀取表單資料，請確認頁面是否正確');
      return;
    }
    
    // 構造POST資料
    const postData = constructPostData(formData, startIndex);
    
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

  // 找出現有最大索引
  function findMaxIndex() {
    const inputs = document.querySelectorAll('input[name^="sfrowno["]');
    let maxIndex = 0;
    
    inputs.forEach(input => {
      const match = input.name.match(/sfrowno\[(\d+)\]/);
      if (match) {
        const index = parseInt(match[1]);
        if (index > maxIndex) {
          maxIndex = index;
        }
      }
    });
    
    return maxIndex;
  }

  // 提取表單資料
  function extractFormData() {
    try {
      const xpath = '/html/body/div/form/div/div/div[3]';
      const container = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
      
      if (!container) {
        return null;
      }
      
      const data = {};
      const fieldNames = ['sAplyNo', 'sdate', 'wfswDep', 'rfrowno', 'wfswyy', 'wfswsm', 'wRsCnt', 'sfAstTp'];
      
      fieldNames.forEach(name => {
        const input = container.querySelector(`input[name="${name}"]`);
        if (input) {
          // for development let sdata static as 1150228 
          if (name === 'sdate') {
            data[name] = '1150228';
          } else {
            data[name] = input.value;
          }
        } else {
          data[name] = '';
        }
      });
      
      return data;
    } catch (error) {
      console.error('提取表單資料時發生錯誤:', error);
      return null;
    }
  }

  // 構造POST資料
  function constructPostData(formData, startIndex) {
    const params = new URLSearchParams();
    
    // 計算sSubChg1
    const totalRecords = startIndex + previewData.length - 1;
    const sSubChg1 = '0'.repeat(startIndex - 1) + '1'.repeat(previewData.length);
    
    // 基本欄位
    params.append('sSubChg1', sSubChg1);
    params.append('wRsCnt', formData.wRsCnt || '');
    params.append('sfAstTp', formData.sfAstTp || 'A');
    params.append('sAplyNo', formData.sAplyNo || '');
    params.append('sdate', formData.sdate || '');
    params.append('wfswDep', formData.wfswDep || '');
    params.append('rfrowno', formData.rfrowno || '');
    params.append('wfswyy', formData.wfswyy || '');
    params.append('wfswsm', formData.wfswsm || '');
    
    // 填充空白記錄（1到startIndex-1）
    for (let i = 1; i < startIndex; i++) {
      params.append(`sfrowno[${i}]`, '');
      params.append(`sfAplyNo[${i}]`, '');
      params.append(`sfWkDate[${i}]`, '');
      params.append(`sfWrkTimFh[${i}]`, '08');
      params.append(`sfWrkTimFm[${i}]`, '00');
      params.append(`sfWrkTimTh[${i}]`, '09');
      params.append(`sfWrkTimTm[${i}]`, '00');
      params.append(`sfWrkList[${i}]`, '');
      params.append(`sfPlace[${i}]`, '');
      params.append(`sADD[${i}]`, '');
      params.append(`ssnd[${i}]`, '');
      params.append(`sfCrlMeno[${i}]`, '');
      params.append(`sfPrjV[${i}]`, '');
      params.append(`sfPrjMeno[${i}]`, '');
      params.append(`sfCrlV[${i}]`, '');
      params.append(`sCnl[${i}]`, '');
    }
    
    // 填充新記錄
    previewData.forEach((record, idx) => {
      const i = startIndex + idx;
      params.append(`sfrowno[${i}]`, '');
      params.append(`sfAplyNo[${i}]`, '');
      params.append(`sfWkDate[${i}]`, record.rocDate);
      params.append(`sfWrkTimFh[${i}]`, record.startHour);
      params.append(`sfWrkTimFm[${i}]`, record.startMinute);
      params.append(`sfWrkTimTh[${i}]`, record.endHour);
      params.append(`sfWrkTimTm[${i}]`, record.endMinute);
      params.append(`sfWrkList[${i}]`, record.workList);
      params.append(`sfPlace[${i}]`, record.place);
      params.append(`sADD[${i}]`, '');
      params.append(`ssnd[${i}]`, '');
      params.append(`sfCrlMeno[${i}]`, '');
      params.append(`sfPrjV[${i}]`, '');
      params.append(`sfPrjMeno[${i}]`, '');
      params.append(`sfCrlV[${i}]`, '');
      params.append(`sCnl[${i}]`, '');
    });
    
    return params.toString();
  }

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
