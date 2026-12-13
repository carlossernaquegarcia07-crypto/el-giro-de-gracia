const PALETTE = ['#3369E8', '#D50F25', '#EEB211', '#009925', '#8E44AD', '#E67E22', '#16A085'];
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTick() {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(620, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(140, audioCtx.currentTime + 0.03);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.03);
}

export function secureRandomFloat() {
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  return array[0] / (0xFFFFFFFF + 1);
}

export class WheelRenderer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.slices = [];
    this.currentAngle = 0;
    this.isSpinning = false;
  }

  setSlices(names) {
    this.slices = names;
    this.currentAngle = 0;
    this.draw();
  }

  draw() {
    const { canvas, ctx, slices, currentAngle } = this;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = cx - 8;
    const arc = (2 * Math.PI) / slices.length;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    slices.forEach((name, i) => {
      const start = currentAngle + i * arc;
      const end = start + arc;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = PALETTE[i % PALETTE.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#121212';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + arc / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px Quicksand, sans-serif';
      ctx.fillText(name, radius - 24, 8);
      ctx.restore();
    });
  }

  spinTo(targetIndex, onFinish) {
    if (this.isSpinning) return;
    this.isSpinning = true;

    const count = this.slices.length;
    const arc = (2 * Math.PI) / count;
    const offsetInsideSlice = (0.2 + secureRandomFloat() * 0.6) * arc;
    const targetAngle = (2 * Math.PI) - (targetIndex * arc + offsetInsideSlice);
    const extraSpins = (5 + Math.floor(secureRandomFloat() * 3)) * 2 * Math.PI;

    const startAngle = this.currentAngle % (2 * Math.PI);
    const finalAngle = extraSpins + targetAngle;
    const duration = 4200;
    const startTime = performance.now();
    let lastSlice = -1;

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);

      this.currentAngle = startAngle + (finalAngle - startAngle) * easeOut;
      this.draw();

      const normalized = ((2 * Math.PI) - (this.currentAngle % (2 * Math.PI))) % (2 * Math.PI);
      const currentSlice = Math.floor(normalized / arc);
      if (currentSlice !== lastSlice) {
        playTick();
        lastSlice = currentSlice;
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.isSpinning = false;
        onFinish(this.slices[targetIndex]);
      }
    };

    requestAnimationFrame(animate);
  }
}