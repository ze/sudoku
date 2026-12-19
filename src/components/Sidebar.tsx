import Keyboard from "./Keyboard";
import type { ValueEvent } from "../types";
import styles from "./Sidebar.module.css";

interface SidebarProps {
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

export default function Sidebar({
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
}: SidebarProps) {
  return (
    <div className={styles.sidebar}>
      <Keyboard
        isRegular={isRegular}
        onToggleRegular={onToggleRegular}
        onValue={onValue}
        onUndo={onUndo}
        canUndo={canUndo}
        onErase={onErase}
        onHint={onHint}
        onRedo={onRedo}
        canRedo={canRedo}
        onFillCandidates={onFillCandidates}
      />
    </div>
  );
}
