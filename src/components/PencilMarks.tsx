import { memo } from "react";
import { cx } from "../utils";
import styles from "./PencilMarks.module.css";

interface PencilMarksProps {
  marks: Set<number>;
  highlight?: number;
}

const Marking = memo(
  ({
    digit,
    isMarked,
    isHighlighted,
  }: {
    digit: number;
    isMarked: boolean;
    isHighlighted: boolean;
  }) => (
    <p
      className={cx(styles.marking, isMarked && styles.marked, isHighlighted && styles.highlighted)}
    >
      {digit}
    </p>
  ),
);

export default function PencilMarks({ marks, highlight }: PencilMarksProps) {
  const markings = [];
  for (let i = 1; i <= 9; i++) {
    const isMarked = marks.has(i);
    const isHighlighted = isMarked && highlight !== undefined && highlight === i;
    markings.push(<Marking key={i} digit={i} isMarked={isMarked} isHighlighted={isHighlighted} />);
  }

  return <div className={styles.pencilMarks}>{markings}</div>;
}
