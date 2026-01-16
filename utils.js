// TCU Batch Filler - Utility Functions
window.BatchUtils = {
    // 格式化日期為YYYY-MM-DD
    formatDate: function (date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    // 轉換為民國年格式YYYMMDD
    toROCDate: function (dateStr) {
        const date = new Date(dateStr);
        const rocYear = date.getFullYear() - 1911;
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${rocYear}${month}${day}`;
    },

    // 計算顯示用工作時數
    computeDisplayHours: function (record) {
        const startTime = parseFloat(record.startHour) + parseFloat(record.startMinute) / 60;
        const endTime = parseFloat(record.endHour) + parseFloat(record.endMinute) / 60;
        const rawHours = endTime - startTime;

        let deduction = 0;
        if (rawHours >= 9) {
            deduction = 1.0;
        } else if (rawHours > 4) {
            deduction = 0.5;
        }

        let finalHours = rawHours - deduction;
        if (finalHours < 0) finalHours = 0;
        if (finalHours > 8) finalHours = 8;

        return { rawHours, displayHours: finalHours.toFixed(2) };
    },

    // 反向計算結束時間
    reverseComputeEndTime: function (sh, sm, targetH) {
        let duration = targetH;
        if (targetH > 7.5) {
            duration = targetH + 1.0;
        } else if (targetH > 4) {
            duration = targetH + 0.5;
        }

        const startTotalMins = parseInt(sh) * 60 + parseInt(sm);
        const endTotalMins = startTotalMins + (duration * 60);

        const roundedTotalMins = Math.ceil(endTotalMins / 10) * 10;

        let h = Math.floor(roundedTotalMins / 60);
        let m = roundedTotalMins % 60;

        return {
            h: String(h).padStart(2, '0'),
            m: String(m).padStart(2, '0')
        };
    },

    // 找出現有最大索引
    findMaxIndex: function () {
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
    },

    // 提取表單資料
    extractFormData: function () {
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
    },

    // 構造POST資料
    // Added previewData as argument
    constructPostData: function (formData, startIndex, previewData) {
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
};
