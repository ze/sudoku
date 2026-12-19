import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import Board from "./components/Board";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import StartMenu from "./components/StartMenu";
import { generate, type Difficulty } from "./generator";
import { solve } from "./solver";
import { setEqual } from "./utils";
import { type BoxData, type SelectEvent, type ValueEvent } from "./types";

interface AppState {
  selected?: Set<number>;
  data: Map<number, BoxData>;
  isRegular: boolean;
  isSolved: boolean;
  history: Map<number, BoxData>[];
  future: Map<number, BoxData>[];
  difficulty: Difficulty;
  solution: number[];
}

type MoveDirection = "up" | "down" | "left" | "right";

type Action =
  | { type: "select"; event: SelectEvent }
  | { type: "value"; event: ValueEvent }
  | { type: "move"; offset: number; direction: MoveDirection }
  | { type: "toggleRegular" }
  | { type: "undo" }
  | { type: "erase" }
  | { type: "redo" }
  | { type: "fillCandidates" }
  | { type: "apply"; id: number; digit: number | null; eliminate: boolean }
  | { type: "newGame"; givens: number[]; solution: number[]; difficulty: Difficulty };

const SAVE_KEY = "sudoku-save";
// legacy versioned keys: wipe, no migration
for (const legacy of ["sudoku-save-v1", "sudoku-highlights-v2", "sudoku-highlights-v3"]) {
  localStorage.removeItem(legacy);
}

const EMPTY_BOX: BoxData = { marks: new Set(), value: undefined, isConfirmed: false };

const getBox = (data: Map<number, BoxData>, id: number): BoxData => data.get(id) ?? EMPTY_BOX;

const withValue = (
  isRegular: boolean,
  { marks, value, isConfirmed }: BoxData,
  digit: number,
): BoxData => {
  if (isRegular) {
    return { marks, value: digit, isConfirmed };
  }

  const newMarks = new Set(marks);
  if (newMarks.has(digit)) {
    newMarks.delete(digit);
  } else {
    newMarks.add(digit);
  }

  return { marks: newMarks, value, isConfirmed };
};

const withoutValue = ({ marks, value, isConfirmed }: BoxData): BoxData => {
  if (value) {
    return { marks, value: undefined, isConfirmed };
  }
  return { marks: new Set<number>(), value, isConfirmed };
};

const boardOf = (data: Map<number, BoxData>): number[][] | undefined => {
  const board: number[][] = [];

  for (let i = 0; i < 9; i++) {
    board[i] = [];
    for (let j = 0; j < 9; j++) {
      const { value } = getBox(data, i * 9 + j);
      if (value === undefined) {
        return undefined;
      }
      board[i][j] = value;
    }
  }

  return board;
};

const regionComplete = (board: number[][], row: number, column: number) => {
  const region = new Set<number>();

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      region.add(board[row + i][column + j]);
    }
  }

  return region.size === 9;
};

const isBoardComplete = (data: Map<number, BoxData>) => {
  const board = boardOf(data);
  if (board === undefined) return false;

  for (let i = 0; i < 9; i++) {
    const row = new Set<number>();
    const column = new Set<number>();

    for (let j = 0; j < 9; j++) {
      row.add(board[i][j]);
      column.add(board[j][i]);
    }

    if (row.size !== 9 || column.size !== 9) {
      return false;
    }
  }

  for (let i = 0; i < 9; i += 3) {
    for (let j = 0; j < 9; j += 3) {
      if (!regionComplete(board, i, j)) {
        return false;
      }
    }
  }

  return true;
};

