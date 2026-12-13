
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const participantArea = document.getElementById("participantArea");
const participantsBody = document.getElementById("participantsBody");
const count = document.getElementById("participantCount");
const tableMessage = document.getElementById("tableMessage");
const editPanel = document.getElementById("editPanel");
const editForm = document.getElementById("editForm");
const editMessage = document.getElementById("editMessage");

let participants = [];
let editingId = null;
async function adminLogin(password) {
    const message = document.getElementById("loginMessage");

    message.textContent = "Checking...";

    try {
        const response = await fetch("/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ password })
        });

        const result = await response.json();

        if (!response.ok) {
            message.textContent = result.message;
            return;
        }

        message.textContent = "Login successful!";

        await loadParticipants();

    } catch (error) {
        console.error(error);
        message.textContent = "Unable to connect to server.";
    }
}


// Display messages
function showMessage(el, text, isError = false) {
    el.textContent = text;
    el.classList.toggle("error", isError);
}


// API request function
async function apiRequest(url, options = {}) {
    const response = await fetch(url, options);
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || "Request failed.");
    }

    return result;
}


// Admin login
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    showMessage(loginMessage, "Checking...");

    try {
        await apiRequest("/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                password: document.getElementById("password").value
            })
        });

        loginForm.hidden = true;
        participantArea.hidden = false;

        const events = await apiRequest("/api/events");
        const select = document.getElementById("editEvent");

        select.replaceChildren(
            ...events.map((name) => {
                const option = document.createElement("option");
                option.value = name;
                option.textContent = name;
                return option;
            })
        );

        await loadParticipants();

    } catch (err) {
        showMessage(loginMessage, err.message, true);
    }
});


// Load participants
async function loadParticipants() {
    showMessage(tableMessage, "Loading participant records...");

    try {
        participants = await apiRequest("/api/admin/participants");

        filterAndRender();

        showMessage(tableMessage, "");

    } catch (err) {
        showMessage(tableMessage, err.message, true);

        if (err.message.toLowerCase().includes("login")) {
            participantArea.hidden = true;
            loginForm.hidden = false;
        }
    }
}


// Search and filter participants
function filterAndRender() {
    const q = document.getElementById("searchInput")
        .value.trim().toLowerCase();

    renderParticipants(
        participants.filter((p) =>
            [p.name, p.rollNo, p.email, p.mobile, p.event]
                .some((v) => String(v).toLowerCase().includes(q))
        )
    );
}


// Display participants in table
function renderParticipants(rows) {
    participantsBody.replaceChildren();

    count.textContent = `${participants.length} participant${participants.length === 1 ? "" : "s"} registered`;

    if (!rows.length) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");

        td.colSpan = 8;
        td.textContent = "No registrations found.";

        tr.appendChild(td);
        participantsBody.appendChild(tr);

        return;
    }

    rows.forEach((person, index) => {
        const tr = document.createElement("tr");

        [
            index + 1,
            person.name,
            person.rollNo,
            person.email,
            person.mobile,
            person.event,
            person.registeredAt
        ].forEach((value) => {
            const td = document.createElement("td");
            td.textContent = value ?? "";
            tr.appendChild(td);
        });

        const td = document.createElement("td");
        td.className = "row-actions";

        // Edit button
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "secondary-button";
        edit.textContent = "Edit";

        edit.addEventListener("click", () => openEdit(person));

        // Delete button
        const del = document.createElement("button");
        del.type = "button";
        del.className = "delete-button";
        del.textContent = "Delete";

        del.addEventListener("click", () => deleteParticipant(person));

        td.append(edit, del);
        tr.appendChild(td);

        participantsBody.appendChild(tr);
    });
}


// Open edit form
function openEdit(p) {
    editingId = p.id;

    for (const key of ["name", "rollNo", "email", "mobile", "event"]) {
        editForm.elements[key].value = p[key];
    }

    showMessage(editMessage, "");

    editPanel.hidden = false;

    editPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// Close edit form
function closeEdit() {
    editingId = null;
    editPanel.hidden = true;
    editForm.reset();

    showMessage(editMessage, "");
}


// Update participant details
editForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!editingId) return;

    const btn = editForm.querySelector('button[type="submit"]');

    btn.disabled = true;

    showMessage(editMessage, "Saving changes...");

    try {
        await apiRequest(`/api/admin/participants/${editingId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(
                Object.fromEntries(new FormData(editForm).entries())
            )
        });

        closeEdit();

        await loadParticipants();

        showMessage(
            tableMessage,
            "Participant details updated successfully."
        );

    } catch (err) {
        showMessage(editMessage, err.message, true);

    } finally {
        btn.disabled = false;
    }
});


// Delete participant
async function deleteParticipant(p) {
    if (!confirm(
        `Delete the registration for ${p.name} (${p.rollNo})? This cannot be undone.`
    )) {
        return;
    }

    try {
        await apiRequest(`/api/admin/participants/${p.id}`, {
            method: "DELETE"
        });

        if (editingId === p.id) {
            closeEdit();
        }

        await loadParticipants();

        showMessage(
            tableMessage,
            "Participant deleted successfully."
        );

    } catch (err) {
        showMessage(tableMessage, err.message, true);
    }
}


// Cancel edit
document.getElementById("cancelEditButton")
    .addEventListener("click", closeEdit);


// Refresh participants
document.getElementById("refreshButton")
    .addEventListener("click", loadParticipants);


// Search participants
document.getElementById("searchInput")
    .addEventListener("input", filterAndRender);


// Admin logout
document.getElementById("logoutButton")
    .addEventListener("click", async () => {
        try {
            await fetch("/api/admin/logout", {
                method: "POST"
            });
        } catch (_) {
            // Ignore logout request errors
        }

        participants = [];

        closeEdit();

        participantArea.hidden = true;
        loginForm.hidden = false;

        loginForm.reset();

        showMessage(loginMessage, "You have been logged out.");
    });
