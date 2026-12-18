import { useCallback, useEffect, useReducer, useRef } from "react";
import Board from "./components/Board";
import Sidebar from "./components/Sidebar";
import type { BoxData, SelectEvent, ValueEvent } from "./types";

interface AppState {
  selected?: Set<number>;
  data: Map<number, BoxData>;
  isRegular: boolean;
  isSolved: boolean;
  highlight?: number;
}

type MoveDirection = "up" | "down" | "left" | "right";

type Action =
  | { type: "select"; event: SelectEvent }
  | { type: "value"; event: ValueEvent }
  | { type: "move"; offset: number; direction: MoveDirection }
  | { type: "setRegular"; isRegular: boolean }
  | { type: "toggleRegular" };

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

function initState(): AppState {
  const data = new Map<number, BoxData>();

  const repr = new URLSearchParams(window.location.search).get("board");
  if (repr !== null) {
    for (let i = 0; i < Math.min(81, repr.length); i++) {
      const digit = Number.parseInt(repr.charAt(i));
      if (!Number.isNaN(digit) && digit > 0 && digit < 10) {
        data.set(i, { marks: new Set(), value: digit, isConfirmed: true });
      }
    }
  }

  return {
    selected: new Set<number>().add(0),
    data,
    isRegular: true,
    isSolved: isBoardComplete(data),
    highlight: repr !== null ? data.get(0)?.value : undefined,
  };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "select": {
      switch (action.event.type) {
        case "add": {
          const selected = new Set(state.selected);
          selected.add(action.event.id);
          return { ...state, selected, highlight: undefined };
        }
        case "set": {
          const selected = new Set<number>().add(action.event.id);
          return { ...state, selected, highlight: getBox(state.data, action.event.id).value };
        }
        case "clear":
          return { ...state, selected: undefined, highlight: undefined };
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
      return { ...state, selected, highlight: getBox(state.data, target).value };
    }
    case "value": {
      const { selected, isRegular } = state;
      if (selected === undefined) return state;

      let highlight: number | undefined;
      const data = new Map(state.data);
      for (const id of selected) {
        const boxData = getBox(state.data, id);
        if (boxData.isConfirmed) {
          continue;
        }

        if (action.event.type === "set") {
          data.set(id, withValue(isRegular, boxData, action.event.value));
          if (isRegular && selected.size === 1) {
            highlight = action.event.value;
          }
        } else {
          data.set(id, withoutValue(boxData));
        }
      }

      return {
        ...state,
        data,
        highlight,
        isSolved: data.size === 81 ? isBoardComplete(data) : state.isSolved,
      };
    }
    case "setRegular":
      return { ...state, isRegular: action.isRegular };
    case "toggleRegular":
      return { ...state, isRegular: !state.isRegular };
  }
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initState);
  const shiftLatch = useRef(false);

  const onSelect = useCallback((event: SelectEvent) => dispatch({ type: "select", event }), []);
  const onValue = useCallback((event: ValueEvent) => dispatch({ type: "value", event }), []);
  const onSetRegular = useCallback(
    (isRegular: boolean) => dispatch({ type: "setRegular", isRegular }),
    [],
  );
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
      <Board
        selected={state.selected}
        onSelect={onSelect}
        getBox={getBoxData}
        isSolved={state.isSolved}
        highlight={state.highlight}
      />
      <Sidebar
        isRegular={state.isRegular}
        onSetRegular={onSetRegular}
        onValue={onValue}
        getBox={getBoxData}
      />
    </>
  );
}
