const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  render();
}

function render() {
  const { width, height } = canvas;

  // Sky
  ctx.fillStyle = "#87ceeb";
  ctx.fillRect(0, 0, width, height);

  // Simple horizon / grass placeholder
  const groundTop = Math.floor(height * 0.65);
  ctx.fillStyle = "#5da130";
  ctx.fillRect(0, groundTop, width, 24);

  ctx.fillStyle = "#8b5a2b";
  ctx.fillRect(0, groundTop + 24, width, height - (groundTop + 24));
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
