"use client";

import { useEffect, useRef } from "react";

import { isIOS } from "@/lib/pose/camera";

/**
 * The explainer that runs before the browser's own permission prompt.
 *
 * Never prompt cold. The browser dialog is a system prompt with no room to say
 * what the camera is for or what happens to the video, and a cold prompt on a
 * page nobody asked to be scanned by is how you earn a permanent block.
 *
 * A native <dialog> with showModal() rather than a hand-rolled overlay: it
 * brings a focus trap, Escape to close, inertness of the page behind it, and
 * aria-modal semantics for free. Every one of those is a thing custom modals
 * routinely get wrong.
 */
export function PoseConsentDialog({
  open,
  onConfirm,
  onCancel,
  modelBytesLabel,
  expensiveConnection,
  underpowered,
}: {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  modelBytesLabel: string;
  expensiveConnection: boolean;
  underpowered: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Escape and the backdrop both resolve to the same cancel path, so the
  // component never disagrees with the browser about whether it is open.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onClose = () => onCancel();
    el.addEventListener("close", onClose);
    return () => el.removeEventListener("close", onClose);
  }, [onCancel]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="pose-consent-title"
      // m-auto is load-bearing: Tailwind's preflight sets margin:0 on every
      // element, which overrides the user-agent's `margin: auto` on an open
      // modal dialog and pins it to the top-left corner of the viewport.
      className="m-auto max-h-[calc(100dvh-2.5rem)] w-[min(34rem,calc(100vw-2.5rem))] overflow-y-auto border border-line bg-panel p-0 text-chalk-2 backdrop:bg-void/80"
      onClick={(e) => {
        // Clicking the backdrop closes. The dialog element's own box is the
        // click target when the backdrop is hit, so compare against the frame.
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="p-[clamp(20px,4vw,36px)]">
        <h2 id="pose-consent-title" className="type-display-3 text-chalk">
          Let it watch you move
        </h2>

        <p className="type-body mt-5">
          We will ask your browser for camera access, then run a pose model{" "}
          <strong className="font-semibold text-chalk">on this device</strong> to find 33
          points on your body. The figure starts mirroring you.
        </p>

        <ul className="mt-6 space-y-3">
          <Point>
            The video never leaves your browser. No upload, no server, no recording.
          </Point>
          <Point>Everything runs in this tab. Close it and it is gone.</Point>
          {/*
            "of model" was under-counting by a third: the first activation
            fetches the weights AND the wasm runtime that executes them, and the
            wasm is 3.28 MB of the 8.3. The sentence names both, because the
            number a visitor sees in their own network panel is the total.
          */}
          <Point>
            {expensiveConnection
              ? `We will download about ${modelBytesLabel}, the pose model and the engine that runs it, and you appear to be on a slow or metered connection.`
              : `We will download about ${modelBytesLabel} the first time, the pose model and the engine that runs it.`}
          </Point>
          {isIOS() ? <Point>iOS asks for permission every time you load the page.</Point> : null}
          {underpowered ? (
            <Point>
              This device may struggle. It works best on a laptop, but you are welcome to
              try.
            </Point>
          ) : null}
        </ul>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="type-ledger rounded-[2px] bg-chalk px-5 py-3 text-void transition-opacity duration-200 hover:opacity-85"
          >
            Turn on camera
          </button>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="type-ledger rounded-[2px] border border-line px-5 py-3 text-chalk-2 transition-colors duration-200 hover:border-line-lit hover:text-chalk"
          >
            Not now
          </button>
        </div>

        {/*
          The dare. It is true, it is checkable in about ten seconds, and it is
          the kind of line the audience this site is built for screenshots.
          The on-page counter that backs it up is in the status line.
        */}
        <p className="type-body mt-7 text-chalk-3">
          Open your network tab and watch. You will see the model download, and then
          nothing.
        </p>
      </div>
    </dialog>
  );
}

function Point({ children }: { children: React.ReactNode }) {
  return (
    <li className="type-body flex gap-3">
      <span aria-hidden="true" className="mt-[0.7em] h-px w-4 shrink-0 bg-line-lit" />
      <span>{children}</span>
    </li>
  );
}
