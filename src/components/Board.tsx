import Box from "./Box";
import { cx } from "../utils";
import type { BoxData, SelectEvent } from "../types";
import styles from "./Board.module.css";

interface BoardProps {
  selected?: Set<number>;
  onSelect: (event: SelectEvent) => void;
  getBox: (id: number) => BoxData;
  isSolved: boolean;
  highlight?: number;
}

export default function Board({ selected, onSelect, getBox, isSolved, highlight }: BoardProps) {
  const boxes = [];
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const id = i * 9 + j;
      const { marks, value, isConfirmed } = getBox(id);

      boxes.push(
        <Box
          key={id}
          id={id}
          hasRM={j === 2 || j === 5}
          hasBM={i === 2 || i === 5}
          isSelected={selected?.has(id) ?? false}
          onSelect={onSelect}
          isConfirmed={isConfirmed}
          marks={marks}
          value={value}
          highlight={highlight}
        />,
      );
    }
  }

  return <div className={cx(styles.board, isSolved && styles.solved)}>{boxes}</div>;
}
