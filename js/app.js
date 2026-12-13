import { CONFIG } from './config.js';
import { fetchGameState, updateGameState, subscribeToChanges } from './db.js';
import { WheelRenderer, secureRandomFloat } from './wheel.js';

let gameState = null;
let currentPlayer = null;
let selectedWinner = null;
let visibleSlices = [];

const wheel = new WheelRenderer(document.getElementById('wheel-canvas'));

function showView(viewId) {
  ['view-loading', 'view-select', 'view-confirm', 'view-wheel', 'view-done'].forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
  document.getElementById(viewId).classList.remove('hidden');
}

function renderSelectScreen() {
  if (!gameState || gameState.faltan_por_girar.length === 0) {
    showView('view-done');
    return;
  }

  const grid = document.getElementById('players-list');
  grid.innerHTML = '';

  gameState.participantes.forEach(name => {
    const btn = document.createElement('button');
    btn.className = 'player-btn';
    const done = !gameState.faltan_por_girar.includes(name);
    btn.textContent = done ? `${name} ✓` : name;
    btn.disabled = done;
    btn.onclick = () => {
      currentPlayer = name;
      document.getElementById('confirm-name').textContent = name;
      showView('view-confirm');
    };
    grid.appendChild(btn);
  });

  showView('view-select');
}

function pickTargetIndex() {
  if (gameState.faltan_por_girar.length === 2) {
    const lastPlayer = gameState.faltan_por_girar.find(p => p !== currentPlayer);
    const forcedIdx = visibleSlices.indexOf(lastPlayer);
    if (forcedIdx !== -1) return forcedIdx;
  }
  return Math.floor(secureRandomFloat() * visibleSlices.length);
}

document.getElementById('btn-back-select').onclick = () => {
  currentPlayer = null;
  renderSelectScreen();
};

document.getElementById('btn-enter-wheel').onclick = async () => {
  gameState = await fetchGameState();
  if (!gameState.faltan_por_girar.includes(currentPlayer)) {
    alert('Este participante ya realizó su giro.');
    renderSelectScreen();
    return;
  }

  visibleSlices = gameState.disponibles_en_ruleta.filter(n => n !== currentPlayer);
  document.getElementById('active-player-label').textContent = currentPlayer;
  document.getElementById('remaining-info').textContent =
    `Quedan ${gameState.disponibles_en_ruleta.length} personas por asignar.`;

  wheel.setSlices(visibleSlices);
  showView('view-wheel');
};

const triggerSpin = () => {
  const targetIdx = pickTargetIndex();
  wheel.spinTo(targetIdx, (winner) => {
    selectedWinner = winner;
    document.getElementById('winner-display').textContent = winner;
    document.getElementById('winner-modal').classList.add('active');
  });
};

document.getElementById('spin-btn').onclick = triggerSpin;
document.getElementById('wheel-canvas').onclick = triggerSpin;

document.getElementById('btn-confirm-winner').onclick = async () => {
  const btn = document.getElementById('btn-confirm-winner');
  btn.disabled = true;
  btn.textContent = 'Guardando en la nube...';

  try {
    const latest = await fetchGameState();
    latest.asignaciones[currentPlayer] = selectedWinner;
    latest.faltan_por_girar = latest.faltan_por_girar.filter(p => p !== currentPlayer);
    latest.disponibles_en_ruleta = latest.disponibles_en_ruleta.filter(p => p !== selectedWinner);

    await updateGameState(latest);
    gameState = latest;

    document.getElementById('winner-modal').classList.remove('active');
    currentPlayer = null;
    selectedWinner = null;
    renderSelectScreen();
  } catch (err) {
    alert('Error al guardar en Supabase: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Listo, guardar y salir';
  }
};

document.getElementById('btn-open-admin').onclick = () => {
  const pin = prompt('Ingresa el PIN de Administrador:');
  if (pin !== CONFIG.ADMIN_PIN) {
    if (pin !== null) alert('PIN incorrecto.');
    return;
  }
  document.getElementById('admin-names-input').value = gameState.participantes.join('\n');
  document.getElementById('admin-audit-box').classList.add('hidden');
  document.getElementById('admin-modal').classList.add('active');
};

document.getElementById('btn-admin-close').onclick = () => {
  document.getElementById('admin-modal').classList.remove('active');
};

document.getElementById('btn-admin-audit').onclick = () => {
  const box = document.getElementById('admin-audit-box');
  box.textContent = JSON.stringify(gameState.asignaciones, null, 2);
  box.classList.toggle('hidden');
};

document.getElementById('btn-admin-save').onclick = async () => {
  const lines = document.getElementById('admin-names-input').value
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
  const unique = [...new Set(lines)];

  if (unique.length < 3) {
    alert('Debe haber al menos 3 participantes.');
    return;
  }

  if (!confirm(`¿Guardar ${unique.length} nombres y reiniciar todo el sorteo para los 7 celulares?`)) return;

  const resetState = {
    participantes: unique,
    faltan_por_girar: [...unique],
    disponibles_en_ruleta: [...unique],
    asignaciones: {}
  };

  await updateGameState(resetState);
  gameState = resetState;
  document.getElementById('admin-modal').classList.remove('active');
  renderSelectScreen();
};

async function init() {
  try {
    gameState = await fetchGameState();
    renderSelectScreen();

    subscribeToChanges((updatedRow) => {
      gameState = updatedRow;
      if (!document.getElementById('view-select').classList.contains('hidden')) {
        renderSelectScreen();
      }
    });
  } catch (err) {
    alert('No se pudo conectar con Supabase. Revisa js/config.js: ' + err.message);
  }
}

init();