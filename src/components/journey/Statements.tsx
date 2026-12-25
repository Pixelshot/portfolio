/** A description, one line per statement. The gap between them shows where one ends when a narrow screen wraps it. */
export function Statements({ text }: { text: string }) {
    return (
        <p className="mt-3.5 max-w-[62ch] text-body text-soft unfolded:in-[.jr-side]:max-w-[61vw] sideways:mt-2">
            {text.split("\n").map((statement) => <span key={statement} className="block text-pretty not-first:mt-[.4em]">{statement} </span>)}
        </p>
    )
}
