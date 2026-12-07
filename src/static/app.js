document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const accountButton = document.getElementById("account-button");
  const accountActions = document.getElementById("account-actions");
  const loginDialog = document.getElementById("login-dialog");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  let teacher = null;

  function showMessage(message, type) {
    messageDiv.textContent = message;
    messageDiv.className = type;
  }

  function setTeacher(username) {
    teacher = username;
    document.getElementById("signup-container").classList.toggle("hidden", !teacher);
    document.getElementById("login-button").classList.toggle("hidden", !!teacher);
    document.getElementById("logout-button").classList.toggle("hidden", !teacher);
    document.getElementById("account-name").textContent = teacher || "";
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      if (!response.ok) throw new Error("Unable to load activities");
      const activities = await response.json();
      activitiesList.replaceChildren();
      activitySelect.replaceChildren(new Option("-- Select an activity --", ""));

      Object.entries(activities).forEach(([name, details]) => {
        const card = document.createElement("div");
        card.className = "activity-card";
        const title = document.createElement("h4");
        title.textContent = name;
        card.appendChild(title);
        for (const text of [
          details.description,
          `Schedule: ${details.schedule}`,
          `Availability: ${details.max_participants - details.participants.length} spots left`,
        ]) {
          const paragraph = document.createElement("p");
          paragraph.textContent = text;
          card.appendChild(paragraph);
        }
        const participants = document.createElement("div");
        participants.className = "participants-container participants-section";
        if (details.participants.length) {
          const heading = document.createElement("h5");
          heading.textContent = "Participants:";
          participants.appendChild(heading);
          const list = document.createElement("ul");
          details.participants.forEach((email) => {
            const item = document.createElement("li");
            const label = document.createElement("span");
            label.className = "participant-email";
            label.textContent = email;
            item.appendChild(label);
            if (teacher) {
              const button = document.createElement("button");
              button.className = "delete-btn";
              button.type = "button";
              button.textContent = "❌";
              button.setAttribute("aria-label", `Unregister ${email} from ${name}`);
              button.addEventListener("click", () => changeRegistration(name, email, "unregister"));
              item.appendChild(button);
            }
            list.appendChild(item);
          });
          participants.appendChild(list);
        } else {
          participants.textContent = "No participants yet";
        }
        card.appendChild(participants);
        activitiesList.appendChild(card);
        activitySelect.add(new Option(name, name));
      });
    } catch (error) {
      activitiesList.textContent = "Failed to load activities. Please try again later.";
      console.error("Error fetching activities:", error);
    }
  }

  async function changeRegistration(activity, email, action) {
    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/${action}?email=${encodeURIComponent(email)}`,
        { method: action === "signup" ? "POST" : "DELETE" }
      );
      const result = await response.json();
      if (response.status === 401) {
        setTeacher(null);
        await fetchActivities();
      }
      showMessage(result.message || result.detail || "An error occurred", response.ok ? "success" : "error");
      if (response.ok) {
        if (action === "signup") signupForm.reset();
        await fetchActivities();
      }
    } catch (error) {
      showMessage("Request failed. Please try again.", "error");
      console.error("Error changing registration:", error);
    }
  }

  accountButton.addEventListener("click", () => {
    const expanded = accountActions.classList.toggle("hidden") === false;
    accountButton.setAttribute("aria-expanded", String(expanded));
  });
  document.getElementById("login-button").addEventListener("click", () => {
    loginError.classList.add("hidden");
    loginDialog.showModal();
  });
  document.getElementById("cancel-login").addEventListener("click", () => loginDialog.close());
  loginDialog.addEventListener("close", () => loginForm.reset());

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: document.getElementById("username").value,
          password: document.getElementById("password").value,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        loginError.textContent = result.detail || "Login failed";
        loginError.classList.remove("hidden");
        return;
      }
      setTeacher(result.username);
      loginDialog.close();
      accountActions.classList.add("hidden");
      accountButton.setAttribute("aria-expanded", "false");
      await fetchActivities();
    } catch (error) {
      loginError.textContent = "Login failed. Please try again.";
      loginError.classList.remove("hidden");
      console.error("Error logging in:", error);
    }
  });

  document.getElementById("logout-button").addEventListener("click", async () => {
    try {
      const response = await fetch("/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      setTeacher(null);
      accountActions.classList.add("hidden");
      accountButton.setAttribute("aria-expanded", "false");
      await fetchActivities();
    } catch (error) {
      showMessage("Logout failed. Please try again.", "error");
      console.error("Error logging out:", error);
    }
  });

  signupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    changeRegistration(activitySelect.value, document.getElementById("email").value, "signup");
  });

  async function initialize() {
    try {
      const response = await fetch("/auth/session");
      if (!response.ok) throw new Error("Unable to check session");
      setTeacher((await response.json()).username);
    } catch (error) {
      showMessage("Could not check teacher login status. Please refresh the page.", "error");
      console.error("Error checking session:", error);
    }
    await fetchActivities();
  }
  initialize();
});
