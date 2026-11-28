const signupForm = document.getElementById("signup-form");
const loginForm = document.getElementById("login-form");
const message = document.getElementById("message");
const authSection = document.getElementById("auth-section");
const accountSection = document.getElementById("account-section");
const accountName = document.getElementById("account-name");
const logoutButton = document.getElementById("logout-button");

const profileEditor = document.getElementById("profile-editor");
const profileForm = document.getElementById("profile-form");
const profileMessage = document.getElementById("profile-message");

let currentUser = null;

function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? "#ff7070" : "#55d98a";
}

function showProfileMessage(text, isError = false) {
    profileMessage.textContent = text;
    profileMessage.style.color = isError ? "#ff7070" : "#55d98a";
}

function showAccount(user) {
    currentUser = user;
    authSection.hidden = true;
    accountSection.hidden = false;
    profileEditor.hidden = false;

    const username = user.user_metadata?.username;
    accountName.textContent = "Welcome, " + (username || user.email);

    loadProfile();
}

function showAuth() {
    currentUser = null;
    authSection.hidden = false;
    accountSection.hidden = true;
    profileEditor.hidden = true;
}

async function loadProfile() {
    if (!currentUser) return;

    showProfileMessage("Loading profile...");

    const { data, error } = await supabaseClient
        .from("profiles")
        .select("username, display_name, bio, avatar_url")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (error) {
        showProfileMessage(error.message, true);
        return;
    }

    if (data) {
        document.getElementById("profile-username").value = data.username || "";
        document.getElementById("display-name").value = data.display_name || "";
        document.getElementById("profile-bio").value = data.bio || "";
        document.getElementById("avatar-url").value = data.avatar_url || "";
    }

    showProfileMessage("Your profile is ready.");
}

signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("signup-username").value.trim().toLowerCase();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        showMessage("Username must be 3-20 characters: lowercase letters, numbers, or underscores.", true);
        return;
    }

    showMessage("Creating your account...");

    try {
        const data = await signUp(email, password, username);

        if (data.session) {
            showAccount(data.user);
            showMessage("Account created successfully!");
        } else {
            showMessage("Account created! Check your email to confirm your account, then log in.");
        }
    } catch (error) {
        showMessage(error.message, true);
    }
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    showMessage("Logging in...");

    try {
        const data = await logIn(email, password);
        showAccount(data.user);
        showMessage("Login successful!");
    } catch (error) {
        showMessage(error.message, true);
    }
});

profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser) {
        showProfileMessage("Please log in first.", true);
        return;
    }

    const username = document.getElementById("profile-username").value.trim().toLowerCase();
    const displayName = document.getElementById("display-name").value.trim();
    const bio = document.getElementById("profile-bio").value.trim();
    const avatarUrl = document.getElementById("avatar-url").value.trim();

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        showProfileMessage("Username must be 3-20 lowercase letters, numbers, or underscores.", true);
        return;
    }

    showProfileMessage("Saving profile...");

    const { error } = await supabaseClient
        .from("profiles")
        .upsert({
            id: currentUser.id,
            username: username,
            display_name: displayName,
            bio: bio,
            avatar_url: avatarUrl
        }, { onConflict: "id" });

    if (error) {
        showProfileMessage(error.message, true);
        return;
    }

    showProfileMessage("Profile saved successfully!");
});

logoutButton.addEventListener("click", async () => {
    try {
        await logOut();
        showAuth();
        showMessage("You have logged out.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

async function checkSession() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        showMessage(error.message, true);
        return;
    }

    if (data.session) {
        showAccount(data.session.user);
    }
}

checkSession();

// LINK MANAGER
const linksSection = document.getElementById("links-section");
const linkForm = document.getElementById("link-form");
const linksList = document.getElementById("links-list");
const linksMessage = document.getElementById("links-message");

async function loadLinks() {
    if (!currentUser) return;

    linksSection.hidden = false;
    linksList.replaceChildren();

    const { data, error } = await supabaseClient
        .from("links")
        .select("*")
        .eq("profile_id", currentUser.id)
        .order("sort_order");

    if (error) {
        linksMessage.textContent = error.message;
        return;
    }

    data.forEach(link => {
        const item = document.createElement("div");
        const title = document.createElement("p");
        const url = document.createElement("a");
        const remove = document.createElement("button");

        title.textContent = link.title;
        url.textContent = link.url;
        url.href = link.url;
        url.target = "_blank";
        url.rel = "noopener noreferrer";

        remove.textContent = "Delete";
        remove.type = "button";
        remove.addEventListener("click", async () => {
            const { error } = await supabaseClient
                .from("links")
                .delete()
                .eq("id", link.id);

            if (error) {
                linksMessage.textContent = error.message;
            } else {
                loadLinks();
            }
        });

        item.append(title, url, remove);
        linksList.append(item);
    });
}

linkForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = document.getElementById("link-title").value.trim();
    const url = document.getElementById("link-url").value.trim();

    if (!currentUser) return;

    linksMessage.textContent = "Adding link...";

    const { error } = await supabaseClient
        .from("links")
        .insert({
            profile_id: currentUser.id,
            title,
            url
        });

    if (error) {
        linksMessage.textContent = error.message;
        return;
    }

    linkForm.reset();
    linksMessage.textContent = "Link added!";
    loadLinks();
});

const originalShowAccount = showAccount;
showAccount = function(user) {
    originalShowAccount(user);
    loadLinks();
};
