// popup.js

const loginBtn = document.getElementById("loginBtn");
const statusEl = document.getElementById("status");

loginBtn.addEventListener("click", () => {
  statusEl.textContent = "Requesting permission...";
  chrome.runtime.sendMessage(
    { type: "FETCH_TODAYS_NEWSLETTERS" },
    (res) => {
      if (chrome.runtime.lastError) {
        statusEl.textContent =
          "Error: " + chrome.runtime.lastError.message;
        return;
      }
      if (!res || !res.success) {
        statusEl.textContent =
          "Login/fetch failed: " + (res?.error || "Unknown error");
      } else {
        statusEl.textContent =
          "Logged in! Loading the 📻 button on this page...";
        injectFloatingUi();
      }
    }
  );
});

function injectFloatingUi() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs?.[0];
    if (!tab?.id) {
      statusEl.textContent =
        "Logged in! Open Gmail and refresh to see the 📻 button.";
      return;
    }

    const target = { tabId: tab.id };

    chrome.scripting.insertCSS(
      { target, files: ["styles.css"] },
      () => {
        if (chrome.runtime.lastError) {
          statusEl.textContent =
            "Logged in! Allow site access & refresh Gmail to see the 📻 button.";
          return;
        }

        chrome.scripting.executeScript(
          { target, files: ["contentScript.js"] },
          () => {
            if (chrome.runtime.lastError) {
              statusEl.textContent =
                "Logged in! Refresh Gmail to see the 📻 button.";
            } else {
              statusEl.textContent =
                "Logged in! The 📻 button should now appear.";
            }
          }
        );
      }
    );
  });
}
