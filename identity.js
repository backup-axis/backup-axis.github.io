const serverConfig = {
  currentServerId: "1365037609373401250",
  backupServerId: "1332096912966291496",
};
const byId = (id) => document.getElementById(id);
const sessionStateKey = "official-discord-card-state";

class WidgetDisabledError extends Error {}

async function fetchWithoutCache(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchServerWidget(serverId) {
  const response = await fetchWithoutCache(
    `https://discord.com/api/guilds/${encodeURIComponent(serverId)}/widget.json`
  );
  if (response.status === 404) throw new WidgetDisabledError();
  if (!response.ok) throw new Error("widget request failed");

  const widget = await response.json();
  if (String(widget.id) !== serverId) throw new Error("widget server ID mismatch");
  return widget;
}

let refreshInProgress = false;

function showServerState(state, label, issue) {
  const badge = byId("server-state");
  badge.textContent = label;
  badge.classList.toggle("is-live", state === "live");
  badge.classList.toggle("is-unavailable", state === "unavailable");
  const issueElement = byId("widget-issue");
  byId("widget-issue-note").textContent = issue;
  issueElement.hidden = !issue;
}

function saveServerCardState() {
  const badge = byId("server-state");
  const joinLink = byId("discord-invite-button");
  const icon = byId("discord-invite-icon");
  const issueElement = byId("widget-issue");
  const state = {
    cardHidden: byId("discord-invite-card").hidden,
    status: badge.classList.contains("is-unavailable") ? "unavailable" : "live",
    statusText: badge.textContent,
    issue: issueElement.hidden ? "" : byId("widget-issue-note").textContent,
    name: byId("discord-invite-name").textContent,
    members: byId("discord-invite-members").textContent,
    presence: byId("discord-invite-presence").textContent,
    inviteUrl: joinLink.getAttribute("aria-disabled") === "true"
      ? ""
      : joinLink.getAttribute("href") || "",
    iconUrl: icon.getAttribute("src") || "",
    iconHidden: icon.hidden,
  };
  sessionStorage.setItem(sessionStateKey, JSON.stringify(state));
}

function restoreServerCardState() {
  const savedState = sessionStorage.getItem(sessionStateKey);
  if (!savedState) return false;

  let state;
  try {
    state = JSON.parse(savedState);
  } catch {
    sessionStorage.removeItem(sessionStateKey);
    return false;
  }

  const validState = state
    && typeof state === "object"
    && typeof state.cardHidden === "boolean"
    && ["live", "unavailable"].includes(state.status)
    && ["statusText", "issue", "name", "members", "presence", "inviteUrl", "iconUrl"]
      .every((key) => typeof state[key] === "string")
    && typeof state.iconHidden === "boolean";
  if (!validState) {
    sessionStorage.removeItem(sessionStateKey);
    return false;
  }

  byId("discord-invite-card").hidden = state.cardHidden;
  byId("discord-invite-name").textContent = state.name;
  byId("discord-invite-members").textContent = state.members;
  byId("discord-invite-presence").textContent = state.presence;
  showServerState(state.status, state.statusText, state.issue);

  const joinLink = byId("discord-invite-button");
  if (state.inviteUrl) {
    joinLink.href = state.inviteUrl;
    joinLink.target = "_blank";
    joinLink.rel = "noopener noreferrer";
    joinLink.removeAttribute("aria-disabled");
  } else {
    joinLink.href = "#";
    joinLink.removeAttribute("target");
    joinLink.removeAttribute("rel");
    joinLink.setAttribute("aria-disabled", "true");
  }

  const icon = byId("discord-invite-icon");
  if (state.iconUrl) {
    icon.src = state.iconUrl;
    icon.hidden = state.iconHidden;
  } else {
    icon.removeAttribute("src");
    icon.hidden = true;
  }

  const refreshButton = byId("refresh-widget");
  refreshButton.disabled = false;
  refreshButton.removeAttribute("aria-busy");
  refreshButton.textContent = "再確認";
  return true;
}

async function loadServerCard() {
  if (refreshInProgress) return;
  refreshInProgress = true;

  const card = byId("discord-invite-card");
  const joinLink = byId("discord-invite-button");
  const name = byId("discord-invite-name");
  const members = byId("discord-invite-members");
  const presence = byId("discord-invite-presence");
  const icon = byId("discord-invite-icon");
  const refreshButton = byId("refresh-widget");

  card.hidden = false;
  showServerState("pending", "確認中", "");
  refreshButton.disabled = true;
  refreshButton.textContent = "確認中";
  refreshButton.setAttribute("aria-busy", "true");
  joinLink.href = "#";
  joinLink.removeAttribute("target");
  joinLink.removeAttribute("rel");
  joinLink.setAttribute("aria-disabled", "true");
  name.textContent = "サーバー名確認中";
  members.textContent = "人数確認中";
  presence.textContent = "オンライン確認中";
  icon.hidden = true;
  icon.removeAttribute("src");

  try {
    let widget;
    let isBackup = false;
    try {
      widget = await fetchServerWidget(serverConfig.currentServerId);
    } catch (error) {
      if (!(error instanceof WidgetDisabledError)) throw error;
      widget = await fetchServerWidget(serverConfig.backupServerId);
      isBackup = true;
    }

    name.textContent = typeof widget.name === "string" && widget.name.trim()
      ? widget.name.trim()
      : "サーバー名不明";
    let presenceText = Array.isArray(widget.members)
      ? `オンライン${widget.members.length.toLocaleString("ja-JP")}人`
      : "オンライン不明";

    const inviteUrl = typeof widget.instant_invite === "string"
      ? widget.instant_invite.trim()
      : "";
    if (!inviteUrl) {
      members.textContent = "人数不明";
      showServerState(
        "live",
        isBackup ? "バックアップサーバーを表示中" : "サーバー稼働中",
        "情報を取得できませんでした。"
      );
      return;
    }

    joinLink.href = inviteUrl;
    joinLink.target = "_blank";
    joinLink.rel = "noopener noreferrer";
    joinLink.removeAttribute("aria-disabled");

    let memberText = "人数を取得できません";
    let countIssue = "";
    const inviteCode = inviteUrl.split("/").filter(Boolean).pop();
    try {
      const inviteResponse = await fetchWithoutCache(
        `https://discord.com/api/v10/invites/${encodeURIComponent(inviteCode)}?with_counts=true`
      );
      if (!inviteResponse.ok) throw new Error("invite request failed");
      const invite = await inviteResponse.json();
      const memberCount = Number(invite.approximate_member_count);
      const onlineCount = Number(invite.approximate_presence_count);
      if (Number.isFinite(memberCount)) {
        memberText = `${memberCount.toLocaleString("ja-JP")}人`;
      }
      if (Number.isFinite(onlineCount)) {
        presenceText = `オンライン${onlineCount.toLocaleString("ja-JP")}人`;
      }
      if (invite.guild && typeof invite.guild.icon === "string" && invite.guild.icon) {
        icon.src = `https://cdn.discordapp.com/icons/${invite.guild.id}/${invite.guild.icon}.png`;
        icon.hidden = false;
      }
    } catch {
      countIssue = "人数情報を取得できませんでした。";
    }

    members.textContent = memberText;
    presence.textContent = presenceText;
    showServerState(
      "live",
      isBackup ? "バックアップサーバーを表示中" : "サーバー稼働中",
      countIssue
    );
  } catch {
    card.hidden = true;
    showServerState("unavailable", "情報を取得できませんでした", "");
  } finally {
    refreshButton.disabled = false;
    refreshButton.removeAttribute("aria-busy");
    refreshButton.textContent = "再確認";
    refreshInProgress = false;
    saveServerCardState();
  }
}

byId("refresh-widget").addEventListener("click", loadServerCard);
byId("discord-invite-button").addEventListener("click", (event) => {
  if (event.currentTarget.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
  }
});
if (!restoreServerCardState()) loadServerCard();
