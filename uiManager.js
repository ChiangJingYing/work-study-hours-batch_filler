const UIManager = {
    init: function () {
        if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this.addBatchButton());
        } else {
        this.addBatchButton();
        }
    },

    addBatchButton: function () {
        try {
            const xpath = '/html/body/div[2]/form/div[1]/div[3]';
            const buttonGroup = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;

            if (buttonGroup) {
                const existingButton = Array.from(buttonGroup.querySelectorAll('button')).find(button =>
                    button.textContent && button.textContent.includes('批量填寫')
                );

                if (existingButton) {
                    return;
                }

                const newButton = document.createElement('button');
                newButton.setAttribute('type', 'button');
                newButton.className = 'btn btn-batch-fill px-4';
                newButton.innerHTML = '<i class="fa-solid fa-layer-group me-1"></i> 批量填寫';
                newButton.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    this.openBatchTool();
                }, { capture: true });

                const firstButton = buttonGroup.querySelector('button');
                if (firstButton) {
                    buttonGroup.insertBefore(newButton, firstButton);
                } else {
                    buttonGroup.appendChild(newButton);
                }

                console.log('批量填寫按鈕已新增');
            } else {
                console.error('找不到目標按鈕容器');
            }
        } catch (error) {
            console.error('新增按鈕時發生錯誤:', error);
        }
    },

    openBatchTool: function () {
        let overlay = document.querySelector('.batch-tool-overlay');
        let modal = document.querySelector('.batch-tool-modal');

        if (!overlay) {
            this.createModalStructure();
            overlay = document.querySelector('.batch-tool-overlay');
            modal = document.querySelector('.batch-tool-modal');
        }

        // Reset All Managers
        CalendarManager.reset();
        AutoFillManager.reset();
        PreviewManager.reset();

        overlay.classList.add('active');
        modal.classList.add('active');
    },

    createModalStructure: function () {
        const overlay = document.createElement('div');
        overlay.className = 'batch-tool-overlay';
        overlay.addEventListener('click', () => this.closeModal());

        const modal = document.createElement('div');
        modal.className = 'batch-tool-modal';
        modal.addEventListener('click', (e) => e.stopPropagation());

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

        document.body.appendChild(overlay);
        document.body.appendChild(modal);

        this.initTimeSelectors();

        // Initialize Managers
        CalendarManager.init(modal);
        AutoFillManager.init(modal);
        PreviewManager.init(modal);

        modal.querySelector('.batch-tool-close').addEventListener('click', () => this.closeModal());

        const tabs = modal.querySelectorAll('.tab-btn');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                modal.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                modal.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                tab.classList.add('active');
                modal.querySelector(`#tab-${tab.dataset.tab}`).classList.add('active');

                // When switching tabs, we might want to reset inputs or state?
                // The user originally had resetAllInputs() here.
                // Let's call reset on managers.
                CalendarManager.reset();
                AutoFillManager.reset();
                PreviewManager.reset();
            });
        });
    },

    closeModal: function () {
        const overlay = document.querySelector('.batch-tool-overlay');
        const modal = document.querySelector('.batch-tool-modal');
        if (overlay) overlay.classList.remove('active');
        if (modal) modal.classList.remove('active');
    },

    initTimeSelectors: function () {
        const startHour = document.getElementById('start-hour');
        const startMinute = document.getElementById('start-minute');
        const endHour = document.getElementById('end-hour');
        const endMinute = document.getElementById('end-minute');

        if (!startHour) return;

        for (let i = 0; i < 24; i++) {
            const hour = String(i).padStart(2, '0');
            startHour.innerHTML += `<option value="${hour}">${hour}</option>`;
            endHour.innerHTML += `<option value="${hour}">${hour}</option>`;
        }

        for (let i = 0; i < 60; i += 10) {
            const minute = String(i).padStart(2, '0');
            startMinute.innerHTML += `<option value="${minute}">${minute}</option>`;
            endMinute.innerHTML += `<option value="${minute}">${minute}</option>`;
        }

        startHour.value = '08';
        startMinute.value = '00';
        endHour.value = '09';
        endMinute.value = '00';
    }
};