const parseSave = (): {
  state: AppState;
  seconds: number;
} | null => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw === null) return null;
    const save = JSON.parse(raw) as {
      difficulty: Difficulty;
      seconds: number;
      isRegular: boolean;
      boxes: Array<[number, number, number[], 0 | 1]>;
    };
    const data = new Map<number, BoxData>();
    for (const [id, value, marks, confirmed] of save.boxes) {
      data.set(id, {
        marks: new Set<number>(marks),
        value: value === 0 ? undefined : value,
        isConfirmed: confirmed === 1,
      });
    }
    return {
      state: {
        selected: new Set<number>().add(0),
        data,
        isRegular: !!save.isRegular,
        isSolved: isBoardComplete(data),
        history: [],
        future: [],
        difficulty: save.difficulty,
        solution: [],
      },
      seconds: save.seconds ?? 0,
    };
  } catch {
    return null;
  }
};

function initState(): AppState {
  const saved = parseSave();
  if (saved) return saved.state;

  const repr = new URLSearchParams(window.location.search).get("board");

  let givens: number[];
  let solution: number[];
  let difficulty: Difficulty;
  if (repr !== null) {
    givens = new Array<number>(81).fill(0);
    for (let i = 0; i < Math.min(81, repr.length); i++) {
      const digit = Number.parseInt(repr.charAt(i));
      if (!Number.isNaN(digit) && digit > 0 && digit < 10) {
        givens[i] = digit;
      }
    }
    solution = [];
    difficulty = "Custom";
  } else {
    difficulty = "easy";
    ({ givens, solution } = generate(difficulty));
  }

  const data = new Map<number, BoxData>();
  for (let i = 0; i < 81; i++) {
    if (givens[i]) {
      data.set(i, { marks: new Set(), value: givens[i], isConfirmed: true });
    }
  }

  return {
    selected: new Set<number>().add(0),
    data,
    isRegular: true,
    isSolved: isBoardComplete(data),
    history: [],
    future: [],
    difficulty,
    solution,
  };
}

const valueAt = (data: Map<number, BoxData>, id: number) => data.get(id)?.value;

