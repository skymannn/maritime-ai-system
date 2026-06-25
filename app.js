document.addEventListener('DOMContentLoaded', () => {

    // ── DOM Bindings ────────────────────────────────────────────────
    const groqKeyInput      = document.getElementById('groq-key');
    const geminiKeyInput    = document.getElementById('gemini-key');
    const btnSaveKeys       = document.getElementById('btn-save-keys');
    const statusBadge       = document.getElementById('status-badge');
    const statusDot         = document.getElementById('status-dot');
    const statusPulse       = document.getElementById('status-pulse');
    const statusText        = document.getElementById('status-text');
    const toastContainer    = document.getElementById('toast-container');
    const toggleEyeButtons  = document.querySelectorAll('.btn-toggle-eye');
    const chatHistory       = document.getElementById('chat-history');
    const typingIndicator   = document.getElementById('typing-indicator');
    const chatInput         = document.getElementById('chat-input');
    const btnSend           = document.getElementById('btn-send-message');
    const lawContextArea    = document.getElementById('law-context');
    const lawStatusBadge    = document.getElementById('law-status-badge');
    const selectModel       = document.getElementById('select-model');
    const selectTone        = document.getElementById('select-tone');
    const btnColreg         = document.getElementById('btn-template-colreg');
    const btnSafety         = document.getElementById('btn-template-safety');
    const btnQuizGenerate   = document.getElementById('btn-quiz-generate');

    // ── Quiz State ──────────────────────────────────────────────────
    let quizQuestions       = [];
    let currentQuizIndex    = 0;
    let quizScore           = 0;
    let adminChartInstance  = null;

    // ── Ledger State (declared here to avoid TDZ errors) ────────────
    const LEDGER_KEY   = 'maritime_ledger_v1';
    let   ledgerRecords = [];

    // ── SVG Icons for password toggle ───────────────────────────────
    const eyeIconSvg = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>`;
    const eyeSlashIconSvg = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>`;

    // ── Tone Descriptions (用於 system prompt 中描述語氣) ─────────────
    const toneDescriptions = {
        captain:    '您是一位親切、幽默、擅長白話比喻的資深老船長，喜歡用生動的海上故事解說法規。請用繁體中文回答。',
        prosecutor: '您是一位嚴格、一絲不苟的航海法規檢察官，回答時精確引用法條，語氣正式嚴謹。請用繁體中文回答。',
        mentor:     '您是台南海事學校溫柔有耐心的航海科導師，善於循序漸進、深入淺出地引導學生理解法規。請用繁體中文回答。',
    };

    const toneAvatarNames = {
        captain:    '⚓ 資深老船長',
        prosecutor: '⚖️ 航海法規檢察官',
        mentor:     '📚 航海科導師',
    };

    // ── Toast Notification System ────────────────────────────────────
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast-notice toast-${type}`;

        let iconHtml = '';
        if (type === 'success')       iconHtml = '<span class="text-base">🟢</span>';
        else if (type === 'warning')  iconHtml = '<span class="text-base">⚠️</span>';
        else if (type === 'error')    iconHtml = '<span class="text-base">❌</span>';

        const titleText = type === 'success' ? '設定成功' : '系統提醒';

        toast.innerHTML = `
            ${iconHtml}
            <div style="flex:1;display:flex;flex-direction:column;gap:2px;">
                <span style="font-weight:700;color:#fff;">${titleText}</span>
                <span style="font-size:0.75rem;opacity:0.9;">${message}</span>
            </div>
        `;
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3100);
    }

    // ── Status Indicator ─────────────────────────────────────────────
    function updateStatusDisplay() {
        const groqVal = sessionStorage.getItem('groq_api_key');

        // Reset classes
        statusBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-black tracking-wider transition-all duration-300';
        statusDot.className   = 'relative inline-flex rounded-full h-2 w-2';
        statusPulse.className = 'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75';

        if (groqVal && groqVal.trim() !== '') {
            statusBadge.classList.add('bg-emerald-950', 'border', 'border-emerald-800', 'text-emerald-400');
            statusDot.classList.add('bg-emerald-500');
            statusPulse.classList.add('bg-emerald-500');
            statusText.textContent = 'Ready';
        } else {
            statusBadge.classList.add('bg-rose-950', 'border', 'border-rose-900', 'text-rose-400');
            statusDot.classList.add('bg-rose-500');
            statusPulse.classList.add('bg-rose-500');
            statusText.textContent = '未配置';
        }
    }

    // ── Restore keys from sessionStorage ────────────────────────────
    function initInputs() {
        const storedGroq   = sessionStorage.getItem('groq_api_key');
        const storedGemini = sessionStorage.getItem('gemini_api_key');
        if (storedGroq)   groqKeyInput.value   = storedGroq;
        if (storedGemini) geminiKeyInput.value  = storedGemini;
        updateStatusDisplay();
    }

    // ── Password Eye Toggle ──────────────────────────────────────────
    toggleEyeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId    = btn.getAttribute('data-target');
            const targetInput = document.getElementById(targetId);
            if (targetInput.type === 'password') {
                targetInput.type = 'text';
                btn.innerHTML = eyeSlashIconSvg;
            } else {
                targetInput.type = 'password';
                btn.innerHTML = eyeIconSvg;
            }
        });
    });

    // ── Save Keys Button ─────────────────────────────────────────────
    btnSaveKeys.addEventListener('click', () => {
        const groqVal   = groqKeyInput.value.trim();
        const geminiVal = geminiKeyInput.value.trim();

        if (groqVal === '') {
            sessionStorage.removeItem('groq_api_key');
            if (geminiVal !== '') {
                sessionStorage.setItem('gemini_api_key', geminiVal);
            } else {
                sessionStorage.removeItem('gemini_api_key');
            }
            updateStatusDisplay();
            showToast('主要大腦 (Groq API Key) 為必填項目，請輸入以啟用系統！', 'warning');
            return;
        }

        sessionStorage.setItem('groq_api_key', groqVal);
        if (geminiVal !== '') {
            sessionStorage.setItem('gemini_api_key', geminiVal);
        } else {
            sessionStorage.removeItem('gemini_api_key');
        }

        updateStatusDisplay();
        showToast('雙 AI 大腦金鑰已成功配置！避碰規則分析模組已啟用。', 'success');
    });

    // ── Load law.txt into knowledge base textarea ────────────────────
    function loadLawText() {
        lawStatusBadge.textContent = '載入中...';
        lawStatusBadge.style.color = '#38bdf8'; // ocean-400

        fetch('law.txt')
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.text();
            })
            .then(text => {
                lawContextArea.value = text;
                lawStatusBadge.textContent = '已載入 ✓';
                lawStatusBadge.style.color = '#34d399'; // emerald-400
            })
            .catch(error => {
                console.error('Error loading law.txt:', error);
                lawStatusBadge.textContent = '載入失敗';
                lawStatusBadge.style.color = '#f87171'; // rose-400
                showToast('法規文件 law.txt 載入失敗，請確認檔案存在並透過本機伺服器開啟頁面。', 'error');
            });
    }

    // ── Template Buttons ─────────────────────────────────────────────
    const colregTemplate = `【第一部分：適用範圍】
本規則適用於在公海上及連接公海可供海船航行之一切水域中航行之船舶。

【第二部分：避碰規則】
規則第8條（避免碰撞之行動）：
- 避免碰撞之任何行動，如情況許可，應積極地及早採取。
- 如情況許可，避免碰撞之行動，應充分，以便在另一船通過前，能以安全距離讓清。

規則第14條（對遇局面）：
- 兩艘動力船舶正面或幾乎正面相遇，有碰撞危險時，各船應向右轉向，以便各由對方左舷通過。

規則第15條（交叉相遇局面）：
- 兩艘動力船舶之航向交叉，有碰撞危險時，見他船在本船右舷者，應給他船讓路，如情況許可，應避免在他船船首前方通過。

規則第16條（讓路船之動作）：
- 任何船舶被要求讓路時，應盡可能早採取積極行動，俾離清他船。`;

    const safetyTemplate = `【執業安全規範】

一、人員安全：
- 所有船員應配戴適當的個人防護設備（PPE）
- 緊急集合站應清楚標示，船員應熟悉逃生路線
- 禁止在甲板工作時獨自作業，應採雙人作業制

二、設備檢查：
- 每日出航前應完成安全設備清點（救生衣、救生艇、滅火器）
- 導航設備（GPS、雷達、VHF通訊）確認正常運作
- 機艙設備（主機、輔機、發電機）預熱及功能測試

三、氣象與航路：
- 出航前確認最新氣象資料，風速超過蒲福風級6級應評估是否出航
- 申報出航計畫於港務主管機關，含預計返港時間
- 於狹窄水道、能見度不良時應鳴放霧號，並降低航速`;

    if (btnColreg) {
        btnColreg.addEventListener('click', () => {
            lawContextArea.value = colregTemplate;
            lawStatusBadge.textContent = '範本已載入';
            lawStatusBadge.style.color = '#34d399';
        });
    }
    if (btnSafety) {
        btnSafety.addEventListener('click', () => {
            lawContextArea.value = safetyTemplate;
            lawStatusBadge.textContent = '範本已載入';
            lawStatusBadge.style.color = '#34d399';
        });
    }

    // ── Chat: Add Bubble ─────────────────────────────────────────────
    function addChatBubble(isAI, text, roleName) {
        const bubble = document.createElement('div');

        if (isAI) {
            bubble.className = 'flex gap-3 items-start';
            bubble.style.maxWidth = '88%';

            const avatar = document.createElement('div');
            avatar.className = 'w-8 h-8 rounded-full bg-ocean-950 flex items-center justify-center border border-ocean-800 text-sm flex-shrink-0';
            avatar.textContent = '🤖';

            const msgBox = document.createElement('div');
            msgBox.className = 'bg-slate-800 border border-slate-700 p-3.5 rounded-2xl rounded-tl-none text-xs text-slate-100 leading-relaxed shadow-sm';

            const roleLabel = document.createElement('p');
            roleLabel.className = 'font-bold mb-1';
            roleLabel.style.color = '#38bdf8';
            roleLabel.textContent = roleName || 'AI 助手';

            const content = document.createElement('p');
            content.style.whiteSpace = 'pre-wrap';
            content.textContent = text;

            msgBox.appendChild(roleLabel);
            msgBox.appendChild(content);
            bubble.appendChild(avatar);
            bubble.appendChild(msgBox);
        } else {
            // User bubble: right-aligned, avatar on the right
            bubble.className = 'flex gap-3 items-start justify-end';
            bubble.style.maxWidth = '88%';
            bubble.style.marginLeft = 'auto';

            const msgBox = document.createElement('div');
            msgBox.className = 'p-3.5 rounded-2xl rounded-tr-none text-xs text-white leading-relaxed shadow-sm';
            msgBox.style.background = 'linear-gradient(135deg, #0369a1, #0284c7)';
            msgBox.style.border = '1px solid #075985';
            msgBox.style.whiteSpace = 'pre-wrap';
            msgBox.textContent = text;

            const avatar = document.createElement('div');
            avatar.className = 'w-8 h-8 rounded-full flex items-center justify-center border border-slate-600 text-sm flex-shrink-0';
            avatar.style.background = '#1e293b';
            avatar.textContent = '🧭';

            bubble.appendChild(msgBox);
            bubble.appendChild(avatar);
        }

        chatHistory.appendChild(bubble);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    // ── Chat: Send to AI API ─────────────────────────────────────────
    async function sendChat(userMessage) {
        const selectedModel = selectModel.value;
        const selectedTone  = selectTone.value;

        // Get law context from textarea (RAG)
        // Groq free tier TPM limit: 6000 tokens/min. Chinese ≈ 1.5-2 tokens/char.
        // Budget: system prompt ~300t + user msg ~50t + law context ≤ 1500t → max ~1000 chars safe
        const LAW_CHAR_LIMIT = 2000;
        const lawContext = lawContextArea.value.trim();
        const lawTruncated = lawContext.length > LAW_CHAR_LIMIT;
        const lawSnippet   = lawContext ? lawContext.substring(0, LAW_CHAR_LIMIT) : '';
        const lawSection   = lawSnippet
            ? `\n\n【參考知識庫 - 航海法規文件節錄】\n${lawSnippet}${lawTruncated ? '\n（...節錄至此，原文較長）' : ''}`
            : '';

        // Build system prompt in Chinese with tone + law context
        const toneDesc   = toneDescriptions[selectedTone] || toneDescriptions.captain;
        const systemPrompt = `${toneDesc}

您的任務是幫助學生學習航海法規，特別是《國際海上避碰規則》（COLREGS）與相關海事法規。
請根據以下知識庫內容回答問題，若知識庫無相關內容，則依您的專業知識回答。
回答請使用繁體中文，條理清晰，並適當分段。${lawSection}`;

        const roleName = toneAvatarNames[selectedTone] || 'AI 助手';

        try {
            let responseText = '';

            if (selectedModel === 'groq-llama') {
                const groqKey = sessionStorage.getItem('groq_api_key');
                if (!groqKey) {
                    showToast('請先設定 Groq API 金鑰並按下「確認啟用金鑰」！', 'warning');
                    return { text: '⚠️ 尚未設定 Groq API 金鑰，請先在左側配置金鑰。', roleName };
                }

                const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${groqKey}`
                    },
                    body: JSON.stringify({
                        model: 'llama-3.1-8b-instant',
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user',   content: userMessage }
                        ],
                        temperature: 0.7,
                        max_tokens: 2048
                    })
                });

                if (!res.ok) {
                    const errBody = await res.text();
                    let errMsg = `Groq API 錯誤 ${res.status}`;
                    try {
                        const errJson = JSON.parse(errBody);
                        const detail  = errJson?.error?.message || '';
                        if (res.status === 413 || res.status === 429) {
                            errMsg = `⏱️ Groq 請求超出速率限制。請稍候約 60 秒後再試。\n（原因：${detail.split(',')[0]}）`;
                        } else {
                            errMsg = `Groq API 錯誤 ${res.status}：${detail || errBody}`;
                        }
                    } catch { errMsg = `Groq API 錯誤 ${res.status}：${errBody}`; }
                    throw new Error(errMsg);
                }

                const data = await res.json();
                responseText = data?.choices?.[0]?.message?.content?.trim();
                if (!responseText) throw new Error('Groq API 回傳格式異常，choices 為空。');

            } else if (selectedModel === 'gemini-flash') {
                const geminiKey = sessionStorage.getItem('gemini_api_key');
                if (!geminiKey) {
                    showToast('請先設定 Gemini API 金鑰並按下「確認啟用金鑰」！', 'warning');
                    return { text: '⚠️ 尚未設定 Gemini API 金鑰，請先在左側配置金鑰。', roleName };
                }

                const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: {
                            parts: [{ text: systemPrompt }]
                        },
                        contents: [{
                            role: 'user',
                            parts: [{ text: userMessage }]
                        }],
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 2048
                        }
                    })
                });

                if (!res.ok) {
                    const errBody = await res.text();
                    let errMsg = `Gemini API 錯誤 ${res.status}`;
                    try {
                        const errJson    = JSON.parse(errBody);
                        const message    = errJson?.error?.message || '';
                        const retryDelay = errJson?.error?.details
                            ?.find(d => d['@type']?.includes('RetryInfo'))
                            ?.retryDelay?.replace('s', '') || null;
                        if (res.status === 429) {
                            const waitSec = retryDelay ? Math.ceil(parseFloat(retryDelay)) : 60;
                            errMsg = `⏱️ Gemini 配額已達上限，請等待約 ${waitSec} 秒後再試。\n（若 limit 顯示為 0，表示此 API Key 無 gemini-1.5-flash 免費配額，請確認計費設定。）`;
                        } else {
                            errMsg = `Gemini API 錯誤 ${res.status}：${message || errBody}`;
                        }
                    } catch { errMsg = `Gemini API 錯誤 ${res.status}：${errBody}`; }
                    throw new Error(errMsg);
                }

                const data = await res.json();
                responseText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                if (!responseText) {
                    const blockReason = data?.candidates?.[0]?.finishReason;
                    throw new Error(`Gemini API 回傳格式異常。原因：${blockReason || '未知'}`);
                }

            } else {
                responseText = '❓ 未選擇有效的 AI 大腦模型，請重新選擇。';
            }

            return { text: responseText, roleName };

        } catch (err) {
            console.error('[sendChat Error]', err);
            showToast(`API 通訊錯誤：${err.message}`, 'error');
            return { text: `⚠️ 發生錯誤：${err.message}`, roleName };
        }
    }

    // ── Chat: Send Handler ───────────────────────────────────────────
    async function handleSend() {
        const message = chatInput.value.trim();
        if (!message) return;

        // Disable input during processing
        chatInput.disabled = true;
        btnSend.disabled   = true;
        btnSend.style.opacity = '0.6';

        addChatBubble(false, message);
        chatInput.value = '';
        typingIndicator.classList.remove('hidden');

        const { text, roleName } = await sendChat(message);

        typingIndicator.classList.add('hidden');
        addChatBubble(true, text, roleName);

        // Re-enable input
        chatInput.disabled = false;
        btnSend.disabled   = false;
        btnSend.style.opacity = '1';
        chatInput.focus();
    }

    btnSend.addEventListener('click', handleSend);

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });

    // ── Initialise (API keys + law.txt only — tabs/ledger init at end) ──
    initInputs();
    loadLawText();

    // ════════════════════════════════════════════════════════════════
    //  TAB SWITCHING
    // ════════════════════════════════════════════════════════════════
    function initTabs() {
        const tabBtnChat    = document.getElementById('tab-btn-chat');
        const tabBtnLedger  = document.getElementById('tab-btn-ledger');
        const tabBtnQuiz    = document.getElementById('tab-btn-quiz');
        const tabBtnAdmin   = document.getElementById('tab-btn-admin');
        const panelChat     = document.getElementById('tab-panel-chat');
        const panelLedger   = document.getElementById('tab-panel-ledger');
        const panelQuiz     = document.getElementById('tab-panel-quiz');
        const panelAdmin    = document.getElementById('tab-panel-admin');

        function switchTab(name) {
            panelChat.style.display   = 'none';
            panelLedger.style.display = 'none';
            panelQuiz.style.display   = 'none';
            panelAdmin.style.display  = 'none';

            tabBtnChat.style.color              = '#64748b';
            tabBtnChat.style.borderBottomColor  = 'transparent';
            tabBtnLedger.style.color            = '#64748b';
            tabBtnLedger.style.borderBottomColor = 'transparent';
            tabBtnQuiz.style.color              = '#64748b';
            tabBtnQuiz.style.borderBottomColor  = 'transparent';
            tabBtnAdmin.style.color             = '#64748b';
            tabBtnAdmin.style.borderBottomColor = 'transparent';

            if (name === 'chat') {
                panelChat.style.display   = 'flex';
                tabBtnChat.style.color              = '#38bdf8';
                tabBtnChat.style.borderBottomColor  = '#0ea5e9';
            } else if (name === 'ledger') {
                panelLedger.style.display = 'flex';
                tabBtnLedger.style.color             = '#34d399';
                tabBtnLedger.style.borderBottomColor = '#34d399';
            } else if (name === 'quiz') {
                panelQuiz.style.display   = 'flex';
                tabBtnQuiz.style.color              = '#fbbf24';
                tabBtnQuiz.style.borderBottomColor  = '#fbbf24';
            } else if (name === 'admin') {
                panelAdmin.style.display   = 'flex';
                tabBtnAdmin.style.color             = '#8b5cf6';
                tabBtnAdmin.style.borderBottomColor = '#8b5cf6';
                initAdminChart();
            }
        }

        tabBtnChat.addEventListener('click',   () => switchTab('chat'));
        tabBtnLedger.addEventListener('click', () => switchTab('ledger'));
        tabBtnQuiz.addEventListener('click',   () => switchTab('quiz'));
        tabBtnAdmin.addEventListener('click',   () => switchTab('admin'));
    }

    // ════════════════════════════════════════════════════════════════
    //  LEDGER — DATA LAYER
    // ════════════════════════════════════════════════════════════════
    // NOTE: LEDGER_KEY and ledgerRecords are declared at the top of
    // this DOMContentLoaded callback to avoid Temporal Dead Zone errors.

    function loadLedger() {
        try {
            const raw = localStorage.getItem(LEDGER_KEY);
            ledgerRecords = raw ? JSON.parse(raw) : [];
        } catch (e) {
            ledgerRecords = [];
        }
        renderLedgerTable();
    }

    function saveLedger() {
        localStorage.setItem(LEDGER_KEY, JSON.stringify(ledgerRecords));
    }

    // ── Running balance ───────────────────────────────────────────
    function calcBalance(records) {
        return records.reduce((sum, r) => r.type === '收入' ? sum + r.amount : sum - r.amount, 0);
    }

    // ── Balance badge ─────────────────────────────────────────────
    function updateBalanceBadge() {
        const badge = document.getElementById('ledger-balance-badge');
        if (!badge) return;
        const bal = calcBalance(ledgerRecords);
        const absStr = Math.abs(bal).toLocaleString('zh-TW');
        if (bal >= 0) {
            badge.textContent = `餘額：+$${absStr}`;
            badge.style.background = '#064e3b';
            badge.style.color      = '#34d399';
            badge.style.border     = '1px solid #059669';
        } else {
            badge.textContent = `餘額：-$${absStr}`;
            badge.style.background = '#7f1d1d';
            badge.style.color      = '#fca5a5';
            badge.style.border     = '1px solid #dc2626';
        }
    }

    // ════════════════════════════════════════════════════════════════
    //  LEDGER — TABLE RENDERER
    // ════════════════════════════════════════════════════════════════
    function renderLedgerTable() {
        const wrapper = document.getElementById('ledger-table-wrapper');
        if (!wrapper) return;
        updateBalanceBadge();

        if (ledgerRecords.length === 0) {
            wrapper.innerHTML = `
                <div style="text-align:center;padding:52px 16px;">
                    <div style="font-size:3rem;margin-bottom:12px;filter:grayscale(0.4);">📒</div>
                    <p style="font-weight:700;color:#64748b;margin-bottom:6px;font-size:0.875rem;">尚無記帳紀錄</p>
                    <p style="font-size:0.75rem;color:#475569;line-height:1.6;">
                        在上方輸入框用自然語言描述收支，<br>AI 會自動解析並記錄。
                    </p>
                </div>`;
            return;
        }

        // Build rows with running balance
        let running = 0;
        const rows = ledgerRecords.map((rec, idx) => {
            running = rec.type === '收入' ? running + rec.amount : running - rec.amount;
            const income    = rec.type === '收入';
            const amtStr    = (income ? '+' : '-') + rec.amount.toLocaleString('zh-TW');
            const balAbs    = Math.abs(running).toLocaleString('zh-TW');
            const balStr    = (running >= 0 ? '' : '-') + '$' + balAbs;
            const rowBg     = idx % 2 === 0 ? '#1e293b' : '#0f172a';

            return `
            <tr data-bg="${rowBg}"
                style="background:${rowBg};border-bottom:1px solid #1e293b;transition:background 0.15s;cursor:default;"
                onmouseover="this.style.background='#334155'"
                onmouseout="this.style.background=this.dataset.bg">
                <td style="padding:9px 12px;white-space:nowrap;color:#64748b;font-size:0.72rem;">${rec.datetime}</td>
                <td style="padding:9px 12px;color:#e2e8f0;font-weight:500;font-size:0.8rem;">${escHtml(rec.item)}</td>
                <td style="padding:9px 12px;text-align:center;">
                    <span style="display:inline-block;padding:2px 9px;border-radius:9999px;font-size:0.68rem;font-weight:800;
                        background:${income ? '#064e3b' : '#7f1d1d'};
                        color:${income ? '#34d399' : '#fca5a5'};
                        border:1px solid ${income ? '#059669' : '#dc2626'};">
                        ${rec.type}
                    </span>
                </td>
                <td style="padding:9px 12px;text-align:right;font-weight:800;font-family:ui-monospace,monospace;
                    color:${income ? '#34d399' : '#f87171'};font-size:0.8rem;">
                    ${amtStr}
                </td>
                <td style="padding:9px 12px;text-align:right;font-weight:600;font-family:ui-monospace,monospace;
                    color:${running >= 0 ? '#94a3b8' : '#f87171'};font-size:0.8rem;">
                    ${balStr}
                </td>
            </tr>`;
        });

        const totalBal = calcBalance(ledgerRecords);
        const totalAbs = Math.abs(totalBal).toLocaleString('zh-TW');

        wrapper.innerHTML = `
            <table style="width:100%;border-collapse:collapse;font-size:0.75rem;border-radius:12px;overflow:hidden;">
                <thead>
                    <tr style="background:#0f172a;border-bottom:2px solid #334155;">
                        <th style="padding:10px 12px;text-align:left;color:#94a3b8;font-weight:700;font-size:0.7rem;letter-spacing:0.05em;white-space:nowrap;">🕐 時間</th>
                        <th style="padding:10px 12px;text-align:left;color:#94a3b8;font-weight:700;font-size:0.7rem;letter-spacing:0.05em;">📝 項目</th>
                        <th style="padding:10px 12px;text-align:center;color:#94a3b8;font-weight:700;font-size:0.7rem;letter-spacing:0.05em;white-space:nowrap;">類別</th>
                        <th style="padding:10px 12px;text-align:right;color:#94a3b8;font-weight:700;font-size:0.7rem;letter-spacing:0.05em;white-space:nowrap;">💵 金額</th>
                        <th style="padding:10px 12px;text-align:right;color:#94a3b8;font-weight:700;font-size:0.7rem;letter-spacing:0.05em;white-space:nowrap;">⚖️ 餘額</th>
                    </tr>
                </thead>
                <tbody>${rows.join('')}</tbody>
            </table>
            <div style="margin-top:12px;padding:12px 16px;background:#0f172a;border-radius:12px;border:1px solid #1e293b;
                display:flex;justify-content:space-between;align-items:center;">
                <span style="color:#475569;font-size:0.75rem;">共 <strong style="color:#64748b;">${ledgerRecords.length}</strong> 筆紀錄</span>
                <span style="font-weight:800;font-size:0.9rem;color:${totalBal >= 0 ? '#34d399' : '#f87171'};">
                    結餘 ${totalBal >= 0 ? '+' : '-'}$${totalAbs}
                </span>
            </div>`;
    }

    // HTML escape helper
    function escHtml(str) {
        return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ════════════════════════════════════════════════════════════════
    //  LEDGER — AI PARSE (Groq)
    // ════════════════════════════════════════════════════════════════
    async function parseWithAI(text) {
        const groqKey = sessionStorage.getItem('groq_api_key');
        if (!groqKey) {
            showToast('請先在左側設定並啟用 Groq API 金鑰！', 'warning');
            return null;
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${groqKey}`
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant',
                messages: [
                    {
                        role: 'system',
                        content: '你是記帳解析助理。請解析使用者的自然語言記帳描述，只回傳一個 JSON 物件，不得有其他文字或 Markdown。格式：{"item":"項目名稱","type":"收入","amount":數字}。type 只能是「收入」或「支出」。amount 必須是正數字，不含單位符號。'
                    },
                    { role: 'user', content: text }
                ],
                temperature: 0.1,
                max_tokens: 80   // very small: only JSON needed
            })
        });

        if (!res.ok) {
            const errBody = await res.text();
            let errMsg = `Groq 錯誤 ${res.status}`;
            try {
                const errJson = JSON.parse(errBody);
                const detail  = errJson?.error?.message || '';
                if (res.status === 413 || res.status === 429) {
                    errMsg = '⏱️ Groq 速率限制，請稍候 60 秒後再試。';
                } else {
                    errMsg = `Groq 錯誤：${detail || errBody}`;
                }
            } catch { /* keep default */ }
            throw new Error(errMsg);
        }

        const data = await res.json();
        const rawText = data?.choices?.[0]?.message?.content?.trim();
        if (!rawText) throw new Error('AI 未回傳有效內容。');

        // Extract JSON — AI may wrap in markdown fences
        const jsonMatch = rawText.match(/\{[\s\S]*?\}/);
        if (!jsonMatch) throw new Error(`AI 回傳格式無法解析：${rawText.substring(0, 80)}`);

        let parsed;
        try { parsed = JSON.parse(jsonMatch[0]); }
        catch (e) { throw new Error(`JSON 解析失敗：${jsonMatch[0]}`); }

        // Validate
        if (!parsed.item  || typeof parsed.item  !== 'string') throw new Error('AI 未能辨識出項目名稱，請描述得更清楚。');
        if (!parsed.type  || !['收入','支出'].includes(parsed.type)) throw new Error(`AI 回傳的類別不合法：${parsed.type}`);
        if (typeof parsed.amount !== 'number' || parsed.amount <= 0) throw new Error(`AI 回傳的金額不合法：${parsed.amount}`);

        return parsed;
    }

    // ════════════════════════════════════════════════════════════════
    //  LEDGER — EVENT HANDLERS
    // ════════════════════════════════════════════════════════════════
    async function handleLedgerAdd() {
        const input     = document.getElementById('ledger-input');
        const aiStatus  = document.getElementById('ledger-ai-status');
        const btnAdd    = document.getElementById('btn-ledger-add');
        const text      = input.value.trim();

        if (!text) {
            showToast('請先輸入記帳內容！', 'warning');
            return;
        }

        // Lock UI
        input.disabled      = true;
        btnAdd.disabled     = true;
        btnAdd.style.opacity = '0.6';
        aiStatus.classList.remove('hidden');
        aiStatus.style.display = 'flex';

        try {
            const parsed = await parseWithAI(text);
            if (!parsed) return;   // warning already shown in parseWithAI

            // Build timestamp
            const now      = new Date();
            const pad      = (n) => String(n).padStart(2, '0');
            const datetime = `${now.getMonth()+1}/${now.getDate()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

            ledgerRecords.push({
                id:       Date.now(),
                datetime,
                item:     parsed.item,
                type:     parsed.type,
                amount:   Number(parsed.amount)
            });

            saveLedger();
            renderLedgerTable();
            input.value = '';

            const sign   = parsed.type === '收入' ? '+' : '-';
            const amtFmt = Number(parsed.amount).toLocaleString('zh-TW');
            showToast(`記帳成功！${sign}$${amtFmt}（${parsed.item}）`, 'success');

        } catch (err) {
            console.error('[Ledger Error]', err);
            showToast(`AI 記帳失敗：${err.message}`, 'error');
        } finally {
            input.disabled       = false;
            btnAdd.disabled      = false;
            btnAdd.style.opacity = '1';
            aiStatus.classList.add('hidden');
            aiStatus.style.display = '';
            input.focus();
        }
    }

    document.getElementById('btn-ledger-add').addEventListener('click', handleLedgerAdd);

    document.getElementById('ledger-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); handleLedgerAdd(); }
    });

    document.getElementById('btn-ledger-clear').addEventListener('click', () => {
        if (ledgerRecords.length === 0) {
            showToast('目前沒有任何記帳紀錄。', 'warning');
            return;
        }
        if (confirm('確定要清除所有記帳紀錄嗎？此操作無法復原。')) {
            ledgerRecords = [];
            saveLedger();
            renderLedgerTable();
            showToast('所有記帳紀錄已清除完畢。', 'success');
        }
    });

    // ── Quiz Functions & Logic ───────────────────────────────────────
    function createGreenFireworks(element) {
        const rect = element.getBoundingClientRect();
        const startX = window.scrollX + rect.left + rect.width / 2;
        const startY = window.scrollY + rect.top + rect.height / 2;

        for (let i = 0; i < 30; i++) {
            const p = document.createElement('div');
            p.style.position = 'absolute';
            p.style.width = '6px';
            p.style.height = '6px';
            p.style.borderRadius = '50%';
            p.style.backgroundColor = '#34d399'; // green color
            p.style.pointerEvents = 'none';
            p.style.zIndex = '9999';
            p.style.left = `${startX}px`;
            p.style.top = `${startY}px`;

            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 6;
            const velocityX = Math.cos(angle) * speed;
            const velocityY = Math.sin(angle) * speed;

            document.body.appendChild(p);

            let posX = startX;
            let posY = startY;
            let opacity = 1;

            const anim = setInterval(() => {
                posX += velocityX;
                posY += velocityY + 0.15; // gravity
                opacity -= 0.03;
                p.style.left = `${posX}px`;
                p.style.top = `${posY}px`;
                p.style.opacity = opacity;

                if (opacity <= 0) {
                    clearInterval(anim);
                    p.remove();
                }
            }, 16);
        }
    }

    async function generateQuiz() {
        const lawText = lawContextArea.value.trim();
        if (!lawText) {
            showToast('請先載入或輸入「知識庫參考內文」再進行測驗！', 'warning');
            return;
        }

        const selectedModel = selectModel.value;
        const quizAiStatus = document.getElementById('quiz-ai-status');
        const wrapper = document.getElementById('quiz-content-wrapper');

        let apiKey = '';
        if (selectedModel === 'groq-llama') {
            apiKey = sessionStorage.getItem('groq_api_key');
            if (!apiKey) {
                showToast('請先配置 Groq API 金鑰以進行出題！', 'warning');
                return;
            }
        } else {
            apiKey = sessionStorage.getItem('gemini_api_key');
            if (!apiKey) {
                showToast('請先配置 Gemini API 金鑰以進行出題！', 'warning');
                return;
            }
        }

        btnQuizGenerate.disabled = true;
        btnQuizGenerate.style.opacity = '0.6';
        quizAiStatus.classList.remove('hidden');
        quizAiStatus.style.display = 'flex';
        wrapper.innerHTML = `
            <div style="text-align:center;padding:52px 16px;">
                <div style="font-size:3rem;margin-bottom:12px;animation: bounce 1s infinite;">📖</div>
                <p style="font-weight:700;color:#e2e8f0;margin-bottom:6px;font-size:0.875rem;">AI 出題教授正在閱卷中...</p>
                <p style="font-size:0.75rem;color:#64748b;line-height:1.6;">
                    正在為您出 3 題與海事法規相關的單選題，請稍候。
                </p>
            </div>
        `;

        const systemPrompt = `你是一位專業的航海法規與海事科出題教授。請針對所提供的「知識庫參考內文」，設計 3 題客觀的單選題（選擇題），每題必須包含 4 個選項。
請嚴格以 JSON 格式回傳一個陣列，且陣列中每個元素必須是包含以下屬性的物件，不得包含任何 Markdown 格式標籤（例如 \`\`\`json）或任何額外的白話說明，只回傳純 JSON。

格式範例：
[
  {
    "question": "題目描述",
    "options": ["選項 A", "選項 B", "選項 C", "選項 D"],
    "answerIndex": 2,
    "explanation": "白話詳細解析..."
  }
]

說明：
1. "question" 必須是題目。
2. "options" 必須是長度為 4 的字串陣列。
3. "answerIndex" 必須是正確答案的索引數字，範圍為 0 到 3（例如 0 代表第一個選項，1 代表第二個，依此類推）。
4. "explanation" 必須是這題的詳細白話解析與法規引用說明。
5. 所有文字（包含題目、選項與解析）必須使用繁體中文（zh-Hant）。`;

        const userPrompt = `請根據以下法規內容出 3 題隨堂測驗題：\n\n${lawText.substring(0, 3000)}`;

        try {
            let responseText = '';
            if (selectedModel === 'groq-llama') {
                const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: 'llama-3.1-8b-instant',
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: userPrompt }
                        ],
                        temperature: 0.2,
                        max_tokens: 1500
                    })
                });

                if (!res.ok) throw new Error(`Groq API 錯誤 ${res.status}`);
                const data = await res.json();
                responseText = data?.choices?.[0]?.message?.content?.trim();
            } else {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: systemPrompt }] },
                        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                        generationConfig: {
                            temperature: 0.2,
                            maxOutputTokens: 1500
                        }
                    })
                });

                if (!res.ok) throw new Error(`Gemini API 錯誤 ${res.status}`);
                const data = await res.json();
                responseText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            }

            if (!responseText) throw new Error('AI 未能回傳有效出題內容。');

            const jsonMatch = responseText.match(/\[\s*\{[\s\S]*\}\s*\]/);
            if (!jsonMatch) throw new Error('回傳內容中未包含有效的 JSON 陣列格式。');

            const parsed = JSON.parse(jsonMatch[0]);
            if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('JSON 格式非陣列或陣列為空。');

            parsed.forEach((q, idx) => {
                if (!q.question) throw new Error(`第 ${idx+1} 題缺少問題欄位 (question)`);
                if (!Array.isArray(q.options) || q.options.length !== 4) throw new Error(`第 ${idx+1} 題的選項 (options) 必須為 4 個`);
                if (typeof q.answerIndex !== 'number' || q.answerIndex < 0 || q.answerIndex > 3) throw new Error(`第 ${idx+1} 題的答案索引不合法`);
                if (!q.explanation) throw new Error(`第 ${idx+1} 題缺少解析欄位 (explanation)`);
            });

            quizQuestions = parsed;
            currentQuizIndex = 0;
            quizScore = 0;
            showToast('隨堂測驗已成功生成！現在開始挑戰。', 'success');
            renderQuizQuestion();

        } catch (err) {
            console.error('[Quiz Generation Error]', err);
            showToast(`出題失敗：${err.message}`, 'error');
            wrapper.innerHTML = `
                <div style="text-align:center;padding:52px 16px;">
                    <div style="font-size:3rem;margin-bottom:12px;">⚠️</div>
                    <p style="font-weight:700;color:#f87171;margin-bottom:6px;font-size:0.875rem;">AI 出題教授遇到了點問題</p>
                    <p style="font-size:0.75rem;color:#64748b;line-height:1.6;">
                        錯誤訊息：${err.message}<br>請確認金鑰是否正確，或更換大腦模型再試一次。
                    </p>
                </div>
            `;
        } finally {
            btnQuizGenerate.disabled = false;
            btnQuizGenerate.style.opacity = '1';
            quizAiStatus.classList.add('hidden');
            quizAiStatus.style.display = '';
        }
    }

    function renderQuizQuestion() {
        const wrapper = document.getElementById('quiz-content-wrapper');
        if (!wrapper || quizQuestions.length === 0) return;

        const q = quizQuestions[currentQuizIndex];
        const progressPercent = Math.round(((currentQuizIndex) / quizQuestions.length) * 100);

        wrapper.innerHTML = `
            <div class="flex items-center justify-between text-xs text-slate-400 font-bold mb-2">
                <span>第 ${currentQuizIndex + 1} / ${quizQuestions.length} 題</span>
                <span>正確率：${quizScore} 題答對</span>
            </div>
            <div class="w-full bg-slate-750 h-1.5 rounded-full overflow-hidden mb-4 border border-slate-700/50">
                <div class="bg-amber-400 h-1.5 transition-all duration-300" style="width: ${progressPercent}%"></div>
            </div>

            <div class="bg-slate-900/40 border border-slate-700/60 rounded-xl p-5 shadow-lg relative overflow-hidden flex flex-col gap-4">
                <p class="text-xs font-bold text-white leading-relaxed">${escHtml(q.question)}</p>
                
                <div class="flex flex-col gap-2" id="quiz-options-container">
                    ${q.options.map((opt, idx) => `
                        <button type="button" class="quiz-opt-btn w-full text-left bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-amber-500/50 text-slate-200 text-xs py-3 px-4 rounded-xl font-bold transition-all duration-150 active:scale-[0.99] outline-none" data-idx="${idx}">
                            <span class="inline-block bg-slate-950 text-amber-400 text-[10px] w-5 h-5 rounded-full text-center leading-5 font-black mr-2">${String.fromCharCode(65 + idx)}</span>
                            ${escHtml(opt)}
                        </button>
                    `).join('')}
                </div>

                <div id="quiz-explanation-box" class="hidden mt-2 pt-4 border-t border-slate-800">
                    <div class="bg-slate-950/80 border border-slate-850 p-4 rounded-xl">
                        <p class="text-xs font-black text-amber-400 mb-2 flex items-center gap-1.5">
                            <span>💡</span> 解答與教授解析
                        </p>
                        <p class="text-xs text-slate-300 leading-relaxed font-bold">${escHtml(q.explanation)}</p>
                    </div>
                    
                    <button type="button" id="btn-quiz-next" class="w-full mt-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black py-2.5 px-4 rounded-xl shadow-md outline-none transition-all duration-200 active:scale-95 text-xs border-b-2 border-amber-700">
                        ${currentQuizIndex === quizQuestions.length - 1 ? '觀看得分統計 ➔' : '下一題 ➔'}
                    </button>
                </div>
            </div>
        `;

        const buttons = wrapper.querySelectorAll('.quiz-opt-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => handleQuizAnswer(btn, parseInt(btn.dataset.idx), q.answerIndex));
        });
    }

    function handleQuizAnswer(clickedBtn, selectedIdx, correctIdx) {
        const container = document.getElementById('quiz-options-container');
        if (!container) return;

        const buttons = container.querySelectorAll('.quiz-opt-btn');
        buttons.forEach(btn => {
            btn.disabled = true;
            btn.style.opacity = '0.5';
            btn.style.transform = 'none';
            btn.classList.remove('hover:bg-slate-700', 'hover:border-amber-500/50');
        });

        clickedBtn.style.opacity = '1';
        const isCorrect = selectedIdx === correctIdx;

        if (isCorrect) {
            clickedBtn.style.background = 'rgba(6, 78, 59, 0.9)';
            clickedBtn.style.borderColor = '#10b981';
            clickedBtn.style.color = '#34d399';
            quizScore++;
            createGreenFireworks(clickedBtn);
            showToast('回答正確！太棒了。', 'success');
        } else {
            clickedBtn.style.background = 'rgba(127, 29, 29, 0.9)';
            clickedBtn.style.borderColor = '#ef4444';
            clickedBtn.style.color = '#fca5a5';

            buttons.forEach(btn => {
                if (parseInt(btn.dataset.idx) === correctIdx) {
                    btn.style.opacity = '1';
                    btn.style.background = 'rgba(6, 78, 59, 0.4)';
                    btn.style.borderColor = '#059669';
                    btn.style.color = '#34d399';
                }
            });
            showToast('回答錯誤，請觀看解析！', 'warning');
        }

        const expBox = document.getElementById('quiz-explanation-box');
        if (expBox) {
            expBox.classList.remove('hidden');
            expBox.style.display = 'block';
            expBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        const nextBtn = document.getElementById('btn-quiz-next');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                if (currentQuizIndex === quizQuestions.length - 1) {
                    renderQuizScoreboard();
                } else {
                    currentQuizIndex++;
                    renderQuizQuestion();
                }
            });
        }
    }

    function renderQuizScoreboard() {
        const wrapper = document.getElementById('quiz-content-wrapper');
        if (!wrapper) return;

        const total = quizQuestions.length;
        const correct = quizScore;
        const percent = Math.round((correct / total) * 100);

        let encouragement = '';
        let commentColor = '';
        if (correct === 3) {
            encouragement = '🎓 太棒了！您具備優秀的航海法規知能，前途無量！';
            commentColor = '#34d399';
        } else if (correct === 2) {
            encouragement = '⚓ 表現不錯！部分觀念需要再加強，繼續加油！';
            commentColor = '#fbbf24';
        } else {
            encouragement = '⚠️ 需要再多加油！請多研讀左邊的法規知識庫，安全第一！';
            commentColor = '#f87171';
        }

        wrapper.innerHTML = `
            <div class="bg-slate-900/40 border border-slate-750 rounded-xl p-6 shadow-lg text-center flex flex-col items-center gap-5">
                <span class="text-4xl animate-bounce">🏆</span>
                <h3 class="text-sm font-black text-white">隨堂測驗挑戰結束</h3>
                
                <div class="w-28 h-28 rounded-full flex flex-col items-center justify-center border-4 relative" 
                     style="border-color:${correct === 3 ? '#10b981' : correct === 2 ? '#fbbf24' : '#ef4444'};
                            background: radial-gradient(circle, rgba(30,41,59,1) 0%, rgba(15,23,42,1) 100%);
                            box-shadow: 0 0 20px rgba(${correct === 3 ? '16,185,129' : correct === 2 ? '251,191,36' : '239,68,68'}, 0.15); margin: 0 auto;">
                    <span class="text-2xl font-black text-white">${percent}%</span>
                    <span class="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">${correct} / ${total} 答對</span>
                </div>

                <div class="border-t border-slate-800 pt-4 w-full">
                    <p class="text-xs font-bold text-slate-400 mb-1">出題教授評語：</p>
                    <p class="text-xs leading-relaxed font-black" style="color:${commentColor};">${escHtml(encouragement)}</p>
                </div>

                <button type="button" id="btn-quiz-retry" class="w-full mt-2 bg-gradient-to-r from-ocean-600 to-ocean-700 hover:from-ocean-500 hover:to-ocean-600 text-white font-bold py-2.5 px-4 rounded-xl shadow-md outline-none transition-all duration-200 active:scale-95 text-xs border-b-2 border-ocean-800">
                    🔄 重新生成測驗挑戰
                </button>
            </div>
        `;

        const retryBtn = document.getElementById('btn-quiz-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                generateQuiz();
            });
        }
    }

    btnQuizGenerate.addEventListener('click', generateQuiz);

    // ── Class Admin Functions ────────────────────────────────────────
    function initAdminChart() {
        const canvas = document.getElementById('admin-doughnut-chart');
        if (!canvas) return;

        const radios = document.querySelectorAll('input[name="student-select"]');
        let passCount = 0;
        let failCount = 0;

        radios.forEach(radio => {
            const score = parseInt(radio.getAttribute('data-score'));
            if (score >= 60) {
                passCount++;
            } else {
                failCount++;
            }
        });

        if (adminChartInstance) {
            adminChartInstance.destroy();
        }

        const ctx = canvas.getContext('2d');
        adminChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['及格 (≥60)', '不及格 (<60)'],
                datasets: [{
                    data: [passCount, failCount],
                    backgroundColor: ['#10b981', '#ef4444'],
                    borderColor: '#1e293b',
                    borderWidth: 2,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = passCount + failCount;
                                const percent = Math.round((value / total) * 100);
                                return ` ${label}: ${value} 人 (${percent}%)`;
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }

    async function generateContactLetter() {
        const selectedRadio = document.querySelector('input[name="student-select"]:checked');
        if (!selectedRadio) {
            showToast('請先選擇一位學生！', 'warning');
            return;
        }

        const studentName = selectedRadio.value;
        const studentScore = parseInt(selectedRadio.getAttribute('data-score'));
        const studentStatus = selectedRadio.getAttribute('data-status');

        const groqKey = sessionStorage.getItem('groq_api_key');
        if (!groqKey) {
            showToast('請先在左側配置並啟用 Groq API 金鑰，聯絡信生成需要使用主要大腦！', 'warning');
            return;
        }

        const btnLetter = document.getElementById('btn-admin-letter');
        const aiStatus = document.getElementById('admin-ai-status');
        const resultBox = document.getElementById('admin-letter-result-box');
        const resultContent = document.getElementById('admin-letter-content');

        btnLetter.disabled = true;
        btnLetter.style.opacity = '0.6';
        aiStatus.classList.remove('hidden');
        aiStatus.style.display = 'flex';
        resultBox.classList.add('hidden');
        resultContent.textContent = '';

        const systemPrompt = `你是一位高職海事科的熱心班導師「李啟龍老師」。請以班導師懇切、溫暖且關懷學生的語氣，寫一封大約 200 字的個人化親師聯絡信（家長通知信）。

信件內容需包括：
1. 學生姓名與該學生的「避碰規則」測驗成績。
2. 結合學生的成績，並合理敘述其平時的出缺席表現或課堂學習態度（若及格則給予讚賞與鼓勵；若不及格則以溫柔誠誠懇懇的口吻叮嚀與輔導）。
3. 如果學生成績「不及格」（低於 60 分），必須在信中特別叮囑學生與家長，應多加利用本系統提供的「AI 航海法規智慧輔助系統」（即本網頁的智慧問答功能）進行自主複習與加強。
4. 全文請使用繁體中文（zh-Hant），結構清晰，語氣真誠懇切。`;

        const userPrompt = `請為以下學生生成聯絡信：
姓名：${studentName}
避碰規則成績：${studentScore}分 (${studentStatus})
`;

        try {
            const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${groqKey}`
                },
                body: JSON.stringify({
                    model: 'llama-3.1-8b-instant',
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    temperature: 0.7,
                    max_tokens: 600
                })
            });

            if (!res.ok) {
                const errBody = await res.text();
                let errMsg = `Groq API 錯誤 ${res.status}`;
                try {
                    const errJson = JSON.parse(errBody);
                    errMsg = errJson?.error?.message || errMsg;
                } catch {}
                throw new Error(errMsg);
            }

            const data = await res.json();
            const text = data?.choices?.[0]?.message?.content?.trim();
            if (!text) throw new Error('AI 未能生成有效的聯絡信內容。');

            resultContent.textContent = text;
            resultBox.classList.remove('hidden');
            resultBox.style.display = 'block';
            showToast(`成功為 ${studentName} 生成親師聯絡信！`, 'success');

        } catch (err) {
            console.error('[Generate Letter Error]', err);
            showToast(`生成失敗：${err.message}`, 'error');
        } finally {
            btnLetter.disabled = false;
            btnLetter.style.opacity = '1';
            aiStatus.classList.add('hidden');
            aiStatus.style.display = '';
        }
    }

    document.getElementById('btn-admin-letter').addEventListener('click', generateContactLetter);

    // ── Final Init: Tabs + Ledger (MUST be last — all functions defined above) ──
    initTabs();
    loadLedger();

});
