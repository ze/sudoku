import { memo } from "react";
import { Button } from "@mantine/core";
import { Eraser, Lightbulb, PenLine, Redo2, Undo2, WandSparkles } from "lucide-react";
import { cx } from "../utils";
import type { ValueEvent } from "../types";
import styles from "./Keyboard.module.css";

// emulated/real touch can emit a duplicate click ~12ms after an orphan click
// when taps land inside the double-tap window; swallow that second dispatch
let lastTapAt = 0;
const tapGuard = (fn: () => void) => {
  const now = performance.now();
  if (now - lastTapAt < 60) return;
  lastTapAt = now;
  fn();
};

interface KeyboardProps {
  isRegular: boolean;
  onToggleRegular: () => void;
  onValue: (event: ValueEvent) => void;
  onUndo: () => void;
  canUndo: boolean;
  onErase: () => void;
  onHint: () => void;
  onRedo: () => void;
  canRedo: boolean;
  onFillCandidates: () => void;
}

const NumberCell = memo(({ isRegular, index }: { isRegular: boolean; index: number }) => (
  <p className={isRegular ? styles.regular : styles.candidate}>{index + 1}</p>
));

const KeyboardNumberPad = memo(
  ({ isRegular, onValue }: Pick<KeyboardProps, "isRegular" | "onValue">) => {
    const numbers = [];
    for (let i = 0; i < 9; i++) {
      numbers.push(
        <div
          key={i}
          onClick={() => tapGuard(() => onValue({ type: "set", value: i + 1 }))}
          className={cx(styles.numberContainer, !isRegular && styles.inverted)}
        >
          <div className={styles.number}>
            <NumberCell isRegular={isRegular} index={i} />
          </div>
        </div>,
      );
    }

    return <div className={styles.numberPad}>{numbers}</div>;
  },
);

export default function Keyboard({
  isRegular,
  onToggleRegular,
  onValue,
  onUndo,
  canUndo,
  onErase,
  onHint,
  onRedo,
  canRedo,
  onFillCandidates,
}: KeyboardProps) {
  return (
    <div>
      <div className={styles.modeRow}>
        <Button
          variant={isRegular ? "default" : "filled"}
          aria-label="Note"
          title="Note"
          onClick={onToggleRegular}
        >
          <span className="iconCol">
            <PenLine size={18} />
            Note
          </span>
        </Button>
        <Button
          variant="default"
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo"
          onClick={() => tapGuard(onUndo)}
        >
          <span className="iconCol">
            <Undo2 size={18} />
            Undo
          </span>
        </Button>
        <Button
          variant="default"
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo"
          onClick={() => tapGuard(onRedo)}
        >
          <span className="iconCol">
            <Redo2 size={18} />
            Redo
          </span>
        </Button>
        <Button
          variant="default"
          aria-label="Erase"
          title="Erase"
          onClick={() => tapGuard(onErase)}
        >
          <span className="iconCol">
            <Eraser size={18} />
            Erase
          </span>
        </Button>
        <Button
          variant="default"
          aria-label="Autofill candidates"
          title="Autofill candidates"
          onClick={() => tapGuard(onFillCandidates)}
        >
          <span className="iconCol">
            <WandSparkles size={18} />
            Fill
          </span>
        </Button>
        <Button variant="default" aria-label="Hint" title="Hint" onClick={() => tapGuard(onHint)}>
          <span className="iconCol">
            <Lightbulb size={18} />
            Hint
          </span>
        </Button>
      </div>
      <KeyboardNumberPad isRegular={isRegular} onValue={onValue} />
    </div>
  );
}