const fillCandidatesFor = (data: Map<number, BoxData>, id: number): Set<number> => {
  const row = Math.floor(id / 9);
  const col = id % 9;
  const used = new Set<number>();
  for (let c = 0; c < 9; c++) {
    const v = valueAt(data, row * 9 + c);
    if (v !== undefined) used.add(v);
  }
  for (let r = 0; r < 9; r++) {
    const v = valueAt(data, r * 9 + col);
    if (v !== undefined) used.add(v);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      const v = valueAt(data, r * 9 + c);
      if (v !== undefined) used.add(v);
    }
  }

  const marks = new Set<number>();
  for (let d = 1; d <= 9; d++) {
    if (!used.has(d)) marks.add(d);
  }
  return marks;
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "select": {
      switch (action.event.type) {
        case "add": {
          const selected = new Set(state.selected);
          selected.add(action.event.id);
          return { ...state, selected };
        }
        case "set": {
          const selected = new Set<number>().add(action.event.id);
          return { ...state, selected };
        }
        case "clear":
          return { ...state, selected: undefined };
      }
    }
    // fallthrough intentional: unreachable, all event types handled above
    case "move": {
      if (state.selected === undefined || state.selected.size !== 1) return state;

      const id = state.selected.values().next().value as number;
      const canMove = {
        up: id >= 9,
        down: id < 72,
        left: id !== 0,
        right: id !== 80,
      }[action.direction];
      if (!canMove) return state;

      const target = id + action.offset;
      const selected = new Set<number>().add(target);
      return { ...state, selected };
    }
    case "value": {
      const { selected, isRegular } = state;
      if (selected === undefined) return state;

      let changed = false;
      const data = new Map(state.data);
      for (const id of selected) {
        const boxData = getBox(state.data, id);
        if (boxData.isConfirmed) {
          continue;
        }

        if (action.event.type === "set") {
          data.set(id, withValue(isRegular, boxData, action.event.value));
          changed = true;
        } else {
          data.set(id, withoutValue(boxData));
          changed = true;
        }
      }
      if (!changed) return state;

      return {
        ...state,
        data,
        history: [...state.history, state.data].slice(-200),
        future: [],
        isSolved: data.size === 81 ? isBoardComplete(data) : state.isSolved,
      };
    }
    case "toggleRegular":
      return { ...state, isRegular: !state.isRegular };
    case "newGame": {
      const data = new Map<number, BoxData>();
      for (let i = 0; i < 81; i++) {
        if (action.givens[i]) {
          data.set(i, { marks: new Set(), value: action.givens[i], isConfirmed: true });
        }
      }

      return {
        ...state,
        selected: new Set<number>().add(0),
        data,
        isRegular: true,
        isSolved: false,
        history: [],
        future: [],
        difficulty: action.difficulty,
        solution: action.solution,
      };
    }
    case "undo": {
      const history = state.history;
      if (history.length === 0) return state;
      return {
        ...state,
        data: history[history.length - 1],
        history: history.slice(0, -1),
        future: [...state.future, state.data],
      };
    }
    case "redo": {
      const future = state.future;
      if (future.length === 0) return state;
      return {
        ...state,
        data: future[future.length - 1],
        future: future.slice(0, -1),
        history: [...state.history, state.data].slice(-200),
      };
    }
    case "fillCandidates": {
      const data = new Map(state.data);
      let changed = false;
      for (let id = 0; id < 81; id++) {
        const box = getBox(state.data, id);
        if (box.isConfirmed || box.value !== undefined) continue;
        const marks = fillCandidatesFor(state.data, id);
        if (setEqual(box.marks, marks)) continue;
        data.set(id, { marks, value: undefined, isConfirmed: false });
        changed = true;
      }
      if (!changed) return state;
      return {
        ...state,
        data,
        history: [...state.history, state.data].slice(-200),
        future: [],
      };
    }
    case "erase": {
      if (state.selected === undefined) return state;
      const data = new Map(state.data);
      let changed = false;
      for (const id of state.selected) {
        if (getBox(state.data, id).isConfirmed) continue;
        data.set(id, { marks: new Set<number>(), value: undefined, isConfirmed: false });
        changed = true;
      }
      if (!changed) return state;
      return {
        ...state,
        data,
        history: [...state.history, state.data].slice(-200),
        future: [],
      };
    }
    case "apply": {
      const box = getBox(state.data, action.id);
      if (box.isConfirmed) return state;

      const data = new Map(state.data);
      if (action.eliminate) {
        const marks = new Set(box.marks);
        if (!marks.delete(action.digit as number)) return state;
        data.set(action.id, { ...box, marks });
      } else {
        data.set(action.id, {
          marks: new Set<number>(),
          value: action.digit as number,
          isConfirmed: false,
        });
      }

      return {
        ...state,
        data,
        history: [...state.history, state.data].slice(-200),
        future: [],
      };
    }
  }
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initState);
  const [seconds, setSeconds] = useState(() => parseSave()?.seconds ?? 0);
  const [highlights, setHighlights] = useState(
    () => localStorage.getItem("sudoku-highlights") !== "0",
  );
  const shiftLatch = useRef(false);
  // auto-open only on a cold start (no saved game to resume)
  const [menuOpen, setMenuOpen] = useState(() => parseSave() === null);

  const savedState = useRef(state);
  const lastSavedSeconds = useRef(seconds);
  useEffect(() => {
    if (savedState.current === state && lastSavedSeconds.current === seconds) return;
    savedState.current = state;
    lastSavedSeconds.current = seconds;
    const boxes = Array.from(state.data.entries(), ([id, box]) => [
      id,
      box.value ?? 0,
      Array.from(box.marks),
      box.isConfirmed ? 1 : 0,
    ]);
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        difficulty: state.difficulty,
        seconds,
        isRegular: state.isRegular,
        boxes,
      }),
    );
  }, [state, seconds]);

  const savedHighlights = useRef(highlights);
  useEffect(() => {
    if (savedHighlights.current === highlights) return;
    savedHighlights.current = highlights;
    localStorage.setItem("sudoku-highlights", highlights ? "1" : "0");
  }, [highlights]);

  const onSelect = useCallback((event: SelectEvent) => dispatch({ type: "select", event }), []);
  const onValue = useCallback((event: ValueEvent) => dispatch({ type: "value", event }), []);
  const onToggleRegular = useCallback(() => dispatch({ type: "toggleRegular" }), []);
  const onUndo = useCallback(() => dispatch({ type: "undo" }), []);
  const onErase = useCallback(() => dispatch({ type: "erase" }), []);
  const onRedo = useCallback(() => dispatch({ type: "redo" }), []);
  const onFillCandidates = useCallback(() => dispatch({ type: "fillCandidates" }), []);
  const onHint = useCallback(() => {
    const board: number[] = [];
    for (let i = 0; i < 81; i++) {
      board.push(state.data.get(i)?.value ?? 0);
    }
    const { steps } = solve(board);
    // eliminates only surface as pencil-mark removals; prefer a visible placement
    const step = steps.find((s) => s.kind === "place") ?? steps[0];
    if (step === undefined) return;
    dispatch({
      type: "apply",
      id: step.id,
      digit: step.digit,
      eliminate: step.kind === "eliminate",
    });
  }, [state.data]);
  const onNewGame = useCallback((difficulty: Difficulty) => {
    const { givens, solution } = generate(difficulty);
    dispatch({ type: "newGame", givens, solution, difficulty });
    setSeconds(0);
    setMenuOpen(false);
  }, []);

  useEffect(() => {
    if (state.isSolved) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [state.isSolved]);
  const getBoxData = useCallback((id: number) => getBox(state.data, id), [state.data]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { code, repeat, shiftKey } = event;

      if (shiftKey && !shiftLatch.current) {
        shiftLatch.current = true;
        dispatch({ type: "toggleRegular" });
      }

      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
      if (digit !== undefined) {
        if (repeat) return;
        dispatch({ type: "value", event: { type: "set", value: Number.parseInt(digit) } });
        return;
      }

      switch (code) {
        case "Delete":
        case "Backspace":
          if (!repeat) dispatch({ type: "value", event: { type: "clear" } });
          break;
        case "Escape":
          if (!repeat) dispatch({ type: "select", event: { type: "clear" } });
          break;
        case "KeyW":
        case "ArrowUp":
          dispatch({ type: "move", offset: -9, direction: "up" });
          break;
        case "KeyS":
        case "ArrowDown":
          dispatch({ type: "move", offset: 9, direction: "down" });
          break;
        case "KeyA":
        case "ArrowLeft":
          dispatch({ type: "move", offset: -1, direction: "left" });
          break;
        case "KeyD":
        case "ArrowRight":
          dispatch({ type: "move", offset: 1, direction: "right" });
          break;
      }
    };

    // keyup doesn't set shiftKey
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
        shiftLatch.current = false;
        dispatch({ type: "toggleRegular" });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  return (
    <>
      <StartMenu
        open={menuOpen}
        highlights={highlights}
        onHighlights={setHighlights}
        onNewGame={onNewGame}
        getBox={getBoxData}
        onClose={() => setMenuOpen(false)}
      />
      <div className="app-side">
        <Header difficulty={state.difficulty} seconds={seconds} onMenu={() => setMenuOpen(true)} />
        <Sidebar
          isRegular={state.isRegular}
          onToggleRegular={onToggleRegular}
          onValue={onValue}
          onUndo={onUndo}
          canUndo={state.history.length > 0}
          onErase={onErase}
          onHint={onHint}
          onRedo={onRedo}
          canRedo={state.future.length > 0}
          onFillCandidates={onFillCandidates}
        />
      </div>
      <Board
        selected={state.selected}
        onSelect={onSelect}
        getBox={getBoxData}
        isSolved={state.isSolved}
        highlights={highlights}
      />
    </>
  );
}
