import { useState } from "react";

// ---------------------------------------------------------------------------
// The pieces a chapter is made of besides its text:
//   VisualBlock    — the optional supporting blocks the AI picked for a chapter
//                    (definition, expandable example, timeline, steps, compare, map)
//   KnowledgeCheck — a few multiple-choice questions with instant feedback
// Both only use what the server already cleaned (see cleanChapter in server/ai.js).
// ---------------------------------------------------------------------------

function Example({ block }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`study-example ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="study-example-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="study-kicker">EXAMPLE</span>
        <span className="study-example-title">{block.title}</span>
        <span className="study-example-sign" aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>

      {open && <p className="study-example-text">{block.text}</p>}
    </div>
  );
}

export function VisualBlock({ block }) {
  if (block.type === "definition") {
    return (
      <aside className="study-definition">
        <span className="study-kicker">KEY DEFINITION</span>
        <h4>{block.term}</h4>
        <p>{block.text}</p>
      </aside>
    );
  }

  if (block.type === "example") return <Example block={block} />;

  if (block.type === "timeline" || block.type === "steps") {
    const isSteps = block.type === "steps";

    return (
      <figure className={`study-visual ${isSteps ? "is-steps" : "is-timeline"}`}>
        {block.title && <figcaption>{block.title}</figcaption>}
        <ol>
          {block.items.map((item, index) => (
            <li key={index}>
              <b className="study-visual-label">{isSteps ? index + 1 : item.label}</b>
              <span>
                {isSteps && item.label && String(item.label) !== String(index + 1) && <strong>{item.label}. </strong>}
                {item.text}
              </span>
            </li>
          ))}
        </ol>
      </figure>
    );
  }

  if (block.type === "compare") {
    return (
      <figure className="study-visual is-compare">
        {block.title && <figcaption>{block.title}</figcaption>}
        <div className="study-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" />
                {block.columns.map((column, index) => (
                  <th scope="col" key={index}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                <tr key={index}>
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, i) => (
                    <td key={i}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>
    );
  }

  if (block.type === "map") {
    return (
      <figure className="study-visual is-map">
        {block.title && <figcaption>{block.title}</figcaption>}
        <div className="study-map-center">{block.center}</div>
        <ul>
          {block.nodes.map((node, index) => (
            <li key={index}>
              <b>{node.label}</b>
              {node.text && <span>{node.text}</span>}
            </li>
          ))}
        </ul>
      </figure>
    );
  }

  return null;
}

// Questions are for practice: they do not change the lesson's progress.
export function KnowledgeCheck({ questions }) {
  const [answers, setAnswers] = useState({});
  const answered = Object.keys(answers).length;
  const correct = questions.filter((item, index) => answers[index] === item.answerIndex).length;

  return (
    <div className="study-check">
      {questions.map((item, qIndex) => {
        const picked = answers[qIndex];
        const locked = picked !== undefined;

        return (
          <fieldset className="study-question" key={qIndex}>
            <legend>
              <span>{qIndex + 1}.</span> {item.question}
            </legend>

            <div className="study-options">
              {item.options.map((option, oIndex) => {
                const state = !locked
                  ? ""
                  : oIndex === item.answerIndex
                    ? "is-right"
                    : oIndex === picked
                      ? "is-wrong"
                      : "is-dim";

                return (
                  <button
                    type="button"
                    key={oIndex}
                    className={`study-option ${state}`}
                    disabled={locked}
                    onClick={() => setAnswers((current) => ({ ...current, [qIndex]: oIndex }))}
                  >
                    <b>{String.fromCharCode(65 + oIndex)}</b>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>

            <p className="study-feedback" aria-live="polite">
              {locked && (
                <>
                  <strong>{picked === item.answerIndex ? "CORRECT. " : "NOT QUITE. "}</strong>
                  {item.explanation}
                </>
              )}
            </p>
          </fieldset>
        );
      })}

      {answered === questions.length && (
        <div className="study-check-score">
          <span>
            {correct} / {questions.length} CORRECT
          </span>
          <button type="button" onClick={() => setAnswers({})}>
            TRY AGAIN
          </button>
        </div>
      )}
    </div>
  );
}
