import { memo } from "react";
import PencilMarks from "./PencilMarks";
import { cx, setEqual } from "../utils";
import type { SelectEvent } from "../types";
import styles from "./Box.module.css";

interface BoxProps {
  id: number;
  hasRM: boolean;
  isSelected: boolean;
  onSelect: (event: SelectEvent) => void;
  isConfirmed: boolean;
  marks: Set<number>;
  value?: number;
  tint?: "peer" | "number" | "mark";
  focus?: number;
}

const Box = ({
  id,
  hasRM,
  isSelected,
  onSelect,
  isConfirmed,
  value,
  marks,
  tint,
  focus,
}: BoxProps) => {
  const handleClick = (event: React.MouseEvent) => {
    if (event.shiftKey) {
      onSelect({ type: "add", id });
    } else {
      onSelect({ type: "set", id });
    }
  };

  const i = Math.floor(id / 9);
  const j = id % 9;

  const className = cx(
    styles.box,
    isSelected && styles.selected,
    tint === "peer" && styles.related,
    tint === "number" && styles.sameNumber,
    tint === "mark" && styles.markRelated,
    hasRM && styles.rm,
    i % 3 === 2 && i !== 8 && styles.bm,
    i === 8 && styles.noBottom,
    j === 8 && styles.noRight,
  );

  let boxRender;
  if (value) {
    boxRender = <p className={cx(styles.boxValue, !isConfirmed && styles.userValue)}>{value}</p>;
  } else if (marks.size !== 0) {
    boxRender = <PencilMarks marks={marks} highlight={focus} />;
  }

  return (
    <div onClick={handleClick} className={className}>
      {boxRender}
    </div>
  );
};

function areEqual(prev: Readonly<BoxProps>, next: Readonly<BoxProps>): boolean {
  return (
    prev.id === next.id &&
    prev.hasRM === next.hasRM &&
    prev.isSelected === next.isSelected &&
    prev.isConfirmed === next.isConfirmed &&
    setEqual(prev.marks, next.marks) &&
    prev.value === next.value &&
    prev.tint === next.tint &&
    prev.focus === next.focus
  );
}

export default memo(Box, areEqual);
