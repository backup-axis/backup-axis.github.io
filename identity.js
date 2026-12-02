const verificationConfig = {
  currentServerId: "1365037609373401250",
  currentInviteUrl: "",
  backupServerUrl: "https://discord.gg/am73aarrJP",
  fallbackMethod: ""
};
const byId = (id) => document.getElementById(id);
const backupLink = byId("backup-server");
if (backupLink && verificationConfig.backupServerUrl.trim()) backupLink.href = verificationConfig.backupServerUrl;

function showServerState(state, label, method, issue) {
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
async function loadServerName() {
  const joinLink = byId("discord-invite-button");
  byId("discord-invite-name").textContent = "サーバー名確認中";
  byId("discord-invite-members").textContent = "人数確認中";
  byId("discord-invite-presence").textContent = "オンライン確認中";
  joinLink.href = "#";
  joinLink.removeAttribute("target");
  joinLink.removeAttribute("rel");
  joinLink.setAttribute("aria-disabled", "true");
  joinLink.textContent = "参加";
  verificationConfig.currentInviteUrl = "";
  const icon = byId("discord-invite-icon");
  icon.hidden = true;
  icon.removeAttribute("src");
  try {
    const response = await fetch(
      "https://discord.com/api/guilds/" + encodeURIComponent(verificationConfig.currentServerId) + "/widget.json?check=" + Date.now(),
      { cache: "no-store" }
    );
    if (!response.ok) throw new Error("widget server name unavailable");
    const widget = await response.json();
    const serverName = typeof widget.name === "string" && widget.name.trim()
      ? widget.name.trim()
      : "サーバー名不明";
    if (typeof widget.instant_invite === "string" && widget.instant_invite.trim()) {
      verificationConfig.currentInviteUrl = widget.instant_invite.trim();
      if (joinLink) {
        joinLink.href = verificationConfig.currentInviteUrl;
        joinLink.target = "_blank";
        joinLink.rel = "noopener noreferrer";
        joinLink.removeAttribute("aria-disabled");
        joinLink.textContent = "参加";
      }
    } else {
      verificationConfig.currentInviteUrl = "";
      joinLink.href = "#";
      joinLink.removeAttribute("target");
      joinLink.removeAttribute("rel");
      joinLink.setAttribute("aria-disabled", "true");
      joinLink.textContent = "招待なし";
    }
    const widgetPresence = Array.isArray(widget.members)
      ? widget.members.length
      : null;
    await loadServerCounts(serverName, widgetPresence);
  } catch {
    byId("discord-invite-name").textContent = "サーバー名不明";
    byId("discord-invite-members").textContent = "人数不明";
    byId("discord-invite-presence").textContent = "オンライン不明";
    byId("discord-invite-card").hidden = false;
    verificationConfig.currentInviteUrl = "";
    joinLink.href = "#";
    joinLink.removeAttribute("target");
    joinLink.removeAttribute("rel");
    joinLink.setAttribute("aria-disabled", "true");
  }
}
async function loadServerCounts(serverName, widgetPresence) {
  const memberCount = byId("discord-invite-members");
  const presenceCount = byId("discord-invite-presence");
  if (!verificationConfig.currentInviteUrl) {
    byId("discord-invite-name").textContent = serverName;
    memberCount.textContent = "人数不明";
    presenceCount.textContent = Number.isFinite(widgetPresence)
      ? `オンライン${widgetPresence.toLocaleString("ja-JP")}人`
      : "オンライン不明";
    return;
  }

  try {
    const inviteCode = verificationConfig.currentInviteUrl.split("/").filter(Boolean).pop();
    const response = await fetch(
      "https://discord.com/api/v10/invites/" + encodeURIComponent(inviteCode) + "?with_counts=true",
      { cache: "no-store" }
    );
    if (!response.ok) throw new Error("invite counts unavailable");
    const invite = await response.json();
    const members = Number(invite.approximate_member_count);
    const online = Number(invite.approximate_presence_count);
    const memberText = Number.isFinite(members) ? `${members.toLocaleString("ja-JP")}人` : "人数不明";
    const presenceText = Number.isFinite(online) ? `オンライン${online.toLocaleString("ja-JP")}人` : "オンライン不明";
    const guild = invite.guild;
    let iconSrc = "";
    if (guild && typeof guild.icon === "string" && guild.icon) {
      iconSrc = "https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + ".png";
    }

    byId("discord-invite-name").textContent = serverName;
    memberCount.textContent = memberText;
    presenceCount.textContent = presenceText;
    const icon = byId("discord-invite-icon");
    icon.hidden = !iconSrc;
    if (iconSrc) icon.src = iconSrc;
  } catch {
    byId("discord-invite-name").textContent = serverName;
    memberCount.textContent = "人数不明";
    presenceCount.textContent = "オンライン不明";
  }
}
function checkWidgetImage() {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeoutId = setTimeout(() => reject(new Error("widget image timeout")), 8000);
    image.onload = () => { clearTimeout(timeoutId); resolve(); };
    image.onerror = () => { clearTimeout(timeoutId); reject(new Error("widget image unavailable")); };
    image.src = "https://discord.com/api/guilds/" + encodeURIComponent(verificationConfig.currentServerId) + "/widget.png?style=shield&check=" + Date.now();
  });
}
async function checkCurrentServer() {
  const button = byId("refresh-widget");
  button.disabled = true;
  button.textContent = "確認中";
  button.setAttribute("aria-busy", "true");
  byId("widget-issue").hidden = true;
  byId("server-state").textContent = "確認中";
  try {
    await checkWidgetImage();
    showServerState("live","サーバー稼働中","対象サーバーで「つっくん本人」ロールが付与されていること","");
  } catch {
    showServerState("unavailable","確認できません",verificationConfig.fallbackMethod.trim() || "バックアップサーバーで案内を確認してください。","削除、ウィジェット停止、または通信障害の可能性があります。");
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = "再確認";
  }
}
byId("refresh-widget").addEventListener("click", () => {
  loadServerName();
  checkCurrentServer();
});
const joinLink = byId("discord-invite-button");
if (joinLink) {
  joinLink.addEventListener("click", (event) => {
    if (joinLink.getAttribute("aria-disabled") === "true") event.preventDefault();
  });
}
loadServerName();
checkCurrentServer();
