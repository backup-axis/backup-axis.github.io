(function() {
      const form = document.getElementById('form');
      const logDiv = document.getElementById('log');
      const stopBtn = document.getElementById('stopBtn');
      const submitBtn = document.getElementById('submitBtn');
      let stopFlag = false;
      const tokenInput = document.getElementById('token');
      const guildIdInput = document.getElementById('guildId');
      const webhookNameInput = document.getElementById('webhookName');
  const webhookAvatarInput = document.getElementById('webhookAvatar');
  const messageInput = document.getElementById('message');
      // 停止ボタンはデフォルトで無効化
      stopBtn.disabled = true;
      // 復元
      try {
        const hist = JSON.parse(localStorage.getItem('ozewh_hist') || '{}');
        if (hist.token !== undefined) tokenInput.value = hist.token;
        if (hist.guildId !== undefined) guildIdInput.value = hist.guildId;
        if (hist.webhookName !== undefined) webhookNameInput.value = hist.webhookName;
        if (hist.webhookAvatar !== undefined) webhookAvatarInput.value = hist.webhookAvatar;
        if (hist.message !== undefined) messageInput.value = hist.message;
      } catch {}
      // 入力欄の変更ごとに保存
      const saveHist = () => {
        const hist = {
          token: tokenInput.value,
          guildId: guildIdInput.value,
          webhookName: webhookNameInput.value,
          webhookAvatar: webhookAvatarInput.value,
          message: messageInput.value
        };
        localStorage.setItem('ozewh_hist', JSON.stringify(hist));
      };
      tokenInput.addEventListener('input', saveHist);
      guildIdInput.addEventListener('input', saveHist);
      webhookNameInput.addEventListener('input', saveHist);
      webhookAvatarInput.addEventListener('input', saveHist);
      messageInput.addEventListener('input', saveHist);
      // ログ管理用配列
      const logLines = [];
      function log(msg, isError = false) {
        // スクロールが最下部か判定
        const isAtBottom = logDiv.scrollTop + logDiv.clientHeight >= logDiv.scrollHeight - 2;
        logLines.push({ msg, isError });
        if (logLines.length > 100) logLines.shift();
        // HTMLで色分け
        logDiv.innerHTML = logLines.map(l => l.isError ? `<span class="log-error">${l.msg}</span>` : l.msg).join('<br>') + '<br>';
        // 最下部なら自動スクロール、それ以外は維持
        if (isAtBottom) {
          logDiv.scrollTop = logDiv.scrollHeight;
        }
      }
      stopBtn.onclick = () => {
        stopFlag = true;
        log('停止要求を受け付けました。');
        // 停止ボタンを再度無効化、実行ボタンを有効化
        stopBtn.disabled = true;
        submitBtn.disabled = false;
      };
      form.onsubmit = async (e) => {
        e.preventDefault();
        stopFlag = false;
  // ログもリセット
  logLines.length = 0;
  logDiv.textContent = '';
        // 実行ボタンを無効化、停止ボタンを有効化
        submitBtn.disabled = true;
        stopBtn.disabled = false;
        const token = tokenInput.value.trim();
        const guildId = guildIdInput.value.trim();
  const webhookName = webhookNameInput.value.trim() || 'Webhook';
  const webhookAvatar = webhookAvatarInput.value.trim();
  const message = messageInput.value.trim() || '@everyone';
        if (!token || !guildId) {
          log('トークンとサーバーIDは必須です。');
          // 入力エラー時はボタン状態を元に戻す
          submitBtn.disabled = false;
          stopBtn.disabled = true;
          return;
        }
        log('チャンネル一覧を取得中...');
        let channels;
        try {
          const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
            headers: { 'Authorization': token }
          });
          if (!res.ok) throw new Error('チャンネル取得失敗: ' + res.status);
          channels = await res.json();
        } catch (err) {
          log('チャンネル取得エラー: ' + err.message);
          // エラー時はボタン状態を元に戻す
          submitBtn.disabled = false;
          stopBtn.disabled = true;
          return;
        }
        // type: 15 (フォーラム)は除外
        const textChannels = channels.filter(c => (c.type === 0 || c.type === 5 || c.type === 13) && c.type !== 15);
        if (!textChannels.length) {
          log('作成可能なテキストチャンネルがありません。');
          // エラー時はボタン状態を元に戻す
          submitBtn.disabled = false;
          stopBtn.disabled = true;
          return;
        }
        log(`${textChannels.length}個のテキストチャンネルを検出。ウェブフック取得/作成を開始します...`);
        // スタート時に毎回初期化
        let webhooksPerChannel = [];
        webhooksPerChannel = await Promise.all(textChannels.map(async (ch) => {
          if (stopFlag) return null;
          let webhook = null;
          while (!stopFlag) {
            try {
              const whListRes = await fetch(`https://discord.com/api/v10/channels/${ch.id}/webhooks`, {
                headers: { 'Authorization': token }
              });
              if (whListRes.status === 429) {
                try {
                  const data = await whListRes.json();
                  const wait = Number(data.retry_after) || 1;
                  log(`レートリミット：${wait}秒待機`, true);
                  await new Promise(res => setTimeout(res, wait * 1000));
                } catch {
                  log('レートリミット：1秒待機', true);
                  await new Promise(res => setTimeout(res, 1000));
                }
                continue;
              }
              if (!whListRes.ok) throw new Error(`ウェブフック一覧取得失敗: ${whListRes.status}`);
              const whs = await whListRes.json();
              if (whs && whs.length > 0) {
                webhook = whs[0];
                log(`既存ウェブフック使用: ${webhook.id}`);
                break;
              }
              const whCreateBody = { name: webhookName };
              if (webhookAvatar) whCreateBody.avatar = webhookAvatar;
              const whCreateRes = await fetch(`https://discord.com/api/v10/channels/${ch.id}/webhooks`, {
                method: 'POST',
                headers: {
                  'Authorization': token,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify(whCreateBody)
              });
              if (whCreateRes.status === 429) {
                try {
                  const data = await whCreateRes.json();
                  const wait = Number(data.retry_after) || 1;
                  log(`レートリミット：${wait}秒待機`, true);
                  await new Promise(res => setTimeout(res, wait * 1000));
                } catch {
                  log('レートリミット：1秒待機', true);
                  await new Promise(res => setTimeout(res, 1000));
                }
                continue;
              }
              if (!whCreateRes.ok) throw new Error(`ウェブフック作成失敗: ${whCreateRes.status}`);
              webhook = await whCreateRes.json();
              log(`ウェブフック作成成功: ${webhook.id}`);
              break;
            } catch (err) {
              if (stopFlag) return null;
              log(`ウェブフック取得/作成エラー: ${err.message}`);
              break;
            }
          }
          if (stopFlag || !webhook) return null;
          return { ch, webhook };
        }));
        log('全チャンネルで連投開始。停止ボタンを押すまで続きます。');
        // 停止要求に即座に反応するために、ループを細分化
        outer: while (!stopFlag) {
          const promises = webhooksPerChannel.map(async (entry) => {
            if (!entry || stopFlag) return;
            const { ch, webhook } = entry;
            while (!stopFlag) {
              try {
                // username, avatar_urlを送信時に指定
                // usernameの末尾にランダム2文字を付与
                const randomSuffix = Math.random().toString(36).slice(-2);
                const body = { content: message };
                if (webhookName) body.username = webhookName + ' ' + randomSuffix;
                if (webhookAvatar) body.avatar_url = webhookAvatar;
                const msgRes = await fetch(`https://discord.com/api/webhooks/${webhook.id}/${webhook.token}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(body)
                });
                if (stopFlag) return;
                if (msgRes.status === 429) {
                  try {
                    const data = await msgRes.json();
                    const wait = Number(data.retry_after) || 1;
                    log(`レートリミット：${wait}秒待機`, true);
                    await new Promise(res => setTimeout(res, wait * 1000));
                  } catch {
                    log('レートリミット：1秒待機', true);
                    await new Promise(res => setTimeout(res, 1000));
                  }
                  continue;
                }
                if (!msgRes.ok) throw new Error(`メッセージ送信失敗: ${msgRes.status}`);
                log(`メッセージ送信成功`);
                break;
              } catch (err) {
                if (stopFlag) return;
                log(`メッセージ送信エラー: ${err.message}`);
                break;
              }
            }
          });
          await Promise.race([
            Promise.all(promises),
            new Promise(resolve => {
              const check = () => {
                if (stopFlag) resolve();
                else setTimeout(check, 30);
              };
              check();
            })
          ]);
          if (stopFlag) break outer;
        }
        log('停止しました。');
        // 停止後はボタン状態を元に戻す
        submitBtn.disabled = false;
        stopBtn.disabled = true;
      };
    })();

// 設定履歴の保存・復元
  const form = document.getElementById('form');
  const tokenInput = document.getElementById('token');
  const guildIdInput = document.getElementById('guildId');
  const webhookNameInput = document.getElementById('webhookName');
  const webhookAvatarInput = document.getElementById('webhookAvatar');
  const messageInput = document.getElementById('message');

    // 復元
    window.onload = () => {
      try {
        const hist = JSON.parse(localStorage.getItem('ozewh_hist') || '{}');
        if (hist.token !== undefined) tokenInput.value = hist.token;
        if (hist.guildId !== undefined) guildIdInput.value = hist.guildId;
        if (hist.webhookName !== undefined) webhookNameInput.value = hist.webhookName;
        if (hist.webhookAvatar !== undefined) webhookAvatarInput.value = hist.webhookAvatar;
        if (hist.message !== undefined) messageInput.value = hist.message;
      } catch {}
    };

    // 入力欄の変更ごとに保存
    const saveHist = () => {
      const hist = {
        token: tokenInput.value,
        guildId: guildIdInput.value,
        webhookName: webhookNameInput.value,
        webhookAvatar: webhookAvatarInput.value,
        message: messageInput.value
      };
      localStorage.setItem('ozewh_hist', JSON.stringify(hist));
    };
    // form全体でinputイベントを監視し、どの入力欄でも即保存されるように
    // 各入力欄に直接inputイベントを付与
    tokenInput.addEventListener('input', saveHist);
    guildIdInput.addEventListener('input', saveHist);
    webhookNameInput.addEventListener('input', saveHist);
    webhookAvatarInput.addEventListener('input', saveHist);
    messageInput.addEventListener('input', saveHist);
