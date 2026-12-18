import Keyboard from "./Keyboard";
import Clipboard from "./Clipboard";
import type { BoxData, ValueEvent } from "../types";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  isRegular: boolean;
  onSetRegular: (isRegular: boolean) => void;
  onValue: (event: ValueEvent) => void;
  getBox: (id: number) => BoxData;
}

export default function Sidebar({ isRegular, onSetRegular, onValue, getBox }: SidebarProps) {
  return (
    <div className={styles.sidebar}>
      <Keyboard isRegular={isRegular} onSetRegular={onSetRegular} onValue={onValue} />
      <Clipboard getBox={getBox} />
    </div>
  );
}
