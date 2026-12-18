import { memo } from "react";
import { cx } from "../utils";
import type { ValueEvent } from "../types";
import styles from "./Keyboard.module.css";

interface KeyboardProps {
  isRegular: boolean;
  onSetRegular: (isRegular: boolean) => void;
  onValue: (event: ValueEvent) => void;
}

const KeyboardSwitcher = memo(
  ({ isRegular, onSetRegular }: Pick<KeyboardProps, "isRegular" | "onSetRegular">) => (
    <>
      <button
        onClick={() => onSetRegular(true)}
        className={cx(styles.switcher, styles.regularBtn, isRegular && styles.selected)}
      >
        Regular
      </button>
      <button
        onClick={() => onSetRegular(false)}
        className={cx(styles.switcher, styles.candidateBtn, !isRegular && styles.selected)}
      >
        Candidate
      </button>
    </>
  ),
);

const NumberCell = memo(({ isRegular, index }: { isRegular: boolean; index: number }) => {
  const row = Math.floor(index / 3);
  const col = index % 3;

  const className = cx(
    isRegular ? styles.regular : styles.candidate,
    row !== 0 && styles[`row${row}`],
    col !== 0 && styles[`col${col}`],
  );

  return <p className={className}>{index + 1}</p>;
});

const KeyboardNumberPad = memo(
  ({ isRegular, onValue }: Pick<KeyboardProps, "isRegular" | "onValue">) => {
    const numbers = [];
    for (let i = 0; i < 9; i++) {
      numbers.push(
        <div
          key={i}
          onClick={() => onValue({ type: "set", value: i + 1 })}
          className={styles.numberContainer}
        >
          <div className={styles.number}>
            <NumberCell isRegular={isRegular} index={i} />
          </div>
        </div>,
      );
    }

    return (
      <div className={styles.numberPad}>
        {numbers}
        <div onClick={() => onValue({ type: "clear" })} className={styles.delete}>
          Delete
        </div>
      </div>
    );
  },
);

export default function Keyboard({ isRegular, onSetRegular, onValue }: KeyboardProps) {
  return (
    <div>
      <KeyboardSwitcher isRegular={isRegular} onSetRegular={onSetRegular} />
      <KeyboardNumberPad isRegular={isRegular} onValue={onValue} />
    </div>
  );
}
