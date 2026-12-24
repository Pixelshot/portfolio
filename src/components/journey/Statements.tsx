/** A description, one line per statement. The gap between them shows where one ends when a narrow screen wraps it. */
export function Statements({ text }: { text: string }) {
    return (
        <p className="jr-text">
            {text.split("\n").map((statement) => <span key={statement}>{statement} </span>)}
        </p>
    )
}
