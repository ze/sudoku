import { memo } from "react";
import PencilMarks from "./PencilMarks";
import { cx, setEqual } from "../utils";
import type { SelectEvent } from "../types";
import styles from "./Box.module.css";

interface BoxProps {
  id: number;
  hasRM: boolean;
  hasBM: boolean;
  isSelected: boolean;
  onSelect: (event: SelectEvent) => void;
  isConfirmed: boolean;
  marks: Set<number>;
  value?: number;
  highlight?: number;
}

const Box = ({
  id,
  hasRM,
  hasBM,
  isSelected,
  onSelect,
  isConfirmed,
  value,
  marks,
  highlight,
}: BoxProps) => {
  const handleClick = (event: React.MouseEvent) => {
    if (event.shiftKey) {
      onSelect({ type: "add", id });
    } else {
      onSelect({ type: "set", id });
    }
  };

  const className = cx(
    styles.box,
    isConfirmed && styles.confirmed,
    isSelected && styles.selected,
    highlight !== undefined && value === highlight && styles.highlighted,
    hasRM && styles.rm,
    hasBM && styles.bm,
  );

  let boxRender;
  if (value) {
    boxRender = <p className={styles.boxValue}>{value}</p>;
  } else if (marks.size !== 0) {
    boxRender = <PencilMarks marks={marks} highlight={highlight} />;
  }

  return (
    <div onClick={handleClick} className={className}>
      {boxRender}
    </div>
  );
};

function areEqual(prev: Readonly<BoxProps>, next: Readonly<BoxProps>): boolean {
  const { highlight } = prev;

  const isHighlighted = (m: Set<number>, v: number | undefined) =>
    highlight !== undefined && (v === highlight || m.has(highlight));

  return (
    prev.id === next.id &&
    prev.hasRM === next.hasRM &&
    prev.hasBM === next.hasBM &&
    prev.isSelected === next.isSelected &&
    prev.isConfirmed === next.isConfirmed &&
    setEqual(prev.marks, next.marks) &&
    prev.value === next.value &&
    isHighlighted(prev.marks, prev.value) === isHighlighted(next.marks, next.value)
  );
}

export default memo(Box, areEqual);
