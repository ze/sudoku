import Box from "./Box";
import { cx } from "../utils";
import type { BoxData, SelectEvent } from "../types";
import styles from "./Board.module.css";

interface BoardProps {
  selected?: Set<number>;
  onSelect: (event: SelectEvent) => void;
  getBox: (id: number) => BoxData;
  isSolved: boolean;
  highlights: boolean;
}

const boxOf = (id: number) => Math.floor(id / 27) * 3 + Math.floor((id % 9) / 3);

export default function Board({ selected, onSelect, getBox, isSolved, highlights }: BoardProps) {
  const first =
    selected !== undefined && selected.size > 0 ? selected.values().next().value : undefined;
  const sel = first !== undefined ? getBox(first) : undefined;
  const si = first !== undefined ? Math.floor(first / 9) : -1;
  const sj = first !== undefined ? first % 9 : -1;
  const sbox = first !== undefined ? boxOf(first) : -1;

  const rows = [];
  for (let i = 0; i < 9; i++) {
    const boxes = [];
    for (let j = 0; j < 9; j++) {
      const id = i * 9 + j;
      const { marks, value, isConfirmed } = getBox(id);

      const marked =
        highlights && sel !== undefined && sel.value !== undefined && marks.has(sel.value);
      const peer = highlights && (i === si || j === sj || boxOf(id) === sbox);
      const same = highlights && sel?.value !== undefined && value === sel.value;

      const tint =
        first === undefined || selected?.has(id)
          ? undefined
          : marked
            ? "mark"
            : same
              ? "number"
              : peer
                ? "peer"
                : undefined;

      boxes.push(
        <Box
          key={id}
          id={id}
          hasRM={j === 2 || j === 5}
          isSelected={selected?.has(id) ?? false}
          onSelect={onSelect}
          isConfirmed={isConfirmed}
          marks={marks}
          value={value}
          tint={tint}
          focus={sel?.value}
        />,
      );
    }

    rows.push(
      <div key={i} className={cx(styles.row, (i === 2 || i === 5) && styles.bm)}>
        {boxes}
      </div>,
    );
  }

  return <div className={cx(styles.board, isSolved && styles.solved)}>{rows}</div>;
}
