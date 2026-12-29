  const messageBox = document.getElementById("message");
  function resizeMessageBox() {
    messageBox.style.height = "auto";
    messageBox.style.height = messageBox.scrollHeight + "px";
  }
  messageBox.addEventListener("input", resizeMessageBox);
  resizeMessageBox();