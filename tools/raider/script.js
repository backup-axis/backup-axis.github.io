// ========== メンション上限スライダー値表示・履歴保存/復元対応 ========== 
      document.addEventListener('DOMContentLoaded', function() {
        var mentionLimit = document.getElementById('mentionLimit');
        var mentionLimitValue = document.getElementById('mentionLimitValue');
        if (mentionLimit && mentionLimitValue) {
          // 値表示
          mentionLimitValue.textContent = mentionLimit.value;
          mentionLimit.addEventListener('input', function() {
            mentionLimitValue.textContent = mentionLimit.value;
            // 値変更時にフォーム履歴も保存
            if (typeof saveFormHistory === 'function') saveFormHistory();
          });
        }
      });

// ========== トークンマスク切替 ========== 
    window.addEventListener('DOMContentLoaded', function() {
      const tokensTextarea = document.getElementById('tokens');
      const maskBtn = document.getElementById('tokenMaskToggleBtn');
      const maskIcon = document.getElementById('tokenMaskIcon');
      // localStorageからマスク状態を取得（なければtrue）
      let masked = true;
      try {
        const data = JSON.parse(localStorage.getItem('freeze_spammer_form')||'{}');
        if (typeof data.tokenMask === 'boolean') masked = data.tokenMask;
      } catch(e) {}
      function setTokenMask() {
        if (masked) {
          tokensTextarea.classList.add('token-masked');
          maskIcon.innerHTML = '<svg id="icon-eye-off" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.06 10.06 0 0 1 12 20c-6 0-10-8-10-8a18.4 18.4 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/><path d="M9.53 9.53A3 3 0 0 0 12 15a3 3 0 0 0 2.47-5.47"/><path d="M12 4c6 0 10 8 10 8a18.4 18.4 0 0 1-5.06 5.94"/></svg>';
        } else {
          tokensTextarea.classList.remove('token-masked');
          maskIcon.innerHTML = '<svg id="icon-eye" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ccc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/></svg>';
        }
      }
      maskBtn.addEventListener('click', function() {
        masked = !masked;
        setTokenMask();
        // マスク切替時にも保存
        try {
          const data = JSON.parse(localStorage.getItem('freeze_spammer_form')||'{}');
          data.tokenMask = masked;
          localStorage.setItem('freeze_spammer_form', JSON.stringify(data));
        } catch(e) {}
      });
      setTokenMask();
    });

