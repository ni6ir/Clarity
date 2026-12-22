(function () {
  const Clarity = window.Clarity = window.Clarity || {};
  const ACCOUNT_KEY = "clarity_accounts_v1";
  const SESSION_KEY = "clarity_session_v1";
  const ITERATIONS = 150000;
  const encoder = new TextEncoder();

  function readAccounts() {
    try {
      const value = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) {
      console.error("Could not read local accounts:", error);
      return [];
    }
  }

  function saveAccounts(accounts) {
    try {
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify(accounts));
      return true;
    } catch (error) {
      console.error("Could not save local accounts:", error);
      return false;
    }
  }

  function getCurrentUser() {
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (!session || !session.userId) return null;
      const user = readAccounts().find((account) => account.id === session.userId);
      if (!user) localStorage.removeItem(SESSION_KEY);
      return user ? { id: user.id, name: user.name, username: user.username, createdAt: user.createdAt } : null;
    } catch (error) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function setSession(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, signedInAt: new Date().toISOString() }));
  }

  function bytesToBase64(bytes) {
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }

  async function derivePassword(password, salt) {
    if (!window.crypto || !crypto.subtle) {
      throw new Error("Secure password hashing is unavailable in this browser context. Start the app using OPEN-CLARITY.bat or run it from http://localhost:8000.");
    }
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
    return new Uint8Array(bits);
  }

  async function register({ name, username, password }) {
    const cleanName = String(name || "").trim();
    const cleanUsername = String(username || "").trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 60) throw new Error("Enter a name between 2 and 60 characters.");
    if (!/^[a-z0-9_-]{3,20}$/.test(cleanUsername)) throw new Error("Username must be 3–20 characters and use only letters, numbers, underscores, or hyphens.");
    if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new Error("Password must contain at least 8 characters (maximum 128).");

    const accounts = readAccounts();
    if (accounts.some((account) => account.username === cleanUsername)) throw new Error("That username is already registered. Choose another one.");

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordHash = await derivePassword(password, salt);
    const user = {
      id: crypto.randomUUID ? crypto.randomUUID() : `user_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      name: cleanName,
      username: cleanUsername,
      salt: bytesToBase64(salt),
      passwordHash: bytesToBase64(passwordHash),
      createdAt: new Date().toISOString()
    };

    accounts.push(user);
    if (!saveAccounts(accounts)) throw new Error("Could not save this account. Browser storage may be unavailable or full.");
    setSession(user);
    if (Clarity.Storage && typeof Clarity.Storage.migrateLegacyData === "function") {
      Clarity.Storage.migrateLegacyData(user.id);
    }
    return user;
  }

  async function login({ username, password }) {
    const cleanUsername = String(username || "").trim().toLowerCase();
    const user = readAccounts().find((account) => account.username === cleanUsername);
    if (!user) throw new Error("Username or password is incorrect.");
    try {
      const hash = await derivePassword(String(password || ""), base64ToBytes(user.salt));
      const expected = base64ToBytes(user.passwordHash);
      let difference = hash.length ^ expected.length;
      for (let index = 0; index < Math.min(hash.length, expected.length); index += 1) difference |= hash[index] ^ expected[index];
      if (difference !== 0) throw new Error("Username or password is incorrect.");
    } catch (error) {
      if (error.message === "Username or password is incorrect.") throw error;
      throw error;
    }
    setSession(user);
    return user;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function setMessage(element, message, kind = "error") {
    element.textContent = message;
    element.className = `auth-message ${kind}`;
    element.hidden = !message;
  }

  function updateIdentity(user) {
    const initial = (user.name.trim()[0] || "U").toUpperCase();
    const nameNode = document.getElementById("sidebarUserName");
    const handleNode = document.getElementById("sidebarUserHandle");
    const sidebarAvatar = document.getElementById("sidebarAvatar");
    const topAvatar = document.getElementById("topAvatar");
    if (nameNode) nameNode.textContent = user.name;
    if (handleNode) handleNode.textContent = `@${user.username}`;
    if (sidebarAvatar) sidebarAvatar.textContent = initial;
    if (topAvatar) topAvatar.textContent = initial;
    const greeting = document.querySelector("#view-dashboard .page-heading h1");
    if (greeting) greeting.textContent = `Good to see you, ${user.name.split(/\s+/)[0]}.`;
  }

  function showAppFor(user) {
    const authScreen = document.getElementById("authScreen");
    const appShell = document.querySelector(".app-shell");
    if (authScreen) authScreen.hidden = true;
    if (appShell) appShell.hidden = false;
    updateIdentity(user);
  }

  function showAuthScreen() {
    const authScreen = document.getElementById("authScreen");
    const appShell = document.querySelector(".app-shell");
    if (authScreen) authScreen.hidden = false;
    if (appShell) appShell.hidden = true;
  }

  function initializeAuthUI() {
    const user = getCurrentUser();
    if (user) showAppFor(user);
    else showAuthScreen();

    const loginPanel = document.getElementById("loginPanel");
    const registerPanel = document.getElementById("registerPanel");
    const loginMessage = document.getElementById("loginMessage");
    const registerMessage = document.getElementById("registerMessage");

    document.getElementById("showRegister").addEventListener("click", () => {
      loginPanel.hidden = true;
      registerPanel.hidden = false;
      setMessage(loginMessage, "");
      document.getElementById("registerName").focus();
    });
    document.getElementById("showLogin").addEventListener("click", () => {
      registerPanel.hidden = true;
      loginPanel.hidden = false;
      setMessage(registerMessage, "");
      document.getElementById("loginUsername").focus();
    });

    document.getElementById("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = document.getElementById("loginSubmit");
      button.disabled = true;
      button.textContent = "Signing in…";
      setMessage(loginMessage, "");
      try {
        await login({
          username: document.getElementById("loginUsername").value,
          password: document.getElementById("loginPassword").value
        });
        window.location.reload();
      } catch (error) {
        setMessage(loginMessage, error.message || "Could not sign in.");
        button.disabled = false;
        button.textContent = "Sign in";
      }
    });

    document.getElementById("registerForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = document.getElementById("registerSubmit");
      button.disabled = true;
      button.textContent = "Creating account…";
      setMessage(registerMessage, "");
      const password = document.getElementById("registerPassword").value;
      const confirmation = document.getElementById("registerConfirmPassword").value;
      if (password !== confirmation) {
        setMessage(registerMessage, "The passwords do not match.");
        button.disabled = false;
        button.textContent = "Create account";
        return;
      }
      try {
        await register({
          name: document.getElementById("registerName").value,
          username: document.getElementById("registerUsername").value,
          password
        });
        window.location.reload();
      } catch (error) {
        setMessage(registerMessage, error.message || "Could not create account.");
        button.disabled = false;
        button.textContent = "Create account";
      }
    });

    const logoutButton = document.getElementById("logoutButton");
    logoutButton.addEventListener("click", () => {
      if (!window.confirm("Sign out of Clarity? Your saved progress will remain on this browser.")) return;
      logout();
      window.location.reload();
    });
  }

  Clarity.Auth = { readAccounts, getCurrentUser, register, login, logout };
  initializeAuthUI();
})();
