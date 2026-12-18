import { memo, useRef, useState } from "react";
import type { BoxData } from "../types";
import styles from "./Clipboard.module.css";

interface ClipboardProps {
  getBox: (id: number) => BoxData;
}

const Clipboard = ({ getBox }: ClipboardProps) => {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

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
    const url = `${protocol}//${host}${pathname}?board=${code}`;
    setText(url);
    navigator.clipboard
      .writeText(url)
      .catch(() => {
        // clipboard can be blocked (permissions, insecure origin); the URL is still shown below
      })
      .finally(() => {
        inputRef.current?.select();
      });
  };

  return (
    <div className={styles.clipboard}>
      <input
        ref={inputRef}
        className={styles.clipText}
        type="text"
        value={text}
        onFocus={(event) => event.target.select()}
        readOnly
      />
      <button className={styles.clipButton} onClick={handleClick}>
        Export
      </button>
    </div>
  );
};

export default memo(Clipboard);
