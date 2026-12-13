const form = document.getElementById("registrationForm");
const message = document.getElementById("formMessage");
const submitButton = document.getElementById("submitButton");

document.getElementById("year").textContent = new Date().getFullYear();

form.addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "";
  message.classList.remove("error");
  submitButton.disabled = true;
  submitButton.textContent = "Submitting...";

  const data = Object.fromEntries(new FormData(form).entries());

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Registration failed.");
    message.textContent = result.message;
    form.reset();
  } catch (error) {
    message.textContent = error.message || "Unable to submit. Please try again.";
    message.classList.add("error");
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Submit registration <span>→</span>';
  }
});