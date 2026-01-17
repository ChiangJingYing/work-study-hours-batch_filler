const AutoFillManager = {
    init: function (modal) {
        modal.querySelector('#generate-auto-preview').addEventListener('click', () => this.generateAutoPreview());
        modal.querySelector('#add-schedule-row').addEventListener('click', () => this.addScheduleRow());

        // Initial rows
        this.addScheduleRow(); // Default one row
        this.addScheduleRow(); // Default second row
    },

    reset: function () {
        document.getElementById('target-total-hours').value = '10';
        document.getElementById('auto-start-date').value = '';
        document.getElementById('auto-work-list').value = '';
        document.getElementById('auto-place').value = '';

        const list = document.getElementById('schedule-list');
        if (list) {
            list.innerHTML = '';
            this.addScheduleRow();
            this.addScheduleRow();
        }
    },

    addScheduleRow: function () {
        const list = document.getElementById('schedule-list');
        if (!list) return;

        const existRows = list.querySelectorAll('.schedule-row').length;
        const defaultDay = existRows < 2 ? (existRows + 1) : 1;

        const row = document.createElement('div');
        row.className = 'schedule-row';

        const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
        let dayOptions = '';
        days.forEach((d, i) => {
            dayOptions += `<option value="${i}" ${i === defaultDay ? 'selected' : ''}>${d}</option>`;
        });

        let hourOpts = '', minOpts = '';
        for (let i = 0; i < 24; i++) {
            let v = String(i).padStart(2, '0');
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

        row.querySelector('.sch-start-h').value = '08';
        row.querySelector('.sch-start-m').value = '00';
        row.querySelector('.sch-end-h').value = '09';
        row.querySelector('.sch-end-m').value = '00';

        row.querySelector('.btn-remove').addEventListener('click', () => row.remove());

        list.appendChild(row);
    },

    generateAutoPreview: function () {
        const totalTarget = parseFloat(document.getElementById('target-total-hours').value) || 0;
        const startDateVal = document.getElementById('auto-start-date').value;
        const workList = document.getElementById('auto-work-list').value;
        const place = document.getElementById('auto-place').value;

        let currentDate = startDateVal ? new Date(startDateVal) : new Date();
        currentDate.setHours(0, 0, 0, 0);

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

        if (this.hasScheduleOverlap(schedules)) {
            return;
        }

        const previewData = [];
        let currentTotalHours = 0;
        let iterations = 0;
        const MAX_ITERATIONS = 365;

        while (currentTotalHours < totalTarget && iterations < MAX_ITERATIONS) {
            const dayOfWeek = currentDate.getDay();
            const dateStr = BatchUtils.formatDate(currentDate);

            const dayRules = schedules.filter(s => s.day === dayOfWeek);

            for (const rule of dayRules) {
                if (currentTotalHours >= totalTarget) break;

                const { displayHours } = BatchUtils.computeDisplayHours({
                    startHour: rule.sh, startMinute: rule.sm,
                    endHour: rule.eh, endMinute: rule.em
                });

                const slotHours = parseFloat(displayHours);
                const remaining = totalTarget - currentTotalHours;

                let finalSh = rule.sh, finalSm = rule.sm;
                let finalEh = rule.eh, finalEm = rule.em;

                if (slotHours > remaining) {
                    const newEnd = BatchUtils.reverseComputeEndTime(rule.sh, rule.sm, remaining);
                    finalEh = newEnd.h;
                    finalEm = newEnd.m;
                }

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

                const addedRec = { startHour: finalSh, startMinute: finalSm, endHour: finalEh, endMinute: finalEm };
                const addedHours = parseFloat(BatchUtils.computeDisplayHours(addedRec).displayHours);
                currentTotalHours += addedHours;
            }

            currentDate.setDate(currentDate.getDate() + 1);
            iterations++;
        }

        PreviewManager.setPreviewData(previewData);
    },

    hasScheduleOverlap: function (schedules) {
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
};
