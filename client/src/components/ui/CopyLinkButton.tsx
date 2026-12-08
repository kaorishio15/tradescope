import { useState } from "react";

export function CopyLinkButton() {
  const [label, setLabel] = useState("Copy link");

  return (
    <button
      type="button"
      className="btn"
      onClick={() => {
        const text = window.location.href;
        const done = () => {
          setLabel("Link copied");
          window.setTimeout(() => setLabel("Copy link"), 1600);
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(done);
          return;
        }
        done();
      }}
    >
      {label}
    </button>
  );
}
