import { Button } from "@mantine/core";
import { Clock, Menu } from "lucide-react";
import { DIFFICULTIES, type Difficulty } from "../generator";
import styles from "./Header.module.css";

interface HeaderProps {
  difficulty: Difficulty;
  seconds: number;
  onMenu: () => void;
}

const format = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function Header({ difficulty, seconds, onMenu }: HeaderProps) {
  const label = DIFFICULTIES.find((d) => d.id === difficulty)?.label ?? difficulty;

  return (
    <header className={styles.header}>
      <div className={styles.actions}>
        <Button variant="default" aria-label="Menu" title="Menu" onClick={onMenu}>
          <span className="iconCol">
            <Menu size={18} />
            Menu
          </span>
        </Button>
        <p className={styles.chip}>
          <Clock size={14} />
          {label} - {format(seconds)}
        </p>
      </div>
    </header>
  );
}
