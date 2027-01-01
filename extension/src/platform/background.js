chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
chrome.action.onClicked.addListener(async (tab) => {
  const url = chrome.runtime.getURL("index.html");
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["TAB"],
    windowIds: [tab.windowId],
  });
  const workspace = contexts.find((c) => c.documentUrl?.split("#")[0] === url);
  if (workspace) await chrome.tabs.update(workspace.tabId, { active: true });
  else await chrome.tabs.create({ url, windowId: tab.windowId });
});
