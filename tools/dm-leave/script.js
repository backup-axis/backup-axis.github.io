// フッター年自動表示
  document.getElementById("footerCopyright").textContent = `Freeze - DMグループ退出ツール © ${new Date().getFullYear()}`;

  // DOM 要素取得
    const tokenInput = document.getElementById("token");
    const toggleTokenBtn = document.getElementById("toggleToken");
    const limitInput = document.getElementById("limit");
    const nonOwnerCB = document.getElementById("nonOwnerLeave");
    const newNameInput = document.getElementById("newGroupName");
    const fileInput = document.getElementById("newIconFile");
    const clearBtn = document.getElementById("clearIconBtn");
    const iconPreview = document.getElementById("iconPreview");
    const leaveNotifySwitch = document.getElementById("leaveNotifySwitch");
    const checkBtn = document.getElementById("checkGroupCountBtn");
    const execBtn = document.getElementById("executeBtn");
    const msgBox = document.getElementById("message");
    const leaveAllGroups = document.getElementById("leaveAllGroups");
    const limitGroup = document.getElementById("limitGroup");
    const clearStatusBtn = document.getElementById("clearStatusBtn");
    const fileStatus = document.getElementById("fileStatus");
    
    // 進捗表示用要素
    const processedCount = document.getElementById("processedCount");
    const totalCount = document.getElementById("totalCount");
    const progressFill = document.getElementById("progressFill");
    const successCount = document.getElementById("successCount");
    const errorCount = document.getElementById("errorCount");
    const remainingCount = document.getElementById("remainingCount");

    // トークン表示切り替え
    toggleTokenBtn.addEventListener("click", () => {
      if (tokenInput.type === "password") {
        tokenInput.type = "text";
        toggleTokenBtn.innerHTML = '<i class="far fa-eye-slash"></i>';
      } else {
        tokenInput.type = "password";
        toggleTokenBtn.innerHTML = '<i class="far fa-eye"></i>';
      }
    });

    // ステータス表示関数
    function addStatusMessage(message, type = "") {
      const p = document.createElement("p");
      p.className = `status-line ${type ? 'status-' + type : ''}`;
      p.innerHTML = `<i class="fas ${getStatusIcon(type)}"></i> ${message}`;
      // 追加前に一番下までスクロールされているか判定
      const isAtBottom = (msgBox.scrollTop + msgBox.clientHeight) >= (msgBox.scrollHeight - 2);
      msgBox.appendChild(p);
      // 一番下までスクロールされていた場合のみ自動スクロール
      if (isAtBottom) {
        msgBox.scrollTop = msgBox.scrollHeight;
      }
    }

    // ステータスタイプに応じたアイコンを取得
    function getStatusIcon(type) {
      switch(type) {
        case "success": return "fa-check-circle";
        case "error": return "fa-times-circle";
        case "warning": return "fa-exclamation-triangle";
        default: return "fa-info-circle";
      }
    }

    // 進捗状況の更新
    function updateProgress(current, total, successes, errors) {
      processedCount.textContent = current;
      totalCount.textContent = total;
      successCount.textContent = successes;
      errorCount.textContent = errors;
      remainingCount.textContent = total - current;
      
      const progressPercent = total > 0 ? (current / total) * 100 : 0;
      progressFill.style.width = `${progressPercent}%`;
    }

    // 設定保存
    function saveSettings() {
      localStorage.setItem("token", tokenInput.value);
      localStorage.setItem("limit", limitInput.value);
      localStorage.setItem("nonOwner", nonOwnerCB.checked);
      localStorage.setItem("newName", newNameInput.value);
      localStorage.setItem("leaveNotify", leaveNotifySwitch.checked);
      localStorage.setItem("leaveAllGroups", leaveAllGroups.checked);
    }

    // 入力イベントリスナー
    [tokenInput, limitInput, newNameInput].forEach(el => {
      el.addEventListener("input", saveSettings);
    });
    
    [nonOwnerCB, leaveNotifySwitch, leaveAllGroups].forEach(el => {
      el.addEventListener("change", saveSettings);
    });
    
    leaveAllGroups.addEventListener("change", function() {
      saveSettings();
      limitGroup.style.display = this.checked ? "none" : "block";
    });

    // ステータスクリア
    clearStatusBtn.addEventListener("click", () => {
      msgBox.innerHTML = "";
    });

    // アイコンプレビュー更新
    function updateIconUI() {
      const data = localStorage.getItem("newIconData");
      if (data) {
        iconPreview.src = data;
        iconPreview.style.display = "block";
        clearBtn.style.display = "flex";
        fileStatus.style.display = "none";
      } else {
        iconPreview.style.display = "none";
        clearBtn.style.display = "none";
        fileStatus.style.display = "inline";
      }
    }

    // Base64 変換ユーティリティ
    function readFileAsDataURL(file) {
      return new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
    }

    // ページロード時の設定復元
    window.addEventListener("load", () => {
      tokenInput.value = localStorage.getItem("token") || "";
      limitInput.value = localStorage.getItem("limit") || "";
      nonOwnerCB.checked = localStorage.getItem("nonOwner") === "true";
      newNameInput.value = localStorage.getItem("newName") || "";
      leaveNotifySwitch.checked = localStorage.getItem("leaveNotify") !== "false";
      leaveAllGroups.checked = localStorage.getItem("leaveAllGroups") === "true";
      
      // アイコンデータの復元
      const iconData = localStorage.getItem("newIconData");
      if (iconData) {
        iconPreview.src = iconData;
        iconPreview.style.display = "block";
        clearBtn.style.display = "flex";
        fileStatus.style.display = "none";
      } else {
        iconPreview.style.display = "none";
        clearBtn.style.display = "none";
        fileStatus.style.display = "inline";
      }
      
      // グループ数入力欄の表示制御
      limitGroup.style.display = leaveAllGroups.checked ? "none" : "block";
    });

    // ファイル選択処理
    fileInput.addEventListener("change", async () => {
      if (fileInput.files[0]) {
        try {
          const dataUrl = await readFileAsDataURL(fileInput.files[0]);
          localStorage.setItem("newIconData", dataUrl);
          iconPreview.src = dataUrl;
          iconPreview.style.display = "block";
          clearBtn.style.display = "flex";
          fileStatus.style.display = "none";
          addStatusMessage("アイコンが設定されました", "success");
        } catch (error) {
          addStatusMessage("アイコンの読み込みに失敗しました", "error");
        }
      }
    });

    // アイコン削除処理
    clearBtn.addEventListener("click", () => {
      localStorage.removeItem("newIconData");
      fileInput.value = "";
      iconPreview.style.display = "none";
      clearBtn.style.display = "none";
      fileStatus.style.display = "inline";
      addStatusMessage("アイコン設定を削除しました");
    });

    // ボタンの状態管理
    function setButtonsState(enabled) {
  checkBtn.disabled = !enabled;
  // 実行中は停止ボタンを押せるようにする
  if (isProcessing) {
    execBtn.disabled = false;
  } else {
    execBtn.disabled = !enabled;
  }
  nonOwnerCB.disabled = !enabled;
  newNameInput.disabled = !enabled;
  fileInput.disabled = !enabled;
  tokenInput.disabled = !enabled;
  limitInput.disabled = !enabled;
  leaveNotifySwitch.disabled = !enabled;
  leaveAllGroups.disabled = !enabled;
  // execBtnの表示切り替えはイベントハンドラ側でのみ行う
    }

    // グループ数確認
    checkBtn.addEventListener("click", async () => {
      msgBox.innerHTML = "";
      const token = tokenInput.value.trim();
      if (!token) {
        addStatusMessage("Tokenを入力してください", "error");
        return;
      }

      setButtonsState(false);
      addStatusMessage("グループ情報を取得中...", "info");

      try {
        const res = await fetch("https://discord.com/api/v9/users/@me/channels", {
          headers: { Authorization: token }
        });

        if (!res.ok) {
          const error = await res.json();
          addStatusMessage(`取得失敗: ${error.message || res.status}`, "error");
          return;
        }

        const channels = await res.json();
        const groups = channels.filter(c => c.type === 3);

        // ユーザー情報取得
        let me = null;
        try {
          const ures = await fetch("https://discord.com/api/v9/users/@me", {
            headers: { Authorization: token }
          });
          if (ures.ok) {
            me = await ures.json();
          }
        } catch {}

        let ownerGroups = [];
        let nonOwnerGroups = [];
        if (me) {
          ownerGroups = groups.filter(g => g.owner_id === me.id);
          nonOwnerGroups = groups.filter(g => g.owner_id !== me.id);
        }

        addStatusMessage(`現在 ${groups.length} 件のグループDMに参加中`, "success");
        addStatusMessage(`├─ あなたが作成者: ${ownerGroups.length}件`);
        addStatusMessage(`└─ 他人が作成者: ${nonOwnerGroups.length}件`);
      } catch (error) {
        addStatusMessage("ネットワークエラー: " + error.message, "error");
      } finally {
        setButtonsState(true);
      }
    });

    // 実行／停止制御
    let abortController = null;
    let isProcessing = false;

    execBtn.addEventListener("click", async () => {
      // 停止処理
      if (isProcessing) {
        if (abortController) {
          abortController.abort();
          addStatusMessage("処理を中断しています...", "warning");
          isProcessing = false;
          execBtn.innerHTML = '<i class="fas fa-play"></i> 実行';
          execBtn.className = 'btn btn-primary';
          setButtonsState(true);
        }
        return;
      }

      // 実行処理
      isProcessing = true;
      msgBox.innerHTML = "";
      execBtn.innerHTML = '<i class="fas fa-stop"></i> 停止';
      execBtn.className = 'btn btn-stop';
      setButtonsState(false);
      abortController = new AbortController();
      const signal = abortController.signal;

      const token = tokenInput.value.trim();
      if (!token) {
        addStatusMessage("Tokenを入力してください", "error");
        resetUI();
        return;
      }

      try {
        // ユーザー情報取得
        addStatusMessage("ユーザー情報を確認中...", "info");
        const ures = await fetch("https://discord.com/api/v9/users/@me", {
          headers: { Authorization: token },
          signal
        });

        if (!ures.ok) {
          const error = await ures.json();
          addStatusMessage(`エラー: ${error.message || "無効なTokenです"}`, "error");
          return;
        }

  const me = await ures.json();
  // 「グローバルネーム（ユーザーネーム）」の形で表示
  const globalName = me.global_name || "";
  const userName = me.username || "";
  addStatusMessage(`ユーザー: ${globalName}（${userName}）`, "success");

        // DM一覧取得
        addStatusMessage("グループ一覧を取得中...", "info");
        const cres = await fetch("https://discord.com/api/v9/users/@me/channels", {
          headers: { Authorization: token },
          signal
        });

        if (!cres.ok) {
          const error = await cres.json();
          addStatusMessage(`取得失敗: ${error.message || cres.status}`, "error");
          return;
        }

        const channels = await cres.json();
        addStatusMessage(`取得完了: ${channels.length}件のチャンネル`, "success");

        let groups = channels.filter(c => c.type === 3);
        const orig = groups.length;
        addStatusMessage(`グループDM: ${orig}件`);

        // フィルタリング
        if (nonOwnerCB.checked) {
          groups = groups.filter(c => c.owner_id !== me.id);
          addStatusMessage(`他人が作成したグループ: ${groups.length}件`);
        }

        // 件数制限
        if (limitInput.value && !leaveAllGroups.checked) {
          const n = parseInt(limitInput.value, 10);
          if (!isNaN(n) && n > 0) {
            groups = groups.slice(0, n);
            addStatusMessage(`退出対象: ${groups.length}件 (制限適用)`, "info");
          }
        } else {
          addStatusMessage(`退出対象: ${groups.length}件`);
        }

        if (groups.length === 0) {
          addStatusMessage("処理対象のグループがありません", "warning");
          return;
        }

        // 進捗表示の初期化
        updateProgress(0, groups.length, 0, 0);

        // アイコン設定
        let iconData = localStorage.getItem("newIconData") || null;
        const newName = newNameInput.value.trim();

        // グループ処理ループ
        let successCount = 0;
        let errorCount = 0;

        let processed = 0;
        let aborted = false;
        for (const [index, ch] of groups.entries()) {
          if (signal.aborted) {
            aborted = true;
            break;
          }

          addStatusMessage(`[${processed + 1}/${groups.length}] グループ処理中: ${ch.id}`, "info");

          // グループ情報更新
          if (newName || iconData) {
            try {
              const body = {};
              if (newName) body.name = newName;
              if (iconData) body.icon = iconData;

              addStatusMessage("グループ情報を更新中...");
              const upRes = await fetch(`https://discord.com/api/v9/channels/${ch.id}`, {
                method: "PATCH",
                headers: {
                  Authorization: token,
                  "Content-Type": "application/json"
                },
                body: JSON.stringify(body),
                signal
              });

              if (upRes.ok) {
                addStatusMessage("グループ情報を更新しました", "success");
              } else {
                const error = await upRes.json();
                addStatusMessage(`更新失敗: ${error.message || upRes.status}`, "error");
                errorCount++;
                processed++;
                updateProgress(successCount + errorCount, groups.length, successCount, errorCount);
                continue;
              }
            } catch (error) {
              if (error.name === "AbortError") {
                aborted = true;
                break;
              }
              addStatusMessage(`更新エラー: ${error.message}`, "error");
              errorCount++;
              processed++;
              updateProgress(successCount + errorCount, groups.length, successCount, errorCount);
              continue;
            }
          }

          // グループ退出
          try {
            const silentParam = leaveNotifySwitch.checked ? "" : "?silent=true";
            addStatusMessage("グループから退出中...");
            const lr = await fetch(
              `https://discord.com/api/v9/channels/${ch.id}${silentParam}`, {
                method: "DELETE",
                headers: { Authorization: token },
                signal
              }
            );

            if (lr.ok) {
              addStatusMessage("グループから退出しました", "success");
              successCount++;
            } else {
              const error = await lr.json();
              addStatusMessage(`退出失敗: ${error.message || lr.status}`, "error");
              errorCount++;
            }
            processed++;
            updateProgress(successCount + errorCount, groups.length, successCount, errorCount);
          } catch (error) {
            if (error.name === "AbortError") {
              aborted = true;
              break;
            }
            addStatusMessage(`退出エラー: ${error.message}`, "error");
            errorCount++;
            processed++;
            updateProgress(successCount + errorCount, groups.length, successCount, errorCount);
          }
        }

        // 完全停止：中断時はその時点で進捗・件数表示を止める
        updateProgress(successCount + errorCount, groups.length, successCount, errorCount);
        if (aborted) {
          addStatusMessage("処理が中断されました", "warning");
        }
        addStatusMessage(`処理完了: ${successCount}件成功, ${errorCount}件失敗`, 
                         errorCount === 0 ? "success" : "warning");
      } catch (error) {
        if (error.name === "AbortError") {
          addStatusMessage("処理が中断されました", "warning");
        } else {
          addStatusMessage(`エラー: ${error.message}`, "error");
        }
      } finally {
        resetUI();
      }
    });

    // UI状態リセット
    function resetUI() {
  isProcessing = false;
  execBtn.innerHTML = '<i class="fas fa-play"></i> 実行';
  execBtn.className = 'btn btn-primary';
  setButtonsState(true);
  abortController = null;
    }
