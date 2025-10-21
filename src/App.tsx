import React, { useState, useRef, useMemo } from 'react'

import './styles.css'

// === Tipos y utilidades ===
type Pos = { x: number; y: number };
type Level = {
  width: number;
  height: number;
  start: Pos;
  goal: Pos;
  walls: ReadonlyArray<Pos>;
  maxSteps: number;
  stepsUsed?: number;
  muros?: ReadonlyArray<Pos>;
};

const LEVEL1: Level = {
  width: 6,
  height: 6,
  start: { x: 0, y: 0 },
  goal: { x: 5, y: 5 },
  walls: [],
  maxSteps: 20,
  muros: [{ x: 1, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 4 }],
};

const LEVEL2: Level = {
  width: 10,
  height: 10,
  start: { x: 1, y: 3 },
  goal: { x: 4, y: 5 },
  walls: [],
  maxSteps: 20,
};

function exampleCode(): string {
  return `moveRight()
moveDown()
say("¡Listo!")`;
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

// Very small runner that translates simple move*() lines into actions and captures say(...) logs.
function runUserProgram(level: Level, code: string) {
  const actions: string[] = [];
  const logs: string[] = [];
  const lines = code.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith('moveUp')) actions.push('U');
    else if (line.startsWith('moveDown')) actions.push('D');
    else if (line.startsWith('moveLeft')) actions.push('L');
    else if (line.startsWith('moveRight')) actions.push('R');
    else if (line.startsWith('say(')) {
      const m = line.match(/^say\((["'`]?)(.*)\1\)$/);
      if (m) logs.push(m[2]);
    }
  }
  // This simple runner doesn't compute "won" — the UI will set won when the hero reaches the goal.
  return { actions, logs, won: false };
}

// Minimal Board component so the file is self-contained.
function Board({ level, hero }: { level: Level; hero: Pos }) {
  const cells = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const isHero = hero.x === x && hero.y === y;
      const isGoal = level.goal.x === x && level.goal.y === y;
      const isWall = level.walls.some((w) => w.x === x && w.y === y);
      const muros = level.muros || [];
      const isMuro = muros.some((m) => m.x === x && m.y === y);
      const bg = isHero ? '#1e90ff' : isMuro ? '#b5651d' : isGoal ? '#3ad55a' : isWall ? '#888' : '#ddd';
      cells.push(
        <div key={`${x}-${y}`} className="cell" style={{ width: 32, height: 32, background: bg }} />
      );
    }
  }
  return (
    <div className="board" style={{ display: 'grid', gridTemplateColumns: `repeat(${level.width}, 32px)`, gap: 4 }}>
      {cells}
    </div>
  );
}

// === App ===
export default function App() {

  const [levelIndex, setLevelIndex] = useState(0);
  const levels = [LEVEL1, LEVEL2];
  const level = useMemo(() => levels[levelIndex], [levelIndex]); // ahora `level` se usa y depende de index
  const [hero, setHero] = useState<Pos>({ ...level.start });
  const [code, setCode] = useState<string>(exampleCode());
  const [running, setRunning] = useState(false);
  const [won, setWon] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  const reset = () => {
    if (timerRef.current != null) { clearTimeout(timerRef.current); timerRef.current = null; }
    setRunning(false);
    setHero({ ...level.start });
    setWon(false);
    setMessages([]);
  };

  const changeLevel = (idx: number) => {
    if (idx === levelIndex) return;
    // detener cualquier ejecución en curso
    if (timerRef.current != null) { clearTimeout(timerRef.current); timerRef.current = null; }
    setRunning(false);
    setWon(false);
    setMessages([]);
    setLevelIndex(idx);
    // inicializar héroe con la posición de inicio del nivel seleccionado
    setHero({ ...levels[idx].start });
  };

  const play = () => {
    reset();
    const { actions, logs } = runUserProgram(level, code);
    setMessages(logs);

    let i = 0;
    setRunning(true);
    const step = () => {
      // si ya no hay acciones termina
      if (i >= actions.length) { setRunning(false); setWon(false); return; }

      // tomar la acción y avanzar el índice de forma inmediata
      const a = actions[i++];

      // aplicar la acción al héroe (updater puro, sin side-effect sobre `i`)

      setHero((h: Pos) => applyAction(h, a, level));

      // simular desde el inicio usando las mismas reglas (usa applyAction)
      let simulated: Pos = { ...level.start };
      for (let j = 0; j < i; j++) {
        simulated = applyAction(simulated, actions[j], level);
      }

      const atGoal = simulated.x === level.goal.x && simulated.y === level.goal.y;
      if (atGoal) { setWon(true); setRunning(false); return; }

      const willContinue = i < actions.length;
      if (willContinue) {
        timerRef.current = window.setTimeout(() => requestAnimationFrame(step), 240) as unknown as number;
      } else {
        setRunning(false);
        setWon(atGoal);
      }
    };
    requestAnimationFrame(step);
  };

  return (
    <div className="wrapper">
      <div className="h1">CodeQuest — Nivel 1</div>
      <div className="muted">Objetivo: llega al portal verde escribiendo código. Funciones disponibles: <span className="kbd">moveUp()</span>, <span className="kbd">moveDown()</span>, <span className="kbd">moveLeft()</span>, <span className="kbd">moveRight()</span>, <span className="kbd">say(msg)</span>.</div>

      <div className="toolbar">
        <button className="btn" onClick={reset} disabled={running}>Reiniciar</button>
        <button className="btn primary" onClick={play} disabled={running}>Ejecutar código</button>

        {/* selector de nivel */}
        <select className='select'
          value={levelIndex}
          onChange={(e) => changeLevel(Number(e.target.value))}
          disabled={running}
          aria-label="Seleccionar nivel"
          style={{ marginLeft: 8 }}
        >
          {levels.map((_, idx) => (
            <option key={idx} value={idx}>Nivel {idx + 1}</option>
          ))}
        </select>

        <span className="badge">Max pasos: {level.maxSteps}</span>
        <span className="badge">Estado: {running ? "Ejecutando" : won ? "✅ Completado" : "Listo"}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div className="panel">
          <Board level={level} hero={hero} />
          <div className="status">
            <span className="badge">Héroe: ({hero.x},{hero.y})</span>
            <span className="badge">Meta: ({level.goal.x},{level.goal.y})</span>
          </div>
        </div>

        <div className="panel">
          <textarea className="textarea" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
          <div className="footer">Consejo: usa <span className="kbd">for</span> o <span className="kbd">while</span> para repetir movimientos. Agrega <span className="kbd">say("texto")</span> para imprimir mensajes.</div>
          <div className="logs" aria-live="polite">{messages.length ? messages.join("\n") : "Sin mensajes (usa say(...) o provoca un error para verlo aquí)."}</div>
        </div>
      </div>
    </div>
  );
}

function applyAction(pos: Pos, a: string, level: Level): Pos {
  const next: Pos = { ...pos };
  if (a === 'U') next.y -= 1;
  if (a === 'D') next.y += 1;
  if (a === 'L') next.x -= 1;
  if (a === 'R') next.x += 1;
  next.x = clamp(next.x, 0, level.width - 1);
  next.y = clamp(next.y, 0, level.height - 1);
  const isWall = level.walls.some((w) => w.x === next.x && w.y === next.y);
  return isWall ? pos : next;
}