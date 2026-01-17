const PreviewManager = {
    previewData: [],
    prevCalYear: new Date().getFullYear(),
    prevCalMonth: new Date().getMonth(),

    init: function (modal) {
        modal.querySelector('#generate-preview').addEventListener('click', () => this.generatePreview());
        modal.querySelector('#btn-show-cal').addEventListener('click', () => this.openPreviewCalendar());
        modal.querySelector('#confirm-submit').addEventListener('click', () => this.submitForm());
        modal.querySelector('#cancel-preview').addEventListener('click', () => {
            modal.querySelector('.preview-section').classList.remove('active');
        });
    },

    reset: function () {
        this.previewData = [];
        document.querySelector('.preview-section').classList.remove('active');
        const err = document.querySelector('.error-message');
        if (err) err.classList.remove('active');
    },

    setPreviewData: function (data) {
        this.previewData = data;
        this.renderPreviewTable();
        document.querySelector('.preview-section').classList.add('active');
    },

    generatePreview: function () {
        if (CalendarManager.selectedDates.size === 0) {
            alert('請至少選擇一個日期');
            return;
        }

        const startHour = document.getElementById('start-hour').value;
        const startMinute = document.getElementById('start-minute').value;
        const endHour = document.getElementById('end-hour').value;
        const endMinute = document.getElementById('end-minute').value;
        const workList = document.getElementById('work-list').value;
        const place = document.getElementById('place').value;

        this.previewData = [];
        const sortedDates = Array.from(CalendarManager.selectedDates).sort();

        sortedDates.forEach(dateStr => {
            this.previewData.push({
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

        this.renderPreviewTable();
        document.querySelector('.preview-section').classList.add('active');
    },

    renderPreviewTable: function () {
        const tbody = document.getElementById('preview-tbody');
        if (!tbody) return;

        tbody.innerHTML = '';

        this.previewData.forEach((record, index) => {
            const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
            const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
            const { displayHours } = BatchUtils.computeDisplayHours(record);
            const hasError = endTime <= startTime;

            const row = document.createElement('tr');
            if (hasError) {
                row.classList.add('error');
            }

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

        tbody.querySelectorAll('input, select').forEach(element => {
            element.addEventListener('change', (e) => this.handlePreviewEdit(e));
            if (element.tagName === 'INPUT') {
                element.addEventListener('input', (e) => this.handlePreviewEdit(e));
            }
        });

        tbody.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.previewData.splice(index, 1);
                this.renderPreviewTable();

                if (this.previewData.length === 0) {
                    document.querySelector('.preview-section').classList.remove('active');
                }
            });
        });

        this.validatePreview();
    },

    handlePreviewEdit: function (e) {
        const index = parseInt(e.target.dataset.index);
        const field = e.target.dataset.field;
        const value = e.target.value;

        if (this.previewData[index]) {
            this.previewData[index][field] = value;

            const row = e.target.closest('tr');
            const record = this.previewData[index];
            const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
            const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
            const { displayHours } = BatchUtils.computeDisplayHours(record);

            row.cells[3].textContent = displayHours;

            if (endTime <= startTime) {
                row.classList.add('error');
            } else {
                row.classList.remove('error');
            }

            this.validatePreview();
        }
    },

    validatePreview: function () {
        let hasError = false;

        this.previewData.forEach(record => {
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
    },

    submitForm: function () {
        if (this.previewData.length === 0) {
            alert('沒有可提交的資料');
            return;
        }

        const maxIndex = BatchUtils.findMaxIndex();
        const startIndex = maxIndex + 1;
        const formData = BatchUtils.extractFormData();

        if (!formData) {
            alert('無法讀取表單資料，請確認頁面是否正確');
            return;
        }

        const postData = BatchUtils.constructPostData(formData, startIndex, this.previewData);

        fetch('https://admin.tcu.edu.tw/TCUstweb/tad/TA/AstWork.php?OpType=Save', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: postData
        })
            .then(response => response.text())
            .then(html => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const body = doc.body;

                const hasMainContent = body.querySelector('form') ||
                    body.querySelector('table') ||
                    body.querySelector('.container') ||
                    body.querySelector('[role="main"]') ||
                    body.querySelectorAll('div').length > 3;

                const errorText = body.innerText?.trim() || '';
                const hasBrOnly = body.querySelectorAll('br').length > 0 &&
                    !hasMainContent &&
                    errorText.length > 0;

                if (hasBrOnly || !hasMainContent) {
                    alert('提交失敗！\n\n伺服器回應：\n' + errorText);
                } else {
                    UIManager.closeModal();
                    window.location.reload();
                }
            })
            .catch(error => {
                alert('提交錯誤：' + error.message);
            });
    },

    // --- Calendar Preview ---

    openPreviewCalendar: function () {
        let overlay = document.querySelector('.preview-cal-overlay');
        if (!overlay) {
            this.createPreviewCalStructure();
            overlay = document.querySelector('.preview-cal-overlay');
        }

        if (this.previewData.length > 0) {
            const firstDate = new Date(this.previewData[0].date);
            this.prevCalYear = firstDate.getFullYear();
            this.prevCalMonth = firstDate.getMonth();
        } else {
            const now = new Date();
            this.prevCalYear = now.getFullYear();
            this.prevCalMonth = now.getMonth();
        }

        this.renderPreviewCalData();
        overlay.classList.add('active');
        document.querySelector('.preview-cal-modal').classList.add('active');
    },

    createPreviewCalStructure: function () {
        const overlay = document.createElement('div');
        overlay.className = 'preview-cal-overlay';
        overlay.addEventListener('click', () => this.closePreviewCal());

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

        modal.querySelector('.batch-tool-close').addEventListener('click', () => this.closePreviewCal());
        modal.querySelector('#prev-cal-prev').addEventListener('click', () => this.changePreviewCalMonth(-1));
        modal.querySelector('#prev-cal-next').addEventListener('click', () => this.changePreviewCalMonth(1));
    },

    closePreviewCal: function () {
        const overlay = document.querySelector('.preview-cal-overlay');
        const modal = document.querySelector('.preview-cal-modal');
        if (overlay) overlay.classList.remove('active');
        if (modal) modal.classList.remove('active');
    },

    changePreviewCalMonth: function (d) {
        this.prevCalMonth += d;
        if (this.prevCalMonth < 0) { this.prevCalMonth = 11; this.prevCalYear--; }
        else if (this.prevCalMonth > 11) { this.prevCalMonth = 0; this.prevCalYear++; }
        this.renderPreviewCalData();
    },

    renderPreviewCalData: function () {
        const grid = document.getElementById('prev-cal-grid');
        const title = document.getElementById('prev-cal-month-title');
        if (!grid) return;

        title.textContent = `${this.prevCalYear}年${this.prevCalMonth + 1}月`;
        grid.innerHTML = '';

        const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
        weekDays.forEach(day => {
            const h = document.createElement('div');
            h.className = 'calendar-day-header';
            h.textContent = day;
            grid.appendChild(h);
        });

        const firstDay = new Date(this.prevCalYear, this.prevCalMonth, 1);
        const lastDay = new Date(this.prevCalYear, this.prevCalMonth + 1, 0);

        for (let i = 0; i < firstDay.getDay(); i++) {
            const empty = document.createElement('div');
            empty.className = 'calendar-day empty';
            grid.appendChild(empty);
        }

        for (let d = 1; d <= lastDay.getDate(); d++) {
            const dayEl = document.createElement('div');
            dayEl.className = 'calendar-day';
            dayEl.style.flexDirection = 'column';
            dayEl.style.justifyContent = 'flex-start';
            dayEl.style.height = '60px';

            const dateSpan = document.createElement('span');
            dateSpan.textContent = d;
            dayEl.appendChild(dateSpan);

            const curDateStr = BatchUtils.formatDate(new Date(this.prevCalYear, this.prevCalMonth, d));

            const events = this.previewData.filter(p => p.date === curDateStr);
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
};
