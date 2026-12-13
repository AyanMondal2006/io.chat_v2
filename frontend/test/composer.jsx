import { useState } from "react";
import { createRoot } from "react-dom/client";
import { GrammarReview } from "../src/components/GrammarCorrectionComposer.jsx";

window.grammarRequests = [];
async function check(text) {
  window.grammarRequests.push(text);
  return {
    correctedText: "Edited",
    hasCorrections: true,
    issues: [
      {
        offset: 0,
        length: text.length,
        originalText: text,
        suggestions: ["Edited"],
        message: "Review this word.",
      },
    ],
  };
}
export function Fixture() {
  const [text, setText] = useState("");
  return (
    <>
      <textarea
        aria-label="Draft"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <GrammarReview
        text={text}
        request={check}
        apply={(original, next) => {
          if (original === text) setText(next);
        }}
      />
    </>
  );
}
createRoot(document.getElementById("test")).render(<Fixture />);