// ========== フォーム履歴保存・復元 ==========
    const form = document.getElementById('form');
    const formKeys = [
      'tokens','guildId','channelIds','messageText','allmention','randomize','delay','limit','mentionIds','mentionLimit','randomMention','pollTitle','pollAnswers','pollDuration','pollInstantEnd','pollEnabled','tokenMask'
    ];
    const FORM_STORAGE_KEY = 'freeze_spammer_form';
    function saveFormHistory() {
      const data = {};
      for (const key of formKeys) {
        if (key === 'tokenMask') {
          data[key] = (function(){
            try {
              const d = JSON.parse(localStorage.getItem('freeze_spammer_form')||'{}');
              if (typeof d.tokenMask === 'boolean') return d.tokenMask;
            } catch(e) {}
            return true;
          })();
          continue;
        }
        const el = form.elements[key];
        if (!el) continue;
        if (el.type === 'checkbox') data[key] = el.checked;
        else if (el.type === 'radio') {
          const checked = form.querySelector(`input[name="${key}"]:checked`);
          data[key] = checked ? checked.value : '';
        } else data[key] = el.value;
      }
      localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(data));
    }
    function loadFormHistory() {
      const data = JSON.parse(localStorage.getItem(FORM_STORAGE_KEY)||'{}');
      for (const key of formKeys) {
        if (key === 'tokenMask') continue;
        const el = form.elements[key];
        if (!el || data[key] === undefined) continue;
        if (el.type === 'checkbox') el.checked = !!data[key];
        else if (el.type === 'radio') {
          const radio = form.querySelector(`input[name="${key}"][value="${data[key]}"]`);
          if (radio) radio.checked = true;
        } else {
          el.value = data[key];
          // メンション上限スライダーの値表示も復元
          if (key === 'mentionLimit') {
            var mentionLimitValue = document.getElementById('mentionLimitValue');
            if (mentionLimitValue) mentionLimitValue.textContent = el.value;
          }
        }
      }
    }
    form.addEventListener('input', saveFormHistory);
    window.addEventListener('DOMContentLoaded', loadFormHistory);
    // ========== ユーティリティ ==========
    function parseIds(str) {
      // カンマ・改行・スペース区切りで分割
      return str.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
    }
    function log(msg, isError = false) {
      const logDiv = document.getElementById('log');
      const el = document.createElement('div');
      el.textContent = msg;
      el.style.color = isError ? '#ff6b6b' : '#e0e0e0';
      // スクロール位置が最下部か判定
      const isAtBottom = (logDiv.scrollTop + logDiv.clientHeight) >= (logDiv.scrollHeight - 2);
      logDiv.appendChild(el);
      // 100件を超えたら古い順で削除
      while (logDiv.children.length > 100) {
        logDiv.removeChild(logDiv.firstChild);
      }
      // 直前まで最下部なら自動スクロール、それ以外はしない
      if (isAtBottom) {
        logDiv.scrollTop = logDiv.scrollHeight;
      }
    }
    function setBtnState(running) {
      document.getElementById('submitBtn').disabled = running;
      document.getElementById('stopSpam').disabled = !running;
    }
    function enableSubmitIfReady() {
      // サーバーIDが未設定でもチャンネルIDが設定されていれば実行ボタン有効化
      const tokens = parseIds(document.getElementById('tokens').value);
      const channelIds = parseIds(document.getElementById('channelIds').value);
      const messageText = document.getElementById('messageText').value.trim();
      document.getElementById('submitBtn').disabled = !(tokens.length && channelIds.length && messageText);
    }

    // ========== チャンネル自動取得 ==========
    document.getElementById('autoFillChannels').addEventListener('click', async function() {
      const tokens = parseIds(document.getElementById('tokens').value);
      const guildId = document.getElementById('guildId').value.trim();
      if (!tokens.length || !guildId) {
        log('トークンとサーバーIDを入力してください', true); return;
      }
      for (const token of tokens) {
        try {
          const res = await axios.get(`https://discord.com/api/v9/guilds/${guildId}/channels`, {
            headers: { Authorization: token }
          });
          // type: 0=テキスト, 2=ボイス, 5=アナウンス
          // 送信権限があるチャンネルのみ抽出
          const channels = res.data.filter(ch => [0,2,5].includes(ch.type));
          const permittedIds = [];
          for (const ch of channels) {
            // permission_overwritesで自分の権限を確認
            let canSend = false;
            // 権限ビット: SEND_MESSAGES=0x800, CONNECT=0x100000
            // テキスト: SEND_MESSAGES, ボイス: CONNECT
            if (ch.permissions !== undefined) {
              // permissionsがあれば（Botの場合）
              if (ch.type === 0 || ch.type === 5) {
                canSend = (parseInt(ch.permissions) & 0x800) !== 0;
              } else if (ch.type === 2) {
                canSend = (parseInt(ch.permissions) & 0x100000) !== 0;
              }
            } else if (ch.permission_overwrites && Array.isArray(ch.permission_overwrites)) {
              // permission_overwritesがある場合（ユーザーの場合）
              // ここでは権限の詳細な判定は難しいため、全体許可がなければ除外
              // ただし、@everyoneのSEND_MESSAGES/CONNECTが許可されていればOK
              const everyone = ch.permission_overwrites.find(po => po.id === guildId);
              if (everyone) {
                if (ch.type === 0 || ch.type === 5) {
                  canSend = (parseInt(everyone.allow) & 0x800) !== 0;
                } else if (ch.type === 2) {
                  canSend = (parseInt(everyone.allow) & 0x100000) !== 0;
                }
              } else {
                // everyoneがなければ一応許可（API仕様上、詳細判定は困難）
                canSend = true;
              }
            } else {
              // 権限情報がなければ一応許可
              canSend = true;
            }
            if (canSend) permittedIds.push(ch.id);
          }
          if (permittedIds.length) {
            document.getElementById('channelIds').value = permittedIds.join(',');
            log('チャンネルID自動取得成功（権限ありのみ）');
            enableSubmitIfReady();
            return;
          }
        } catch (e) {
          // 次のトークンで試す
        }
      }
      log('チャンネルID自動取得に失敗（権限なしまたは取得不可）', true);
    });

    // ========== メンション自動取得 ==========
    document.getElementById('fetchMentions').addEventListener('click', async function() {
      const tokens = parseIds(document.getElementById('tokens').value);
      const channelIds = parseIds(document.getElementById('channelIds').value);
      if (!tokens.length || !channelIds.length) {
        log('トークンとチャンネルIDを入力してください', true); return;
      }
      const userSet = new Set();
      for (const channelId of channelIds) {
        try {
          const res = await axios.get(`https://discord.com/api/v10/channels/${channelId}/messages?limit=100`, {
            headers: { Authorization: tokens[0] }
          });
          res.data.forEach(msg => {
            if (msg.author && msg.author.id && !userSet.has(msg.author.id)) {
              userSet.add(msg.author.id);
            }
          });
        } catch (e) {}
      }
      let mentionArr = Array.from(userSet);
      document.getElementById('mentionIds').value = mentionArr.join(',');
      log(`メンションID自動取得: ${mentionArr.length}件`);
      enableSubmitIfReady();
    });

    // ========== スパム送信処理 ==========
    let spamRunning = false;
    let spamAbort = false;
    document.getElementById('form').addEventListener('input', enableSubmitIfReady);
    enableSubmitIfReady();
    // 履歴復元後にボタン状態も更新
    window.addEventListener('DOMContentLoaded', enableSubmitIfReady);

    document.getElementById('form').addEventListener('submit', async function(e) {
      e.preventDefault();
      if (spamRunning) return;
      spamRunning = true;
      spamAbort = false;
      setBtnState(true);
      document.getElementById('log').innerHTML = '';

      const tokens = parseIds(document.getElementById('tokens').value);
      const guildId = document.getElementById('guildId').value.trim();
      const channelIds = parseIds(document.getElementById('channelIds').value);
      const allmention = document.getElementById('allmention').checked;
      const randomize = document.getElementById('randomize').checked;
      const delay = parseFloat(document.getElementById('delay').value) || 0;
      const limit = parseInt(document.getElementById('limit').value) || 0;
      const mentionIds = parseIds(document.getElementById('mentionIds').value);
      let mentionLimit = parseInt(document.getElementById('mentionLimit').value) || 1;
      if (mentionLimit < 1) mentionLimit = 1;
      if (mentionLimit > 50) mentionLimit = 50;
      const randomMention = document.getElementById('randomMention').checked;
      const pollEnabled = document.getElementById('pollEnabled').checked;
      const pollTitle = document.getElementById('pollTitle').value.trim();
      const pollAnswers = parseIds(document.getElementById('pollAnswers').value);
      const pollDurationHour = parseInt(document.getElementById('pollDuration').value) || 24;
      const pollInstantEnd = document.getElementById('pollInstantEnd').checked;

      // メッセージ内容をベースメッセージとして定義
      const baseMsg = document.getElementById('messageText').value.trim();

      // 投票送信記録用
      const pollSendHistory = [];

      let count = 0;
      // 429 bypass: レートリミット時はretry_after秒待ってリトライ
      function randomStr(len=16) {
        let s = '';
        while (s.length < len) s += Math.random().toString(16).slice(2);
        return s.slice(0, len);
      }
      outer: for (let i = 0; ; i++) {
        if (spamAbort) break;
        if (limit && count >= limit) break;
        let sendChannels = [...channelIds];
        for (const channelId of sendChannels) {
          if (spamAbort) break outer;
          let msg = baseMsg;
          if (randomize) msg += ' ' + randomStr(16);
          if (allmention) msg += ' @everyone';
          if (mentionIds.length) {
            let useMentionIds = mentionIds.slice();
            if (useMentionIds.length > mentionLimit) {
              if (randomMention) {
                // ランダムメンション有効時のみランダム抽出
                for (let i = useMentionIds.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [useMentionIds[i], useMentionIds[j]] = [useMentionIds[j], useMentionIds[i]];
                }
                useMentionIds = useMentionIds.slice(0, mentionLimit);
              } else {
                // 無効時は先頭からmentionLimit件のみ
                useMentionIds = useMentionIds.slice(0, mentionLimit);
              }
            }
            // ランダムメンションが有効な場合のみメンションを付与
            if (randomMention) {
              const mentionStr = useMentionIds.map(id => `<@${id}>`).join(' ');
              msg += '\n' + mentionStr;
            }
          }
          let tryCount = 0;
          while (true) {
            if (spamAbort) break outer;
            try {
              if (spamAbort) break outer;
              if (pollEnabled && pollTitle && pollAnswers.length) {
                // 投票送信
                const pollData = {
                  content: msg,
                  poll: {
                    question: { text: pollTitle },
                    answers: pollAnswers.map(a => ({ poll_media: { text: a } })),
                    duration: pollDurationHour
                  },
                  flags: 0
                };
                if (spamAbort) break outer;
                const pollRes = await axios.post(`https://discord.com/api/v10/channels/${channelId}/messages`, pollData, {
                  headers: { Authorization: tokens[i % tokens.length], 'Content-Type': 'application/json' }
                });
                if (spamAbort) break outer;
                log(`投票送信: ${channelId}`);
                if (pollInstantEnd) {
                  const pollId = pollRes.data.id;
                  if (pollId) {
                    // 記録
                    const pollRecord = { channelId, pollId, expired: false };
                    pollSendHistory.push(pollRecord);
                    // awaitせず非同期で即時終了APIを呼ぶ
                    (async () => {
                      let success = false;
                      for (let retry = 0; retry < 5; retry++) {
                        if (spamAbort) break;
                        try {
                          if (spamAbort) break;
                          await axios.post(`https://discord.com/api/v9/channels/${channelId}/polls/${pollId}/expire`, {}, {
                            headers: { Authorization: tokens[i % tokens.length], 'Content-Type': 'application/json' }
                          });
                          if (spamAbort) break;
                          log(`投票即時終了: ${channelId} (${pollId})`);
                          pollRecord.expired = true;
                          success = true;
                          break;
                        } catch (expireErr) {
                          if (spamAbort) break;
                          if (expireErr?.response?.status === 429) {
                            const retryAfter = (expireErr.response.data && expireErr.response.data.retry_after) ? expireErr.response.data.retry_after : 2;
                            log(`レートリミット(投票即時終了)：${retryAfter}秒待機`, true);
                            let waited = 0;
                            while (waited < retryAfter && !spamAbort) {
                              await new Promise(r => setTimeout(r, 200));
                              waited += 0.2;
                            }
                            if (spamAbort) break;
                          } else {
                            if (retry === 4) {
                              log(`投票即時終了失敗: ${channelId} (${pollId})`, true);
                            }
                            let waited = 0;
                            while (waited < 1 && !spamAbort) {
                              await new Promise(r => setTimeout(r, 200));
                              waited += 0.2;
                            }
                            if (spamAbort) break;
                          }
                        }
                      }
                    })();
                  } else {
                    log(`投票ID(=メッセージID)が取得できず即時終了できません: ${channelId}`, true);
                  }
                }
              } else {
                // 通常メッセージ
                if (spamAbort) break outer;
                await axios.post(`https://discord.com/api/v10/channels/${channelId}/messages`, { content: msg }, {
                  headers: { Authorization: tokens[i % tokens.length], 'Content-Type': 'application/json' }
                });
                if (spamAbort) break outer;
                log(`送信: ${channelId}`);
              }
              count++;
              break;
            } catch (e) {
              if (spamAbort) break outer;
              if (e?.response?.status === 429) {
                const retryAfter = (e.response.data && e.response.data.retry_after) ? e.response.data.retry_after : 2;
                log(`レートリミット：${retryAfter}秒待機`, true);
                // レートリミット時もabortチェック
                let waited = 0;
                while (waited < retryAfter && !spamAbort) {
                  await new Promise(r => setTimeout(r, 200));
                  waited += 0.2;
                }
                if (spamAbort) break outer;
                tryCount++;
                if (tryCount > 5) { log('リトライ上限', true); break; }
                continue;
              } else {
                log(`送信失敗: ${channelId} (${e?.response?.status || ''})`, true);
                break;
              }
            }
          }
          if (spamAbort) break outer;
          if (delay > 0) {
            let waited = 0;
            while (waited < delay && !spamAbort) {
              await new Promise(r => setTimeout(r, 200));
              waited += 0.2;
            }
            if (spamAbort) break outer;
          }
          if (limit && count >= limit) break outer;
        }
      }



      log('スパム送信停止');
      spamRunning = false;
      setBtnState(false);
    });

    // ========== スパム停止 ==========
    document.getElementById('stopSpam').addEventListener('click', function() {
      if (!spamRunning) return;
      spamAbort = true;
      setBtnState(false);
    });

    // ========== サーバー退出 ==========
    document.getElementById('leaveBtn').addEventListener('click', async function() {
      const tokens = parseIds(document.getElementById('tokens').value);
      const guildId = document.getElementById('guildId').value.trim();
      if (!tokens.length || !guildId) {
        log('トークンとサーバーIDを入力してください', true); return;
      }
      let ok = false;
      for (const token of tokens) {
        try {
          await axios.delete(`https://discord.com/api/v9/users/@me/guilds/${guildId}`, {
            headers: { Authorization: token }
          });
          ok = true;
        } catch (e) {}
      }
      log(ok ? 'サーバー退出リクエスト送信' : 'サーバー退出失敗', !ok);
    });
