export type SelectEvent =
  | { type: "add"; id: number }
  | { type: "set"; id: number }
  | { type: "clear" };

export type ValueEvent = { type: "set"; value: number } | { type: "clear" };

export interface BoxData {
  marks: Set<number>;
  value?: number;
  isConfirmed: boolean;
}
