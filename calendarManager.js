const CalendarManager = {
    selectedDates: new Set(),
    firstClickDate: null,
    isRangeMode: true,
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth(),

    init: function (modal) {
        // Bind elements
        this.grid = modal.querySelector('#calendar-grid');
        this.title = modal.querySelector('#calendar-title');

        // Bind events
        modal.querySelector('#prev-month').addEventListener('click', () => this.changeMonth(-1));
        modal.querySelector('#next-month').addEventListener('click', () => this.changeMonth(1));
        modal.querySelector('#clear-dates').addEventListener('click', () => this.clearDates());

        const rangeToggle = modal.querySelector('#range-toggle');
        const hint = modal.querySelector('#calendar-hint');
        rangeToggle.addEventListener('change', (e) => {
            this.isRangeMode = e.target.checked;
            this.renderCalendar();
            hint.innerHTML = this.isRangeMode ?
                '<strong>使用說明：</strong>點擊兩個日期以選取範圍內所有日期。' :
                '<strong>使用說明：</strong>點擊日期以選取（單選模式）。';
        });

        // Initial render
        const today = new Date();
        this.currentYear = today.getFullYear();
        this.currentMonth = today.getMonth();
        this.renderCalendar();
    },

    reset: function () {
        this.selectedDates.clear();
        this.firstClickDate = null;
        this.isRangeMode = true; // Or read checkbox? Usually reset to default
        const today = new Date();
        this.currentYear = today.getFullYear();
        this.currentMonth = today.getMonth();
        this.renderCalendar();

        // Ensure checkbox is synced if it exists
        const rangeToggle = document.getElementById('range-toggle');
        if (rangeToggle) rangeToggle.checked = true;
    },

    renderCalendar: function () {
        if (!this.grid || !this.title) {
            this.grid = document.getElementById('calendar-grid');
            this.title = document.getElementById('calendar-title');
            if (!this.grid) return;
        }

        this.title.textContent = `選擇日期 - ${this.currentYear}年${this.currentMonth + 1}月`;
        this.grid.innerHTML = '';

        const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
        weekDays.forEach(day => {
            const header = document.createElement('div');
            header.className = 'calendar-day-header';
            header.textContent = day;
            this.grid.appendChild(header);
        });

        const firstDay = new Date(this.currentYear, this.currentMonth, 1);
        const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);
        const startDayOfWeek = firstDay.getDay();
        const daysInMonth = lastDay.getDate();

        for (let i = 0; i < startDayOfWeek; i++) {
            const empty = document.createElement('div');
            empty.className = 'calendar-day empty';
            this.grid.appendChild(empty);
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let day = 1; day <= daysInMonth; day++) {
            const dayElement = document.createElement('div');
            dayElement.className = 'calendar-day';
            dayElement.textContent = day;
            const currentDate = new Date(this.currentYear, this.currentMonth, day);
            dayElement.dataset.date = BatchUtils.formatDate(currentDate);

            const isPastDate = currentDate < today;

            if (isPastDate) {
                dayElement.classList.add('disabled');
                dayElement.style.opacity = '0.5';
                dayElement.style.cursor = 'not-allowed';
            } else {
                if (this.selectedDates.has(dayElement.dataset.date)) {
                    dayElement.classList.add('selected');
                }
                dayElement.addEventListener('click', () => this.handleDateClick(dayElement.dataset.date));
            }

            this.grid.appendChild(dayElement);
        }
    },

    handleDateClick: function (dateStr) {
        if (this.selectedDates.has(dateStr)) {
            this.selectedDates.delete(dateStr);
            this.firstClickDate = null;
            this.renderCalendar();
            return;
        }

        if (!this.isRangeMode) {
            this.selectedDates.add(dateStr);
            this.renderCalendar();
            return;
        }

        if (!this.firstClickDate) {
            this.firstClickDate = dateStr;
            this.selectedDates.add(dateStr);
            this.renderCalendar();
        } else {
            const start = new Date(this.firstClickDate);
            const end = new Date(dateStr);
            const [rangeStart, rangeEnd] = start <= end ? [start, end] : [end, start];

            const currentDate = new Date(rangeStart);
            while (currentDate <= rangeEnd) {
                const dateString = BatchUtils.formatDate(currentDate);
                this.selectedDates.add(dateString);
                currentDate.setDate(currentDate.getDate() + 1);
            }

            this.firstClickDate = null;
            this.renderCalendar();
        }
    },

    clearDates: function () {
        this.selectedDates.clear();
        this.firstClickDate = null;
        this.renderCalendar();
    },

    changeMonth: function (delta) {
        this.currentMonth += delta;
        if (this.currentMonth < 0) {
            this.currentMonth = 11;
            this.currentYear--;
        } else if (this.currentMonth > 11) {
            this.currentMonth = 0;
            this.currentYear++;
        }
        this.renderCalendar();
    }
};
