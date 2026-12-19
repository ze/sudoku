import { memo, useEffect, useRef, useState } from "react";
import { Button, Modal, Switch, useMantineColorScheme } from "@mantine/core";
import { ClipboardCopy, Moon, Sun } from "lucide-react";
import { DIFFICULTIES, type Difficulty } from "../generator";
import type { BoxData } from "../types";
import styles from "./StartMenu.module.css";

interface StartMenuProps {
  open: boolean;
  highlights: boolean;
  onHighlights: (on: boolean) => void;
  onNewGame: (difficulty: Difficulty) => void;
  getBox: (id: number) => BoxData;
  onClose: () => void;
}

const ExportButton = memo(({ getBox }: { getBox: (id: number) => BoxData }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleClick = () => {
    const vals: Array<number | string> = [];
    for (let i = 0; i < 81; i++) {
      vals.push(getBox(i).value ?? ".");
    }

    while (vals[vals.length - 1] === ".") {
      vals.pop();
    }

    const code = vals.join("");
    if (code === "") return;

    const { protocol, host, pathname } = window.location;
    navigator.clipboard
      .writeText(`${protocol}//${host}${pathname}?board=${code}`)
      .then(() => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1200);
      })
      .catch(() => {});
  };

  return (
    <Button fullWidth variant="default" onClick={handleClick}>
      <span className={styles.exportLabel}>
        <ClipboardCopy size={16} />
        {copied ? "Copied" : "Export"}
      </span>
    </Button>
  );
});

const StartMenu = ({
  open,
  highlights,
  onHighlights,
  onNewGame,
  getBox,
  onClose,
}: StartMenuProps) => {
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <Modal
      opened={open}
      onClose={onClose}
      centered
      withCloseButton={false}
      size={320}
      classNames={{ content: styles.content }}
    >
      <section>
        <p className={styles.heading}>New game</p>
        <div className={styles.grid}>
          {DIFFICULTIES.map(({ id, label }) => (
            <Button key={id} variant="default" onClick={() => onNewGame(id)}>
              {label}
            </Button>
          ))}
        </div>
      </section>
      <section>
        <p className={styles.heading}>Theme</p>
        <div className={styles.grid}>
          {(["light", "dark"] as const).map((name) => (
            <Button
              key={name}
              variant="default"
              className={colorScheme === name ? styles.active : undefined}
              onClick={() => setColorScheme(name)}
            >
              <span className="iconCol">
                {name === "light" ? <Sun size={16} /> : <Moon size={16} />}
                {name === "light" ? "Light" : "Dark"}
              </span>
            </Button>
          ))}
        </div>
      </section>
      <div className={styles.row}>
        <p className={styles.heading}>Highlights</p>
        <Switch
          checked={highlights}
          onChange={(event) => onHighlights(event.currentTarget.checked)}
        />
      </div>
      <ExportButton getBox={getBox} />
    </Modal>
  );
};

export default StartMenu;
