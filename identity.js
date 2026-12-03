const verificationConfig = {
  currentServerId: "1365037609373401250",
  currentInviteUrl: "",
  backupServerId: "1332096912966291496",
  backupInviteUrl: "",
};
const byId = (id) => document.getElementById(id);

async function loadServerCard(serverId, inviteConfigKey, isBackup = false) {
  const joinLink = byId("discord-invite-button");
  const name = byId("discord-invite-name");
  const members = byId("discord-invite-members");
  const presence = byId("discord-invite-presence");
  const icon = byId("discord-invite-icon");
  const card = byId("discord-invite-card");
  const refreshButton = byId("refresh-widget");
  if (!isBackup) {
    showServerState("pending", "確認中", "");
    refreshButton.disabled = true;
    refreshButton.textContent = "確認中";
    refreshButton.setAttribute("aria-busy", "true");
  }
  card.hidden = false;
  verificationConfig[inviteConfigKey] = "";
  joinLink.href = "#";
  joinLink.removeAttribute("target");
  joinLink.removeAttribute("rel");
  joinLink.setAttribute("aria-disabled", "true");
  joinLink.textContent = "参加";
  name.textContent = "サーバー名確認中";
  members.textContent = "人数確認中";
  presence.textContent = "オンライン確認中";
  icon.hidden = true;
  icon.removeAttribute("src");
  try {
    const response = await Promise.race([
      fetch(
        "https://discord.com/api/guilds/" + encodeURIComponent(serverId) + "/widget.json",
        { cache: "no-store" }
      ),
      new Promise((_, reject) => setTimeout(() => reject(new Error("widget timeout")), 8000))
    ]);
    if (response.status === 429) {
      name.textContent = "レート制限中";
      members.textContent = "取得できません";
      presence.textContent = "取得できません";
      if (!isBackup) {
        showServerState("unavailable", "確認出来ませんでした", "時間をおいて再確認してください。");
      }
      return;
    }
    if (response.status === 404) {
      name.textContent = "ウィジェット無効";
      members.textContent = "情報なし";
      presence.textContent = "情報なし";
      if (!isBackup) {
        showServerState("unavailable", "無効", "メインサーバーのウィジェットが無効、またはサーバーが存在しません。バックアップサーバーを表示しています。");
        await loadServerCard(verificationConfig.backupServerId, "backupInviteUrl", true);
      }
      return;
    }
    if (!response.ok) throw new Error(`widget request failed: ${response.status}`);
    const widget = await response.json();
    if (String(widget.id) !== String(serverId)) throw new Error("widget server ID mismatch");
    const serverName = typeof widget.name === "string" && widget.name.trim()
      ? widget.name.trim()
      : "サーバー名不明";
    let presenceText = Array.isArray(widget.members)
      ? `オンライン${widget.members.length.toLocaleString("ja-JP")}人`
      : "オンライン不明";
    let memberText = "人数不明";
    let iconSrc = "";
    let countIssue = "";
    if (typeof widget.instant_invite === "string" && widget.instant_invite.trim()) {
      verificationConfig[inviteConfigKey] = widget.instant_invite.trim();
      joinLink.href = verificationConfig[inviteConfigKey];
      joinLink.target = "_blank";
      joinLink.rel = "noopener noreferrer";
      joinLink.removeAttribute("aria-disabled");
      const inviteCode = verificationConfig[inviteConfigKey].split("/").filter(Boolean).pop();
      try {
        const inviteResponse = await fetch(
          "https://discord.com/api/v10/invites/" + encodeURIComponent(inviteCode) + "?with_counts=true",
          { cache: "no-store" }
        );
        if (inviteResponse.status === 429) {
          memberText = "取得制限中";
          countIssue = "人数情報を確認出来ませんでした。時間をおいて再確認してください。";
        } else if (inviteResponse.ok) {
          const invite = await inviteResponse.json();
          const memberCount = Number(invite.approximate_member_count);
          const onlineCount = Number(invite.approximate_presence_count);
          if (Number.isFinite(memberCount)) memberText = `${memberCount.toLocaleString("ja-JP")}人`;
          if (Number.isFinite(onlineCount)) presenceText = `オンライン${onlineCount.toLocaleString("ja-JP")}人`;
          const guild = invite.guild;
          if (guild && typeof guild.icon === "string" && guild.icon) {
            iconSrc = "https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + ".png";
          }
        } else {
          memberText = "取得できません";
          countIssue = `人数情報を取得できませんでした（HTTP ${inviteResponse.status}）。`;
        }
      } catch {
        memberText = "取得できません";
        countIssue = "人数情報を取得できませんでした。";
      }
    }
    name.textContent = serverName;
    members.textContent = memberText;
    presence.textContent = presenceText;
    icon.hidden = !iconSrc;
    if (iconSrc) icon.src = iconSrc;
    if (!isBackup) {
      showServerState("live", "サーバー稼働中", countIssue);
    }
  } catch {
    name.textContent = "情報を取得できません";
    members.textContent = "取得できません";
    presence.textContent = "取得できません";
    if (!isBackup) {
      showServerState(
        "unavailable",
        "確認出来ませんでした",
        "時間をおいて再確認してください。"
      );
    } else {
      joinLink.href = "#";
      joinLink.removeAttribute("target");
      joinLink.removeAttribute("rel");
      joinLink.setAttribute("aria-disabled", "true");
    }
  } finally {
    if (!isBackup) {
      refreshButton.disabled = false;
      refreshButton.removeAttribute("aria-busy");
      refreshButton.textContent = "再確認";
    }
  }
}

function showServerState(state, label, issue) {
  const badge = byId("server-state");
  badge.textContent = label;
  badge.classList.toggle("is-live", state === "live");
  badge.classList.toggle("is-unavailable", state === "unavailable");
  const issueElement = byId("widget-issue");
  if (issueElement) {
    byId("widget-issue-note").textContent = issue;
    issueElement.hidden = !issue;
  }
}
byId("refresh-widget").addEventListener("click", () => {
  loadServerCard(verificationConfig.currentServerId, "currentInviteUrl");
});
const joinLink = byId("discord-invite-button");
if (joinLink) {
  joinLink.addEventListener("click", (event) => {
    if (joinLink.getAttribute("aria-disabled") === "true") event.preventDefault();
  });
}
loadServerCard(verificationConfig.currentServerId, "currentInviteUrl");
