document.addEventListener("DOMContentLoaded", () => {
  const chatForm = document.getElementById("chat-form");
  const userInput = document.getElementById("user-input");
  const chatBox = document.getElementById("chat-box");

  // Maintain conversation history for context
  let conversation = [];

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = userInput.value.trim();
    if (!text) return;

    // 1. Add user's message to the chat box
    appendMessage("user", text);
    userInput.value = "";
    userInput.focus();

    // Update local history to be sent to the backend
    conversation.push({ role: "user", text });

    // 2. Show a temporary "Thinking..." bot message
    const thinkingId = "thinking-" + Date.now();
    appendMessage("bot", "Thinking...", thinkingId);

    try {
      // 3. Send the conversation as a POST request to your backend
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation }),
      });

      if (!response.ok) {
        // Handle non-2xx responses
        const errorData = await response.json().catch(() => null); // Try to parse error, but don't fail if it's not JSON
        throw new Error(errorData?.message || `HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();

      // 4. When the response arrives, replace the "Thinking..." message
      const thinkingElement = document.getElementById(thinkingId);
      if (thinkingElement) {
        thinkingElement.remove();
      }

      if (data.result) {
        appendMessage("bot", data.result);
        // Add AI response to conversation history for future context
        conversation.push({ role: "model", text: data.result });
      } else {
        // Handle cases where the response is ok, but there's no result
        appendMessage("error", "Sorry, no response received.");
      }
    } catch (error) {
      // 5. If an error occurs, show an error message
      const thinkingElement = document.getElementById(thinkingId);
      if (thinkingElement) {
        thinkingElement.remove();
      }
      appendMessage("error", error.message || "Failed to get response from server.");
      console.error("Chat Error:", error);
    }
  });

  /**
   * Appends a message to the chat box.
   * @param {string} role - The role of the sender ('user', 'bot', or 'error').
   * @param {string} text - The message text.
   * @param {string} [id] - An optional unique ID for the message element.
   */
  function appendMessage(role, text, id) {
    const messageDiv = document.createElement("div");
    if (id) {
      messageDiv.id = id;
    }
    messageDiv.className = `message ${role}`;

    const senderSpan = document.createElement("span");
    senderSpan.className = "sender";
    
    // Assign a name based on the role
    if (role === "user") {
        senderSpan.textContent = "You";
    } else if (role === "bot") {
        senderSpan.textContent = "Gemini";
    } else if (role === "error") {
        senderSpan.textContent = "System";
    }

    const textNode = document.createTextNode(`: ${text}`);
    
    messageDiv.appendChild(senderSpan);
    messageDiv.appendChild(textNode);
    
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight; // Auto-scroll to the latest message
  }
});
