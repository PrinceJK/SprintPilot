import { useRef, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { people } from "../lib/planner";
export function Avatar({ id }: { id: number }) {
  return (
    <span className={"avatar p" + id} title={people[id]} aria-label={people[id]}>
      {id
        ? people[id]
            .split(" ")
            .map((w) => w[0])
            .join("")
        : "–"}
    </span>
  );
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
  notice,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  notice: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="modalTitle">
        <h2 id="dialog-title">{title}</h2>
        <button className="square" aria-label="Close" data-act="close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
      <Notice text={notice} />
    </dialog>
  );
}
export function Notice({ text }: { text: string }) {
  return (
    <div role="status" id="notice" className={text ? "show" : ""}>
      {text}
    </div>
  );
}
export function Footer({
  children,
  label,
  close,
}: {
  children?: ReactNode;
  label: string;
  close: () => void;
}) {
  return (
    <footer>
      {children}
      <div className="grow" />
      <button type="button" className="ghost" onClick={close}>
        Cancel
      </button>
      <button type="submit" className="primary">
        {label}
      </button>
    </footer>
  );
}
export function download(name: string, content: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: name.endsWith(".json") ? "application/json" : "text/plain;charset=utf-8",
    })
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function field(f: FormData, key: string) {
  return String(f.get(key) ?? "").trim();
}
